const { Router } = require('express');
const { validate } = require('../middleware/validate');
const { ScreenCandidateRequest } = require('../schemas/screening');

module.exports = function screeningRoutes(controller) {
  const router = Router();
  router.post('/screen-candidate', validate({ body: ScreenCandidateRequest }), controller.screen);
  return router;
};
