import { RefreshCw } from 'lucide-react';
import Button from '../shared/Button.jsx';
import Notice from '../shared/Notice.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { LEAVE_NAMES } from '../../utils/format.js';

const DAY_STYLE = { CL: 'bg-accent', EL: 'bg-navy' };

function Balance({ type, days }) {
  return (
    <div className="lg:grid lg:grid-cols-[1fr_auto] lg:items-baseline">
      <dt>
        {LEAVE_NAMES[type]} <span className="text-muted">({type})</span>
      </dt>
      <dd className="lg:contents">
        <span>
          <span className="text-2xl leading-tight font-bold">{days}</span>{' '}
          <span className="text-muted">{days === 1 ? 'day left' : 'days left'}</span>
        </span>
        <span aria-hidden="true" className="mt-1 flex flex-wrap gap-1 lg:col-span-2">
          {Array.from({ length: Math.min(days, 30) }, (_, index) => (
            <span key={index} className={`size-3.5 rounded-[3px] ${DAY_STYLE[type]}`} />
          ))}
        </span>
      </dd>
    </div>
  );
}

export default function EmployeePanel({ employees, employeeId, onSelect, profile, profileError, onReload, pending }) {
  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="employee" className="font-semibold">
          Employee
        </label>
        <select
          id="employee"
          value={employeeId}
          disabled={pending}
          onChange={(event) => onSelect(event.target.value)}
          className="mt-1.5 w-full rounded-md border border-[#8b94aa] bg-white px-3 py-2.5 disabled:bg-sunken"
        >
          {employees.map((employee) => (
            <option key={employee.employeeId} value={employee.employeeId}>
              {employee.name} ({employee.employeeId})
            </option>
          ))}
        </select>
        {pending && <p className="mt-1 text-sm text-muted">You can switch once the reply arrives.</p>}
      </div>

      {profileError && (
        <Notice
          tone="warn"
          title={profile ? 'These details may be out of date' : 'Employee details did not load'}
          actions={
            <Button variant="secondary" icon={RefreshCw} onClick={onReload}>
              Reload details
            </Button>
          }
        >
          {profileError.message}
        </Notice>
      )}
      {!profile && !profileError && (
        <p role="status" className="text-muted">
          Loading employee details
        </p>
      )}
      {profile && (
        <>
          <div>
            <h2 className="text-xl">{profile.name}</h2>
            <p>
              {profile.role}, <span className="text-muted">{profile.department}</span>
            </p>
            <div className="mt-2">
              {profile.onProbation ? (
                <StatusBadge tone="hold">On probation</StatusBadge>
              ) : (
                <StatusBadge tone="good">Probation complete</StatusBadge>
              )}
            </div>
          </div>
          <section aria-label="Leave balance" className="border-t border-line pt-5">
            <dl aria-live="polite" className="grid grid-cols-2 gap-5 lg:grid-cols-1 lg:gap-4">
              <Balance type="CL" days={profile.leaveBalance.CL} />
              <Balance type="EL" days={profile.leaveBalance.EL} />
            </dl>
          </section>
        </>
      )}
    </div>
  );
}
