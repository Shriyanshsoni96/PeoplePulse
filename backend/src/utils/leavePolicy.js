const { addDays, daysBetween } = require('./dates');

// Limits stated in DOC-LEAVE.
const MAX_CASUAL_DAYS = 2;
const EARNED_DAYS_WITHOUT_NOTICE = 3;
const NOTICE_DAYS = 7;

// Returns the reason a leave request must be refused, or null if it is allowed.
function findLeaveViolation({ employee, leaveType, days, startDate, today }) {
  if (startDate < today) return 'INVALID_REQUEST: The start date is in the past.';
  if (leaveType === 'EL' && employee.onProbation) {
    return 'POLICY_VIOLATION: Employees on probation cannot take Earned Leave.';
  }
  if (leaveType === 'CL' && days > MAX_CASUAL_DAYS) {
    return 'POLICY_VIOLATION: Casual Leave cannot exceed two consecutive days.';
  }
  if (leaveType === 'EL' && days > EARNED_DAYS_WITHOUT_NOTICE && daysBetween(today, startDate) < NOTICE_DAYS) {
    return 'POLICY_VIOLATION: Earned Leave of more than three days requires seven days of advance notice.';
  }
  const available = employee.leaveBalance[leaveType];
  if (days > available) {
    return `POLICY_VIOLATION: ${days} days of ${leaveType} were requested but only ${available} are available.`;
  }
  return null;
}

// For an over-long Casual Leave request: the allowed casual days followed by Earned
// Leave, provided both parts would be accepted. It is a suggestion, never executed here.
function suggestAlternative({ employee, leaveType, days, startDate, today }) {
  if (leaveType !== 'CL' || days <= MAX_CASUAL_DAYS) return null;
  const casual = { leaveType: 'CL', days: MAX_CASUAL_DAYS, startDate };
  const earned = { leaveType: 'EL', days: days - MAX_CASUAL_DAYS, startDate: addDays(startDate, MAX_CASUAL_DAYS) };
  const allowed = [casual, earned].every((part) => findLeaveViolation({ employee, today, ...part }) === null);
  return allowed ? [casual, earned] : null;
}

module.exports = { findLeaveViolation, suggestAlternative };
