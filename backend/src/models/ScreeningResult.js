const { Schema, model } = require('mongoose');
const { text, id, wholeNumber, exactlyThreeQuestions } = require('./fields');

const screeningResultSchema = new Schema(
  {
    screeningId: id,
    traceId: text,
    candidateEmail: text,
    roleTitle: text,
    matchScore: { type: Number, required: true, min: 0, max: 100, validate: wholeNumber },
    reasoningStepByStep: text,
    matchedSkills: [String],
    missingMustHaves: [String],
    interviewQuestions: exactlyThreeQuestions,
    decision: { type: String, required: true, enum: ['SHORTLIST', 'HOLD', 'REJECT'] },
    inviteId: { type: String, default: null },
    model: text,
  },
  // "model" is a field name in the approved data contract.
  { timestamps: { createdAt: true, updatedAt: false }, suppressReservedKeysWarning: true },
);
screeningResultSchema.index({ createdAt: -1 });

module.exports = model('ScreeningResult', screeningResultSchema, 'screening_results');
