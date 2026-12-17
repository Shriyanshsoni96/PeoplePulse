import { ensureAwake, getAccessCode, recordContact, setAccessDenied } from './connection.js';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api').replace(/\/+$/, '');

const READ_TIMEOUT_MS = 15000;
// The server stops AI work after 30 seconds and then saves its records.
const WORKFLOW_TIMEOUT_MS = 45000;

const MESSAGES = {
  AI_TIMEOUT: 'Gemini took too long to respond.',
  AI_UNAVAILABLE: 'Gemini is overloaded at the moment.',
  AI_RATE_LIMITED: 'The Gemini usage limit has been reached. Wait a minute before trying again.',
  AI_AUTH_FAILED: 'Gemini rejected the server’s credentials. The server configuration needs attention.',
  AI_MODEL_UNAVAILABLE: 'The configured Gemini model is not available. The server configuration needs attention.',
  AI_INVALID_OUTPUT: 'Gemini returned an answer that could not be used.',
  DATABASE_UNAVAILABLE: 'The database cannot be reached.',
  DATABASE_ERROR: 'The result could not be saved to the database.',
  PAYLOAD_TOO_LARGE: 'The text is too long to send.',
};

export class ApiError extends Error {
  // `outcomeKnown` is false when no answer arrived, so the server may still have acted.
  constructor(message, { code = null, traceId = null, data = null, outcomeKnown = true } = {}) {
    super(message);
    this.name = 'ApiError';
    Object.assign(this, { code, traceId, data, outcomeKnown });
  }
}

// Sent once and never repeated, because a request that failed may still have been carried out.
async function request(path, { body, timeoutMs = READ_TIMEOUT_MS } = {}) {
  if (!(await ensureAwake(BASE_URL))) {
    throw new ApiError('The PeoplePulse server did not respond, so the request was not sent.', { code: 'SERVER_NOT_STARTED' });
  }
  const accessCode = getAccessCode();
  let response;
  let payload;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(accessCode && { 'X-Demo-Access-Code': accessCode }),
      },
      ...(body && { method: 'POST', body: JSON.stringify(body) }),
    });
    payload = await response.json();
    recordContact();
  } catch (error) {
    const message =
      error.name === 'TimeoutError' ? 'The server did not answer in time.' : 'The connection to the PeoplePulse server failed.';
    throw new ApiError(message, { outcomeKnown: false });
  }
  if (!response.ok || !payload.success) {
    const { code, message } = payload.error ?? {};
    if (code === 'ACCESS_DENIED') setAccessDenied(true);
    throw new ApiError(MESSAGES[code] ?? message ?? 'The server returned an unexpected response.', {
      code,
      traceId: payload.traceId,
      data: payload.data,
    });
  }
  return payload;
}

export const getReadiness = () => request('/health/readiness');
export const listEmployees = async () => (await request('/employees')).data;
export const getEmployee = async (id) => (await request(`/employees/${encodeURIComponent(id)}`)).data;
export const screenCandidate = (body) => request('/screen-candidate', { body, timeoutMs: WORKFLOW_TIMEOUT_MS });
export const askCopilot = (body) => request('/hr-copilot', { body, timeoutMs: WORKFLOW_TIMEOUT_MS });
