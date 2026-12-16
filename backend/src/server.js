const http = require('node:http');
const { once } = require('node:events');
const { loadEnv } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const { createGeminiService } = require('./services/geminiService');
const { createApp } = require('./app');
const logger = require('./utils/logger');

// Loopback only: the prototype has no real authentication.
const HOST = '127.0.0.1';

async function start() {
  const env = loadEnv();
  await connectDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB_NAME });
  logger.info('database_connected', { database: env.MONGODB_DB_NAME });

  const gemini = createGeminiService(env);
  const server = http.createServer(createApp({ env, gemini }));
  server.listen(env.PORT, HOST);
  await once(server, 'listening');
  logger.info('server_started', { url: `http://${HOST}:${env.PORT}` });

  // Not awaited: a provider outage should show up in readiness, not block startup.
  gemini.verifyConnection().then(
    (status) => logger.info('ai_provider_verified', status),
    () => {}, // already logged and recorded by the service
  );

  const shutDown = () => {
    server.close(() => disconnectDatabase().finally(() => process.exit(0)));
    server.closeIdleConnections();
  };
  process.once('SIGINT', shutDown);
  process.once('SIGTERM', shutDown);
}

start().catch((error) => {
  logger.error('startup_failed', { code: error.code, message: error.message });
  process.exitCode = 1;
  return disconnectDatabase();
});
