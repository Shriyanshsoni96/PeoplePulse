const { loadEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { createGeminiService } = require('../src/services/geminiService');
const logger = require('../src/utils/logger');
const { TEST_DB, prepareTestDatabase } = require('./testDatabase');

async function main() {
  const env = loadEnv();
  await connectDatabase({ uri: env.MONGODB_URI, dbName: TEST_DB });
  const policies = await prepareTestDatabase({ env, gemini: createGeminiService(env) });
  logger.info('rehearsal_ready', { database: TEST_DB, policies });
}

main()
  .catch((error) => {
    logger.error('rehearsal_reset_failed', { code: error.code, message: error.message });
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
