// Works out which day an employee asked for, so that a leave start date chosen by the
// model can be checked against it. Anything uncertain is left unresolved, and the
// copilot asks.
const { addDays, daysBetween, toDate, toDay } = require('./dates');

const MONTHS = [
  'jan(?:uary)?', 'feb(?:ruary)?', 'mar(?:ch)?', 'apr(?:il)?', 'may', 'june?',
  'july?', 'aug(?:ust)?', 'sept?(?:ember)?', 'oct(?:ober)?', 'nov(?:ember)?', 'dec(?:ember)?',
];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const COUNTS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const RECENTLY_PASSED_DAYS = 60;

const MONTH = `(${MONTHS.join('|')})`;
const DAY = String.raw`(\d{1,2})(?:st|nd|rd|th)?`;
const YEAR = String.raw`(?:,? (\d{4})\b)?`;
const COUNT = `(\\d{1,3}|${Object.keys(COUNTS).join('|')})`;

const monthNumber = (name) => MONTHS.findIndex((month) => new RegExp(`^${month}$`, 'i').test(name)) + 1;

// YYYY-MM-DD, or null for a day that does not exist, such as 31 February.
function makeDay(year, month, date) {
  const day = `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
  const parsed = toDate(day);
  return !Number.isNaN(parsed.getTime()) && toDay(parsed) === day ? day : null;
}

// Without a year, the next such day is meant. One that has only just passed is unclear.
function dayInMonth(date, month, year, today) {
  if (year) return [makeDay(Number(year), month, date)];
  const thisYear = Number(today.slice(0, 4));
  const day = makeDay(thisYear, month, date);
  if (day && day < today) return daysBetween(day, today) <= RECENTLY_PASSED_DAYS ? [] : [makeDay(thisYear + 1, month, date)];
  return [day];
}

// Day before month, as written in India, unless only the other order is possible.
// "05/01" could be either, so both are returned.
function numericDay(first, second, year, today) {
  const fullYear = year?.length === 2 ? `20${year}` : year;
  return [[first, second], [second, first]]
    .filter(([, month]) => month >= 1 && month <= 12)
    .flatMap(([date, month]) => dayInMonth(date, month, fullYear, today));
}

function nextWeekday(prefix, name, today) {
  const todayIndex = toDate(today).getUTCDay();
  const index = WEEKDAYS.indexOf(name.toLowerCase());
  const ahead = (index - todayIndex + 7) % 7;
  const coming = addDays(today, ahead || 7);
  if (/next/i.test(prefix ?? '')) {
    // On a Thursday, "next Friday" may mean tomorrow or the week after.
    const isLaterThisWeek = ahead > 0 && (index || 7) > (todayIndex || 7);
    return isLaterThisWeek ? [coming, addDays(coming, 7)] : [coming];
  }
  return ahead === 0 ? [today, coming] : [coming];
}

function nextDayOfMonth(date, today) {
  const [year, month] = today.split('-').map(Number);
  const day = makeDay(year, month, date);
  if (day && day >= today) return [day];
  return [month === 12 ? makeDay(year + 1, 1, date) : makeDay(year, month + 1, date)];
}

const inUnits = (count, unit, today) =>
  [addDays(today, (COUNTS[count.toLowerCase()] ?? Number(count)) * (/week/i.test(unit) ? 7 : 1))];

// Tried in order; text matched by one pattern is not read again by a later one. Each
// returns the days the phrase could mean. An empty list means it is a date, but unclear.
const PATTERNS = [
  [String.raw`\b(\d{4})-(\d{2})-(\d{2})\b`, ([, y, m, d]) => [makeDay(Number(y), Number(m), Number(d))]],
  // "December 29-31" and "29 to 31 December" start on the 29th.
  [String.raw`\b${MONTH}\.? ${DAY} ?[-–] ?${DAY}\b${YEAR}`, ([, m, d, , y], today) => dayInMonth(Number(d), monthNumber(m), y, today)],
  [String.raw`\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?\b(?! ?days?\b| ${MONTH}\b)`, ([, a, b, y], today) => numericDay(Number(a), Number(b), y, today)],
  [String.raw`\b${DAY}(?: ?[-–&] ?| to | until | till | and )${DAY}(?: of)? ${MONTH}\b${YEAR}`, ([, d, , m, y], today) => dayInMonth(Number(d), monthNumber(m), y, today)],
  [String.raw`\b${DAY}(?: of)? ${MONTH}\b\.?${YEAR}`, ([, d, m, y], today) => dayInMonth(Number(d), monthNumber(m), y, today)],
  [String.raw`\b${MONTH}\.? ${DAY}\b(?! days?\b)${YEAR}`, ([, m, d, y], today) => dayInMonth(Number(d), monthNumber(m), y, today)],
  [String.raw`\bday after tomorrow\b`, (match, today) => [addDays(today, 2)]],
  [String.raw`\b(?:${COUNT} )?(?:days?|weeks?) (?:after|before)\b|\b(?:day|week|month) after next\b`, () => []],
  [String.raw`\b${COUNT} (days?|weeks?) from now\b`, ([, n, unit], today) => inUnits(n, unit, today)],
  // "2 days from today" is usually a two-day leave that starts today.
  [String.raw`\b${COUNT} (days?|weeks?) from today\b`, ([, n, unit], today) => [today, ...inUnits(n, unit, today)]],
  [String.raw`\b(?:${COUNT}) weeks? from (?:tomorrow|${WEEKDAYS.join('|')})\b`, () => []],
  [String.raw`\bin ${COUNT} (days?|weeks?)\b`, ([, n, unit], today) => inUnits(n, unit, today)],
  [String.raw`\btomorrow\b`, (match, today) => [addDays(today, 1)]],
  [String.raw`\btoday\b`, (match, today) => [today]],
  [String.raw`\byesterday\b`, (match, today) => [addDays(today, -1)]],
  [String.raw`\b(?:(next|this|coming) )?(${WEEKDAYS.join('|')})\b(?! week| after next)`, ([, prefix, name], today) => nextWeekday(prefix, name, today)],
  [String.raw`\b(\d{1,2})(?:st|nd|rd|th)\b`, ([, d], today) => nextDayOfMonth(Number(d), today)],
  [String.raw`\b(?:next|this|coming|following) (?:week|weekend|month|year)\b|\b(?:${WEEKDAYS.join('|')}) (?:week|after next)\b`, () => []],
  [String.raw`\b(?:in|during|early|mid|late|end of|next|from|starting) ${MONTH}\b(?! i\b)`, () => []],
].map(([source, resolve]) => [new RegExp(source, 'gi'), resolve]);

// Finds the dates in a text, in order, each as the list of days it could mean.
function findDates(text, today) {
  let remaining = text.replace(/[\u00A0\u202F\s]/g, ' ');
  const found = [];
  for (const [pattern, resolve] of PATTERNS) {
    remaining = remaining.replace(pattern, (...args) => {
      const groups = args.slice(0, args.findIndex((arg) => typeof arg === 'number'));
      const index = args[groups.length];
      const days = [...new Set(resolve(groups, today).filter(Boolean))];
      found.push({ index, end: index + groups[0].length, days });
      return '#'.repeat(groups[0].length);
    });
  }
  found.sort((a, b) => a.index - b.index);
  // The second date of a range is when the leave ends.
  return found.filter((date, i) => i === 0 || !/^ ?(?:to|until|till|through|up to|-|–) ?$/i.test(remaining.slice(found[i - 1].end, date.index)));
}

// The single day that fits every date in the text. `day` is null if there is none.
function resolveDay(text, today) {
  const dates = findDates(text, today);
  if (!dates.length) return { mentioned: false, day: null };
  const common = dates[0].days.filter((day) => dates.every(({ days }) => days.includes(day)));
  return { mentioned: true, day: common.length === 1 ? common[0] : null };
}

const AGREES = /^\W*(?:yes|yeah|yep|ok|okay|sure|correct|confirm(?:ed)?|right|please do|please go ahead|go ahead|that works|sounds good)\b/i;

// The start date given by the conversation, or null if it is unclear.
// `history` is oldest first, each message with the `day` it was written on.
function resolveStartDate({ message, history, today }) {
  const current = resolveDay(message, today);
  if (current.mentioned) return current.day;

  // The employee gave no date now, so they must be replying to the last exchange.
  const [question, reply] = history.slice(-2);
  if (!reply) return null;
  const asked = resolveDay(question.content, question.day);
  const named = resolveDay(reply.content, reply.day);
  if (named.mentioned && asked.mentioned && named.day !== asked.day) return AGREES.test(message) ? named.day : null;
  return named.mentioned ? named.day : asked.day;
}

module.exports = { AGREES, resolveDay, resolveStartDate };
