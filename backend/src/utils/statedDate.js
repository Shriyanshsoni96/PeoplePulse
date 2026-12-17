const MONTHS = [
  'jan(?:uary)?', 'feb(?:ruary)?', 'mar(?:ch)?', 'apr(?:il)?', 'may', 'june?',
  'july?', 'aug(?:ust)?', 'sept?(?:ember)?', 'oct(?:ober)?', 'nov(?:ember)?', 'dec(?:ember)?',
];
const ORDINAL = '(?:st|nd|rd|th)';

// Matches "31 Dec", "31st of December" and "December 31", but not "may 2 days".
const dayAndMonth = (day, month) =>
  `\\b${day}${ORDINAL}?(?: of)? ${month}\\b|\\b${month}\\.? ${day}${ORDINAL}?\\b(?! days?\\b)`;

const DATE_EXPRESSION = new RegExp(
  [
    String.raw`\b\d{4}-\d{2}-\d{2}\b`,
    String.raw`\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b(?! days?\b)`, // not "2-3 days"
    dayAndMonth(String.raw`\d{1,2}`, `(?:${MONTHS.join('|')})`),
    String.raw`\b\d{1,2}${ORDINAL}\b`,
    String.raw`\b(?:today|tomorrow)\b`,
    String.raw`\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b`,
    String.raw`\bin (?:\d+|a|one|two|three) (?:days?|weeks?)\b`,
  ].join('|'),
  'i',
);

function namesDay(text, day) {
  const [, month, date] = day.split('-').map(Number);
  return text.includes(day) || new RegExp(dayAndMonth(`0?${date}`, MONTHS[month - 1]), 'i').test(text);
}

// Whether a leave start date came from the conversation rather than from the model. Either
// the employee's message contains a date, or the last exchange named that exact day.
// When in doubt the answer is no, and the copilot has to ask.
function isStartDateStated(startDate, { message, history }) {
  return DATE_EXPRESSION.test(message) || history.slice(-2).some(({ content }) => namesDay(content, startDate));
}

module.exports = { isStartDateStated };
