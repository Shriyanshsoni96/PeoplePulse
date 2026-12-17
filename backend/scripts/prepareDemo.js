// Prepares peoplepulse_demo, and with --reset also clears its activity. The restricted
// connection string comes from backend/.env.demo, which must never be committed. Other
// settings fall back to backend/.env.
const path = require('node:path');
const { parse } = require('dotenv');
const { readFileSync } = require('node:fs');
const logger = require('../src/utils/logger');

const DEMO_ENV = path.join(__dirname, '..', '.env.demo');

function loadDemoEnv() {
  let demo;
  try {
    demo = parse(readFileSync(DEMO_ENV));
  } catch {
    throw new Error('backend/.env.demo was not found. See "Deployment" in README.md');
  }
  // Without this check the normal connection string would be used instead.
  if (!demo.MONGODB_URI?.trim()) throw new Error('backend/.env.demo must set MONGODB_URI');
  const { DEMO_DB, parseEnv } = require('../src/config/env'); // also loads backend/.env
  const own = Object.fromEntries(Object.entries(demo).filter(([, value]) => value.trim()));
  return parseEnv({ ...process.env, ...own, MONGODB_DB_NAME: DEMO_DB, NODE_ENV: 'development', HOST: '' });
}

async function main() {
  const env = loadDemoEnv();
  const { connectDatabase } = require('../src/config/database');
  const { createGeminiService } = require('../src/services/geminiService');
  const { assertRestrictedUser, initDemo, clearActivity } = require('./demoDatabase');
  const reset = process.argv.includes('--reset');

  await connectDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB_NAME });
  await assertRestrictedUser();
  const policies = await initDemo({ env, gemini: createGeminiService(env) });
  if (reset) await clearActivity();
  logger.info('demo_ready', { database: env.MONGODB_DB_NAME, reset, policies });
}

main()
  .catch((error) => {
    logger.error('demo_preparation_failed', { code: error.code, message: error.message });
    process.exitCode = 1;
  })
  .finally(() => require('../src/config/database').disconnectDatabase());
