const { Router } = require('express');
const { validate } = require('../middleware/validate');
const { HrCopilotRequest } = require('../schemas/hrCopilot');

module.exports = function hrCopilotRoutes(controller, limits) {
  const router = Router();
  router.post('/hr-copilot', validate({ body: HrCopilotRequest }), limits, controller.chat);
  return router;
};
