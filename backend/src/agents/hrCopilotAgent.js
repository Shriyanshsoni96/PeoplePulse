const { AppError } = require('../utils/errors');
const { companyToday } = require('../utils/dates');
const { pingDatabase } = require('../config/database');
const { Employee } = require('../models');
const { buildHrSystemPrompt } = require('../prompts/hrPrompt');
const { functionDeclarations, createToolSession } = require('../tools/hrToolRegistry');
const { loadHistory, saveExchange } = require('../services/conversations');
const logger = require('../utils/logger');

const MAX_CALLS_PER_STEP = 4;

const describeLeave = ({ days, leaveType, startDate }) => `${days} ${days === 1 ? 'day' : 'days'} of ${leaveType} from ${startDate}`;

function describeAction(action) {
  const reason = action.reason?.replace(/^[A-Z_]+: /, '');
  if (action.type === 'ESCALATION') return action.success ? `Your matter was saved as HR ticket ${action.ticketId}.` : reason;
  const request = `Your request for ${describeLeave(action)}`;
  if (action.success) return `${request} was approved (${action.requestId}).`;
  if (action.status === 'UNCONFIRMED') return `${request}: ${reason}`;
  const refusal = `${request} was not approved. ${reason}`;
  if (!action.suggestedAlternative) return refusal;
  return `${refusal} You could ask for ${action.suggestedAlternative.map(describeLeave).join(' and ')} instead.`;
}

// States the recorded outcomes, for when the model cannot write the reply itself.
const describeActions = (actions) => actions.map(describeAction).join(' ');

// Keeps only citations of documents that were retrieved for this reply.
function verifyCitations(text, policies) {
  const response = text.replace(/[ ]*\[(DOC-[A-Z0-9-]+)\]/g, (match, id) => (policies.has(id) ? match : ''));
  const citations = [...policies.values()].filter(({ documentId }) => response.includes(documentId));
  return { response, citations };
}

