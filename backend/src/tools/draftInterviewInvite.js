const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const { InterviewInvite, ScreeningResult } = require('../models');
const { DraftInviteArguments } = require('../schemas/screening');
const logger = require('../utils/logger');

// A draft only: it names no date, interviewer or link, because none have been agreed.
const draftMessage = (roleTitle) => ({
  subject: `Interview invitation: ${roleTitle}`,
  message: [
    'Hello,',
    `Thank you for applying for the ${roleTitle} position. We would like to invite you to a technical interview.`,
    'Our recruitment team will contact you to agree a suitable time.',
    'Regards,\nPeople Operations',
  ].join('\n\n'),
});

const failure = (reason) => ({ success: false, reason });
const existingInvite = (invite) => ({ success: true, inviteId: invite.inviteId, status: invite.status, created: false });

// Saves a pending invitation and links it to its screening in one transaction.
// It sends nothing. `context` is set by the server and never by the model.
async function draftInterviewInvite(args, { screeningId, traceId }) {
  const parsed = DraftInviteArguments.safeParse(args);
  if (!parsed.success) {
    return failure(`INVALID_ARGUMENTS: ${parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')}`);
  }
  const { candidateEmail, roleTitle, suggestedQuestions } = parsed.data;

  try {
    let outcome;
    await mongoose.connection.transaction(async (session) => {
      const screening = await ScreeningResult.findOne({ screeningId, traceId }).session(session);
      if (!screening) {
        outcome = failure('NOT_FOUND: No matching screening record exists.');
        return;
      }
      if (screening.decision !== 'SHORTLIST' || screening.candidateEmail !== candidateEmail) {
        outcome = failure('NOT_ALLOWED: Only the shortlisted candidate of this screening can be invited.');
        return;
      }
      const existing = await InterviewInvite.findOne({ screeningId }).session(session);
      if (existing) {
        outcome = existingInvite(existing);
        return;
      }

      const inviteId = `INV-${randomUUID()}`;
      const invite = { inviteId, screeningId, candidateEmail, roleTitle, suggestedQuestions, ...draftMessage(roleTitle) };
      await InterviewInvite.create([{ ...invite, status: 'PENDING' }], { session });
      await ScreeningResult.updateOne({ screeningId }, { $set: { inviteId } }, { session });
      outcome = { success: true, inviteId, status: 'PENDING', created: true };
    });
    return outcome;
  } catch (error) {
    // A concurrent call may have won, or a commit may have succeeded without its
    // confirmation reaching us. The stored state is the only reliable answer.
    const saved = await InterviewInvite.findOne({ screeningId }).catch(() => null);
    if (saved) return existingInvite(saved);
    logger.error('invite_not_saved', { traceId, screeningId, cause: error.name });
    return failure('DATABASE_ERROR: The interview invitation could not be saved.');
  }
}

module.exports = { draftInterviewInvite };
