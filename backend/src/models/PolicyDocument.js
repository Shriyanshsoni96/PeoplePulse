const { Schema, model } = require('mongoose');
const { text, id } = require('./fields');

const policyDocumentSchema = new Schema(
  { documentId: id, title: text, content: text, contentHash: text },
  { timestamps: true },
);

module.exports = model('PolicyDocument', policyDocumentSchema, 'policy_documents');
