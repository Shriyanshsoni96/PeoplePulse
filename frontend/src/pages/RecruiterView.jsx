import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import Button from '../components/shared/Button.jsx';
import Notice from '../components/shared/Notice.jsx';
import PendingNotice from '../components/shared/PendingNotice.jsx';
import ScreeningForm, { EMPTY_FORM } from '../components/recruiter/ScreeningForm.jsx';
import ScreeningResult from '../components/recruiter/ScreeningResult.jsx';
import { screenCandidate } from '../services/api.js';

export default function RecruiterView() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [run, setRun] = useState({ state: 'idle' });
  const inFlight = useRef(false);
  const outputRef = useRef(null);

  useEffect(() => {
    if (run.state === 'idle') return;
    outputRef.current.focus({ preventScroll: true });
    outputRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [run.state]);

  async function submit() {
    if (inFlight.current) return;
    inFlight.current = true;
    setRun({ state: 'pending' });
    try {
      setRun({ state: 'done', result: await screenCandidate(form) });
    } catch (error) {
      setRun({ state: 'failed', error });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <>
      <h1 className="text-[1.75rem]">Screen a candidate</h1>
      <p className="mt-1 mb-6 max-w-prose text-muted">
        Compare a resume with a job description. Skills count only when the resume shows how they were used. Use made-up candidates only.
      </p>
      <ScreeningForm
        form={form}
        onChange={setForm}
        onSubmit={submit}
        onReset={() => {
          setForm(EMPTY_FORM);
          setRun({ state: 'idle' });
        }}
        pending={run.state === 'pending'}
      />

      <section ref={outputRef} tabIndex={-1} aria-label="Screening result" className="mt-8 scroll-mt-4 outline-none">
        {run.state === 'idle' && (
          <p className="border-t border-line pt-6 text-muted">
            The score, the evidence behind it and three interview questions will appear here.
          </p>
        )}
        {run.state === 'pending' && (
          <div className="rounded-lg border border-line bg-white p-5 sm:p-8">
            <PendingNotice>Gemini is evaluating the resume</PendingNotice>
          </div>
        )}
        {run.state === 'failed' && (
          <Notice
            role="alert"
            tone={run.error.outcomeKnown ? 'bad' : 'warn'}
            title={run.error.outcomeKnown ? 'The candidate was not screened' : 'No result arrived'}
            actions={
              <Button variant="secondary" icon={RefreshCw} onClick={submit}>
                Screen again
              </Button>
            }
          >
            {run.error.message}{' '}
            {run.error.outcomeKnown
              ? 'No invitation was saved. Your text is still in the form.'
              : 'If the server had already received the request, the screening may be saved, and screening again would save a second one.'}
          </Notice>
        )}
        {run.state === 'done' && <ScreeningResult result={run.result} />}
      </section>
    </>
  );
}
