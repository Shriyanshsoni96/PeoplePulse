// Real Gemini API calls through the application service. Uses a small amount of quota.
const test = require('node:test');
const assert = require('node:assert/strict');
const { z } = require('zod');
const { loadEnv } = require('../src/config/env');
const { createGeminiService } = require('../src/services/geminiService');

const env = loadEnv();
const gemini = createGeminiService(env);

test('configured models exist', async () => {
  assert.equal((await gemini.verifyConnection()).state, 'available');
});

test('structured output matches the schema and reports usage', async (t) => {
  const { data, usage } = await gemini.generateStructuredOutput({
    contents: 'Give the capital of France and its approximate population.',
    schema: z.object({ capital: z.string(), population: z.number().int() }),
  });
  assert.match(data.capital, /Paris/i);
  assert.ok(usage.promptTokens > 0 && usage.completionTokens > 0);
  t.diagnostic(JSON.stringify(usage));
});

test('a tool call is returned to us, not executed by the SDK', async (t) => {
  const { functionCalls, usage } = await gemini.generateWithTools({
    contents: [{ role: 'user', parts: [{ text: 'Use the tool to add 2 and 3.' }] }],
    functionDeclarations: [
      {
        name: 'addNumbers',
        description: 'Adds two integers.',
        parametersJsonSchema: {
          type: 'object',
          properties: { a: { type: 'integer' }, b: { type: 'integer' } },
          required: ['a', 'b'],
        },
      },
    ],
  });
  assert.equal(functionCalls[0].name, 'addNumbers');
  assert.equal(functionCalls[0].args.a + functionCalls[0].args.b, 5);
  t.diagnostic(JSON.stringify(usage));
});

test('embeddings use the configured dimensions', async () => {
  const { embedding } = await gemini.generateEmbedding('Casual leave policy');
  assert.equal(embedding.length, env.GEMINI_EMBEDDING_DIMENSIONS);
});

test('a real request is cut off at its deadline', async () => {
  const startedAt = Date.now();
  await assert.rejects(gemini.generateEmbedding('Casual leave policy', { deadline: startedAt + 20 }), { code: 'AI_TIMEOUT' });
  assert.ok(Date.now() - startedAt < 1000);
});
