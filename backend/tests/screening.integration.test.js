// The screening endpoint against real MongoDB (peoplepulse_test only).
// A stand-in Gemini supplies fixed evaluations so that each branch can be reached on
// demand. Real model behaviour is measured by scripts/evaluateScreening.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { loadEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { createApp } = require('../src/app');
const { AppError } = require('../src/utils/errors');
const { draftInterviewInvite } = require('../src/tools/draftInterviewInvite');
const { ScreeningResult, InterviewInvite, WorkflowLog } = require('../src/models');
const { JOB_DESCRIPTION, QUALIFIED } = require('./fixtures/screening');

const env = loadEnv();
const connect = () => connectDatabase({ uri: env.MONGODB_URI, dbName: 'peoplepulse_test' });
const request = { jobDescription: JOB_DESCRIPTION, resumeText: QUALIFIED, candidateEmail: 'asha.verma@example.com' };
const usage = { promptTokens: 100, completionTokens: 20, thoughtTokens: null };
const evaluation = (overrides) => ({
  roleTitle: 'Full-Stack Developer', reasoningStepByStep: 'stand-in', matchedSkills: ['React'], missingMustHaves: [],
  matchScore: 80, interviewQuestions: ['Q1', 'Q2', 'Q3'], decision: 'SHORTLIST', ...overrides,
});
const traceIds = [];
let respond; // what the stand-in does with the next call
let calls;
let server;

async function screen(body, behaviour) {
  respond = behaviour;
  calls = [];
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/screen-candidate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  traceIds.push(json.traceId);
  return { status: response.status, body: json };
}
const returns = (overrides) => async () => ({ data: evaluation(overrides), usage });
const eventTypes = (body) => body.executionTrace.map((event) => event.type);

