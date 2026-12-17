const { z } = require('zod');

const EmployeeParams = z.object({
  employeeId: z.string().trim().regex(/^EMP-\d{3,6}$/, 'must look like EMP-101'),
});

const HrCopilotRequest = EmployeeParams.extend({
  message: z.string().trim().min(1).max(2000),
  conversationId: z.string().trim().min(1).max(100).nullish(),
});

const employeeId = z.string().describe('Identifier of the signed-in employee.');
const isCalendarDate = (value) => z.iso.date().safeParse(value).success;

const SearchHrPoliciesArguments = z.object({
  query: z.string().trim().min(1).max(500).describe('The policy question in natural language.'),
});

const GetEmployeeLeaveBalanceArguments = z.object({ employeeId });

const ApplyLeaveRequestArguments = z.object({
  employeeId,
  leaveType: z.enum(['CL', 'EL']).describe('CL for Casual Leave, EL for Earned Leave.'),
  days: z.number().int().min(1).describe('Number of consecutive days, exactly as requested.'),
  startDate: z.string().refine(isCalendarDate, 'must be a real date in YYYY-MM-DD format').describe('First day of leave, YYYY-MM-DD.'),
});

const EscalateToHrPartnerArguments = z.object({
  employeeId,
  topic: z.string().trim().min(1).max(100).describe('Short neutral category, such as "Compensation discrepancy".'),
  summary: z.string().trim().min(1).max(500).describe('One or two neutral sentences with only the necessary facts the employee stated.'),
});

module.exports = {
  EmployeeParams,
  HrCopilotRequest,
  SearchHrPoliciesArguments,
  GetEmployeeLeaveBalanceArguments,
  ApplyLeaveRequestArguments,
  EscalateToHrPartnerArguments,
};
