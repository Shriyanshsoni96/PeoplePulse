const { pingDatabase } = require('../config/database');

const RECHECK_AFTER_MS = { available: 5 * 60 * 1000, unavailable: 60 * 1000, unverified: 0 };

// Reports the last known provider status. It is refreshed only once stale, through a
// metadata lookup, so polling this endpoint never triggers paid generation.
// Without `detailed`, only the state of each service is reported.
function createReadinessService(gemini, { detailed = true } = {}) {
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
    const ready = databaseUp && ai.state === 'available';
    const database = { state: databaseUp ? 'available' : 'unavailable' };
    if (!detailed) return { ready, database, ai: { state: ai.state } };
    return { ready, database: { ...database, checkedAt: new Date().toISOString() }, ai };
  };
}

module.exports = { createReadinessService };
