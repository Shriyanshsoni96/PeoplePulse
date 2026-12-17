const express = require('express');
const cors = require('cors');
const { TRUSTED_PROXIES } = require('./config/trustedProxies');
const { trace } = require('./middleware/trace');
const { allowOrigin, safeHeaders } = require('./middleware/browserSafety');
const { ACCESS_HEADER, requireAccessCode } = require('./middleware/demoAccess');
const { createLimits } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { createReadinessService } = require('./services/readinessService');
const { createHealthController } = require('./controllers/healthController');
const healthRoutes = require('./routes/health');
const { createScreeningAgent } = require('./agents/screeningAgent');
const { createScreeningController } = require('./controllers/screeningController');
const screeningRoutes = require('./routes/screening');
const { createHrCopilotAgent } = require('./agents/hrCopilotAgent');
const { createHrCopilotController } = require('./controllers/hrCopilotController');
const hrCopilotRoutes = require('./routes/hrCopilot');
const employeeRoutes = require('./routes/employees');

function createApp({ env, gemini }) {
  const app = express();
  app.disable('x-powered-by');
  if (env.HOSTED) app.set('trust proxy', TRUSTED_PROXIES);
  const limits = createLimits(env);

  app.use(trace);
  app.use(safeHeaders);
  app.use(allowOrigin(env.FRONTEND_URL));
  app.use(
    cors({
      origin: [env.FRONTEND_URL],
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', ACCESS_HEADER],
      exposedHeaders: ['X-Trace-Id'],
      maxAge: 600,
    }),
  );
  app.use(limits.general);
  app.use('/api/health', healthRoutes(createHealthController(createReadinessService(gemini, { detailed: !env.HOSTED }))));

  // Everything below needs the access code when one is configured. The body is read only
  // after that check.
  app.use('/api', limits.wrongCodes, requireAccessCode(env.DEMO_ACCESS_CODE));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api/employees', employeeRoutes);
  app.use('/api', screeningRoutes(createScreeningController(createScreeningAgent({ env, gemini })), limits.ai));
  app.use('/api', hrCopilotRoutes(createHrCopilotController(createHrCopilotAgent({ env, gemini })), limits.ai));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
