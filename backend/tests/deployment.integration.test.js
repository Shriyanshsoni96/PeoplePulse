// The API as a hosted copy runs it, against the real test database. Gemini is never
// called: the stub fails every generation, which is enough to test who may reach it.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { loadEnv, parseEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { seedDatabase } = require('../src/data/seed');
const { createApp } = require('../src/app');
const { AppError } = require('../src/utils/errors');
const { companyDayStart } = require('../src/utils/dates');
const { WorkflowLog, Employee } = require('../src/models');
const { initDemo, clearActivity } = require('../scripts/demoDatabase');

const TEST_DB = 'peoplepulse_test';
const SITE = 'https://demo.example';
const CODE = 'integration-test-code';
const local = loadEnv();
const servers = [];
const traceIds = [];
let generations = 0;

const gemini = {
  getStatus: () => ({ state: 'available', checkedAt: new Date().toISOString(), verifiedBy: 'stub', models: ['private-detail'] }),
  generateStructuredOutput: async () => {
    generations += 1;
    throw new AppError(503, 'AI_UNAVAILABLE', 'Stub: no generation in this test.');
  },
};
const hostedEnv = (change) =>
  parseEnv({
    ...process.env,
    NODE_ENV: 'production',
    FRONTEND_URL: SITE,
    MONGODB_DB_NAME: 'peoplepulse_demo', // required by validation; the connection below is to the test database
    DEMO_ACCESS_CODE: CODE,
    AI_DAILY_LIMIT: '100000',
    ...change,
  });

