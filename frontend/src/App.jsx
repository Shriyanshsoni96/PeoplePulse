import { useEffect, useState } from 'react';
import { getReadiness } from './services/api.js';

// Phase 1 placeholder: proves the browser-to-API connection. The Recruiter and
// Employee views replace it in the frontend phase.
export default function App() {
  const [services, setServices] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    getReadiness()
      .then(({ data }) => active && setServices(data))
      .catch((cause) => {
        if (!active) return;
        setServices(cause.data ?? null);
        setError(cause.message);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-xl p-8 text-slate-900">
      <h1 className="text-2xl font-semibold">PeoplePulse</h1>
      {!services && !error && <p role="status">Checking services…</p>}
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {services && (
        <dl className="mt-4 grid grid-cols-2 gap-2">
          <dt>Database</dt>
          <dd>{services.database.state}</dd>
          <dt>AI provider</dt>
          <dd>{services.ai.state}</dd>
        </dl>
      )}
    </main>
  );
}
