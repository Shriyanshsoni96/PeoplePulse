// Deterministic removal of personal identifiers before any text reaches the model.
// Pattern-based, so it reduces identifying detail but cannot guarantee full anonymity.

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// "name at mail dot com" and "name [at] mail.com"
const SPELLED_EMAIL =
  /\b[\w.+-]+(?: dot [\w-]+)*(?: at | ?[[(]at[\])] ?)[\w-]+(?:(?: dot | ?[[(]dot[\])] ?|\.)(?:com|org|net|io|in|co|dev|edu))+\b/gi;

const SOCIAL_URL =
  /(?:https?:\/\/)?(?<![\w-])(?:[\w-]+\.)?(?:linkedin|github|gitlab|twitter|x|facebook|instagram|medium|behance|dribbble|t|stackoverflow|youtube)\.(?:com|me|org)\/[^\s|,;)]+/gi;
const SOCIAL_DASH =
  /\b(?:linkedin|github|gitlab|twitter|facebook|instagram|telegram|skype)[ \t]+[-–][ \t]+@?[\w./-]+(?=[ \t]*(?:$|[|•,;]))/gim;
const SOCIAL_LABEL =
  /\b(?:linkedin|github|gitlab|twitter|facebook|instagram|telegram|skype|medium|behance|dribbble)[ \t]*(?:id|handle|profile|username)?[ \t]*:[ \t]*@?[\w./-]+/gi;

// "Label: value" fields, at the start of a line or after a separator.
const labelled = (labels) => new RegExp(`(^|[|•;])([ \\t]*)(?:${labels})[ \\t]*[:\\-–][^|•;\\n]*`, 'gim');
const PHONE_LABEL = labelled('phone|mobile|tel|telephone|cell|contact(?: (?:no|number))?\\.?|whatsapp|ph\\.?');
const BIRTH_LABEL = labelled('date of birth|birth ?date|d\\.?o\\.?b\\.?|born(?: on)?');
const ADDRESS_LABEL = labelled('(?:home |current |permanent |postal |residential )?address|residence|location|hometown');
const NAME_LABEL = labelled("(?:full |candidate )?name|(?:father|mother|spouse)(?:'s|’s)? name");
const PERSONAL_LABEL = labelled(
  'age|gender|sex|pronouns|marital status|nationality|citizenship|religion|caste|passport(?: (?:no|number))?\\.?|aadhaar(?: (?:no|number))?\\.?|pan(?: (?:no|number))?\\.?|website|portfolio',
);

