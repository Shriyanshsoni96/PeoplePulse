const { Schema, model } = require('mongoose');
const { text, id } = require('./fields');

const policyChunkSchema = new Schema(
  {
    chunkId: id,
    documentId: { ...text, index: true },
    title: text,
    content: text,
    embedding: {
      type: [Number],
      required: true,
      validate: {
        validator: (values) => values.length > 0 && values.every(Number.isFinite),
        message: 'embedding must be a non-empty list of finite numbers',
      },
    },
    embeddingModel: text,
    contentHash: text,
  },
  { timestamps: true },
);

module.exports = model('PolicyChunk', policyChunkSchema, 'policy_chunks');
