// Whether the server is awake and accepts this browser. A free hosted server sleeps when
// idle and needs about a minute to start, so it is woken with harmless health checks
// before a real request is sent. Only those checks are ever repeated.
import { useSyncExternalStore } from 'react';

const CODE_KEY = 'peoplepulse.accessCode';
// The host stops an idle server after 15 minutes; this leaves a margin.
const RECHECK_AFTER_MS = 10 * 60 * 1000;
const START_LIMIT_MS = import.meta.env.DEV ? 20000 : 150000;
const ATTEMPT_LIMIT_MS = 30000;
const RETRY_DELAY_MS = 3000;
// A quick answer should not flash the starting message.
const SHOW_STARTING_AFTER_MS = 1500;

let state = { starting: false, accessDenied: false };
let lastContact = 0;
let waking = null;
const listeners = new Set();

function update(change) {
  if (Object.entries(change).every(([key, value]) => state[key] === value)) return;
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useConnection = () => useSyncExternalStore(subscribe, () => state);

export const recordContact = () => {
  lastContact = Date.now();
};
export const setAccessDenied = (accessDenied) => update({ accessDenied });

// Kept for this browser tab only.
export const getAccessCode = () => sessionStorage.getItem(CODE_KEY);
export const saveAccessCode = (code) => sessionStorage.setItem(CODE_KEY, code);

async function wake(baseUrl) {
  const deadline = Date.now() + START_LIMIT_MS;
  const showStarting = setTimeout(update, SHOW_STARTING_AFTER_MS, { starting: true });
  try {
    for (;;) {
      try {
        const limit = Math.max(1, Math.min(ATTEMPT_LIMIT_MS, deadline - Date.now()));
        const response = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(limit) });
        if (response.ok && (await response.json()).success) {
          recordContact();
          return true;
        }
      } catch {
        // Not up yet: refused, timed out, or answered by the host's own page.
      }
      if (Date.now() + RETRY_DELAY_MS >= deadline) return false;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  } finally {
    clearTimeout(showStarting);
    update({ starting: false });
  }
}

// Resolves to false if the server did not start in time. Simultaneous callers share one attempt.
export async function ensureAwake(baseUrl) {
  if (Date.now() - lastContact < RECHECK_AFTER_MS) return true;
  waking ??= wake(baseUrl).finally(() => {
    waking = null;
  });
  return waking;
}
