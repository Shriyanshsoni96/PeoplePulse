const SECRET_VARIABLES = ['GEMINI_API_KEY', 'MONGODB_URI'];

function redact(text) {
  let safe = String(text).replace(/mongodb(\+srv)?:\/\/[^\s"]+/gi, '<redacted-uri>');
  for (const name of SECRET_VARIABLES) {
    const value = process.env[name];
    if (value) safe = safe.split(value).join('<redacted>');
  }
  return safe;
}

// Every log entry is one line of JSON.
function log(level, event, fields = {}) {
  const line = redact(JSON.stringify({ level, event, at: new Date().toISOString(), ...fields }));
  (level === 'error' ? process.stderr : process.stdout).write(`${line}\n`);
}

module.exports = {
  redact,
  info: (event, fields) => log('info', event, fields),
  warn: (event, fields) => log('warn', event, fields),
  error: (event, fields) => log('error', event, fields),
};
