// Returns peoplepulse_test to the assignment's starting point: starter records, starting
// leave balances, no approved leave, and a current policy index. It calls Gemini only
// for policies that are not indexed yet.
const mongoose = require('mongoose');
const { indexPolicies } = require('../src/services/policyIndex');
const { seedDatabase } = require('../src/data/seed');
const { EMPLOYEES } = require('../src/data/mockHrData');
const { Employee, LeaveRequest } = require('../src/models');

const TEST_DB = 'peoplepulse_test';

async function resetLeave() {
  // Checked on every call: the normal database must never be reset.
  if (mongoose.connection.db.databaseName !== TEST_DB) throw new Error('Refusing to reset data outside the test database');
  for (const { id, leaveBalance } of Object.values(EMPLOYEES)) {
    await Employee.updateOne({ employeeId: id }, { $set: { leaveBalance } });
    await LeaveRequest.deleteMany({ employeeId: id });
  }
}

async function prepareTestDatabase({ env, gemini }) {
  await seedDatabase();
  await resetLeave();
  return indexPolicies({ env, gemini });
}

module.exports = { TEST_DB, resetLeave, prepareTestDatabase };
