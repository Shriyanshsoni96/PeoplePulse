import { Check, Minus } from 'lucide-react';
import CopyableId from '../shared/CopyableId.jsx';
import Notice from '../shared/Notice.jsx';
import RunDetails from '../shared/RunDetails.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { explainReason } from '../../utils/format.js';
import ScoreScale from './ScoreScale.jsx';

const DECISIONS = {
  SHORTLIST: ['good', 'Shortlist'],
  HOLD: ['hold', 'Hold'],
  REJECT: ['bad', 'Reject'],
};

function Requirements({ title, items, empty, icon: Icon, ink }) {
  return (
    <div>
      <h3 className="text-base">{title}</h3>
      {items.length ? (
        <ul className="mt-2 space-y-1.5">
          {items.map((item) => (
            <li key={item} className="flex gap-2">
              <Icon aria-hidden="true" strokeWidth={2.5} className={`mt-1 size-4 shrink-0 ${ink}`} />
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">{empty}</p>
      )}
    </div>
  );
}

function Invitation({ result }) {
  const { invitation, inviteId } = result;
  if (invitation.status === 'PENDING') {
    return (
      <>
        <StatusBadge tone="waiting">Draft saved, pending</StatusBadge>
        <p className="mt-2">Nothing has been sent to the candidate.</p>
        <p className="mt-3 text-sm text-muted">Invitation ID</p>
        <CopyableId label="invitation ID" value={inviteId} />
      </>
    );
  }
  if (invitation.status === 'FAILED') {
    return (
      <Notice tone="bad" title="The invitation was not saved">
        {explainReason(invitation.reason)} The screening itself is saved.
      </Notice>
    );
  }
  return (
    <>
      <StatusBadge tone="neutral">No invitation</StatusBadge>
      <p className="mt-2">Drafts are created only for a score of 75 or more.</p>
    </>
  );
}

export default function ScreeningResult({ result }) {
  const [tone, label] = DECISIONS[result.decision];
  return (
    <article className="overflow-hidden rounded-lg border border-line bg-white">
      <div className="grid gap-x-12 gap-y-6 p-5 sm:p-8 lg:grid-cols-[18rem_1fr]">
        <div>
          <p className="text-muted">{result.roleTitle}</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-7xl leading-none font-bold">{result.matchScore}</span>
            <span className="text-muted">out of 100</span>
          </p>
          <p className="mt-4 flex flex-wrap items-center gap-2">
            <span className="font-medium">AI recommends</span>
            <StatusBadge tone={tone}>{label}</StatusBadge>
          </p>
        </div>
        <div>
          <ScoreScale score={result.matchScore} decision={result.decision} />
          <p className="mt-5 max-w-prose rounded-md bg-sunken px-4 py-3">
            <strong className="font-semibold">You make the hiring decision.</strong> This score is advice based on the resume
            text. Check the evidence before acting on it.
          </p>
        </div>
      </div>

      <div className="grid border-t border-line lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8 p-5 sm:p-8">
          <section>
            <h3 className="text-base">Assessment</h3>
            <p className="mt-2 max-w-prose">{result.reasoningStepByStep}</p>
          </section>
          <section>
            <h3 className="text-base">Interview questions</h3>
            <ol className="mt-2 max-w-prose list-decimal space-y-2.5 pl-5 marker:font-semibold marker:text-accent marker:[font-variant-numeric:normal]">
              {result.interviewQuestions.map((question) => (
                <li key={question} className="pl-1">
                  {question}
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div className="space-y-8 border-t border-line p-5 sm:p-8 lg:border-t-0 lg:border-l">
          <Requirements title="Shown in the resume" items={result.matchedSkills} empty="No requirement is backed by evidence." icon={Check} ink="text-good" />
          <Requirements title="Missing must-haves" items={result.missingMustHaves} empty="None." icon={Minus} ink="text-bad" />
          <section>
            <h3 className="mb-2 text-base">Interview invitation</h3>
            <Invitation result={result} />
          </section>
        </div>
      </div>

      <div className="border-t border-line p-5 sm:px-8">
        <RunDetails run={result} />
      </div>
    </article>
  );
}
