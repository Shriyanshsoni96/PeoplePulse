// What a hosted copy requires before it may start. No network and no database.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseEnv } = require('../src/config/env');
const { companyDayStart } = require('../src/utils/dates');
const { initDemo, clearActivity } = require('../scripts/demoDatabase');

const local = {
  FRONTEND_URL: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost/x',
  MONGODB_DB_NAME: 'peoplepulse',
  AI_PROVIDER: 'gemini',
  GEMINI_API_KEY: 'unit-test-key',
  GEMINI_MODEL: 'base-model',
  GEMINI_EMBEDDING_MODEL: 'embedding-model',
  GEMINI_EMBEDDING_DIMENSIONS: '768',
  MAX_AGENT_STEPS: '5',
};
const hosted = {
  ...local,
  NODE_ENV: 'production',
  FRONTEND_URL: 'https://demo.example/',
  MONGODB_DB_NAME: 'peoplepulse_demo',
  DEMO_ACCESS_CODE: 'unit-test-access-code',
};

test('env: local development needs no hosting settings', () => {
  const env = parseEnv(local);
  assert.deepEqual([env.HOST, env.HOSTED, env.DEMO_ACCESS_CODE, env.AI_DAILY_LIMIT], ['127.0.0.1', false, undefined, undefined]);
});

test('env: a complete hosted configuration is accepted', () => {
  const env = parseEnv(hosted);
  assert.deepEqual([env.HOST, env.HOSTED, env.AI_DAILY_LIMIT], ['0.0.0.0', true, 50]);
  assert.equal(env.FRONTEND_URL, 'https://demo.example', 'a trailing slash would break the CORS comparison');
  assert.equal(parseEnv({ ...hosted, AI_DAILY_LIMIT: '20' }).AI_DAILY_LIMIT, 20);
});

test('env: a hosted copy refuses every unsafe setting without revealing values', () => {
  for (const [change, name] of [
    [{ DEMO_ACCESS_CODE: '' }, 'DEMO_ACCESS_CODE'],
    [{ DEMO_ACCESS_CODE: 'too-short' }, 'DEMO_ACCESS_CODE'],
    [{ MONGODB_DB_NAME: 'peoplepulse' }, 'MONGODB_DB_NAME'],
    [{ MONGODB_DB_NAME: 'peoplepulse_test' }, 'MONGODB_DB_NAME'],
    [{ FRONTEND_URL: 'http://demo.example' }, 'FRONTEND_URL'],
    [{ FRONTEND_URL: 'https://localhost:5173' }, 'FRONTEND_URL'],
    [{ AI_DAILY_LIMIT: '0' }, 'AI_DAILY_LIMIT'],
    // Reachable from other machines, but not declared as production.
    [{ NODE_ENV: 'development', HOST: '0.0.0.0' }, 'NODE_ENV'],
  ]) {
    assert.throws(
      () => parseEnv({ ...hosted, ...change }),
      (error) => {
        assert.match(error.message, new RegExp(name));
        assert.doesNotMatch(error.message, /too-short|unit-test|demo\.example/);
        return true;
      },
      JSON.stringify(change),
    );
  }
});

test('server: production startup stops before connecting when protection is missing', () => {
  const run = (change) =>
    spawnSync(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ...hosted, ...change },
      encoding: 'utf8',
      timeout: 20000,
    });
  for (const [change, name] of [
    [{ DEMO_ACCESS_CODE: ' ' }, 'DEMO_ACCESS_CODE'],
    [{ MONGODB_DB_NAME: 'peoplepulse' }, 'MONGODB_DB_NAME'],
  ]) {
    const { status, stdout, stderr } = run(change);
    const output = stdout + stderr;
    assert.equal(status, 1, output);
    assert.match(output, /startup_failed/);
    assert.match(output, new RegExp(name));
    assert.doesNotMatch(output, /database_connected|server_started/);
  }
});

test('demo scripts refuse to run without the demonstration database', async () => {
  await assert.rejects(initDemo({}), /Refusing to run outside peoplepulse_demo/);
  await assert.rejects(clearActivity(), /Refusing to run outside peoplepulse_demo/);
});

test('dates: the daily limit restarts at midnight in India', () => {
  assert.equal(companyDayStart('2026-12-17').toISOString(), '2026-12-16T18:30:00.000Z');
});
