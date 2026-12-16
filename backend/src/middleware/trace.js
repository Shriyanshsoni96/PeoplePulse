const { randomUUID } = require('node:crypto');
const logger = require('../utils/logger');

// The id is always generated here; client-supplied ids are not trusted.
function trace(req, res, next) {
  const startedAt = performance.now();
  const { method, path } = req;
  req.traceId = randomUUID();
  res.set('X-Trace-Id', req.traceId);
  res.on('finish', () =>
    logger.info('http_request', {
      traceId: req.traceId,
      method,
      path,
      status: res.statusCode,
      latencyMs: Math.round(performance.now() - startedAt),
    }),
  );
  next();
}

module.exports = { trace };
