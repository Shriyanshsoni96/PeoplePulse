const { loadEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { createGeminiService } = require('../src/services/geminiService');
const { indexPolicies } = require('../src/services/policyIndex');
const logger = require('../src/utils/logger');

async function main() {
  const env = loadEnv();
  await connectDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB_NAME });
  const result = await indexPolicies({ env, gemini: createGeminiService(env) });
  logger.info('policies_indexed', { database: env.MONGODB_DB_NAME, embeddingModel: env.GEMINI_EMBEDDING_MODEL, ...result });
}

main()
  .catch((error) => {
    logger.error('policy_indexing_failed', { code: error.code, message: error.message });
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
