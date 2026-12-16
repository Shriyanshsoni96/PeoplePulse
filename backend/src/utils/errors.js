// An error whose code and message are safe to return to API clients.
class AppError extends Error {
  constructor(status, code, message, { cause, usage } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    // Provider usage is kept on failures too, so telemetry never under-reports it.
    if (usage) this.usage = usage;
  }
}

module.exports = { AppError };
