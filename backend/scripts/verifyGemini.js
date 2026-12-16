// Phase 0 check: real Gemini text, structured output, function calling and embeddings.
// Usage: node scripts/verifyGemini.js [generationModel] [embeddingModel]
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { GoogleGenAI, FunctionCallingConfigMode } = require('@google/genai');
const { z } = require('zod');

const MODEL = process.argv[2] || process.env.GEMINI_MODEL;
const EMBEDDING_MODEL = process.argv[3] || process.env.GEMINI_EMBEDDING_MODEL;
const DIMENSIONS = 768;
const timeout = Number(process.env.AI_TIMEOUT_MS) || 30000;

const redact = (text) => String(text).split(process.env.GEMINI_API_KEY).join('<redacted>').slice(0, 400);
const usage = (response) => ({
  promptTokens: response.usageMetadata?.promptTokenCount ?? null,
  completionTokens: response.usageMetadata?.candidatesTokenCount ?? null,
  thoughtTokens: response.usageMetadata?.thoughtsTokenCount ?? null,
  totalTokens: response.usageMetadata?.totalTokenCount ?? null,
});

// Up to 3 retries (2s, 4s, 8s) for transient provider errors; each one is logged.
async function withRetry(label, call) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await call();
    } catch (error) {
      if (![429, 500, 502, 503, 504].includes(error.status) || attempt === 3) throw error;
      const delayMs = 2000 * 2 ** attempt;
      console.log(JSON.stringify({ retry: label, attempt: attempt + 1, status: error.status, delayMs }));
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function check(name, run) {
  const startedAt = Date.now();
  try {
    const result = await run();
    if (!result.ok) process.exitCode = 1;
    console.log(JSON.stringify({ check: name, ms: Date.now() - startedAt, ...result }));
  } catch (error) {
    process.exitCode = 1;
    console.log(JSON.stringify({ check: name, ok: false, ms: Date.now() - startedAt, status: error.status, message: redact(error.message) }));
  }
}

function cosine(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] ** 2;
    normB += b[i] ** 2;
  }
  return dot / Math.sqrt(normA * normB);
}

async function main() {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
  if (!MODEL || !EMBEDDING_MODEL) throw new Error('Pass model ids or set GEMINI_MODEL and GEMINI_EMBEDDING_MODEL');
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout } });
  const generate = (request) => withRetry('generateContent', () => ai.models.generateContent(request));
  console.log(JSON.stringify({ generationModel: MODEL, embeddingModel: EMBEDDING_MODEL }));

  await check('text', async () => {
    const response = await generate({ model: MODEL, contents: 'In one short sentence, what is casual leave?' });
    return { ok: Boolean(response.text?.trim()), text: response.text, ...usage(response) };
  });

  await check('structured-output', async () => {
    const Schema = z.object({
      matchScore: z.number().int().min(0).max(100),
      decision: z.enum(['SHORTLIST', 'HOLD', 'REJECT']),
      interviewQuestions: z.array(z.string().min(1)).length(3),
    });
    const response = await generate({
      model: MODEL,
      contents: 'Job: React developer. Resume: "Built a React dashboard used by 200 staff." Assess the fit and write three short questions.',
      config: { responseMimeType: 'application/json', responseJsonSchema: z.toJSONSchema(Schema) },
    });
    const parsed = Schema.safeParse(JSON.parse(response.text));
    return { ok: parsed.success, output: parsed.data ?? parsed.error.issues, ...usage(response) };
  });

  await check('function-calling', async () => {
    const tools = [{
      functionDeclarations: [{
        name: 'addNumbers',
        description: 'Adds two integers and returns the sum.',
        parametersJsonSchema: {
          type: 'object',
          properties: { a: { type: 'integer' }, b: { type: 'integer' } },
          required: ['a', 'b'],
        },
      }],
    }];
    const contents = [{ role: 'user', parts: [{ text: 'Use the tool to add 1234 and 4321, then state the result.' }] }];
    const first = await generate({
      model: MODEL,
      contents,
      config: { tools, toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO } } },
    });
    const call = first.functionCalls?.[0];
    if (call?.name !== 'addNumbers') return { ok: false, reason: 'No function call returned', ...usage(first) };

    const { a, b } = z.object({ a: z.number().int(), b: z.number().int() }).parse(call.args);
    // Returning the model turn unmodified preserves its thought signatures.
    contents.push(first.candidates[0].content);
    contents.push({ role: 'user', parts: [{ functionResponse: { id: call.id, name: call.name, response: { sum: a + b } } }] });
    const second = await generate({ model: MODEL, contents, config: { tools } });
    return {
      ok: (second.text ?? '').replace(/\D/g, '').includes('5555'),
      call: { name: call.name, args: call.args },
      finalText: second.text,
      firstTurn: usage(first),
      secondTurn: usage(second),
    };
  });

  await check('embeddings', async () => {
    // One request per text, so each text is certain to get its own vector.
    const embed = async (text) => {
      const response = await withRetry('embedContent', () =>
        ai.models.embedContent({ model: EMBEDDING_MODEL, contents: text, config: { outputDimensionality: DIMENSIONS } }));
      return response.embeddings[0].values;
    };
    const [query, related, unrelated] = await Promise.all([
      embed('How many days off can I take in a row?'),
      embed('Casual Leave (CL) is capped at 2 consecutive days per request.'),
      embed('Economy flights are reimbursed on uploading valid GST invoices.'),
    ]);
    const valid = [query, related, unrelated].every((v) => v.length === DIMENSIONS && v.every(Number.isFinite));
    const relatedScore = cosine(query, related);
    const unrelatedScore = cosine(query, unrelated);
    return { ok: valid && relatedScore > unrelatedScore, dimensions: query.length, relatedScore, unrelatedScore };
  });
}

main().catch((error) => {
  console.log(JSON.stringify({ check: 'failure', ok: false, message: redact(error.message) }));
  process.exitCode = 1;
});
