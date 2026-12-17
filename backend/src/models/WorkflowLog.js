const { Schema, model } = require('mongoose');
const { text, id, optionalCount } = require('./fields');

const traceEventSchema = new Schema(
  {
    step: { type: Number, required: true },
    type: { type: String, required: true },
    name: String,
    status: { type: String, required: true },
    durationMs: optionalCount,
    summary: String,
  },
  { _id: false },
);

const workflowLogSchema = new Schema(
  {
    traceId: id,
    workflow: { type: String, required: true, enum: ['ATS_SCREENING', 'HR_COPILOT'] },
    status: text,
    latencyMs: { type: Number, required: true, min: 0 },
    // null means the provider did not report usage.
    promptTokens: optionalCount,
    completionTokens: optionalCount,
    generationCalls: optionalCount,
    embeddingCalls: optionalCount,
    toolsInvoked: [String],
    citations: [String],
    executionTrace: [traceEventSchema],
    errorCode: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

module.exports = model('WorkflowLog', workflowLogSchema, 'workflow_logs');
