const { pingDatabase } = require('../config/database');

const RECHECK_AFTER_MS = { available: 5 * 60 * 1000, unavailable: 60 * 1000, unverified: 0 };

// Reports the last known provider status. It is refreshed only once stale, through a
// metadata lookup, so polling this endpoint never triggers paid generation.
function createReadinessService(gemini) {
  let refresh = null;

  async function providerStatus() {
    const current = gemini.getStatus();
    const age = current.checkedAt ? Date.now() - Date.parse(current.checkedAt) : Infinity;
    if (age < RECHECK_AFTER_MS[current.state]) return current;
    // Concurrent requests share one lookup. Failures are recorded in the status itself.
    refresh ??= gemini
      .verifyConnection()
      .catch(() => {})
      .finally(() => {
        refresh = null;
      });
    await refresh;
    return gemini.getStatus();
  }

  return async function checkReadiness() {
    const [databaseUp, ai] = await Promise.all([pingDatabase(), providerStatus()]);
    return {
      ready: databaseUp && ai.state === 'available',
      database: { state: databaseUp ? 'available' : 'unavailable', checkedAt: new Date().toISOString() },
      ai,
    };
  };
}

module.exports = { createReadinessService };
