import { CornerDownLeft } from 'lucide-react';
import Button from '../shared/Button.jsx';
import CopyableId from '../shared/CopyableId.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { LEAVE_NAMES, explainReason, pluralise } from '../../utils/format.js';
import DayStrip from './DayStrip.jsx';

function Record({ badge, children }) {
  return (
    <section className="space-y-3 rounded-md border border-line bg-page p-4">
      {badge}
      {children}
    </section>
  );
}

function LeaveOutcome({ action, onAcceptAlternative }) {
  if (action.success) {
    return (
      <Record badge={<StatusBadge tone="good">Leave approved</StatusBadge>}>
        <DayStrip parts={[action]} />
        <div>
          <p className="text-sm text-muted">Request ID</p>
          <CopyableId label="request ID" value={action.requestId} />
          {action.remainingBalance && (
            <p>
              {LEAVE_NAMES[action.leaveType]} left after this request: {pluralise(action.remainingBalance[action.leaveType], 'day')}.
            </p>
          )}
        </div>
      </Record>
    );
  }
  const [tone, label] =
    action.status === 'UNCONFIRMED'
      ? ['bad', 'Leave outcome not confirmed']
      : action.reason.startsWith('DATABASE_ERROR')
        ? ['bad', 'Leave not completed']
        : ['warn', 'Leave refused'];
  return (
    <Record badge={<StatusBadge tone={tone}>{label}</StatusBadge>}>
      <DayStrip parts={[action]} refused />
      <p>{explainReason(action.reason)}</p>
      {action.suggestedAlternative && (
        <div className="border-t border-line pt-3">
          <h4 className="mb-2 font-semibold">Possible alternative, not submitted</h4>
          <DayStrip parts={action.suggestedAlternative} />
          {onAcceptAlternative && (
            <Button variant="secondary" icon={CornerDownLeft} className="mt-3" onClick={onAcceptAlternative}>
              Write a reply accepting this
            </Button>
          )}
        </div>
      )}
    </Record>
  );
}

function TicketOutcome({ action }) {
  if (!action.success) {
    const label = action.status === 'UNCONFIRMED' ? 'HR ticket not confirmed' : 'HR ticket not saved';
    return (
      <Record badge={<StatusBadge tone="bad">{label}</StatusBadge>}>
        <p>{explainReason(action.reason)}</p>
      </Record>
    );
  }
  return (
    <Record badge={<StatusBadge tone="waiting">HR ticket saved</StatusBadge>}>
      <p>The ticket is waiting for HR to review. No email or notification was sent.</p>
      <div>
        <p className="text-sm text-muted">Ticket ID</p>
        <CopyableId label="ticket ID" value={action.ticketId} />
      </div>
    </Record>
  );
}

const ASKS_FOR_LEAVE = /\b(?:apply|submit|book|request|take)\b.*\b(?:leave|days?|CL|EL)\b/i;
const IS_QUESTION = /^\s*(?:how|what|when|which|can|could|may|am|is|are|do|does)\b/i;

// What was actually recorded for a reply, kept visually separate from the AI's wording.
export default function Outcome({ body, question, onAcceptAlternative }) {
  if (body.actions.length) {
    return body.actions.map((action) =>
      action.type === 'ESCALATION' ? (
        <TicketOutcome key={action.ticketId ?? 'ticket'} action={action} />
      ) : (
        <LeaveOutcome
          key={`${action.leaveType}-${action.days}-${action.startDate}`}
          action={action}
          onAcceptAlternative={onAcceptAlternative}
        />
      ),
    );
  }
  if (!ASKS_FOR_LEAVE.test(question) || IS_QUESTION.test(question)) return null;
  const refusedByPolicy = body.citations.length > 0;
  return (
    <Record badge={<StatusBadge tone="neutral">No leave submitted</StatusBadge>}>
      <p>
        No request was created and the balance is unchanged.
        {!refusedByPolicy && ' If the copilot asked for a detail, reply with it to continue.'}
      </p>
    </Record>
  );
}
