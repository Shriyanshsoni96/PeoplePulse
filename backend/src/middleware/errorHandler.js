const mongoose = require('mongoose');
const { AppError } = require('../utils/errors');
const logger = require('../utils/logger');

const { MongoNetworkError, MongoServerSelectionError, MongoNotConnectedError } = mongoose.mongo;
const isDatabaseOutage = (error) =>
  [MongoNetworkError, MongoServerSelectionError, MongoNotConnectedError].some((type) => error instanceof type) ||
  // Raised by Mongoose when bufferCommands is off and there is no connection.
  (error instanceof mongoose.Error && /bufferCommands/.test(error.message));

function toAppError(error) {
  if (error instanceof AppError) return error;
  if (error.type === 'entity.too.large') return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
  if (error.type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  if (isDatabaseOutage(error)) return new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is currently unavailable.');
  // Other client errors raised by Express itself, such as a malformed URL.
  if (error.status >= 400 && error.status < 500) {
    return new AppError(error.status, 'INVALID_REQUEST', 'The request could not be processed.');
  }
  return new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
}

function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found.'));
}

// Express recognises error handlers by their four parameters.
function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const safe = toAppError(error);
  if (safe.status >= 500) {
    logger.error('request_failed', { traceId: req.traceId, code: safe.code, stack: error.stack });
  }
  return res
    .status(safe.status)
    .json({ success: false, traceId: req.traceId, error: { code: safe.code, message: safe.message } });
}

module.exports = { notFound, errorHandler };
