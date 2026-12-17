const { randomUUID } = require('node:crypto');
const { HrEscalation } = require('../models');
const logger = require('../utils/logger');

const saved = (ticket) => ({
  success: true,
  ticketId: ticket.ticketId,
  status: ticket.status,
  note: 'The ticket is saved for HR to review. No email or notification has been sent.',
});

// One ticket per request: traceId is unique in the collection.
async function escalateToHrPartner({ topic, summary }, { employeeId, traceId }) {
  const ticketId = `HR-${randomUUID()}`;
  try {
    return saved(await HrEscalation.create({ ticketId, employeeId, topic, summary, status: 'ESCALATED', traceId }));
  } catch (error) {
    // Covers a repeated call, and a write whose confirmation was lost.
    const lookup = await HrEscalation.findOne({ traceId, employeeId }).lean().then((ticket) => ({ ticket }), () => null);
    if (lookup?.ticket) return saved(lookup.ticket);
    logger.error('escalation_not_saved', { traceId, cause: error.name });
    return lookup
      ? { success: false, status: 'FAILED', reason: 'DATABASE_ERROR: The HR ticket could not be saved. Contact HR directly.' }
      : { success: false, status: 'UNCONFIRMED', reason: 'DATABASE_ERROR: It could not be confirmed whether the HR ticket was saved. Contact HR directly.' };
  }
}

module.exports = { escalateToHrPartner };
