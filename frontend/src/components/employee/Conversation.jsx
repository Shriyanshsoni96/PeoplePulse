import { useEffect, useRef } from 'react';
import { RefreshCw, SendHorizontal, SquarePen } from 'lucide-react';
import { SUGGESTED_PROMPTS } from '../../data/copilotPrompts.js';
import Button from '../shared/Button.jsx';
import Notice from '../shared/Notice.jsx';
import PendingNotice from '../shared/PendingNotice.jsx';
import Reply from './Reply.jsx';

const MAX_MESSAGE = 2000;

function Failure({ error, onRetry, onReload }) {
  if (error.outcomeKnown) {
    return (
      <Notice
        role="alert"
        tone="bad"
        title="The copilot could not answer"
        actions={
          onRetry && (
            <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
              Send again
            </Button>
          )
        }
      >
        {error.message} No leave request or ticket was recorded.
      </Notice>
    );
  }
  return (
    <Notice
      role="alert"
      tone="warn"
      title="No reply arrived"
      actions={
        <Button variant="secondary" icon={RefreshCw} onClick={onReload}>
          Check leave balance
        </Button>
      }
    >
      {error.message} A leave request or ticket in this message may still have been saved, so check before sending it again.
    </Notice>
  );
}

export default function Conversation({ employeeName, thread, draft, onDraftChange, onSend, onRetry, onReset, onReload, pending, composerRef }) {
  const { messages } = thread;
  const logRef = useRef(null);
  const count = messages.length;

  useEffect(() => {
    if (!count) return;
    // Start at the top of the newest item, so a long reply is read from its beginning.
    logRef.current.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [count, pending]);

  const canSend = draft.trim().length > 0 && draft.length <= MAX_MESSAGE && !pending;
  function submit(event) {
    event.preventDefault();
    if (canSend) onSend(draft.trim());
  }

  return (
    <section aria-label={`Conversation as ${employeeName}`} className="flex min-h-[32rem] flex-col lg:h-full lg:min-h-0">
      <div className="flex items-center justify-between gap-4 pb-3">
        <h2 className="text-xl">Conversation</h2>
        <Button variant="quiet" icon={SquarePen} disabled={pending || !count} onClick={onReset}>
          New conversation
        </Button>
      </div>

      <div ref={logRef} role="log" aria-label="Messages" tabIndex={0} className="relative flex-1 space-y-5 pb-5 lg:overflow-y-auto lg:pr-2">
        {!count && (
          <div className="border-t border-line pt-5">
            <p className="max-w-prose">
              Ask about company policy, check a balance, request leave or raise a concern with HR. Leave is submitted only when
              you give the type, the number of days and a start date.
            </p>
            <ul className="mt-4 space-y-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <li key={prompt}>
                  <Button variant="secondary" className="text-left" onClick={() => onDraftChange(prompt)}>
                    {prompt}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {messages.map((message, index) => {
          if (message.role === 'employee') {
            return (
              <div key={message.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-lg bg-navy px-4 py-2.5 break-words whitespace-pre-wrap text-white sm:max-w-[70%]">
                  <span className="sr-only">You: </span>
                  {message.text}
                </p>
              </div>
            );
          }
          const isLatest = index === count - 1 && !pending;
          return message.error ? (
            <Failure
              key={message.id}
              error={message.error}
              onRetry={isLatest ? () => onRetry(message) : undefined}
              onReload={onReload}
            />
          ) : (
            <Reply
              key={message.id}
              body={message.body}
              question={message.question}
              onAcceptAlternative={isLatest ? () => onDraftChange('Yes, please go ahead with that split.') : undefined}
            />
          );
        })}
        {pending && (
          <div className="rounded-lg border border-line bg-white p-4 sm:p-5">
            <PendingNotice>The copilot is working on your message</PendingNotice>
          </div>
        )}
      </div>

      <form onSubmit={submit} className="sticky bottom-0 border-t border-line bg-page pt-4 pb-2 lg:static">
        <label htmlFor="message" className="font-semibold">
          Message
        </label>
        <div className="mt-1.5 flex items-end gap-2">
          <textarea
            id="message"
            ref={composerRef}
            rows={2}
            value={draft}
            maxLength={MAX_MESSAGE}
            aria-describedby="message-hint"
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
            }}
            className="min-w-0 flex-1 resize-none rounded-md border border-[#8b94aa] bg-white px-3 py-2.5"
          />
          <Button type="submit" icon={SendHorizontal} disabled={!canSend}>
            Send
          </Button>
        </div>
        <p id="message-hint" className="mt-1 text-sm text-muted">
          Enter sends. Shift + Enter starts a new line.
        </p>
      </form>
    </section>
  );
}
