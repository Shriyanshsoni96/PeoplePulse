import { LEAVE_NAMES, addDays, describeDay, formatDay } from '../../utils/format.js';

const MAX_DAYS_DRAWN = 14;
const TYPE_STYLE = { CL: 'bg-accent text-white', EL: 'bg-navy text-white' };
const REFUSED_STYLE = 'bg-sunken text-muted line-through';

const describePart = ({ days, leaveType, startDate }) =>
  `${days} ${days === 1 ? 'day' : 'days'} of ${LEAVE_NAMES[leaveType]} from ${formatDay(startDate)}`;

// Draws leave as the calendar days it covers, one tile per day.
export default function DayStrip({ parts, refused = false }) {
  const tiles = parts.flatMap(({ leaveType, days, startDate }) =>
    Array.from({ length: Math.min(days, MAX_DAYS_DRAWN) }, (_, index) => ({ leaveType, day: addDays(startDate, index) })),
  );
  return (
    <div>
      <div aria-hidden="true" className="flex flex-wrap gap-1.5">
        {tiles.map(({ leaveType, day }) => {
          const { weekday, date, month } = describeDay(day);
          return (
            <span key={day} className="w-14 overflow-hidden rounded-md border border-line bg-white text-center">
              <span className={`block text-sm leading-6 font-semibold ${refused ? REFUSED_STYLE : TYPE_STYLE[leaveType]}`}>{leaveType}</span>
              <span className="block pt-1 text-xl leading-none font-bold">{date}</span>
              <span className="block pb-1.5 text-xs leading-tight text-muted">
                {month}
                <br />
                {weekday}
              </span>
            </span>
          );
        })}
      </div>
      <p className="mt-2">{parts.map(describePart).join(', then ')}</p>
    </div>
  );
}
