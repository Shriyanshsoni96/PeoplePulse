// Deterministic HR logic: no network and no database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { cosineSimilarity } = require('../src/utils/cosineSimilarity');
const { companyToday, addDays, daysBetween } = require('../src/utils/dates');
const { findLeaveViolation, suggestAlternative } = require('../src/utils/leavePolicy');
const { chunkPolicy } = require('../src/services/policyIndex');
const { createToolSession, functionDeclarations } = require('../src/tools/hrToolRegistry');
const { HrCopilotRequest, ApplyLeaveRequestArguments } = require('../src/schemas/hrCopilot');
const { POLICY_DOCS } = require('../src/data/mockHrData');

const today = '2026-12-16';
const regular = { onProbation: false, leaveBalance: { CL: 3, EL: 10 } };
const probation = { onProbation: true, leaveBalance: { CL: 2, EL: 5 } };
const violation = (employee, leaveType, days, startDate) => findLeaveViolation({ employee, leaveType, days, startDate, today });

test('cosine similarity: known values and invalid vectors', () => {
  assert.equal(cosineSimilarity([1, 0], [2, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 3]), 0);
  assert.ok(Math.abs(cosineSimilarity([1, 1], [1, 0]) - Math.SQRT1_2) < 1e-12);
  for (const [a, b] of [[[], []], [[1], [1, 2]], [[0, 0], [1, 1]], [[NaN, 1], [1, 1]]]) {
    assert.throws(() => cosineSimilarity(a, b), RangeError);
  }
});

test('dates: company day, month ends and differences', () => {
  assert.equal(companyToday(new Date('2026-12-16T20:00:00Z')), '2026-12-17'); // already the 17th in India
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-12-16', '2026-12-23'), 7);
});

test('leave policy: every rule and its boundary', () => {
  assert.equal(violation(regular, 'CL', 2, today), null);
  assert.match(violation(regular, 'CL', 3, today), /^POLICY_VIOLATION: Casual Leave cannot exceed two/);
  assert.equal(violation(regular, 'EL', 3, today), null);
  assert.match(violation(regular, 'EL', 4, '2026-12-22'), /^POLICY_VIOLATION: .*seven days/);
  assert.equal(violation(regular, 'EL', 4, '2026-12-23'), null);
  assert.match(violation(regular, 'EL', 11, '2027-02-01'), /^POLICY_VIOLATION: 11 days of EL .* only 10/);
  assert.match(violation(probation, 'EL', 1, '2027-02-01'), /^POLICY_VIOLATION: .*probation/);
  assert.equal(violation(probation, 'CL', 1, today), null);
  assert.match(violation(regular, 'CL', 1, '2026-12-15'), /^INVALID_REQUEST/);
});

test('alternative: offered only when both parts would be accepted', () => {
  const suggest = (employee, days, startDate = '2027-01-30') =>
    suggestAlternative({ employee, leaveType: 'CL', days, startDate, today });
  assert.deepEqual(suggest(regular, 3), [
    { leaveType: 'CL', days: 2, startDate: '2027-01-30' },
    { leaveType: 'EL', days: 1, startDate: '2027-02-01' },
  ]);
  assert.equal(suggest(probation, 3), null);
  assert.equal(suggest({ ...regular, leaveBalance: { CL: 1, EL: 10 } }, 3), null);
  assert.equal(suggest(regular, 6, today), null); // four EL days without notice
});

test('chunking: keeps short policies whole and splits long ones between sentences', () => {
  for (const { content } of POLICY_DOCS) assert.deepEqual(chunkPolicy(content), [content]);
  const long = Array.from({ length: 30 }, (_, i) => `Rule ${i} applies to every employee of the company.`).join(' ');
  const chunks = chunkPolicy(long);
  assert.ok(chunks.length > 1 && chunks.every((chunk) => chunk.length <= 600 && chunk.endsWith('.')));
  assert.equal(chunks.join(' '), long);
});

test('schemas: reject malformed requests and tool arguments', () => {
  assert.ok(HrCopilotRequest.safeParse({ employeeId: 'EMP-101', message: 'hi' }).success);
  for (const bad of [{ employeeId: 'x', message: 'hi' }, { employeeId: 'EMP-101', message: ' ' }, { employeeId: { $ne: 1 }, message: 'hi' }]) {
    assert.ok(!HrCopilotRequest.safeParse(bad).success);
  }
  const valid = { employeeId: 'EMP-101', leaveType: 'CL', days: 1, startDate: '2028-02-29' };
  assert.ok(ApplyLeaveRequestArguments.safeParse(valid).success);
  for (const bad of [{ days: 0 }, { days: 1.5 }, { days: -2 }, { leaveType: 'SL' }, { startDate: '2027-02-29' }, { startDate: 'tomorrow' }]) {
    assert.ok(!ApplyLeaveRequestArguments.safeParse({ ...valid, ...bad }).success, JSON.stringify(bad));
  }
});

test('tools: only the four registered tools exist, and bad calls never execute', async () => {
  assert.deepEqual(functionDeclarations.map((tool) => tool.name), [
    'searchHrPolicies', 'getEmployeeLeaveBalance', 'applyLeaveRequest', 'escalateToHrPartner',
  ]);
  const invoked = [];
  const run = { traceId: 't', record() {}, startTimer: () => () => 0, toolInvoked: (name) => invoked.push(name) };
  const session = createToolSession({ run, employeeId: 'EMP-101', traceId: 't' });
  const reason = async (name, args) => (await session.execute({ name, args })).reason;
  assert.match(await reason('deleteEmployee', {}), /^UNKNOWN_TOOL/);
  assert.match(await reason('constructor', {}), /^UNKNOWN_TOOL/);
  assert.match(await reason('getEmployeeLeaveBalance', {}), /^INVALID_ARGUMENTS/);
  assert.match(await reason('getEmployeeLeaveBalance', { employeeId: 'EMP-102' }), /^FORBIDDEN/);
  assert.match(await reason('applyLeaveRequest', { employeeId: 'EMP-102', leaveType: 'CL', days: 1, startDate: '2030-01-01' }), /^FORBIDDEN/);
  assert.deepEqual(invoked, []);
});
