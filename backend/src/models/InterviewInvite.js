const { Schema, model } = require('mongoose');
const { text, id, exactlyThreeQuestions } = require('./fields');

const interviewInviteSchema = new Schema(
  {
    inviteId: id,
    // Unique: a screening can never produce two invitations.
    screeningId: { ...text, unique: true },
    candidateEmail: text,
    roleTitle: text,
    suggestedQuestions: exactlyThreeQuestions,
    subject: text,
    message: text,
    status: { type: String, required: true, enum: ['PENDING'], default: 'PENDING' },
  },
  { timestamps: true },
);

module.exports = model('InterviewInvite', interviewInviteSchema, 'interview_invites');
