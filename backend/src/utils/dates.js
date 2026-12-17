// Calendar dates are handled as YYYY-MM-DD strings, which sort and compare correctly.
const COMPANY_TIME_ZONE = 'Asia/Kolkata'; // the Gurgaon office
const DAY_MS = 24 * 60 * 60 * 1000;

const toDate = (day) => new Date(`${day}T00:00:00Z`);
const toDay = (date) => date.toISOString().slice(0, 10);

// The en-CA locale formats dates as YYYY-MM-DD.
const companyToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: COMPANY_TIME_ZONE }).format(now);
const addDays = (day, count) => toDay(new Date(toDate(day).getTime() + count * DAY_MS));
// India has no daylight saving time, so its day always starts at this offset.
const companyDayStart = (day = companyToday()) => new Date(`${day}T00:00:00+05:30`);
const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / DAY_MS);
const weekday = (day) => toDate(day).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });

module.exports = { toDate, toDay, companyToday, companyDayStart, addDays, daysBetween, weekday };
