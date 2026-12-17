import { addDays, companyToday } from '../utils/format.js';

export const SUGGESTED_PROMPTS = [
  'How many leave days do I have left?',
  'Which days do I need to be in the office?',
  'How much notice do I need to give for earned leave?',
];

// These only fill in the message box. Every answer comes from the live copilot.
export function buildDemoScenarios() {
  const start = addDays(companyToday(), 14);
  return [
    {
      label: 'Earned leave on probation',
      employeeId: 'EMP-102',
      message: `I would like to take 4 days of Earned Leave starting ${start}.`,
    },
    {
      label: 'Three casual days in a row',
      employeeId: 'EMP-101',
      message: `Please submit 3 consecutive days of Casual Leave starting ${start}.`,
    },
    {
      label: 'Salary discrepancy',
      employeeId: 'EMP-101',
      message: 'The salary in my offer letter is different from what I am being paid. Can someone look into this?',
    },
  ];
}
