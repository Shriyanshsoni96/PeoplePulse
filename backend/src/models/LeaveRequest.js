const { Schema, model } = require('mongoose');
const { text, id, wholeNumber, balance } = require('./fields');

const leaveRequestSchema = new Schema(
  {
    requestId: id,
    employeeId: text,
    leaveType: { type: String, required: true, enum: ['CL', 'EL'] },
    days: { type: Number, required: true, min: 1, validate: wholeNumber },
    startDate: { type: Date, required: true },
    previousBalance: balance,
    remainingBalance: balance,
    status: { type: String, required: true, enum: ['APPROVED'] },
    traceId: text,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
leaveRequestSchema.index({ employeeId: 1, createdAt: -1 });

module.exports = model('LeaveRequest', leaveRequestSchema, 'leave_requests');
