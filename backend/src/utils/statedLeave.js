// Checks a leave request written by the model against what the employee actually said.
// The model sometimes fills in a type, length or date that nobody gave.
const { AGREES, resolveDay, resolveStartDate } = require('./statedDate');

const NUMBERS = ['a', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const COUNT = `(\\d{1,2}|${NUMBERS.join('|')}|single)`;
const LENGTH = new RegExp(
  String.raw`\b(?:${COUNT} ?(?:-|to|or) ?)?${COUNT}[ -](?:(?:consecutive|full|working|calendar|casual|earned|more|leave) ){0,2}(days?|weeks?|cls?|els?)\b`,
  'gi',
);
const BARE_NUMBER = new RegExp(String.raw`^\W*${COUNT}\W*$`, 'i'); // a reply such as "2"
const OPEN_ENDED = /\b(?:from|starting|start|beginning|onwards?)\b/i;

const toNumber = (word) => Number(word) || Math.max(1, NUMBERS.indexOf(word.toLowerCase()));

function findTypes(text) {
  return [/\bcasual\b|\bCLs?\b/i.test(text) && 'CL', /\bearned\b|\bELs?\b/i.test(text) && 'EL'].filter(Boolean);
}

function findLengths(text) {
  const bare = text.match(BARE_NUMBER);
  if (bare) return [toNumber(bare[1])];
  const lengths = [...text.matchAll(LENGTH)].flatMap(([, low, high, unit]) =>
    [low, high].filter(Boolean).map((count) => toNumber(count) * (/^week/i.test(unit) ? 7 : 1)),
  );
  return [...new Set(lengths)];
}

// The one value the conversation gives, or null. What the employee says now comes first,
// then the last exchange, where a "yes" accepts the copilot's version over the earlier one.
function settle(find, message, question, reply) {
  const current = find(message);
  if (current.length) return current.length === 1 ? current[0] : null;
  const earlier = AGREES.test(message) ? [reply, question] : [question, reply];
  return earlier.map((turn) => (turn ? find(turn.content) : [])).find((values) => values.length === 1)?.[0] ?? null;
}

// Returns which detail the employee still has to give or confirm, or null if every part
// of the request is theirs.
function findUnstatedDetail(request, { message, history, today }) {
  const [question, reply] = history.slice(-2);
  const isOffered = reply?.offer?.some((part) => ['leaveType', 'days', 'startDate'].every((key) => part[key] === request[key]));
  const isNewRequest = [findTypes(message), findLengths(message)].some((values) => values.length) || resolveDay(message, today).mentioned;
  // An offer made by the server can be accepted as it stands.
  if (isOffered && !isNewRequest) return null;

  if (settle(findTypes, message, question, reply) !== request.leaveType) return 'leave type (Casual or Earned)';

  let days = settle(findLengths, message, question, reply);
  // "Casual leave on 4 January" is one day. "From 4 January" does not say.
  if (days === null && !findLengths(message).length && resolveDay(message, today).mentioned && !OPEN_ENDED.test(message)) days = 1;
  if (days !== request.days) return 'number of days';

  return resolveStartDate({ message, history, today }) === request.startDate ? null : 'start date, as one exact date';
}

module.exports = { findUnstatedDetail };
