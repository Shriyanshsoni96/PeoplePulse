const express = require('express');
const cors = require('cors');
const { trace } = require('./middleware/trace');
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
  app.use(trace);
  app.use(cors({ origin: [env.FRONTEND_URL], exposedHeaders: ['X-Trace-Id'] }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes(createHealthController(createReadinessService(gemini))));
  app.use('/api/employees', employeeRoutes);
  app.use('/api', screeningRoutes(createScreeningController(createScreeningAgent({ env, gemini }))));
  app.use('/api', hrCopilotRoutes(createHrCopilotController(createHrCopilotAgent({ env, gemini }))));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
