const toDate = (day) => new Date(`${day}T00:00:00Z`);
const part = (options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const weekday = part({ weekday: 'short' });
const month = part({ month: 'short' });
const full = part({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const formatDay = (day) => full.format(toDate(day));
export const describeDay = (day) => ({
  weekday: weekday.format(toDate(day)),
  date: toDate(day).getUTCDate(),
  month: month.format(toDate(day)),
});
export const addDays = (day, count) => new Date(toDate(day).getTime() + count * 86400000).toISOString().slice(0, 10);

// The server decides dates in India time, so suggested dates use it too.
export const companyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

export const formatDuration = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
export const formatCount = (value) => (value == null ? 'Not reported' : value.toLocaleString('en-IN'));
export const pluralise = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

export const LEAVE_NAMES = { CL: 'Casual Leave', EL: 'Earned Leave' };
// Server reasons look like "POLICY_VIOLATION: Explanation."
export const explainReason = (reason) => reason.replace(/^[A-Z_]+: /, '');
