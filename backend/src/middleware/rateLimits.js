const { rateLimit } = require('express-rate-limit');
const { WorkflowLog } = require('../models');
const { AppError } = require('../utils/errors');
const { companyDayStart } = require('../utils/dates');
const { ACCESS_HEADER } = require('./demoAccess');

const MINUTE_MS = 60 * 1000;
const pass = (req, res, next) => next();

// Counted in memory, per visitor address unless a keyGenerator says otherwise. A restart
// clears these counts; the daily limit below is the one that survives.
const limit = (max, windowMs, message, options) =>
  rateLimit({
    limit: max,
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError(429, 'RATE_LIMITED', message)),
    ...options,
  });

// Counts the workflows already logged today plus those still running, so it holds across
// restarts and simultaneous requests. If a visitor disconnects early, that request is missed
// until it is logged, up to 30 seconds later.
function dailyLimit(max) {
  let running = 0;
  return async (req, res, next) => {
    running += 1;
    const position = running;
    res.once('close', () => {
      running -= 1;
    });
    const used = await WorkflowLog.countDocuments({ createdAt: { $gte: companyDayStart() } });
    if (used + position > max) {
      throw new AppError(429, 'DAILY_LIMIT_REACHED', 'The daily limit for AI requests has been reached. It resets at midnight, India time.');
    }
    next();
  };
}

function createLimits(env) {
  const daily = env.AI_DAILY_LIMIT ? [dailyLimit(env.AI_DAILY_LIMIT)] : [];
  if (!env.HOSTED) return { general: pass, wrongCodes: pass, ai: [pass, ...daily] };
  const slowDown = 'Too many requests. Wait a minute before trying again.';
  return {
    // The hosting platform polls the health endpoint.
    general: limit(120, MINUTE_MS, slowDown, { skip: (req) => req.path === '/api/health' }),
    wrongCodes: limit(10, 15 * MINUTE_MS, 'Too many incorrect access codes. Wait 15 minutes before trying again.', {
      skip: (req) => !req.get(ACCESS_HEADER),
      skipSuccessfulRequests: true,
      requestWasSuccessful: (req, res) => res.statusCode !== 401,
    }),
    ai: [
      limit(6, MINUTE_MS, slowDown),
      limit(12, MINUTE_MS, 'The demonstration is busy. Wait a minute before trying again.', { keyGenerator: () => 'everyone' }),
      ...daily,
    ],
  };
}

module.exports = { createLimits };
