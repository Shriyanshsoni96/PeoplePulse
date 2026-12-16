const { Schema, model } = require('mongoose');
const { text, id } = require('./fields');

const messageSchema = new Schema(
  {
    role: { type: String, required: true, enum: ['user', 'assistant'] },
    content: text,
    traceId: text,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const conversationSchema = new Schema(
  {
    conversationId: id,
    employeeId: { ...text, index: true, immutable: true },
    messages: [messageSchema],
  },
  { timestamps: true },
);

module.exports = model('Conversation', conversationSchema, 'conversations');
