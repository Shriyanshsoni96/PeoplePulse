// Deterministic logic only: no network and no database.
// The stub clients below exercise our own retry and validation code. They never stand
// in for a Gemini result; real provider behaviour is covered by gemini.live.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { z } = require('zod');
const { parseEnv } = require('../src/config/env');
const { applyDnsFallback } = require('../src/config/dns');
const { withRetry } = require('../src/utils/retry');
const { redact } = require('../src/utils/logger');
const { validate } = require('../src/middleware/validate');
const { createGeminiService } = require('../src/services/geminiService');
const { createReadinessService } = require('../src/services/readinessService');
const models = require('../src/models');

const validEnv = {
  FRONTEND_URL: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost/x',
  MONGODB_DB_NAME: 'x',
  AI_PROVIDER: 'gemini',
  GEMINI_API_KEY: 'unit-test-key',
  GEMINI_MODEL: 'base-model',
  GEMINI_EMBEDDING_MODEL: 'embedding-model',
  GEMINI_EMBEDDING_DIMENSIONS: '768',
  MAX_AGENT_STEPS: '5',
};
const httpError = (status) => Object.assign(new Error(`status ${status}`), { status });
const serviceWith = (methods) => createGeminiService(parseEnv(validEnv), { models: methods });

test('env: applies defaults, and agent models fall back independently', () => {
  const env = parseEnv({ ...validEnv, GEMINI_ATS_MODEL: 'ats-model', GEMINI_HR_MODEL: '' });
  assert.equal(env.PORT, 5000);
  assert.deepEqual([env.AI_ATTEMPT_TIMEOUT_MS, env.AI_TIMEOUT_MS], [12000, 30000]);
  assert.equal(env.GEMINI_ATS_MODEL, 'ats-model');
  assert.equal(env.GEMINI_HR_MODEL, 'base-model');
});

test('env: names every bad variable without revealing values', () => {
  const bad = { ...validEnv, MONGODB_URI: 'super-secret-value', GEMINI_API_KEY: ' ', MAX_AGENT_STEPS: '9' };
  assert.throws(
    () => parseEnv(bad),
    (error) => {
      for (const name of ['MONGODB_URI', 'GEMINI_API_KEY', 'MAX_AGENT_STEPS']) assert.match(error.message, new RegExp(name));
      assert.doesNotMatch(error.message, /super-secret-value/);
      return true;
    },
  );
});

test('dns: falls back only for srv URIs with loopback-only resolvers', () => {
  const run = (uri, servers) => {
    let applied = null;
    const resolver = { getServers: () => servers, setServers: (value) => { applied = value; } };
    const result = applyDnsFallback(uri, resolver);
    assert.equal(result, applied !== null);
    return result;
  };
  assert.equal(run('mongodb+srv://h', ['127.0.0.1']), true);
  assert.equal(run('mongodb+srv://h', ['::1']), true);
  assert.equal(run('mongodb+srv://h', ['127.0.0.1', '192.168.1.1']), false);
  assert.equal(run('mongodb://h', ['127.0.0.1']), false);
});

test('logger: redacts connection strings', () => {
  assert.doesNotMatch(redact('failed mongodb+srv://user:pass@host/db now'), /user|pass|host/);
});

test('retry: recovers from transient failures', async () => {
  let calls = 0;
  const flaky = async () => {
    calls += 1;
    if (calls < 3) throw httpError(503);
    return 'ok';
  };
  const result = await withRetry(flaky, { deadline: Date.now() + 5000, baseDelayMs: 5, isTransient: (e) => e.status === 503 });
  assert.deepEqual([result, calls], ['ok', 3]);
});

test('retry: stops at the retry limit and never retries permanent errors', async () => {
  for (const [status, expectedCalls] of [[503, 4], [400, 1]]) {
    let calls = 0;
    const failing = async () => {
      calls += 1;
      throw httpError(status);
    };
    await assert.rejects(withRetry(failing, { deadline: Date.now() + 5000, baseDelayMs: 1, isTransient: (e) => e.status === 503 }));
    assert.equal(calls, expectedCalls);
  }
});

test('retry: never exceeds the deadline, even when an attempt hangs', async () => {
  const startedAt = Date.now();
  const failing = async () => { throw httpError(503); };
  await assert.rejects(withRetry(failing, { deadline: startedAt + 200, baseDelayMs: 150, isTransient: () => true }));

  let keepAlive;
  const hanging = (signal) =>
    new Promise((_, reject) => {
      keepAlive = setTimeout(() => {}, 5000);
      signal.onabort = () => reject(signal.reason);
    });
  await assert.rejects(withRetry(hanging, { deadline: Date.now() + 100, isTransient: () => false }), { name: 'TimeoutError' });
  clearTimeout(keepAlive);
  assert.ok(Date.now() - startedAt < 1000);
});

