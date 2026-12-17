import { useCallback, useEffect, useState } from 'react';
import { KeyRound, LoaderCircle, RefreshCw } from 'lucide-react';
import { useElapsedSeconds } from '../../hooks/useElapsedSeconds.js';
import { listEmployees } from '../../services/api.js';
import { getAccessCode, saveAccessCode, setAccessDenied, useConnection } from '../../services/connection.js';
import Button from '../shared/Button.jsx';
import Notice from '../shared/Notice.jsx';

function Starting() {
  const seconds = useElapsedSeconds();
  return (
    <>
      <h1 className="text-[1.75rem]">Starting the server</h1>
      <p className="mt-2 text-muted">The server sleeps when nobody uses it. Starting usually takes about a minute, and this page opens by itself.</p>
      <p className="mt-6 flex items-center gap-3 font-semibold tabular-nums">
        <LoaderCircle aria-hidden="true" className="size-5 shrink-0 animate-spin text-accent" />
        {seconds} s so far
      </p>
    </>
  );
}

function CodeForm({ error, busy, onSubmit }) {
  const [code, setCode] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (code.trim() && !busy) onSubmit(code.trim());
      }}
    >
      <h1 className="text-[1.75rem]">Enter the access code</h1>
      <p className="mt-2 text-muted">This demonstration is open to invited people. The person who invited you has the code.</p>
      <label htmlFor="access-code" className="mt-6 block font-semibold">
        Access code
      </label>
      <input
        id="access-code"
        type="password"
        autoComplete="off"
        autoFocus
        value={code}
        onChange={(event) => setCode(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'access-code-error' : undefined}
        className="mt-1 w-full rounded-md border border-[#8f98ad] bg-white px-3 py-2.5 aria-invalid:border-bad"
      />
      {error && (
        <p id="access-code-error" role="alert" className="mt-1 text-sm text-bad">
          {error}
        </p>
      )}
      <Button type="submit" icon={KeyRound} disabled={busy || !code.trim()} className="mt-4">
        {busy ? 'Checking the code' : 'Open PeoplePulse'}
      </Button>
      <div className="mt-8">
        <Notice tone="warn" title="Synthetic data only">
          Never enter real resumes, names, contact details or salary information. Text you submit is processed by Google Gemini.
        </Notice>
      </div>
    </form>
  );
}

// Shown until the server is awake and has accepted this browser. A server without an
// access code, as in local development, opens at once.
export default function AccessGate({ onOpen }) {
  const { starting } = useConnection();
  const [check, setCheck] = useState({ state: 'checking' });

  const open = useCallback(async () => {
    try {
      await listEmployees();
    } catch (error) {
      if (error.code === 'ACCESS_DENIED') return setCheck({ state: 'code', error: getAccessCode() && 'That code is not correct.' });
      if (error.code === 'RATE_LIMITED') return setCheck({ state: 'code', error: error.message });
      if (!error.code) return setCheck({ state: 'failed', error });
      if (error.code === 'SERVER_NOT_STARTED') return setCheck({ state: 'failed', error });
      // Any other answer came from behind the access check. The workspaces explain it.
    }
    setAccessDenied(false);
    return onOpen();
  }, [onOpen]);

  useEffect(() => {
    open();
  }, [open]);

  function submit(code) {
    // Browsers cannot send other characters in a header, and no valid code has them.
    if (/[^\x21-\x7e]/.test(code)) return setCheck({ state: 'code', error: 'That code is not correct.' });
    saveAccessCode(code);
    setCheck({ state: 'code', busy: true });
    return open();
  }

  return (
    <div className="mx-auto max-w-lg py-6 sm:py-12" aria-live="polite">
      {starting && <Starting />}
      {!starting && check.state === 'checking' && <p className="text-muted">Connecting to the server</p>}
      {!starting && check.state === 'code' && <CodeForm error={check.error} busy={check.busy} onSubmit={submit} />}
      {!starting && check.state === 'failed' && (
        <Notice
          role="alert"
          tone="bad"
          title="The server is not responding"
          actions={
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() => {
                setCheck({ state: 'checking' });
                open();
              }}
            >
              Try again
            </Button>
          }
        >
          {import.meta.env.DEV ? 'Check that the API is running and connected to the database.' : 'It may still be starting. Wait a minute and try again.'}
        </Notice>
      )}
    </div>
  );
}
