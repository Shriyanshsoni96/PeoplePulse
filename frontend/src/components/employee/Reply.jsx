import { BookOpenText, ChevronDown } from 'lucide-react';
import Notice from '../shared/Notice.jsx';
import RunDetails from '../shared/RunDetails.jsx';
import Outcome from './Outcome.jsx';

function Citation({ citation }) {
  return (
    <li>
      <details className="group">
        <summary className="-mx-2 inline-flex min-h-9 items-center gap-2 rounded-md px-2 hover:bg-accent-soft">
          <BookOpenText aria-hidden="true" className="size-4 shrink-0 text-accent" />
          <span>
            <span className="font-medium">{citation.title}</span> <span className="text-sm text-muted">{citation.documentId}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <blockquote className="mt-1 mb-2 max-w-prose border-l-2 border-accent pl-3 text-muted">{citation.excerpt}</blockquote>
      </details>
    </li>
  );
}

export default function Reply({ body, question, onAcceptAlternative }) {
  const recorded = body.actions.some((action) => action.success);
  return (
    <div className="space-y-4 rounded-lg border border-line bg-white p-4 sm:p-5">
      {body.status === 'INCOMPLETE' && (
        <Notice tone="warn" title="The AI could not finish its reply">
          {recorded
            ? 'What is shown below is saved. Do not send the request again.'
            : 'The message below states what the server recorded.'}
        </Notice>
      )}
      <p className="max-w-prose whitespace-pre-line">{body.response.replaceAll('**', '')}</p>
      <Outcome body={body} question={question} onAcceptAlternative={onAcceptAlternative} />
      {body.citations.length > 0 && (
        <ul aria-label="Policies cited">
          {body.citations.map((citation) => (
            <Citation key={citation.documentId} citation={citation} />
          ))}
        </ul>
      )}
      <div className="border-t border-line pt-4">
        <RunDetails run={body} citations={body.citations} />
      </div>
    </div>
  );
}
