const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const { Employee, LeaveRequest } = require('../models');
const { findLeaveViolation, suggestAlternative } = require('../utils/leavePolicy');
const { addDays, companyToday, toDate, toDay } = require('../utils/dates');
const logger = require('../utils/logger');

const failure = (reason, extra) => ({ success: false, reason, ...extra });
const EMPLOYEE_NOT_FOUND = 'NOT_FOUND: The employee record does not exist.';

async function getEmployeeLeaveBalance(args, { employeeId }) {
  const employee = await Employee.findOne({ employeeId }).lean();
  if (!employee) return failure(EMPLOYEE_NOT_FOUND);
  const { department, onProbation, leaveBalance } = employee;
  return { success: true, employeeId, department, onProbation, leaveBalance: { CL: leaveBalance.CL, EL: leaveBalance.EL } };
}

async function overlapsApprovedLeave({ employeeId, startDate, days }, session) {
  const lastDay = addDays(startDate, days - 1);
  const earlier = await LeaveRequest.find({ employeeId, startDate: { $lte: toDate(lastDay) } }).session(session).lean();
  return earlier.some((leave) => addDays(toDay(leave.startDate), leave.days - 1) >= startDate);
}

// Validates against the latest stored state and, if allowed, deducts the balance and
// records the request in one transaction. Every transaction writes the employee record,
// so concurrent requests conflict, retry and are checked again against the new balance.
async function applyLeaveRequest({ leaveType, days, startDate }, { employeeId, traceId }) {
  const requestId = `LR-${randomUUID()}`;
  const today = companyToday();
  const balanceField = `leaveBalance.${leaveType}`;

  try {
    let outcome;
    await mongoose.connection.transaction(async (session) => {
      const employee = await Employee.findOne({ employeeId }).session(session).lean();
      if (!employee) {
        outcome = failure(EMPLOYEE_NOT_FOUND);
        return;
      }
      const request = { employee, leaveType, days, startDate, today };
      const violation = findLeaveViolation(request);
      if (violation) {
        const suggestedAlternative = suggestAlternative(request);
        outcome = failure(violation, suggestedAlternative && { suggestedAlternative });
        return;
      }
      if (await overlapsApprovedLeave({ employeeId, startDate, days }, session)) {
        outcome = failure('DUPLICATE_REQUEST: Approved leave already covers one or more of these dates.');
        return;
      }

      // The balance condition is repeated here so the write itself can never go negative.
      const updated = await Employee.findOneAndUpdate(
        { employeeId, [balanceField]: { $gte: days } },
        { $inc: { [balanceField]: -days } },
        { session, returnDocument: 'after', lean: true },
      );
      if (!updated) {
        outcome = failure('POLICY_VIOLATION: The leave balance is no longer sufficient.');
        return;
      }
      const remainingBalance = { CL: updated.leaveBalance.CL, EL: updated.leaveBalance.EL };
      const record = {
        requestId,
        employeeId,
        leaveType,
        days,
        startDate: toDate(startDate),
        previousBalance: employee.leaveBalance[leaveType],
        remainingBalance: remainingBalance[leaveType],
        status: 'APPROVED',
        traceId,
      };
      await LeaveRequest.create([record], { session });
      outcome = { success: true, requestId, status: 'APPROVED', leaveType, days, startDate, remainingBalance };
    });
    return outcome;
  } catch (error) {
    logger.error('leave_transaction_failed', { traceId, requestId, cause: error.name });
    // The commit may have succeeded without its confirmation reaching us.
    const lookup = await LeaveRequest.findOne({ requestId }).lean().then((saved) => ({ saved }), () => null);
    if (lookup?.saved) {
      const { leaveBalance } = await getEmployeeLeaveBalance({}, { employeeId }).catch(() => ({}));
      return { success: true, requestId, status: 'APPROVED', leaveType, days, startDate, remainingBalance: leaveBalance ?? null };
    }
    return lookup
      ? failure('DATABASE_ERROR: Leave transaction could not be completed. No leave was deducted.')
      : failure('DATABASE_ERROR: The outcome could not be confirmed. Check the leave balance before trying again.', { status: 'UNCONFIRMED' });
  }
}

module.exports = { getEmployeeLeaveBalance, applyLeaveRequest };
