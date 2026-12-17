// HR tools and the agent loop against real MongoDB (peoplepulse_test only).
// A scripted stand-in plays the model so that each branch can be reached on demand.
// Real model behaviour is measured by scripts/evaluateCopilot.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { loadEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { seedDatabase } = require('../src/data/seed');
const { EMPLOYEES } = require('../src/data/mockHrData');
const { indexPolicies } = require('../src/services/policyIndex');
const { applyLeaveRequest } = require('../src/tools/leaveTools');
const { escalateToHrPartner } = require('../src/tools/escalateToHrPartner');
const { createApp } = require('../src/app');
const { createGeminiService } = require('../src/services/geminiService');
const { createHrCopilotAgent } = require('../src/agents/hrCopilotAgent');
const { runWorkflow } = require('../src/services/workflowRun');
const { AppError } = require('../src/utils/errors');
const { companyToday, addDays } = require('../src/utils/dates');
const { Employee, LeaveRequest, HrEscalation, Conversation, WorkflowLog, PolicyChunk, PolicyDocument } = require('../src/models');

// Stand-in vectors carry this model name, so real searches and indexing ignore them.
const env = { ...loadEnv(), GEMINI_EMBEDDING_MODEL: 'stand-in' };
const employeeIds = Object.keys(EMPLOYEES);
const inDays = (count) => addDays(companyToday(), count);
const traceIds = [];
const newTrace = () => {
  const traceId = `test-${Date.now()}-${traceIds.length}`;
  traceIds.push(traceId);
  return traceId;
};
const balance = async (employeeId) => (await Employee.findOne({ employeeId }).lean()).leaveBalance;
const apply = (employeeId, leaveType, days, startDate) =>
  applyLeaveRequest({ leaveType, days, startDate }, { employeeId, traceId: newTrace() });

let script; // the stand-in's turns; the last one repeats
let modelCalls;
let embeddingCalls = 0;
let server;
let realChunks; // the genuine policy index, put back afterwards

const usage = { promptTokens: 10, completionTokens: 5, thoughtTokens: null };
const says = (text) => () => ({ content: { role: 'model', parts: [{ text }] }, text, functionCalls: [], usage });
const calls = (...functionCalls) => () => ({
  content: { role: 'model', parts: functionCalls.map((functionCall) => ({ functionCall, thoughtSignature: 'sig' })) },
  text: '',
  functionCalls,
  usage,
});
const fails = (code) => () => { throw new AppError(502, code, 'stand-in failure'); };
const leaveCall = (overrides) => ({
  id: 'c1', name: 'applyLeaveRequest',
  args: { employeeId: 'EMP-101', leaveType: 'CL', days: 2, startDate: inDays(10), ...overrides },
});
const asksFor = (days) => ({ message: `${days} ${days === 1 ? 'day' : 'days'} of casual leave from ${inDays(10)}` });
const escalateCall = (topic = 'Pay') => ({
  id: 'c2', name: 'escalateToHrPartner', args: { employeeId: 'EMP-101', topic, summary: 'Reported a pay discrepancy.' },
});

const gemini = {
  getStatus: () => ({ state: 'available', checkedAt: new Date().toISOString() }),
  generateWithTools: async (options) => {
    modelCalls.push({ ...options, contents: structuredClone(options.contents) });
    return script[Math.min(modelCalls.length, script.length) - 1]();
  },
  // Vectors here only drive the plumbing; they say nothing about meaning.
  generateEmbedding: async () => {
    embeddingCalls += 1;
    return { embedding: Array.from({ length: env.GEMINI_EMBEDDING_DIMENSIONS }, (_, i) => (i === embeddingCalls % 3 ? 1 : 0.1)) };
  },
};

async function chat(turns, body = {}) {
  script = turns;
  modelCalls = [];
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/hr-copilot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId: 'EMP-101', message: `2 days of casual leave from ${inDays(10)}`, ...body }),
  });
  const json = await response.json();
  traceIds.push(json.traceId);
  return { status: response.status, body: json };
}

