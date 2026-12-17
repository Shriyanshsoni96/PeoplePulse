const { AppError } = require('../utils/errors');
const { WorkflowLog } = require('../models');
const logger = require('../utils/logger');

// Provider counts add up only while every call reported one; otherwise the total is unknown.
const addCount = (total, value) => (total === null || value == null ? null : total + value);

// Runs one AI workflow, collecting its execution events and token usage. Whether it
// succeeds or fails, it emits the telemetry line and saves the workflow log.
async function runWorkflow({ workflow, traceId }, work) {
  const startedAt = performance.now();
  const executionTrace = [];
  const toolsInvoked = [];
  let usage = null;
  let generationCalls = 0;
  let embeddingCalls = 0;
  let citations = [];
  let outcome = { status: 'COMPLETED', errorCode: null };

  const run = {
    traceId,
    record(type, { name = type, status = 'SUCCESS', durationMs = null, summary = '' } = {}) {
      executionTrace.push({ step: executionTrace.length + 1, type, name, status, durationMs, summary });
    },
    startTimer() {
      const from = performance.now();
      return () => Math.round(performance.now() - from);
    },
    toolInvoked: (name) => toolsInvoked.push(name),
    embeddingCalled: () => {
      embeddingCalls += 1;
    },
    setCitations: (documentIds) => {
      citations = documentIds;
    },
    // For work that ended early but still produced a usable result.
    setStatus: (status, errorCode) => {
      outcome = { status, errorCode };
    },
    // Call once per generation attempt, including failed ones.
    addUsage(reported = {}) {
      generationCalls += 1;
      const total = usage ?? { promptTokens: 0, completionTokens: 0, thoughtTokens: 0 };
      usage = {
        promptTokens: addCount(total.promptTokens, reported.promptTokens),
        completionTokens: addCount(total.completionTokens, reported.completionTokens),
        thoughtTokens: addCount(total.thoughtTokens, reported.thoughtTokens),
      };
    },
  };

  async function finish(status, errorCode = null) {
    const metrics = {
      latencyMs: Math.round(performance.now() - startedAt),
      promptTokens: usage?.promptTokens ?? null,
      completionTokens: usage?.completionTokens ?? null,
      thoughtTokens: usage?.thoughtTokens ?? null,
      generationCalls,
      embeddingCalls,
    };
    const { thoughtTokens, ...telemetry } = metrics;
    logger.info('workflow', { traceId, workflow, ...telemetry, toolsInvoked, status, errorCode });
    try {
      await WorkflowLog.create({ traceId, workflow, status, ...telemetry, toolsInvoked, citations, executionTrace, errorCode });
    } catch (error) {
      // The outcome already happened; a lost log entry must not change it.
      logger.error('workflow_log_not_saved', { traceId, cause: error.name });
    }
    return metrics;
  }

  run.record('WORKFLOW_STARTED', { name: workflow });
  let result;
  try {
    result = await work(run);
  } catch (error) {
    const code = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
    run.record('WORKFLOW_FAILED', { name: workflow, status: 'FAILED', summary: code });
    await finish('FAILED', code);
    throw error;
  }
  run.record('WORKFLOW_COMPLETED', { name: workflow, status: outcome.status === 'COMPLETED' ? 'SUCCESS' : outcome.status });
  const metrics = await finish(outcome.status, outcome.errorCode);
  return { result, executionTrace, metrics, status: outcome.status };
}

module.exports = { runWorkflow };
