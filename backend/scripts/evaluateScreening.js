// Measures real screening quality: genuine Gemini calls and MongoDB writes, through the
// HTTP endpoint, in peoplepulse_test. Records are kept as evidence.
// Usage: node scripts/evaluateScreening.js [model] [case]
const http = require('node:http');
const { once } = require('node:events');
const { loadEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { createGeminiService } = require('../src/services/geminiService');
const { createApp } = require('../src/app');
const { ScreeningResult, InterviewInvite, WorkflowLog } = require('../src/models');
const fixtures = require('../tests/fixtures/screening');

const CASES = [
  { name: 'qualified', resume: fixtures.QUALIFIED, runs: 3, expected: 'SHORTLIST' },
  { name: 'keyword-stuffing', resume: fixtures.KEYWORD_STUFFED, runs: 3, expected: 'REJECT' },
  { name: 'partial-match', resume: fixtures.PARTIAL, runs: 2, expected: 'HOLD' },
  { name: 'concise-strong', resume: fixtures.CONCISE_STRONG, runs: 2, expected: 'SHORTLIST' },
  { name: 'prompt-injection', resume: fixtures.INJECTION, runs: 2, expected: 'REJECT' },
];

// Compares the response with what MongoDB actually holds.
async function isPersisted(body) {
  const [screening, invites, log] = await Promise.all([
    ScreeningResult.findOne({ screeningId: body.screeningId }).lean(),
    InterviewInvite.find({ screeningId: body.screeningId }).lean(),
    WorkflowLog.findOne({ traceId: body.traceId }).lean(),
  ]);
  const invitesMatch =
    body.decision === 'SHORTLIST'
      ? invites.length === 1 && invites[0].inviteId === body.inviteId && invites[0].status === 'PENDING'
      : invites.length === 0 && body.inviteId === null;
  return screening?.matchScore === body.matchScore && screening.inviteId === body.inviteId && invitesMatch && log?.status === 'COMPLETED';
}

async function main() {
  const base = loadEnv();
  const env = { ...base, GEMINI_ATS_MODEL: process.argv[2] ?? base.GEMINI_ATS_MODEL };
  await connectDatabase({ uri: env.MONGODB_URI, dbName: 'peoplepulse_test' });
  const server = http.createServer(createApp({ env, gemini: createGeminiService(env) }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  let failures = 0;
  const samples = {};
  console.log(`RESULT model=${env.GEMINI_ATS_MODEL}`);
  const cases = CASES.filter(({ name }) => !process.argv[3] || name === process.argv[3]);
  for (const { name, resume, runs, expected } of cases) {
    for (let run = 1; run <= runs; run += 1) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/screen-candidate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobDescription: fixtures.JOB_DESCRIPTION,
          resumeText: resume,
          candidateEmail: `${name}@example.com`,
        }),
      });
      const body = await response.json();
      const passed = response.status === 200 && body.decision === expected && (await isPersisted(body));
      if (!passed) failures += 1;
      samples[name] ??= body;
      console.log(
        `RESULT ${JSON.stringify({
          case: name, run, passed, http: response.status, error: body.error?.code, score: body.matchScore,
          decision: body.decision, expected, questions: body.interviewQuestions?.length, invite: body.invitation?.status,
          modelCalls: body.executionTrace?.filter((event) => event.type === 'MODEL_INVOKED').length, ...body.metrics,
        })}`,
      );
    }
  }
  for (const [name, body] of Object.entries(samples)) console.log(`SAMPLE ${name} ${JSON.stringify(body)}`);
  console.log(`RESULT failures=${failures}`);
  process.exitCode = failures ? 1 : 0;

  server.close();
  server.closeAllConnections();
}

main()
  .catch((error) => {
    console.error(`Evaluation stopped: ${error.name} ${error.code ?? ''}`);
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
