const { Schema, model } = require('mongoose');
const { text, id } = require('./fields');

const hrEscalationSchema = new Schema(
  {
    ticketId: id,
    employeeId: { ...text, index: true },
    topic: text,
    summary: text,
    status: { type: String, required: true, enum: ['ESCALATED'], default: 'ESCALATED' },
    // Unique: one request can never create two tickets.
    traceId: { ...text, unique: true },
  },
  { timestamps: true },
);

module.exports = model('HrEscalation', hrEscalationSchema, 'hr_escalations');
