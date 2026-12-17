const { createHash } = require('node:crypto');
const { PolicyDocument, PolicyChunk } = require('../models');
const { AppError } = require('../utils/errors');
const { cosineSimilarity } = require('../utils/cosineSimilarity');
const logger = require('../utils/logger');

const MAX_CHUNK_CHARS = 600;
const TOP_RESULTS = 2;

// Text formats that tell the embedding model which side of a search each text is on.
const documentInput = ({ title, content }) => `title: ${title} | text: ${content}`;
const queryInput = (query) => `task: search result | query: ${query}`;

const hash = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

// Groups whole sentences up to the size limit. Rules that qualify each other stay
// together, so a short policy is always one chunk.
function chunkPolicy(content) {
  const chunks = [];
  for (const sentence of content.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
    const last = chunks.length - 1;
    if (last >= 0 && chunks[last].length + sentence.length + 1 <= MAX_CHUNK_CHARS) chunks[last] += ` ${sentence}`;
    else chunks.push(sentence);
  }
  return chunks;
}

// Embeds only chunks that are new or whose text, model or dimensions changed.
async function indexPolicies({ env, gemini }) {
  const { GEMINI_EMBEDDING_MODEL: embeddingModel, GEMINI_EMBEDDING_DIMENSIONS: dimensions } = env;
  const result = { embedded: 0, unchanged: 0, removed: 0 };
  const currentIds = [];

  const documents = await PolicyDocument.find().sort('documentId').lean();
  if (!documents.length) throw new AppError(503, 'NO_POLICIES', 'There are no policy documents to index. Run the seed command first.');

  for (const { documentId, title, content: policy } of documents) {
    for (const [position, content] of chunkPolicy(policy).entries()) {
      const chunkId = `${documentId}#${position + 1}`;
      currentIds.push(chunkId);
      const input = documentInput({ title, content });
      const contentHash = hash(input);
      const existing = await PolicyChunk.findOne({ chunkId }).lean();
      const isCurrent =
        existing?.contentHash === contentHash &&
        existing.embeddingModel === embeddingModel &&
        existing.embedding.length === dimensions;
      if (isCurrent) {
        result.unchanged += 1;
        continue;
      }
      const { embedding } = await gemini.generateEmbedding(input);
      await PolicyChunk.updateOne(
        { chunkId },
        { $set: { documentId, title, content, embedding, embeddingModel, contentHash } },
        { upsert: true, runValidators: true },
      );
      result.embedded += 1;
    }
  }
  result.removed = (await PolicyChunk.deleteMany({ chunkId: { $nin: currentIds } })).deletedCount;
  return result;
}

// Semantic search over the stored vectors. Scores are always returned, because the top
// two of a small policy set can include a chunk that is not actually relevant.
async function searchPolicies({ env, gemini, query, deadline }) {
  const chunks = await PolicyChunk.find({ embeddingModel: env.GEMINI_EMBEDDING_MODEL }).lean();
  const usable = chunks.filter((chunk) => chunk.embedding.length === env.GEMINI_EMBEDDING_DIMENSIONS);
  if (!usable.length) throw new AppError(503, 'POLICY_INDEX_MISSING', 'The policy index is not available.');
  if (usable.length < chunks.length) logger.warn('policy_chunks_skipped', { count: chunks.length - usable.length });

  const { embedding } = await gemini.generateEmbedding(queryInput(query), { deadline });
  return usable
    .map(({ documentId, title, content, embedding: vector }) => ({
      documentId,
      title,
      excerpt: content,
      similarityScore: Number(cosineSimilarity(embedding, vector).toFixed(4)),
    }))
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, TOP_RESULTS);
}

module.exports = { chunkPolicy, indexPolicies, searchPolicies };
