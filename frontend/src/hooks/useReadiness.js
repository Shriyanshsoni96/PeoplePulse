import { useEffect, useState } from 'react';
import { getReadiness } from '../services/api.js';

const POLL_MS = 60000;

// Returns 'checking', 'ready', 'database-down', 'ai-down' or 'offline'.
export function useReadiness() {
  const [state, setState] = useState('checking');
  useEffect(() => {
    let active = true;
    async function check() {
      // A tab nobody is looking at should not keep a free hosted server awake.
      if (document.hidden) return;
      let next = 'ready';
      try {
        await getReadiness();
      } catch (error) {
        if (!error.data) next = 'offline';
        else next = error.data.database.state === 'available' ? 'ai-down' : 'database-down';
      }
      if (active) setState(next);
    }
    check();
    const timer = setInterval(check, POLL_MS);
    window.addEventListener('focus', check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, []);
  return state;
}
