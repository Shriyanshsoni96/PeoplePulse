const { AppError } = require('../utils/errors');

function safeHeaders(req, res, next) {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  next();
}

// CORS alone only hides the response from other sites; this stops the request itself.
// Requests without an Origin do not come from another site's page.
const allowOrigin = (allowed) => (req, res, next) => {
  const origin = req.get('Origin');
  if (origin && origin !== allowed) throw new AppError(403, 'ORIGIN_NOT_ALLOWED', 'This site may not use the API.');
  next();
};

module.exports = { safeHeaders, allowOrigin };
