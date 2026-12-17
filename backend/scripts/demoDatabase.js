// Starting data for the hosted demonstration. These functions run only from a developer's
// machine, through scripts/prepareDemo.js; no API endpoint uses them.
const mongoose = require('mongoose');
const { DEMO_DB } = require('../src/config/env');
const { indexPolicies } = require('../src/services/policyIndex');
const { seedDatabase } = require('../src/data/seed');
const { EMPLOYEES } = require('../src/data/mockHrData');
const { Employee, LeaveRequest, Conversation, HrEscalation, ScreeningResult, InterviewInvite } = require('../src/models');

const NORMAL_DB = 'peoplepulse';
// "Unauthorized" from MongoDB, and the code Atlas uses for the same refusal.
const NOT_ALLOWED = [13, 8000];

// Checks the database actually connected to, not the configured name.
function assertDemoDatabase() {
  if (mongoose.connection.db?.databaseName !== DEMO_DB) throw new Error(`Refusing to run outside ${DEMO_DB}`);
}

// The hosted server's database user must not be able to reach the normal data.
async function assertRestrictedUser() {
  try {
    await mongoose.connection.getClient().db(NORMAL_DB).collection('employees').countDocuments({}, { limit: 1 });
  } catch (error) {
    if (NOT_ALLOWED.includes(error.code)) return;
    throw error;
  }
  throw new Error(`This database user can read ${NORMAL_DB}. Give it readWrite on ${DEMO_DB} only`);
}

async function initDemo({ env, gemini }) {
  assertDemoDatabase();
  await seedDatabase();
  return indexPolicies({ env, gemini });
}

// Workflow logs stay, because the daily AI limit is counted from them.
async function clearActivity() {
  assertDemoDatabase();
  for (const model of [LeaveRequest, Conversation, HrEscalation, InterviewInvite, ScreeningResult]) await model.deleteMany({});
  for (const { id, leaveBalance } of Object.values(EMPLOYEES)) await Employee.updateOne({ employeeId: id }, { $set: { leaveBalance } });
}

module.exports = { assertDemoDatabase, assertRestrictedUser, initDemo, clearActivity };
