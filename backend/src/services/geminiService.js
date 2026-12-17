const { GoogleGenAI } = require('@google/genai');
const { z } = require('zod');
const { AppError } = require('../utils/errors');
const { withRetry } = require('../utils/retry');
const logger = require('../utils/logger');

const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);

const isTimeout = (error) => error.name === 'TimeoutError' || error.name === 'AbortError';
const isNetworkError = (error) =>
  /^(ECONN|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|UND_ERR)/.test(error.code ?? error.cause?.code ?? '') ||
  /fetch failed/i.test(error.message);
const isTransient = (error) => !isTimeout(error) && (TRANSIENT_STATUSES.has(error.status) || isNetworkError(error));

function toAppError(error) {
  const wrap = (status, code, message) => new AppError(status, code, message, { cause: error });
  if (isTimeout(error)) return wrap(502, 'AI_TIMEOUT', 'The AI provider did not respond in time.');
  if (error.status === 429) return wrap(429, 'AI_RATE_LIMITED', 'The AI provider rate limit was reached. Try again shortly.');
  if (error.status === 401 || error.status === 403 || /API key not valid/i.test(error.message)) {
    return wrap(502, 'AI_AUTH_FAILED', 'The AI provider rejected the configured credentials.');
  }
  if (error.status === 404) return wrap(502, 'AI_MODEL_UNAVAILABLE', 'The configured AI model is not available.');
  if (isTransient(error)) return wrap(502, 'AI_UNAVAILABLE', 'The AI provider is temporarily unavailable.');
  return wrap(502, 'AI_REQUEST_FAILED', 'The AI provider could not process the request.');
}

// Counts come straight from the provider; null means it did not report them.
function readUsage(response) {
  const usage = response.usageMetadata;
  return {
    promptTokens: usage?.promptTokenCount ?? null,
    completionTokens: usage?.candidatesTokenCount ?? null,
    thoughtTokens: usage?.thoughtsTokenCount ?? null,
    totalTokens: usage?.totalTokenCount ?? null,
  };
}

// Visible text only: thought parts are private model reasoning.
function readText(content) {
  return (content?.parts ?? [])
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join('');
}

function createGeminiService(env, client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })) {
  let status = { state: 'unverified', checkedAt: null, verifiedBy: null, errorCode: null };
  const recordStatus = (verifiedBy, errorCode = null) => {
    status = {
      state: errorCode ? 'unavailable' : 'available',
      checkedAt: new Date().toISOString(),
      verifiedBy,
      errorCode,
    };
  };

  // Single path for every provider call. AI_TIMEOUT_MS covers all attempts and delays
  // together; a workflow making several calls can pass an earlier `deadline`. One hung
  // attempt is cut off after AI_ATTEMPT_TIMEOUT_MS. Only the provider call is retried:
  // tools run outside this function, so a retry can never repeat a saved action.
  async function callProvider(operation, model, send, deadline = Infinity) {
    try {
      const result = await withRetry(send, {
        deadline: Math.min(deadline, Date.now() + env.AI_TIMEOUT_MS),
        attemptTimeoutMs: env.AI_ATTEMPT_TIMEOUT_MS,
        isTransient,
        onRetry: ({ attempt, delayMs, timedOut, error }) =>
          logger.warn('ai_retry', { operation, model, attempt, delayMs, timedOut, providerStatus: error.status ?? null }),
      });
      recordStatus(operation);
      return result;
    } catch (cause) {
      const error = toAppError(cause);
      // A rejected request says nothing about whether the provider is up.
      if (error.code !== 'AI_REQUEST_FAILED') recordStatus(operation, error.code);
      logger.error('ai_call_failed', { operation, model, code: error.code, providerStatus: cause.status ?? null });
      throw error;
    }
  }

  async function generateStructuredOutput({ model = env.GEMINI_MODEL, systemInstruction, contents, schema, deadline }) {
    const response = await callProvider(
      'generateStructuredOutput',
      model,
      (abortSignal) =>
        client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseJsonSchema: z.toJSONSchema(schema),
            abortSignal,
          },
        }),
      deadline,
    );

    const usage = readUsage(response);
    let json;
    try {
      json = JSON.parse(readText(response.candidates?.[0]?.content));
    } catch (cause) {
      throw new AppError(502, 'AI_INVALID_OUTPUT', 'The AI response was not valid JSON.', { cause, usage });
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw new AppError(502, 'AI_INVALID_OUTPUT', 'The AI response did not match the required structure.', {
        cause: parsed.error,
        usage,
      });
    }
    return { data: parsed.data, usage, model };
  }

  // One model turn only. The caller owns the loop, so the SDK can never run tools itself.
  async function generateWithTools({
    model = env.GEMINI_MODEL,
    systemInstruction,
    contents,
    functionDeclarations,
    toolMode = 'AUTO',
    deadline,
  }) {
    const response = await callProvider(
      'generateWithTools',
      model,
      (abortSignal) =>
        client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            tools: [{ functionDeclarations }],
            toolConfig: { functionCallingConfig: { mode: toolMode } },
            automaticFunctionCalling: { disable: true },
            abortSignal,
          },
        }),
      deadline,
    );

    const usage = readUsage(response);
    const content = response.candidates?.[0]?.content;
    if (!content?.parts?.length) {
      throw new AppError(502, 'AI_INVALID_OUTPUT', 'The AI returned an empty response.', { usage });
    }
    return {
      // Append this unmodified to the conversation: it carries required thought signatures.
      content,
      text: readText(content),
      functionCalls: content.parts.filter((part) => part.functionCall).map((part) => part.functionCall),
      usage,
      model,
    };
  }

  async function generateEmbedding(text, { deadline } = {}) {
    const model = env.GEMINI_EMBEDDING_MODEL;
    const dimensions = env.GEMINI_EMBEDDING_DIMENSIONS;
    const response = await callProvider(
      'generateEmbedding',
      model,
      (abortSignal) =>
        client.models.embedContent({ model, contents: text, config: { outputDimensionality: dimensions, abortSignal } }),
      deadline,
    );
    const embedding = response.embeddings?.[0]?.values;
    const usable =
      embedding?.length === dimensions && embedding.every(Number.isFinite) && embedding.some((value) => value !== 0);
    if (!usable) throw new AppError(502, 'AI_INVALID_EMBEDDING', 'The AI provider returned an unusable embedding.');
    return { embedding, model, dimensions };
  }

  // Looks up each configured model's metadata: proves that the key and model ids work
  // without spending generation tokens. It does not prove generation quota is available.
  async function verifyConnection() {
    const models = [
      ...new Set([env.GEMINI_MODEL, env.GEMINI_ATS_MODEL, env.GEMINI_HR_MODEL, env.GEMINI_EMBEDDING_MODEL]),
    ];
    await callProvider('modelMetadata', models.join(','), (abortSignal) =>
      Promise.all(models.map((model) => client.models.get({ model, config: { abortSignal } }))),
    );
    return status;
  }

  return { generateStructuredOutput, generateWithTools, generateEmbedding, verifyConnection, getStatus: () => status };
}

module.exports = { createGeminiService };
