// Runs `operation` with exponential backoff inside one overall deadline.
// A retry only happens if its delay still leaves time to run, so total duration
// cannot exceed the deadline. Use only for operations without side effects.
async function withRetry(operation, { deadline, isTransient, maxRetries = 3, baseDelayMs = 1000, onRetry }) {
  for (let attempt = 0; ; attempt += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) throw new DOMException('Deadline exceeded', 'TimeoutError');
    try {
      return await operation(AbortSignal.timeout(remainingMs));
    } catch (error) {
      const delayMs = baseDelayMs * 2 ** attempt;
      const outOfTime = Date.now() + delayMs >= deadline;
      if (attempt >= maxRetries || outOfTime || !isTransient(error)) throw error;
      onRetry?.({ attempt: attempt + 1, delayMs, error });
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

module.exports = { withRetry };
