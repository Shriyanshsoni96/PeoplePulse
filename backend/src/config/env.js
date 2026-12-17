const path = require('node:path');
const { z } = require('zod');

require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const required = z.string().trim().min(1);
const optional = required.optional();

// The only database a hosted copy may use.
const DEMO_DB = 'peoplepulse_demo';
const DEFAULT_HOSTED_DAILY_LIMIT = 50;
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'];

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  // Defaults to this machine only, or to every interface in production.
  HOST: optional,
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // Reduced to its origin, because that is what browsers send and CORS compares.
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).transform((url) => new URL(url).origin),
  // Sent in a header, so it is limited to visible ASCII characters.
  DEMO_ACCESS_CODE: required.regex(/^[\x21-\x7e]{16,200}$/, 'must be 16 to 200 characters without spaces').optional(),
  // AI requests per company day. No limit when unset, except on a hosted copy.
  AI_DAILY_LIMIT: z.coerce.number().int().min(1).optional(),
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

// A server that other machines can reach must have every protection configured.
function hostedProblems(env) {
  const problems = [];
  if (env.NODE_ENV !== 'production') problems.push('NODE_ENV: must be production when HOST is not this machine');
  if (!env.DEMO_ACCESS_CODE) problems.push('DEMO_ACCESS_CODE: required');
  if (env.MONGODB_DB_NAME !== DEMO_DB) problems.push(`MONGODB_DB_NAME: must be ${DEMO_DB}`);
  const { protocol, hostname } = new URL(env.FRONTEND_URL);
  if (protocol !== 'https:' || LOOPBACK.includes(hostname)) problems.push('FRONTEND_URL: must be the https address of the hosted web app');
  return problems;
}

// Names and rules only; the offending values may be secrets.
const invalid = (problems) => new Error(`Invalid environment configuration. ${problems.join('; ')}`);

function parseEnv(source) {
  // A blank line in .env means "not set".
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value?.trim()));
  const result = EnvSchema.safeParse(present);
  if (!result.success) {
    throw invalid(result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
  }
  const env = result.data;
  const HOST = env.HOST ?? (env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  const HOSTED = env.NODE_ENV === 'production' || !LOOPBACK.includes(HOST);
  const problems = HOSTED ? hostedProblems(env) : [];
  if (problems.length) throw invalid(problems);
  return Object.freeze({
    ...env,
    HOST,
    HOSTED,
    AI_DAILY_LIMIT: env.AI_DAILY_LIMIT ?? (HOSTED ? DEFAULT_HOSTED_DAILY_LIMIT : undefined),
    GEMINI_ATS_MODEL: env.GEMINI_ATS_MODEL ?? env.GEMINI_MODEL,
    GEMINI_HR_MODEL: env.GEMINI_HR_MODEL ?? env.GEMINI_MODEL,
  });
}

module.exports = { DEMO_DB, parseEnv, loadEnv: () => parseEnv(process.env) };
