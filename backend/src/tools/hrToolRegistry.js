const { z } = require('zod');
const schemas = require('../schemas/hrCopilot');
const { searchPolicies } = require('../services/policyIndex');
const { getEmployeeLeaveBalance, applyLeaveRequest } = require('./leaveTools');
const { escalateToHrPartner } = require('./escalateToHrPartner');
const { AppError } = require('../utils/errors');
const { findUnstatedDetail } = require('../utils/statedLeave');
const logger = require('../utils/logger');

const TOOLS = {
  searchHrPolicies: {
    description: 'Searches company policy documents and returns the two closest excerpts with their document IDs.',
    schema: schemas.SearchHrPoliciesArguments,
    async execute({ query }, { env, gemini, deadline, run }) {
      const elapsed = run.startTimer();
      run.embeddingCalled();
      const results = await searchPolicies({ env, gemini, query, deadline });
      run.record('POLICY_RETRIEVED', {
        name: results.map((result) => result.documentId).join(', '),
        durationMs: elapsed(),
        summary: results.map((result) => `${result.documentId} ${result.similarityScore}`).join('; '),
      });
      return { success: true, results };
    },
    summarize: ({ results }) => `Retrieved ${results.length} policy excerpts.`,
  },
  getEmployeeLeaveBalance: {
    description: "Returns the signed-in employee's department, probation status and current leave balances.",
    schema: schemas.GetEmployeeLeaveBalanceArguments,
    execute: getEmployeeLeaveBalance,
    summarize: ({ leaveBalance, onProbation }) =>
      `Balance: ${leaveBalance.CL} CL, ${leaveBalance.EL} EL. On probation: ${onProbation ? 'yes' : 'no'}.`,
  },
  applyLeaveRequest: {
    description:
      'Submits a leave request the employee has explicitly asked for. The system checks it against policy, then approves it and deducts the balance, or rejects it with a reason.',
    schema: schemas.ApplyLeaveRequestArguments,
    sideEffect: 'LEAVE_REQUEST',
    createdEvent: 'LEAVE_REQUEST_CREATED',
    execute: applyLeaveRequest,
    summarize: ({ days, leaveType, startDate }) => `Approved ${days} days of ${leaveType} from ${startDate}.`,
  },
  escalateToHrPartner: {
    description: 'Creates an HR ticket for a sensitive matter or an explicit request for a policy exception.',
    schema: schemas.EscalateToHrPartnerArguments,
    sideEffect: 'ESCALATION',
    createdEvent: 'ESCALATION_CREATED',
    execute: escalateToHrPartner,
    summarize: () => 'Saved an HR escalation ticket. No notification was sent.',
  },
};

const functionDeclarations = Object.entries(TOOLS).map(([name, { description, schema }]) => ({
  name,
  description,
  parametersJsonSchema: z.toJSONSchema(schema),
}));

const failure = (reason) => ({ success: false, reason });
const NEEDS_DETAILS = 'NEEDS_DETAILS';
const reasonCode = (result) => result.reason.split(':')[0];

// Executes tool calls for one request. `context.employeeId` comes from the validated
// request; tools use only that, whatever the model puts in its arguments.
function createToolSession(context) {
  const { run, employeeId } = context;
  const actions = [];
  const policies = new Map(); // documentId -> retrieved excerpt
  const sideEffectResults = new Map(); // call signature -> result
  let leaveRejected = false;
  let unclearDetail = null;

  async function runTool(name, tool, args) {
    const parsed = tool.schema.safeParse(args ?? {});
    if (!parsed.success) {
      const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`);
      return failure(`INVALID_ARGUMENTS: ${problems.join('; ')}`);
    }
    if ('employeeId' in parsed.data && parsed.data.employeeId !== employeeId) {
      return failure("FORBIDDEN: Only the signed-in employee's own record can be used.");
    }
    if (!tool.sideEffect) {
      run.toolInvoked(name);
      return tool.execute(parsed.data, context);
    }

    const signature = JSON.stringify([name, parsed.data]);
    if (sideEffectResults.has(signature)) return sideEffectResults.get(signature);
    // Stops the model from swapping a refused request for one nobody asked for.
    if (tool.sideEffect === 'LEAVE_REQUEST' && leaveRejected) {
      return failure('BLOCKED: A leave request was already refused. Ask the employee before submitting a different one.');
    }
    if (tool.sideEffect === 'LEAVE_REQUEST') {
      // Once the model's version differs from the employee's words, only the employee can
      // settle it, so a second guess in the same turn is not accepted either.
      unclearDetail ??= findUnstatedDetail(parsed.data, context);
      if (unclearDetail) {
        return failure(
          `${NEEDS_DETAILS}: This was not submitted, because the employee has not clearly given the ${unclearDetail}. Ask for that, for one leave request at a time. Do not suggest that a policy refused it.`,
        );
      }
    }
    run.toolInvoked(name);
    const result = await tool.execute(parsed.data, context);
    sideEffectResults.set(signature, result);
    if (tool.sideEffect === 'LEAVE_REQUEST') {
      leaveRejected = !result.success;
      const { leaveType, days, startDate } = parsed.data;
      actions.push({ type: tool.sideEffect, leaveType, days, startDate, status: 'REJECTED', ...result });
    } else {
      actions.push({ type: tool.sideEffect, ...result });
    }
    if (result.success) run.record(tool.createdEvent, { name: result.requestId ?? result.ticketId });
    return result;
  }

  async function execute({ name, args }) {
    const elapsed = run.startTimer();
    const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : null;
    const label = tool ? name : 'unknown tool';
    run.record('TOOL_REQUESTED', { name: label });

    let result;
    try {
      result = tool ? await runTool(name, tool, args) : failure('UNKNOWN_TOOL: This tool does not exist.');
    } catch (error) {
      logger.error('tool_failed', { traceId: run.traceId, tool: label, cause: error.code ?? error.name });
      result = failure(error instanceof AppError ? `${error.code}: ${error.message}` : 'TOOL_ERROR: The tool could not be completed.');
    }

    if (result.success) {
      for (const policy of result.results ?? []) policies.set(policy.documentId, policy);
      run.record('TOOL_EXECUTED', { name: label, durationMs: elapsed(), summary: tool.summarize(result) });
    } else {
      const violation = reasonCode(result) === 'POLICY_VIOLATION';
      run.record(violation ? 'TOOL_EXECUTED' : 'TOOL_FAILED', {
        name: label,
        status: violation || reasonCode(result) === NEEDS_DETAILS ? 'REJECTED' : 'FAILED',
        durationMs: elapsed(),
        summary: violation ? result.reason : reasonCode(result),
      });
      if (violation) run.record('POLICY_VIOLATION', { name: label, status: 'REJECTED', summary: result.reason });
    }
    return result;
  }

  return { execute, actions, policies };
}

module.exports = { functionDeclarations, createToolSession };