const PHONE_NUMBER = /(?<![\w.])\+?\(?\d[\d ().-]{8,18}\d(?!\w)/g;
const YEAR_RANGE = /^\(?(?:19|20)\d{2}[ .)-]+\(?(?:19|20)\d{2}/;

const BIRTH_UNLABELLED = /\b(?:d\.?o\.?b\.?|date of birth)[ \t]+[^|•;\n]*\d{2,4}/gi;
const BIRTH_PHRASE = /\bborn (?:on|in) [^.,;|\n]*\d{2,4}/gi;
const AGE = /\b(?:aged?[ \t]*\d{2}|\d{2}[ -]*(?:years?|yrs?)[ -]*old)\b/gi;

// Case-sensitive, so that prose such as "5 engineers to drive adoption" is kept.
const STREET_ADDRESS =
  /\b(?:(?:Flat|House|Plot|Apt|Apartment|Unit)\.?[ ]*(?:No\.?)?[ ]*)?#?\d{1,5}[A-Z]?(?:[/-]\d+)?,?[ ]+(?:[\p{Lu}\d][\p{L}\d.'-]*[ ]+){1,4}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Boulevard|Blvd|Nagar|Marg|Colony|Enclave|Apartments|Society)\b\.?(?:,[ ]*[\p{Lu}\d][\p{L}\d -]{0,30}(?=[,|.\n]|$))*/gmu;
// A line or segment opening with a flat or house number is an address to its end.
const FLAT_ADDRESS = /(^|[|•;])([ \t]*)(?:flat|house|plot|apt|apartment|unit|h\.? ?no)\b\.?[ ]*(?:no\.?)?[ ]*[:#-]?[ ]*[a-z]?-?\d[^|•;\n]*/gim;
const CITY_PIN = /\p{Lu}\p{L}+[ ]*[-–,]?[ ]*\d{3} ?\d{3}(?=[ \t]*(?:$|[|•;]))/gmu;
// A short segment stating gender or marital status, with whatever else it lists.
const PERSONAL_STATUS = /(^|[|•;])([ \t]*)(?=[^|•;\n]{0,40}\b(?:married|unmarried|male|female)\b)[^|•;\n]{1,60}(?=$|[|•;])/gim;
const PRONOUNS = /\(?\b(?:she|he|they)\/(?:her|him|them)(?:\/(?:hers|his|theirs))?\b\)?/gi;
const POSTAL_CODE = /\b(?:pin|zip|postal)(?:[ ]?code)?[ ]*[:\-–]?[ ]*\d{5,6}\b/gi;

const YEAR = /\b(?:19|20)\d{2}\b/g;
const DEGREE =
  /\bB\.?\s?Tech|\bM\.?\s?Tech|\bB\.?\s?Sc\b|\bM\.?\s?Sc\b|\bB\.E\b|\bM\.E\b|\bBCA\b|\bMCA\b|\bMBA\b|\bBBA\b|\bPh\.?\s?D|\bbachelor|\bmaster(?:['’]?s)? (?:of|in|degree)|\bdegree\b|graduat(?:ed|ion)|\bdiploma\b|\b(?:class|batch) of\b/i;
const INSTITUTION = /\b(?:university|college|institute of|school)\b/i;
const JOB_WORD =
  /\b(?:engineer|developer|intern|assistant|analyst|manager|consultant|architect|designer|administrator|scientist|lead|built|developed|implemented|designed|maintained)\b/i;
const EDUCATION_HEADING = /^\W*(?:education|academics?|academic (?:background|qualifications?)|qualifications?)\b/i;
const OTHER_HEADING =
  /^\W*(?:(?:work|professional|relevant) )?(?:experience|employment|projects?|skills|technical skills|certifications?|achievements?|summary|profile|awards|languages|interests)\b[^.]{0,25}$/i;

const TITLE_WORD =
  /\b(?:resume|résumé|curriculum|vitae|cv|summary|profile|objective|about|experience|skills?|education|projects?|contact|engineer|developer|manager|analyst|designer|architect|lead|consultant|scientist|administrator|specialist|intern|programmer|tester|owner|senior|junior|full|stack|front|back|end|frontend|backend|software|web|data|cloud|machine|learning|devops|product|react|node|java|python)\b/i;
const PERSON_NAME =
  /^\p{Lu}[\p{L}'’-]+(?: \p{Lu}\.?)*(?: (?:de|da|del|della|di|dos|la|le|van|von|der|den|bin|binti|al|el|ibn)){0,2}(?: \p{Lu}[\p{L}'’-]+){1,3}$/u;
// First names that are also technologies: redacting them alone would erase skills.
const TECHNOLOGY_NAME = /^(?:ada|angular|cassandra|chai|crystal|dart|django|ember|flask|jade|jasmine|jenkins|julia|pascal|phoenix|ruby|rust|scala|spring|swift|vue)$/i;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Resumes state the candidate's name in a label or in one of the opening lines.
function findCandidateName(text) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const label = lines.map((line) => line.match(/^(?:full |candidate )?name[ \t]*[:\-–][ \t]*([^|•;,]+)/i)).find(Boolean);
  const openings = lines
    .slice(0, 4)
    .map((line) => line.replace(/^(?:resume|résumé|cv|curriculum vitae)(?: of|:| -)? */i, '').split(/[|•,–(]| - /)[0]);
  for (const candidate of [label?.[1], ...openings]) {
    const name = candidate?.trim();
    if (name && PERSON_NAME.test(name) && !TITLE_WORD.test(name)) return name;
  }
  return null;
}

// Graduation years reveal age; employment and certification dates are kept.
function redactGraduationYears(text) {
  let inEducation = false;
  return text
    .split('\n')
    .map((line) => {
      if (EDUCATION_HEADING.test(line)) inEducation = true;
      else if (OTHER_HEADING.test(line)) inEducation = false;

      const degree = line.match(DEGREE);
      if (line.length > 160) {
        // A resume pasted as one paragraph: only touch years close to the degree.
        if (!degree) return line;
        const from = degree.index + degree[0].length;
        const sentenceEnd = line.slice(from).search(/[.;]\s/);
        const end = from + Math.min(100, sentenceEnd < 0 ? 100 : sentenceEnd);
        return line.slice(0, from) + line.slice(from, end).replace(YEAR, '[YEAR REDACTED]') + line.slice(end);
      }
      const educational = inEducation || degree || (INSTITUTION.test(line) && !JOB_WORD.test(line));
      return educational ? line.replace(YEAR, '[YEAR REDACTED]') : line;
    })
    .join('\n');
}

function stripContactDetails(text) {
  return text
    .replace(EMAIL, '[EMAIL REDACTED]')
    .replace(SPELLED_EMAIL, '[EMAIL REDACTED]')
    .replace(SOCIAL_URL, '[SOCIAL REDACTED]')
    .replace(SOCIAL_LABEL, '[SOCIAL REDACTED]')
    .replace(SOCIAL_DASH, '[SOCIAL REDACTED]')
    .replace(PHONE_LABEL, '$1$2[PHONE REDACTED]')
    .replace(PHONE_NUMBER, (match) => {
      const digits = match.replace(/\D/g, '').length;
      const isPhone = digits >= 10 && digits <= 15 && !YEAR_RANGE.test(match);
      return isPhone ? '[PHONE REDACTED]' : match;
    });
}

function stripPII(text) {
  let clean = text.replace(/\r\n?/g, '\n').replace(/[\u00A0\u2000-\u200B\u202F]/g, ' ');
  const name = findCandidateName(clean);
  clean = stripContactDetails(clean)
    .replace(NAME_LABEL, '$1$2[NAME REDACTED]')
    .replace(BIRTH_LABEL, '$1$2[BIRTH DATE REDACTED]')
    .replace(BIRTH_UNLABELLED, '[BIRTH DATE REDACTED]')
    .replace(BIRTH_PHRASE, '[BIRTH DATE REDACTED]')
    .replace(ADDRESS_LABEL, '$1$2[ADDRESS REDACTED]')
    .replace(PERSONAL_LABEL, '$1$2[PERSONAL DETAIL REDACTED]')
    .replace(PERSONAL_STATUS, '$1$2[PERSONAL DETAIL REDACTED]')
    .replace(PRONOUNS, '[PERSONAL DETAIL REDACTED]')
    .replace(AGE, '[AGE REDACTED]')
    .replace(FLAT_ADDRESS, '$1$2[ADDRESS REDACTED]')
    .replace(STREET_ADDRESS, '[ADDRESS REDACTED]')
    .replace(CITY_PIN, '[ADDRESS REDACTED]')
    .replace(POSTAL_CODE, '[ADDRESS REDACTED]');
  if (name) {
    const redactWord = (word, flags) => {
      clean = clean.replace(new RegExp(`(?<!\\p{L})${escapeRegExp(word)}(?!\\p{L})`, flags), '[NAME REDACTED]');
    };
    redactWord(name, 'giu');
    // Then each part on its own, case-sensitively, as in "Asha built...".
    for (const part of name.split(' ')) {
      if (/^\p{Lu}[\p{L}'’-]{2,}$/u.test(part) && !TECHNOLOGY_NAME.test(part)) redactWord(part, 'gu');
    }
  }
  return redactGraduationYears(clean);
}

const countRedactions = (text) => (text.match(/\[[A-Z ]+ REDACTED\]/g) ?? []).length;

module.exports = { stripPII, stripContactDetails, countRedactions };
