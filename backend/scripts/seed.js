const { loadEnv } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { seedDatabase } = require('../src/data/seed');
const logger = require('../src/utils/logger');

async function main() {
  const env = loadEnv();
  await connectDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB_NAME });
  logger.info('seed_completed', { database: env.MONGODB_DB_NAME, ...(await seedDatabase()) });
}

main()
  .catch((error) => {
    logger.error('seed_failed', { code: error.code, message: error.message });
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
