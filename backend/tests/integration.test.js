// Runs against the real MongoDB deployment, only in the dedicated test database.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const mongoose = require('mongoose');
const { loadEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { seedDatabase } = require('../src/data/seed');
const { EMPLOYEES, POLICY_DOCS } = require('../src/data/mockHrData');
const { createGeminiService } = require('../src/services/geminiService');
const { createApp } = require('../src/app');
const models = require('../src/models');
const { resetLeave } = require('../scripts/testDatabase');

const TEST_DB = 'peoplepulse_test';
const env = loadEnv();
const employeeIds = Object.keys(EMPLOYEES);
const documentIds = POLICY_DOCS.map((doc) => doc.id);
let server;
let baseUrl;

test.before(async () => {
  await connectDatabase({ uri: env.MONGODB_URI, dbName: TEST_DB });
  assert.equal(mongoose.connection.db.databaseName, TEST_DB);
  await models.Employee.deleteMany({ employeeId: { $in: employeeIds } });
  await models.PolicyDocument.deleteMany({ documentId: { $in: documentIds } });

  server = http.createServer(createApp({ env, gemini: createGeminiService(env) }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server?.close();
  server?.closeAllConnections();
  // These tests change the starter data, and the last one disconnects.
  await connectDatabase({ uri: env.MONGODB_URI, dbName: TEST_DB });
  await seedDatabase();
  await resetLeave();
  await disconnectDatabase();
});

test('all nine collections have a unique index', async () => {
  assert.equal(Object.keys(models).length, 9);
  for (const model of Object.values(models)) {
    const indexes = await model.collection.indexes();
    assert.ok(indexes.some((index) => index.unique), `${model.modelName} has no unique index`);
  }
});

test('first seed inserts the exact assignment data', async () => {
  assert.deepEqual(await seedDatabase(), {
    employees: { inserted: 2, unchanged: 0 },
    policies: { inserted: 3, updated: 0, unchanged: 0 },
  });
  for (const { id, ...expected } of Object.values(EMPLOYEES)) {
    const stored = await models.Employee.findOne({ employeeId: id }).lean();
    const { name, role, department, onProbation, leaveBalance } = stored;
    assert.deepEqual({ name, role, department, onProbation, leaveBalance }, expected);
    assert.ok(stored.createdAt instanceof Date);
  }
  for (const { id, title, content } of POLICY_DOCS) {
    const stored = await models.PolicyDocument.findOne({ documentId: id }).lean();
    assert.deepEqual([stored.title, stored.content], [title, content]);
  }
});

test('reseeding keeps changed balances and creates no duplicates', async () => {
  await models.Employee.updateOne({ employeeId: 'EMP-101' }, { $set: { 'leaveBalance.CL': 1 } });
  const before = await models.Employee.findOne({ employeeId: 'EMP-101' }).lean();
  assert.equal(before.leaveBalance.CL, 1);
  assert.deepEqual(await seedDatabase(), {
    employees: { inserted: 0, unchanged: 2 },
    policies: { inserted: 0, updated: 0, unchanged: 3 },
  });
  assert.deepEqual(await models.Employee.findOne({ employeeId: 'EMP-101' }).lean(), before);
  assert.equal(await models.Employee.countDocuments({ employeeId: { $in: employeeIds } }), 2);
  assert.equal(await models.PolicyDocument.countDocuments({ documentId: { $in: documentIds } }), 3);
});

test('reseeding restores a policy whose content has drifted', async () => {
  await models.PolicyDocument.updateOne({ documentId: 'DOC-LEAVE' }, { $set: { content: 'old', contentHash: 'old' } });
  assert.deepEqual((await seedDatabase()).policies, { inserted: 0, updated: 1, unchanged: 2 });
  const stored = await models.PolicyDocument.findOne({ documentId: 'DOC-LEAVE' }).lean();
  assert.equal(stored.content, POLICY_DOCS[0].content);
});

test('the database rejects a duplicate employee', async () => {
  const { id, ...profile } = EMPLOYEES['EMP-101'];
  await assert.rejects(models.Employee.create({ employeeId: id, ...profile }), { code: 11000 });
});

test('GET /api/health', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.data.status, 'ok');
  assert.equal(response.headers.get('x-trace-id'), body.traceId);
});

test('GET /api/health/readiness verifies MongoDB and Gemini without generating', async () => {
  const response = await fetch(`${baseUrl}/api/health/readiness`);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.data.database.state, 'available');
  assert.equal(body.data.ai.state, 'available');
  assert.equal(body.data.ai.verifiedBy, 'modelMetadata');
  const again = await (await fetch(`${baseUrl}/api/health/readiness`)).json();
  assert.equal(again.data.ai.checkedAt, body.data.ai.checkedAt);
});

test('GET /api/employees lists people, and only the detail view has balances', async () => {
  const get = async (path) => {
    const response = await fetch(`${baseUrl}/api/employees${path}`);
    return { status: response.status, body: await response.json() };
  };
  const list = await get('');
  assert.deepEqual(list.body.data.find((employee) => employee.employeeId === 'EMP-102'), {
    employeeId: 'EMP-102', name: 'Meera Nair', role: 'Product Analyst', department: 'Product',
  });
  const detail = await get('/EMP-102');
  assert.deepEqual(detail.body.data, {
    employeeId: 'EMP-102', name: 'Meera Nair', role: 'Product Analyst', department: 'Product',
    onProbation: true, leaveBalance: { CL: 2, EL: 0 },
  });
  const unknown = await get('/EMP-999');
  assert.deepEqual([unknown.status, unknown.body.error.code], [404, 'EMPLOYEE_NOT_FOUND']);
  assert.equal((await get('/nonsense')).status, 400);
});

test('errors use the standard safe format', async () => {
  const post = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  for (const [options, status, code] of [
    [{}, 404, 'NOT_FOUND'],
    [post('{broken'), 400, 'INVALID_JSON'],
    [post(JSON.stringify({ text: 'x'.repeat(200 * 1024) })), 413, 'PAYLOAD_TOO_LARGE'],
  ]) {
    const response = await fetch(`${baseUrl}/api/unknown`, options);
    const body = await response.json();
    assert.equal(response.status, status);
    assert.equal(body.success, false);
    assert.equal(body.error.code, code);
    assert.ok(body.traceId);
  }
});

test('CORS allows only the configured frontend', async () => {
  const allowedOrigin = async (origin) =>
    (await fetch(`${baseUrl}/api/health`, { headers: { Origin: origin } })).headers.get('access-control-allow-origin');
  assert.equal(await allowedOrigin(env.FRONTEND_URL), env.FRONTEND_URL);
  assert.equal(await allowedOrigin('http://evil.example'), null);
});

// Keep last: it closes the shared connection.
test('readiness returns 503 when the database is down', async () => {
  await disconnectDatabase();
  const response = await fetch(`${baseUrl}/api/health/readiness`);
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.data.database.state, 'unavailable');
});
