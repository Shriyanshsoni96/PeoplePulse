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
const { HrEscalation } = require('../src/models');
const { resolveDay } = require('../src/utils/statedDate');
const { findUnstatedDetail } = require('../src/utils/statedLeave');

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

test('escalation: a failed save is reported as an outcome, and an unknown one is not called a failure', async (t) => {
  const context = { employeeId: 'EMP-101', run: { record() {}, toolInvoked() {}, startTimer: () => () => 0, traceId: 't' }, traceId: 't' };
  const call = { name: 'escalateToHrPartner', args: { employeeId: 'EMP-101', topic: 'Pay', summary: 'Pay discrepancy.' } };
  t.mock.method(HrEscalation, 'create', async () => { throw new Error('simulated write failure'); });
  for (const [lookup, status] of [[async () => null, 'FAILED'], [async () => { throw new Error('simulated outage'); }, 'UNCONFIRMED']]) {
    t.mock.method(HrEscalation, 'findOne', () => ({ lean: lookup }));
    const session = createToolSession(context);
    await session.execute(call);
    assert.deepEqual(session.actions.map(({ type, success, status: got }) => [type, success, got]), [['ESCALATION', false, status]]);
  }
});

test('start date: phrases resolve to one day, or to none when unclear', () => {
  const thursday = '2026-12-17';
  const clear = {
    'from 2026-12-31': '2026-12-31', '31 Dec': '2026-12-31', 'December 31st, 2026': '2026-12-31', '31/12': '2026-12-31',
    'on the 5th': '2027-01-05', '3 March': '2027-03-03', tomorrow: '2026-12-18', 'the day after tomorrow': '2026-12-19',
    'next Monday': '2026-12-21', 'next Friday, 25 December': '2026-12-25', 'in 2 weeks': '2026-12-31', '2 days from tomorrow': '2026-12-18',
    '31 Dec to 2 Jan': '2026-12-31', '29-31 December': '2026-12-29',
  };
  for (const [text, day] of Object.entries(clear)) assert.deepEqual(resolveDay(text, thursday), { mentioned: true, day }, text);
  const unclear = [
    '05/01', 'next Friday', 'next week', 'in January', '31 Dec or 2 Jan', 'not tomorrow, Monday', 'Monday 31 December', '31 Feb',
    '5 December', '2 days from today', 'two weeks from Monday',
  ];
  for (const text of unclear) assert.deepEqual(resolveDay(text, thursday), { mentioned: true, day: null }, text);
  for (const text of ['Apply for 2 days of casual leave.', 'May I take 2 days?', '2-3 days please', 'Yes, go ahead']) {
    assert.equal(resolveDay(text, thursday).mentioned, false, text);
  }
});

test('leave details: every part of a request must come from the employee', () => {
  const thursday = '2026-12-17';
  const casual = { leaveType: 'CL', days: 2, startDate: '2026-12-31' };
  const earned = { leaveType: 'EL', days: 1, startDate: '2027-01-02' };
  const missing = (message, request, [asked, replied, offer, day = thursday] = []) =>
    findUnstatedDetail(
      { ...casual, ...request },
      { message, today: thursday, history: asked ? [{ content: asked, day }, { content: replied, day, offer }] : [] },
    )?.split(/ \(|,/)[0] ?? null;

  assert.equal(missing('2 days of casual leave from 31 December'), null);
  assert.equal(missing('Casual leave tomorrow', { days: 1, startDate: '2026-12-18' }), null);
  assert.equal(missing('I need 2 days off from 31 December'), 'leave type');
  assert.equal(missing('Casual leave from 31 December', { days: 1 }), 'number of days');
  assert.equal(missing('2-3 days of casual leave from 31 December'), 'number of days');
  assert.equal(missing('Apply for 2 days of casual leave'), 'start date');
  assert.equal(missing('2 days of casual leave from 30 December'), 'start date');

  // Details can be collected over two messages.
  assert.equal(missing('From 31 December', {}, ['2 days of casual leave', 'From which date?']), null);
  assert.equal(missing('2', {}, ['Casual leave from 31 December', 'How many days?']), null);
  assert.equal(missing('2 days', {}, ['Casual leave from tomorrow', 'How many days?', undefined, '2026-12-30']), null); // "tomorrow" as written then
  // The history disagrees: only a clear yes confirms what the copilot proposed.
  const changed = ['2 days of casual leave from 30 December', 'Casual leave from 31 December?'];
  assert.equal(missing('2 days', {}, changed), 'start date');
  assert.equal(missing('Yes please', {}, changed), null);
  assert.equal(missing('Yes', {}, ['2 days of casual leave', 'From 31 December or 2 January?']), 'start date');

  // An offer is accepted as it was made, or not at all.
  const split = ['3 days of casual leave from 31 December', '2 days of CL from 2026-12-31, then 1 day of EL from 2027-01-02?', [casual, earned]];
  assert.equal(missing('Yes, go ahead', {}, split), null);
  assert.equal(missing('Yes, go ahead', earned, split), null);
  assert.ok(missing('Yes, go ahead', { ...earned, days: 2 }, split));
  assert.ok(missing('Yes, go ahead', { startDate: '2027-01-02' }, split));
});
