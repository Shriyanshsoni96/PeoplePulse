const { Router } = require('express');
const { validate } = require('../middleware/validate');
const { ScreenCandidateRequest } = require('../schemas/screening');

module.exports = function screeningRoutes(controller, limits) {
  const router = Router();
  router.post('/screen-candidate', validate({ body: ScreenCandidateRequest }), limits, controller.screen);
  return router;
};
