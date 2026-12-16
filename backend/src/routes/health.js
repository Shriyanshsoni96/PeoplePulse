const { Router } = require('express');

module.exports = function healthRoutes(controller) {
  const router = Router();
  router.get('/', controller.health);
  router.get('/readiness', controller.readiness);
  return router;
};
