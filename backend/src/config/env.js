const path = require('node:path');
const { z } = require('zod');

require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const required = z.string().trim().min(1);
const optional = required.optional();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }),
  MONGODB_URI: required.regex(/^mongodb(\+srv)?:\/\//, 'must be a mongodb:// or mongodb+srv:// URI'),
  MONGODB_DB_NAME: required,
  AI_PROVIDER: z.literal('gemini'),
  GEMINI_API_KEY: required,
  GEMINI_MODEL: required,
  GEMINI_ATS_MODEL: optional,
  GEMINI_HR_MODEL: optional,
  GEMINI_EMBEDDING_MODEL: required,
  GEMINI_EMBEDDING_DIMENSIONS: z.coerce.number().int().min(128).max(3072),
  // The assignment fixes the agent loop at five steps.
  MAX_AGENT_STEPS: z.coerce.number().pipe(z.literal(5)),
  // AI_TIMEOUT_MS limits a whole workflow; AI_ATTEMPT_TIMEOUT_MS limits one provider attempt.
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  AI_ATTEMPT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(12000),
});

function parseEnv(source) {
  // A blank line in .env means "not set".
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value?.trim()));
  const result = EnvSchema.safeParse(present);
  if (!result.success) {
    // Names and rules only; the offending values may be secrets.
    const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment configuration. ${problems.join('; ')}`);
  }
  const env = result.data;
  return Object.freeze({
    ...env,
    GEMINI_ATS_MODEL: env.GEMINI_ATS_MODEL ?? env.GEMINI_MODEL,
    GEMINI_HR_MODEL: env.GEMINI_HR_MODEL ?? env.GEMINI_MODEL,
  });
}

module.exports = { parseEnv, loadEnv: () => parseEnv(process.env) };