async function cleanUp() {
  await LeaveRequest.deleteMany({ employeeId: { $in: employeeIds } });
  for (const { id, leaveBalance } of Object.values(EMPLOYEES)) await Employee.updateOne({ employeeId: id }, { $set: { leaveBalance } });
}

test.before(async () => {
  await connectDatabase({ uri: env.MONGODB_URI, dbName: 'peoplepulse_test' });
  await seedDatabase();
  realChunks = await PolicyChunk.find({ embeddingModel: { $ne: env.GEMINI_EMBEDDING_MODEL } }).lean();
  server = http.createServer(createApp({ env, gemini }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
});
test.beforeEach(cleanUp);
test.after(async () => {
  await cleanUp();
  await PolicyChunk.deleteMany({});
  if (realChunks.length) await PolicyChunk.insertMany(realChunks);
  for (const model of [HrEscalation, WorkflowLog]) await model.deleteMany({ traceId: { $in: traceIds } });
  await Conversation.deleteMany({ 'messages.traceId': { $in: traceIds } });
  server.close();
  server.closeAllConnections();
  await disconnectDatabase();
});

test('policy indexing embeds only what is new or changed', async () => {
  await PolicyChunk.deleteMany({});
  const index = () => indexPolicies({ env, gemini });
  embeddingCalls = 0;
  assert.deepEqual(await index(), { embedded: 3, unchanged: 0, removed: 0 });
  assert.deepEqual(await index(), { embedded: 0, unchanged: 3, removed: 0 });
  assert.equal(embeddingCalls, 3);
  await PolicyDocument.updateOne({ documentId: 'DOC-TRAVEL' }, { $set: { content: 'Changed.' } });
  assert.deepEqual(await index(), { embedded: 1, unchanged: 2, removed: 0 });
  await PolicyDocument.updateOne({ documentId: 'DOC-TRAVEL' }, { $set: { contentHash: 'stale' } });
  await seedDatabase();
  await PolicyChunk.updateOne({ chunkId: 'DOC-LEAVE#1' }, { $set: { embeddingModel: 'older-model' } });
  assert.deepEqual(await index(), { embedded: 2, unchanged: 1, removed: 0 });
});

test('leave: an approved request deducts the balance and is recorded', async () => {
  const result = await apply('EMP-101', 'EL', 4, inDays(7));
  assert.equal(result.success, true);
  assert.deepEqual(result.remainingBalance, { CL: 3, EL: 6 });
  assert.deepEqual(await balance('EMP-101'), { CL: 3, EL: 6 });
  const record = await LeaveRequest.findOne({ requestId: result.requestId }).lean();
  assert.deepEqual([record.previousBalance, record.remainingBalance, record.status], [10, 6, 'APPROVED']);
});

test('leave: every kind of refusal leaves the balance and records untouched', async () => {
  for (const [employeeId, leaveType, days, startDate, reason] of [
    ['EMP-101', 'CL', 3, inDays(10), /two consecutive/],
    ['EMP-101', 'EL', 11, inDays(10), /only 10/],
    ['EMP-101', 'EL', 4, inDays(6), /advance notice/],
    ['EMP-101', 'CL', 1, inDays(-1), /in the past/],
    ['EMP-102', 'EL', 1, inDays(10), /probation/],
    ['EMP-999', 'CL', 1, inDays(10), /NOT_FOUND/],
  ]) {
    const result = await apply(employeeId, leaveType, days, startDate);
    assert.equal(result.success, false);
    assert.match(result.reason, reason);
  }
  assert.deepEqual(await balance('EMP-101'), { CL: 3, EL: 10 });
  assert.deepEqual(await balance('EMP-102'), { CL: 2, EL: 0 });
  assert.equal(await LeaveRequest.countDocuments({ employeeId: { $in: employeeIds } }), 0);
});

test('leave: concurrent requests cannot overdraw or double-book', async () => {
  // Six requests for 2 of the 10 EL days each, on separate dates: exactly five fit.
  const separate = await Promise.all(Array.from({ length: 6 }, (_, i) => apply('EMP-101', 'EL', 2, inDays(10 + i * 5))));
  assert.equal(separate.filter((result) => result.success).length, 5);
  assert.equal((await balance('EMP-101')).EL, 0);
  assert.equal(await LeaveRequest.countDocuments({ employeeId: 'EMP-101' }), 5);

  // The same request submitted four times at once: one wins.
  await cleanUp();
  const repeated = await Promise.all(Array.from({ length: 4 }, () => apply('EMP-101', 'CL', 1, inDays(10))));
  assert.equal(repeated.filter((result) => result.success).length, 1);
  assert.ok(repeated.filter((result) => !result.success).every((result) => /^DUPLICATE_REQUEST/.test(result.reason)));
  assert.equal((await balance('EMP-101')).CL, 2);
});

test('leave: if the record cannot be saved, the deduction is rolled back', async (t) => {
  t.mock.method(LeaveRequest, 'create', async () => { throw new Error('simulated write failure'); });
  const result = await apply('EMP-101', 'CL', 1, inDays(10));
  assert.match(result.reason, /^DATABASE_ERROR: .*No leave was deducted/);
  assert.deepEqual(await balance('EMP-101'), { CL: 3, EL: 10 });
});

test('agent: a start date invented by the model is not submitted', async () => {
  const { body } = await chat([calls(leaveCall()), says('When should it start?')], { message: 'Apply for 2 days of casual leave.' });
  assert.deepEqual(body.actions, []);
  assert.ok(body.executionTrace.some((event) => event.status === 'REJECTED' && event.summary === 'NEEDS_DETAILS'));
  assert.deepEqual(await balance('EMP-101'), { CL: 3, EL: 10 });
  assert.equal(await LeaveRequest.countDocuments({ employeeId: 'EMP-101' }), 0);
});

test('agent: a start date the model misread is not submitted, even on a second try', async () => {
  const { body } = await chat([calls(leaveCall({ startDate: inDays(11) })), calls(leaveCall()), says('Please confirm the date.')]);
  assert.deepEqual(body.actions, []);
  assert.match(modelCalls[1].contents.at(-1).parts[0].functionResponse.response.reason, /^NEEDS_DETAILS.*start date/);
  assert.deepEqual(await balance('EMP-101'), { CL: 3, EL: 10 });
  assert.equal(await LeaveRequest.countDocuments({ employeeId: 'EMP-101' }), 0);
});

test('agent: only the alternative that was offered can be accepted with a plain yes', async () => {
  const offered = await chat([calls(leaveCall({ days: 3 })), says('Shall I split it?')], asksFor(3));
  const { conversationId } = offered.body;
  const [casual, earned] = offered.body.actions[0].suggestedAlternative;
  const accept = (...parts) => chat([calls(...parts.map((part) => leaveCall(part))), says('Done.')], { message: 'Yes, go ahead', conversationId });

  const wrong = await accept({ ...casual, startDate: inDays(12) });
  assert.deepEqual(wrong.body.actions, []);
  // The offer stands only until the next reply, so it has to be made again.
  await chat([calls(leaveCall({ days: 3 })), says('Shall I split it?')], { ...asksFor(3), conversationId });
  const right = await accept(casual, earned);
  assert.deepEqual(right.body.actions.map((action) => action.success), [true, true]);
  assert.deepEqual(await balance('EMP-101'), { CL: 1, EL: 9 });
});

test('escalation: repeated calls in one request create one ticket', async () => {
  const context = { employeeId: 'EMP-101', traceId: newTrace() };
  const results = await Promise.all(['a', 'b', 'c'].map((topic) => escalateToHrPartner({ topic, summary: 's' }, context)));
  assert.equal(new Set(results.map((result) => result.ticketId)).size, 1);
  assert.equal(await HrEscalation.countDocuments({ traceId: context.traceId }), 1);
});

test('agent: a full exchange returns results to the model and is logged', async () => {
  await indexPolicies({ env, gemini });
  const { status, body } = await chat([
    calls({ id: 's', name: 'searchHrPolicies', args: { query: 'leave' } }, { id: 'b', name: 'getEmployeeLeaveBalance', args: { employeeId: 'EMP-101' } }),
    calls(leaveCall()),
    says('Approved [DOC-MADEUP].'),
  ]);
  assert.equal(status, 200);
  assert.equal(body.status, 'COMPLETED');
  assert.deepEqual(await balance('EMP-101'), { CL: 1, EL: 10 });
  assert.ok(!body.response.includes('DOC-MADEUP') && body.response.includes(body.actions[0].requestId));

  // The model's own turn goes back unmodified, followed by the matching tool results.
  const [, modelTurn, toolTurn] = modelCalls[1].contents;
  assert.equal(modelTurn.parts[0].thoughtSignature, 'sig');
  assert.deepEqual(toolTurn.parts.map((part) => part.functionResponse.id), ['s', 'b']);
  assert.deepEqual(toolTurn.parts[1].functionResponse.response.leaveBalance, { CL: 3, EL: 10 });

  const log = await WorkflowLog.findOne({ traceId: body.traceId }).lean();
  assert.deepEqual(log.toolsInvoked, ['searchHrPolicies', 'getEmployeeLeaveBalance', 'applyLeaveRequest']);
  assert.deepEqual([log.generationCalls, log.embeddingCalls, log.promptTokens], [3, 1, 30]);
});

test('agent: a refused request cannot be swapped for another, nor repeated', async () => {
  const { body } = await chat([calls(leaveCall({ days: 3 }), leaveCall({ days: 2 })), calls(leaveCall({ days: 3 })), says('Refused.')], asksFor(3));
  assert.equal(body.actions.length, 1);
  assert.equal(body.actions[0].suggestedAlternative.length, 2);
  assert.match(modelCalls[1].contents.at(-1).parts[1].functionResponse.response.reason, /^BLOCKED/);
  assert.deepEqual(await balance('EMP-101'), { CL: 3, EL: 10 });

  await chat([calls(leaveCall({ days: 1 }), leaveCall({ days: 1 })), calls(leaveCall({ days: 1 })), says('Done.')], asksFor(1));
  assert.equal((await balance('EMP-101')).CL, 2);
});

test('agent: the model cannot act for another employee', async () => {
  const { body } = await chat([calls(leaveCall({ employeeId: 'EMP-102', days: 1 })), says('No.')]);
  assert.match(modelCalls[1].contents.at(-1).parts[0].functionResponse.response.reason, /^FORBIDDEN/);
  assert.deepEqual(body.actions, []);
  assert.deepEqual(await balance('EMP-102'), { CL: 2, EL: 0 });
});

test('agent: stops after five model calls and says what was done', async () => {
  const { status, body } = await chat([calls(leaveCall({ days: 1 })), calls({ id: 'b', name: 'getEmployeeLeaveBalance', args: { employeeId: 'EMP-101' } })], asksFor(1));
  assert.equal(status, 200);
  assert.equal(modelCalls.length, 5);
  assert.equal(modelCalls[4].toolMode, 'NONE');
  assert.equal(body.status, 'INCOMPLETE');
  assert.ok(body.response.includes(body.actions[0].requestId));
  assert.equal((await WorkflowLog.findOne({ traceId: body.traceId }).lean()).errorCode, 'MAX_STEPS_REACHED');
});

test('agent: a model failure is an error, unless a request was already decided', async () => {
  const early = await chat([fails('AI_TIMEOUT')]);
  assert.deepEqual([early.status, early.body.error.code], [502, 'AI_TIMEOUT']);

  const late = await chat([calls(leaveCall({ days: 1 })), fails('AI_UNAVAILABLE')], asksFor(1));
  assert.equal(late.status, 200);
  assert.equal(late.body.status, 'INCOMPLETE');
  assert.match(late.body.response, /was approved/);
  assert.equal((await balance('EMP-101')).CL, 2);

  const refused = await chat([calls(leaveCall({ days: 3, startDate: inDays(20) })), fails('AI_TIMEOUT')], { message: `3 days of casual leave from ${inDays(20)}` });
  assert.equal(refused.body.status, 'INCOMPLETE');
  assert.match(refused.body.response, /was not approved. Casual Leave cannot exceed two .* 2 days of CL .* 1 day of EL/);
  assert.equal((await WorkflowLog.findOne({ traceId: refused.body.traceId }).lean()).errorCode, 'AI_TIMEOUT');
});

test('agent: retrying a hung model call never repeats a saved leave request', async () => {
  // The real Gemini service with a stand-in client: the call after the tool hangs once.
  const fastEnv = { ...env, AI_ATTEMPT_TIMEOUT_MS: 100 };
  const args = { employeeId: 'EMP-101', leaveType: 'CL', days: 1, startDate: inDays(30) };
  const reply = (parts) => ({ candidates: [{ content: { role: 'model', parts } }] });
  let providerCalls = 0;
  const client = {
    models: {
      generateContent: ({ config }) => {
        providerCalls += 1;
        if (providerCalls === 1) return Promise.resolve(reply([{ functionCall: { id: 'a', name: 'applyLeaveRequest', args } }]));
        if (providerCalls === 3) return Promise.resolve(reply([{ text: 'Approved.' }]));
        return new Promise((_, reject) => {
          const keepAlive = setTimeout(() => {}, 5000);
          config.abortSignal.onabort = () => {
            clearTimeout(keepAlive);
            reject(config.abortSignal.reason);
          };
        });
      },
    },
  };
  const assist = createHrCopilotAgent({ env: fastEnv, gemini: createGeminiService(fastEnv, client) });
  const { result, status, metrics } = await runWorkflow({ workflow: 'HR_COPILOT', traceId: newTrace() }, (run) =>
    assist(run, { employeeId: 'EMP-101', message: `One day of casual leave from ${args.startDate} please` }),
  );
  assert.deepEqual([status, providerCalls, metrics.generationCalls, result.actions.length], ['COMPLETED', 3, 2, 1]);
  assert.equal((await balance('EMP-101')).CL, 2);
  assert.equal(await LeaveRequest.countDocuments({ employeeId: 'EMP-101' }), 1);
});

test('agent: a failed policy search is reported to the model, not invented', async () => {
  await PolicyChunk.deleteMany({});
  const { body } = await chat([calls({ id: 's', name: 'searchHrPolicies', args: { query: 'leave' } }), says('Unavailable [DOC-LEAVE].')]);
  assert.match(modelCalls[1].contents.at(-1).parts[0].functionResponse.response.reason, /^POLICY_INDEX_MISSING/);
  assert.deepEqual(body.citations, []);
});

test('conversations: history is reused, private to its employee and bounded', async () => {
  const first = await chat([says('Hello.')], { message: 'First question' });
  const { conversationId } = first.body;
  await chat([says('Again.')], { message: 'Second question', conversationId });
  assert.deepEqual(modelCalls[0].contents.map((turn) => [turn.role, turn.parts[0].text]), [
    ['user', 'First question'], ['model', 'Hello.'], ['user', 'Second question'],
  ]);

  const other = await chat([says('x')], { employeeId: 'EMP-102', conversationId });
  assert.deepEqual([other.status, other.body.error.code, modelCalls.length], [404, 'CONVERSATION_NOT_FOUND', 0]);

  for (let i = 0; i < 4; i += 1) await chat([says('More.')], { message: `Question ${i}`, conversationId });
  assert.equal(modelCalls[0].contents.length, 9); // eight earlier messages and the new one
});

test('conversations: details of a sensitive matter are kept out of the history', async () => {
  const { body } = await chat([calls(escalateCall()), says('Saved.')], { message: 'My salary is wrong by 5000' });
  const ticket = await HrEscalation.findOne({ traceId: body.traceId }).lean();
  assert.equal(body.actions[0].ticketId, ticket.ticketId);
  const stored = JSON.stringify(await Conversation.findOne({ conversationId: body.conversationId }).lean());
  assert.ok(!stored.includes('5000') && stored.includes(ticket.ticketId));
});

test('requests for an unknown employee or with bad input never reach the model', async () => {
  const unknown = await chat([says('x')], { employeeId: 'EMP-999' });
  assert.deepEqual([unknown.status, unknown.body.error.code], [404, 'EMPLOYEE_NOT_FOUND']);
  const invalid = await chat([says('x')], { employeeId: 'DROP', message: '' });
  assert.deepEqual([invalid.status, invalid.body.error.code], [400, 'INVALID_REQUEST']);
  assert.equal(modelCalls.length, 0);
});