test.before(async () => {
  await connect();
  const gemini = {
    getStatus: () => ({ state: 'available', checkedAt: new Date().toISOString() }),
    generateStructuredOutput: (options) => {
      calls.push(options);
      return respond(calls.length);
    },
  };
  server = http.createServer(createApp({ env, gemini }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
});

test.after(async () => {
  const screenings = await ScreeningResult.find({ traceId: { $in: traceIds } }).lean();
  await InterviewInvite.deleteMany({ screeningId: { $in: screenings.map((doc) => doc.screeningId) } });
  await ScreeningResult.deleteMany({ traceId: { $in: traceIds } });
  await WorkflowLog.deleteMany({ traceId: { $in: traceIds } });
  server.close();
  server.closeAllConnections();
  await disconnectDatabase();
});

test('invalid requests are rejected before the model is called', async () => {
  const { status, body } = await screen({ jobDescription: ' ', candidateEmail: 'nope' }, returns());
  assert.equal(status, 400);
  assert.equal(body.error.code, 'INVALID_REQUEST');
  for (const field of ['jobDescription', 'resumeText', 'candidateEmail']) assert.match(body.error.message, new RegExp(field));
  assert.equal(calls.length, 0);
});

test('SHORTLIST saves a linked screening, invitation and workflow log', async () => {
  const { status, body } = await screen(request, returns());
  assert.equal(status, 200);
  assert.equal(body.decision, 'SHORTLIST');
  assert.deepEqual(body.invitation, { status: 'PENDING' });

  const screening = await ScreeningResult.findOne({ screeningId: body.screeningId }).lean();
  const invite = await InterviewInvite.findOne({ inviteId: body.inviteId }).lean();
  assert.equal(screening.inviteId, body.inviteId);
  assert.equal(invite.screeningId, body.screeningId);
  assert.equal(invite.status, 'PENDING');
  assert.equal(invite.candidateEmail, request.candidateEmail);
  assert.ok(!JSON.stringify(screening).includes('order-management'), 'the raw resume must not be stored');

  const log = await WorkflowLog.findOne({ traceId: body.traceId }).lean();
  assert.deepEqual([log.status, log.promptTokens, log.completionTokens], ['COMPLETED', 100, 20]);
  assert.deepEqual(log.toolsInvoked, ['draftInterviewInvite']);
  assert.deepEqual(log.executionTrace, body.executionTrace);
});

test('the model never receives the candidate identity', async () => {
  await screen(request, returns({ matchScore: 10, decision: 'REJECT' }));
  const sent = JSON.stringify(calls[0].contents) + calls[0].systemInstruction;
  for (const pii of [request.candidateEmail, 'Asha', 'Verma', '98765']) assert.ok(!sent.includes(pii));
});

test('HOLD and REJECT create no invitation', async () => {
  for (const [matchScore, decision] of [[74, 'HOLD'], [50, 'HOLD'], [49, 'REJECT']]) {
    const { body } = await screen(request, returns({ matchScore, decision }));
    assert.equal(body.decision, decision);
    assert.equal(body.inviteId, null);
    assert.deepEqual(body.invitation, { status: 'NOT_REQUIRED' });
    assert.equal(await InterviewInvite.countDocuments({ screeningId: body.screeningId }), 0);
    assert.ok(!eventTypes(body).includes('TOOL_EXECUTED'));
  }
});

test('a decision that contradicts the score is corrected, and the score is kept', async () => {
  const { body } = await screen(request, returns({ matchScore: 60, decision: 'SHORTLIST' }));
  assert.deepEqual([body.matchScore, body.decision, body.inviteId], [60, 'HOLD', null]);
  assert.ok(eventTypes(body).includes('DECISION_NORMALIZED'));
});

test('repeated and concurrent drafting yields one invitation', async () => {
  const { body } = await screen(request, returns({ matchScore: 60, decision: 'HOLD' }));
  await ScreeningResult.updateOne({ screeningId: body.screeningId }, { $set: { decision: 'SHORTLIST' } });
  const args = { candidateEmail: request.candidateEmail, roleTitle: 'Developer', suggestedQuestions: ['1', '2', '3'] };
  const context = { screeningId: body.screeningId, traceId: body.traceId };
  const outcomes = await Promise.all(Array.from({ length: 5 }, () => draftInterviewInvite(args, context)));
  outcomes.push(await draftInterviewInvite(args, context));
  assert.ok(outcomes.every((outcome) => outcome.success), JSON.stringify(outcomes));
  assert.equal(new Set(outcomes.map((outcome) => outcome.inviteId)).size, 1);
  assert.equal(await InterviewInvite.countDocuments({ screeningId: body.screeningId }), 1);
});

test('the invitation tool refuses bad arguments and candidates who are not shortlisted', async () => {
  const { body } = await screen(request, returns({ matchScore: 60, decision: 'HOLD' }));
  const args = { candidateEmail: request.candidateEmail, roleTitle: 'Developer', suggestedQuestions: ['1', '2', '3'] };
  const context = { screeningId: body.screeningId, traceId: body.traceId };
  assert.match((await draftInterviewInvite(args, context)).reason, /^NOT_ALLOWED/);
  assert.match((await draftInterviewInvite({ ...args, suggestedQuestions: [] }, context)).reason, /^INVALID_ARGUMENTS/);
  assert.match((await draftInterviewInvite(args, { ...context, traceId: 'other' })).reason, /^NOT_FOUND/);
});

test('invalid output gets one correction, and usage covers both calls', async () => {
  const invalid = () => new AppError(502, 'AI_INVALID_OUTPUT', 'bad', { usage });
  const { status, body } = await screen(request, async (call) => {
    if (call === 1) throw invalid();
    return returns()();
  });
  assert.equal(status, 200);
  assert.equal(body.metrics.promptTokens, 200);

  const failed = await screen(request, async () => { throw invalid(); });
  assert.equal(failed.status, 502);
  assert.equal(failed.body.error.code, 'AI_INVALID_OUTPUT');
  assert.equal(calls.length, 2);
  assert.equal(await ScreeningResult.countDocuments({ traceId: failed.body.traceId }), 0);
});

test('a Gemini failure is reported, logged and saves no screening', async () => {
  const { status, body } = await screen(request, async () => { throw new AppError(502, 'AI_UNAVAILABLE', 'down'); });
  assert.equal(status, 502);
  assert.equal(body.error.code, 'AI_UNAVAILABLE');
  assert.equal(await ScreeningResult.countDocuments({ traceId: body.traceId }), 0);
  const log = await WorkflowLog.findOne({ traceId: body.traceId }).lean();
  assert.deepEqual([log.status, log.errorCode, log.promptTokens], ['FAILED', 'AI_UNAVAILABLE', null]);
});

test('if the invitation cannot be saved, the screening survives and no id is returned', async (t) => {
  t.mock.method(InterviewInvite, 'create', async () => { throw new Error('simulated write failure'); });
  const { status, body } = await screen(request, returns());
  assert.equal(status, 200);
  assert.equal(body.inviteId, null);
  assert.equal(body.invitation.status, 'FAILED');
  const screening = await ScreeningResult.findOne({ screeningId: body.screeningId }).lean();
  assert.equal(screening.inviteId, null);
});

test('database outages are reported honestly, before and after the model call', async () => {
  const lostMidway = await screen(request, async () => {
    await disconnectDatabase();
    return returns()();
  });
  assert.deepEqual([lostMidway.status, lostMidway.body.error.code], [503, 'DATABASE_ERROR']);

  const alreadyDown = await screen(request, returns());
  assert.deepEqual([alreadyDown.status, alreadyDown.body.error.code], [503, 'DATABASE_UNAVAILABLE']);
  assert.equal(calls.length, 0);
  await connect();
});
