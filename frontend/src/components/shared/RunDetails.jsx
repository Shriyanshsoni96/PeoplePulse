import { Ban, Check, ChevronDown, X } from 'lucide-react';
import { formatCount, formatDuration, pluralise } from '../../utils/format.js';
import CopyableId from './CopyableId.jsx';

const TOOLS = {
  searchHrPolicies: 'Policy search',
  getEmployeeLeaveBalance: 'Leave balance check',
  applyLeaveRequest: 'Leave request',
  escalateToHrPartner: 'HR ticket',
  draftInterviewInvite: 'Interview invitation draft',
};

const EVENTS = {
  WORKFLOW_STARTED: 'Request started',
  INPUT_VALIDATED: 'Input checked',
  PII_SANITIZED: 'Personal details removed',
  MODEL_INVOKED: 'Sent to Gemini',
  MODEL_RESPONSE_RECEIVED: 'Gemini responded',
  STRUCTURED_OUTPUT_VALIDATED: 'Response structure checked',
  DECISION_NORMALIZED: 'Recommendation aligned with score',
  POLICY_RETRIEVED: 'Policy excerpts found',
  TOOL_REQUESTED: 'Tool requested',
  TOOL_EXECUTED: 'Tool finished',
  TOOL_FAILED: 'Tool failed',
  POLICY_VIOLATION: 'Refused by policy rules',
  DATABASE_OPERATION_COMPLETED: 'Database updated',
  INVITATION_CREATED: 'Invitation saved',
  LEAVE_REQUEST_CREATED: 'Leave saved',
  ESCALATION_CREATED: 'HR ticket saved',
  MAX_STEPS_REACHED: 'Step limit reached',
  WORKFLOW_COMPLETED: 'Request finished',
};

const OUTCOMES = {
  SUCCESS: ['Succeeded', 'text-good', Check],
  REJECTED: ['Refused', 'text-warn', Ban],
  FAILED: ['Failed', 'text-bad', X],
  INCOMPLETE: ['Incomplete', 'text-warn', Ban],
};
const outcomeOf = (status) => OUTCOMES[status] ?? [status, 'text-muted', Ban];

function Outcome({ status, showLabel = true }) {
  const [label, ink, Icon] = outcomeOf(status);
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-semibold ${ink}`}>
      <Icon aria-hidden="true" className="size-4" />
      <span className={showLabel ? '' : 'sr-only'}>{label}</span>
    </span>
  );
}

function Metric({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

// Shows what the server recorded for one request, exactly as returned.
export default function RunDetails({ run, citations }) {
  const { executionTrace, metrics, traceId } = run;
  const toolRuns = executionTrace.filter((event) => ['TOOL_EXECUTED', 'TOOL_FAILED'].includes(event.type));

  return (
    <section aria-label="How this was handled" className="text-ink">
      {toolRuns.length > 0 && (
        <ol aria-label="Tools used, in order" className="mb-3 flex flex-wrap gap-x-6 gap-y-2">
          {toolRuns.map((event, index) => (
            <li key={event.step} className="flex gap-2">
              <span className="text-muted">{index + 1}.</span>
              <span>
                <span className="flex items-center gap-1.5 font-medium">
                  {TOOLS[event.name] ?? 'Unrecognised tool'}
                  <Outcome status={event.status} showLabel={event.status !== 'SUCCESS'} />
                </span>
                <span className="block text-sm text-muted">{event.name}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      <details className="group">
        <summary className="-mx-2 inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-accent hover:bg-accent-soft">
          <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
          Run details: {pluralise(executionTrace.length, 'step')}, {formatDuration(metrics.latencyMs)}
        </summary>

        <div className="mt-3 space-y-5 border-t border-line pt-4">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            <Metric label="Total time">{formatDuration(metrics.latencyMs)}</Metric>
            <Metric label="Gemini calls">{formatCount(metrics.generationCalls)}</Metric>
            <Metric label="Embedding calls">{formatCount(metrics.embeddingCalls)}</Metric>
            <Metric label="Input tokens">{formatCount(metrics.promptTokens)}</Metric>
            <Metric label="Output tokens">{formatCount(metrics.completionTokens)}</Metric>
            {citations && <Metric label="Policies cited">{citations.map((item) => item.documentId).join(', ') || 'None'}</Metric>}
          </dl>

          <ol aria-label="Recorded steps" className="divide-y divide-line">
            {executionTrace.map((event) => (
              <li key={event.step} className="grid grid-cols-[1.75rem_1fr_auto] items-baseline gap-x-2 py-2">
                <span className="text-sm text-muted">{event.step}</span>
                <span className="min-w-0">
                  <span className="font-medium">{EVENTS[event.type] ?? event.type}</span>
                  {event.name in TOOLS && <span className="text-sm text-muted"> {event.name}</span>}
                  {event.summary && <span className="block text-sm break-words text-muted">{event.summary}</span>}
                </span>
                <span className="flex items-center gap-2 text-sm text-muted">
                  {event.durationMs != null && formatDuration(event.durationMs)}
                  <Outcome status={event.status} showLabel={event.status !== 'SUCCESS'} />
                </span>
              </li>
            ))}
          </ol>

          <div>
            <p className="text-sm text-muted">Trace ID</p>
            <CopyableId label="trace ID" value={traceId} />
          </div>
        </div>
      </details>
    </section>
  );
}
