const { createHash, timingSafeEqual } = require('node:crypto');
const { AppError } = require('../utils/errors');

const ACCESS_HEADER = 'X-Demo-Access-Code';
const digest = (text) => createHash('sha256').update(text).digest();

// A shared code that keeps strangers out of a hosted demonstration. It is not a sign-in:
// it does not identify anyone. Without a configured code, as in local development, there
// is no check. Digests have equal length, so the comparison time reveals nothing.
function requireAccessCode(code) {
  if (!code) return (req, res, next) => next();
  const expected = digest(code);
  return (req, res, next) => {
    if (timingSafeEqual(digest(req.get(ACCESS_HEADER) ?? ''), expected)) return next();
    throw new AppError(401, 'ACCESS_DENIED', 'A valid access code is required.');
  };
}

module.exports = { ACCESS_HEADER, requireAccessCode };