// Each server has its own counters.
async function start(env = hostedEnv()) {
  const server = http.createServer(createApp({ env, gemini }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  servers.push(server);
  return async (path, { code = CODE, visitor, body, headers = {}, method } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method: method ?? (body ? 'POST' : 'GET'),
      headers: {
        ...(code && { 'X-Demo-Access-Code': code }),
        ...(visitor && { 'X-Forwarded-For': visitor }),
        ...(body && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    const json = text ? JSON.parse(text) : null;
    if (json?.traceId) traceIds.push(json.traceId);
    return { status: response.status, code: json?.error?.code, json, headers: response.headers };
  };
}
const candidate = { jobDescription: 'Node.js developer. '.repeat(10), resumeText: 'Built APIs in Node.js. '.repeat(10), candidateEmail: 'sam@example.com' };

test.before(async () => {
  await connectDatabase({ uri: local.MONGODB_URI, dbName: TEST_DB });
  await seedDatabase();
});

test.after(async () => {
  for (const server of servers) {
    server.close();
    server.closeAllConnections();
  }
  await WorkflowLog.deleteMany({ traceId: { $in: traceIds } });
  await disconnectDatabase();
});

test('every endpoint except health needs the access code', async () => {
  const call = await start();
  const endpoints = [
    ['/employees', {}],
    ['/employees/EMP-101', {}],
    ['/screen-candidate', { body: candidate }],
    ['/hr-copilot', { body: { employeeId: 'EMP-101', message: 'Apply for casual leave tomorrow' } }],
    ['/unknown', {}],
  ];
  for (const [path, options] of endpoints) {
    for (const code of [null, 'integration-test-codf']) {
      const { status, code: error } = await call(path, { ...options, code });
      assert.deepEqual([status, error], [401, 'ACCESS_DENIED'], `${path} with ${code}`);
    }
  }
  assert.equal(generations, 0);
  const list = await call('/employees');
  assert.equal(list.status, 200);
  assert.equal(list.json.data.length, 2);
  assert.equal((await call('/unknown')).status, 404);
});

test('health endpoints are open and reveal only states', async () => {
  const call = await start();
  const health = await call('/health', { code: null });
  assert.deepEqual([health.status, Object.keys(health.json.data)], [200, ['status', 'uptimeSeconds']]);
  const readiness = await call('/health/readiness', { code: null });
  assert.deepEqual(readiness.json.data, { ready: true, database: { state: 'available' }, ai: { state: 'available' } });
});

test('other sites are refused, and the hosted site may send the access code', async () => {
  const call = await start();
  for (const origin of ['https://evil.example', 'https://demo.example.evil.example', 'http://demo.example', 'http://localhost:5173', 'null']) {
    const { status, code, headers } = await call('/employees', { headers: { Origin: origin } });
    assert.deepEqual([status, code, headers.get('access-control-allow-origin')], [403, 'ORIGIN_NOT_ALLOWED', null], origin);
  }
  const preflight = (origin) =>
    call('/hr-copilot', {
      method: 'OPTIONS',
      code: null,
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-demo-access-code' },
    });
  assert.equal((await preflight('https://evil.example')).status, 403);
  const allowed = await preflight(SITE);
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('access-control-allow-origin'), SITE);
  assert.match(allowed.headers.get('access-control-allow-headers'), /x-demo-access-code/i);
});

test('forged forwarding headers do not escape the request limit', async () => {
  const call = await start();
  const statuses = [];
  for (let i = 0; i < 125; i += 1) {
    // The visitor forges the first two entries. The platform appends the real address,
    // then a Cloudflare and a private hop.
    const visitor = `198.51.100.${i}, 10.0.0.${i}, 203.0.113.5, 172.68.10.${i % 4}, 10.20.30.40`;
    statuses.push((await call('/employees/EMP-101', { visitor })).status);
  }
  assert.deepEqual([statuses.indexOf(429), statuses.at(-1)], [120, 429]);
  assert.equal((await call('/employees/EMP-101', { visitor: '203.0.113.6, 172.68.10.1, 10.20.30.40' })).status, 200, 'another visitor is unaffected');
  assert.equal((await call('/health', { visitor: '203.0.113.5', code: null })).status, 200, 'the platform health check is never limited');
});

test('guessing the access code is stopped, even with the right code afterwards', async () => {
  const call = await start();
  const visitor = '203.0.113.20, 172.68.10.1';
  for (let i = 0; i < 15; i += 1) assert.equal((await call('/employees', { visitor })).status, 200, 'correct codes are not counted');
  for (let i = 0; i < 10; i += 1) assert.equal((await call('/employees', { visitor, code: `wrong-code-number-${i}` })).status, 401);
  assert.deepEqual([(await call('/employees', { visitor })).code, (await call('/employees', { visitor: '203.0.113.21' })).status], ['RATE_LIMITED', 200]);
});

test('AI requests are limited per visitor and overall, and invalid ones are not counted', async () => {
  const call = await start();
  const ask = async (visitor, body = candidate) => (await call('/screen-candidate', { visitor, body })).code;
  generations = 0;
  for (let i = 0; i < 8; i += 1) assert.equal(await ask('203.0.113.30', { ...candidate, candidateEmail: 'x' }), 'INVALID_REQUEST');
  for (let i = 0; i < 6; i += 1) assert.equal(await ask('203.0.113.30'), 'AI_UNAVAILABLE');
  assert.equal(await ask('203.0.113.30'), 'RATE_LIMITED');
  for (let i = 0; i < 6; i += 1) assert.equal(await ask(`203.0.113.${40 + i}`), 'AI_UNAVAILABLE');
  assert.equal(await ask('203.0.113.50'), 'RATE_LIMITED');
  assert.equal(generations, 12, 'refused requests never reach Gemini');
});

test('the daily limit holds for simultaneous requests and after a restart', async () => {
  const used = await WorkflowLog.countDocuments({ createdAt: { $gte: companyDayStart() } });
  const env = hostedEnv({ AI_DAILY_LIMIT: String(used + 2) });
  const call = await start(env);
  const codes = await Promise.all([1, 2, 3, 4].map(async () => (await call('/screen-candidate', { body: candidate })).code));
  assert.deepEqual(codes.sort(), ['AI_UNAVAILABLE', 'AI_UNAVAILABLE', 'DAILY_LIMIT_REACHED', 'DAILY_LIMIT_REACHED']);
  const restarted = await start(env);
  assert.equal((await restarted('/screen-candidate', { body: candidate })).code, 'DAILY_LIMIT_REACHED');
  assert.equal((await restarted('/employees')).status, 200, 'only AI requests stop');
});

test('local development has no access code and no limits', async () => {
  const call = await start(local);
  const statuses = new Set();
  for (let i = 0; i < 130; i += 1) statuses.add((await call('/health', { code: null, visitor: '203.0.113.60' })).status);
  statuses.add((await call('/employees', { code: null, headers: { Origin: local.FRONTEND_URL } })).status);
  assert.deepEqual([...statuses], [200]);
});

test('demo scripts refuse every other database', async () => {
  const before = await Employee.find().lean();
  await assert.rejects(initDemo({}), /Refusing to run outside peoplepulse_demo/);
  await assert.rejects(clearActivity(), /Refusing to run outside peoplepulse_demo/);
  assert.deepEqual(await Employee.find().lean(), before);
});
