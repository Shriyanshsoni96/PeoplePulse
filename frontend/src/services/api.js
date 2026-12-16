const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api';

// Returns the parsed body on success. Otherwise throws an Error carrying the API's
// error code, trace id and any partial data.
export async function apiRequest(path, options) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, options);
  } catch {
    throw new Error('The PeoplePulse server could not be reached.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) {
    const error = new Error(body?.error?.message ?? 'The server returned an unexpected response.');
    throw Object.assign(error, { code: body?.error?.code, traceId: body?.traceId, data: body?.data });
  }
  return body;
}

export const getReadiness = () => apiRequest('/health/readiness');
