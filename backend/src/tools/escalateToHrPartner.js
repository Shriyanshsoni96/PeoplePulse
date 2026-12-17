const { randomUUID } = require('node:crypto');
const { HrEscalation } = require('../models');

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
    const existing = await HrEscalation.findOne({ traceId, employeeId }).lean().catch(() => null);
    if (existing) return saved(existing);
    throw error;
  }
}

module.exports = { escalateToHrPartner };