function createHrCopilotAgent({ env, gemini }) {
  const model = env.GEMINI_HR_MODEL;

  // Returns the final text, or null if the step limit was reached without one.
  async function runAgentLoop({ run, session, contents, systemInstruction, deadline }) {
    for (let step = 1; step <= env.MAX_AGENT_STEPS; step += 1) {
      // A tool requested in the last step could never be followed by a reply.
      const isLastStep = step === env.MAX_AGENT_STEPS;
      const elapsed = run.startTimer();
      run.record('MODEL_INVOKED', { name: model, summary: `Step ${step} of ${env.MAX_AGENT_STEPS}.` });
      let turn;
      try {
        turn = await gemini.generateWithTools({
          model,
          systemInstruction,
          contents,
          functionDeclarations,
          toolMode: isLastStep ? 'NONE' : 'AUTO',
          deadline,
        });
      } catch (error) {
        run.addUsage(error.usage);
        run.record('MODEL_RESPONSE_RECEIVED', { name: model, status: 'FAILED', durationMs: elapsed(), summary: error.code ?? 'INTERNAL_ERROR' });
        throw error;
      }
      run.addUsage(turn.usage);
      const { content, text, functionCalls } = turn;
      run.record('MODEL_RESPONSE_RECEIVED', {
        name: model,
        durationMs: elapsed(),
        summary: functionCalls.length ? `Requested ${functionCalls.length} tool call(s).` : 'Returned a reply.',
      });

      if (!functionCalls.length) {
        if (!text.trim()) throw new AppError(502, 'AI_INVALID_OUTPUT', 'The AI returned an empty response.');
        return text.trim();
      }
      if (isLastStep) break;

      contents.push(content);
      const responses = [];
      for (const [position, call] of functionCalls.entries()) {
        const response =
          position < MAX_CALLS_PER_STEP
            ? await session.execute(call)
            : { success: false, reason: 'TOO_MANY_CALLS: Request fewer tools at once.' };
        responses.push({ functionResponse: { id: call.id, name: call.name, response } });
      }
      contents.push({ role: 'user', parts: responses });
    }
    run.record('MAX_STEPS_REACHED', { status: 'FAILED', summary: `Stopped after ${env.MAX_AGENT_STEPS} steps.` });
    return null;
  }

  async function produceReply({ run, session, ...loop }) {
    let text;
    try {
      text = await runAgentLoop({ run, session, ...loop });
    } catch (error) {
      // Once a request has been decided or a ticket saved, the employee must hear about it.
      const done = describeActions(session.actions);
      if (!done) throw error;
      run.setStatus('INCOMPLETE', error.code ?? 'INTERNAL_ERROR');
      return `${done} I could not finish the rest of my reply.`;
    }
    if (text === null) {
      run.setStatus('INCOMPLETE', 'MAX_STEPS_REACHED');
      const done = describeActions(session.actions) || 'No leave request or HR ticket was created.';
      return `I could not complete this request within my step limit. ${done} Please try rephrasing it or contact HR.`;
    }
    // Reference numbers always come from the saved record, even if the model omits them.
    const missing = session.actions
      .filter((action) => action.success)
      .map((action) => action.ticketId ?? action.requestId)
      .filter((id) => !text.includes(id));
    return missing.length ? `${text}\n\nReference: ${missing.join(', ')}` : text;
  }

  async function saveConversation(run, { employeeId, conversationId, message, response, actions }) {
    const ticket = actions.find((action) => action.type === 'ESCALATION' && action.success);
    const elapsed = run.startTimer();
    try {
      const savedId = await saveExchange({
        conversationId: conversationId ?? undefined,
        employeeId,
        traceId: run.traceId,
        // The details of a sensitive matter belong in the HR ticket, not the chat history.
        userText: ticket ? '[Sensitive matter, escalated to HR]' : message,
        offer: actions.find((action) => action.suggestedAlternative)?.suggestedAlternative,
        assistantText: ticket ? `A sensitive matter was saved as HR ticket ${ticket.ticketId}.` : response,
      });
      run.record('DATABASE_OPERATION_COMPLETED', { name: 'conversations', durationMs: elapsed(), summary: 'Saved the conversation.' });
      return savedId;
    } catch (error) {
      // Leave or a ticket may already be saved, so the reply must still go out.
      logger.error('conversation_not_saved', { traceId: run.traceId, cause: error.name });
      run.record('DATABASE_OPERATION_COMPLETED', { name: 'conversations', status: 'FAILED', durationMs: elapsed() });
      return conversationId ?? null;
    }
  }

  return async function assist(run, { employeeId, message, conversationId }) {
    const deadline = Date.now() + env.AI_TIMEOUT_MS; // covers the whole request
    run.record('INPUT_VALIDATED');
    if (!(await pingDatabase())) throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is currently unavailable.');
    if (!(await Employee.exists({ employeeId }))) throw new AppError(404, 'EMPLOYEE_NOT_FOUND', 'The employee was not found.');
    const history = await loadHistory({ conversationId, employeeId });

    const today = companyToday();
    const session = createToolSession({ env, gemini, run, deadline, employeeId, traceId: run.traceId, message, history, today });
    const contents = [...history, { role: 'user', content: message }].map(({ role, content }) => ({
      role: role === 'assistant' ? 'model' : 'user',
      parts: [{ text: content }],
    }));
    const systemInstruction = buildHrSystemPrompt({ employeeId, today });

    const reply = await produceReply({ run, session, contents, systemInstruction, deadline });
    const { response, citations } = verifyCitations(reply, session.policies);
    run.setCitations(citations.map((citation) => citation.documentId));

    const { actions } = session;
    const savedId = await saveConversation(run, { employeeId, conversationId, message, response, actions });
    return { conversationId: savedId, response, citations, actions };
  };
}

module.exports = { createHrCopilotAgent };
