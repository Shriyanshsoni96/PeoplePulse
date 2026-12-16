const { AppError } = require('../utils/errors');

// Validates any of req.body, req.params and req.query, and exposes the parsed values
// as req.valid. Error messages name fields and rules, never the submitted values.
const validate = (schemas) => (req, res, next) => {
  const valid = {};
  const problems = [];
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (result.success) valid[part] = result.data;
    else problems.push(...result.error.issues.map((issue) => `${issue.path.join('.') || part}: ${issue.message}`));
  }
  if (problems.length) throw new AppError(400, 'INVALID_REQUEST', problems.join('; '));
  req.valid = valid;
  next();
};

module.exports = { validate };