test('retry: a hung attempt is abandoned and retried within the deadline', async () => {
  const hang = (signal) =>
    new Promise((_, reject) => {
      const keepAlive = setTimeout(() => {}, 5000);
      signal.onabort = () => {
        clearTimeout(keepAlive);
        reject(signal.reason);
      };
    });
  const options = { attemptTimeoutMs: 60, baseDelayMs: 10, isTransient: () => false };

  let calls = 0;
  const hangsOnce = (signal) => {
    calls += 1;
    return calls === 1 ? hang(signal) : Promise.resolve('ok');
  };
  const retries = [];
  const result = await withRetry(hangsOnce, { ...options, deadline: Date.now() + 2000, onRetry: (retry) => retries.push(retry.timedOut) });
  assert.deepEqual([result, calls, retries], ['ok', 2, [true]]);

  const startedAt = Date.now();
  await assert.rejects(withRetry(hang, { ...options, deadline: startedAt + 150 }), { name: 'TimeoutError' });
  assert.ok(Date.now() - startedAt < 400, 'the overall deadline must still hold');
});

test('gemini: rejects output that breaks the schema, keeping reported usage', async () => {
  const gemini = serviceWith({
    generateContent: async () => ({
      candidates: [{ content: { parts: [{ text: '{"score":"high"}' }] } }],
      usageMetadata: { promptTokenCount: 7 },
    }),
  });
  await assert.rejects(
    gemini.generateStructuredOutput({ contents: 'x', schema: z.object({ score: z.number() }) }),
    (error) => {
      assert.equal(error.code, 'AI_INVALID_OUTPUT');
      assert.equal(error.usage.promptTokens, 7);
      assert.equal(error.usage.completionTokens, null);
      return true;
    },
  );
});

test('gemini: rejects embeddings with the wrong dimensions', async () => {
  const gemini = serviceWith({ embedContent: async () => ({ embeddings: [{ values: [0.1, 0.2] }] }) });
  await assert.rejects(gemini.generateEmbedding('x'), { code: 'AI_INVALID_EMBEDDING' });
});

test('gemini: auth failure is not retried and marks the provider unavailable', async () => {
  let calls = 0;
  const gemini = serviceWith({
    get: async () => {
      calls += 1;
      throw httpError(403);
    },
  });
  await assert.rejects(gemini.verifyConnection(), { code: 'AI_AUTH_FAILED', status: 502 });
  assert.equal(calls, 2); // two distinct models, one attempt each
  assert.equal(gemini.getStatus().state, 'unavailable');
});

test('readiness: repeated checks reuse the recorded provider status', async () => {
  let checks = 0;
  let status = { state: 'unverified', checkedAt: null };
  const checkReadiness = createReadinessService({
    getStatus: () => status,
    verifyConnection: async () => {
      checks += 1;
      status = { state: 'available', checkedAt: new Date().toISOString() };
    },
  });
  await Promise.all([checkReadiness(), checkReadiness()]);
  const result = await checkReadiness();
  assert.equal(checks, 1);
  assert.equal(result.ai.state, 'available');
  assert.equal(result.ready, false); // unit tests have no database connection
});

test('validate: reports every invalid field and passes parsed data on', () => {
  const middleware = validate({ body: z.object({ name: z.string(), days: z.number() }) });
  assert.throws(
    () => middleware({ body: {} }, {}, () => {}),
    (error) => error.status === 400 && /name/.test(error.message) && /days/.test(error.message),
  );
  const req = { body: { name: 'a', days: 1, extra: true } };
  middleware(req, {}, () => {});
  assert.deepEqual(req.valid.body, { name: 'a', days: 1 });
});

test('models: enforce the data contract', async () => {
  const invalidPaths = (doc) => doc.validate().then(() => [], (error) => Object.keys(error.errors).sort());

  const employee = { employeeId: 'E', name: 'n', role: 'r', department: 'd', onProbation: false };
  assert.deepEqual(await invalidPaths(new models.Employee({ ...employee, leaveBalance: { CL: 0, EL: 1 } })), []);
  assert.deepEqual(await invalidPaths(new models.Employee({ ...employee, leaveBalance: { CL: -1, EL: 1.5 } })), [
    'leaveBalance.CL',
    'leaveBalance.EL',
  ]);

  const screening = {
    screeningId: 's', traceId: 't', candidateEmail: 'a@b.co', roleTitle: 'r', matchScore: 80,
    reasoningStepByStep: 'x', interviewQuestions: ['1', '2', '3'], decision: 'SHORTLIST', model: 'm',
  };
  assert.deepEqual(await invalidPaths(new models.ScreeningResult(screening)), []);
  assert.deepEqual(
    await invalidPaths(new models.ScreeningResult({ ...screening, matchScore: 101, interviewQuestions: ['1'], decision: 'MAYBE' })),
    ['decision', 'interviewQuestions', 'matchScore'],
  );
});
