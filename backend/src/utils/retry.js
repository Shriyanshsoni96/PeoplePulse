// Runs `operation` with exponential backoff inside one overall deadline.
// A retry only happens if its delay still leaves time to run, so total duration
// cannot exceed the deadline. An attempt that outlives `attemptTimeoutMs` is abandoned
// and counts as transient. Use only for operations without side effects.
async function withRetry(
  operation,
  { deadline, attemptTimeoutMs = Infinity, isTransient, maxRetries = 3, baseDelayMs = 1000, onRetry },
) {
  for (let attempt = 0; ; attempt += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) throw new DOMException('Deadline exceeded', 'TimeoutError');
    const signal = AbortSignal.timeout(Math.min(remainingMs, attemptTimeoutMs));
    try {
      return await operation(signal);
    } catch (error) {
      const delayMs = baseDelayMs * 2 ** attempt;
      const outOfTime = Date.now() + delayMs >= deadline;
      const timedOut = signal.aborted;
      if (attempt >= maxRetries || outOfTime || !(timedOut || isTransient(error))) throw error;
      onRetry?.({ attempt: attempt + 1, delayMs, timedOut, error });
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

module.exports = { withRetry };
