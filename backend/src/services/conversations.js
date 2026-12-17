const { randomUUID } = require('node:crypto');
const { Conversation } = require('../models');
const { AppError } = require('../utils/errors');
const { companyToday } = require('../utils/dates');

const HISTORY_SENT = 8; // most recent messages given to the model
const HISTORY_KEPT = 50; // most recent messages stored

// The employee is part of the lookup, so another employee's conversation is
// indistinguishable from one that does not exist.
async function loadHistory({ conversationId, employeeId }) {
  if (!conversationId) return [];
  const conversation = await Conversation.findOne({ conversationId, employeeId }).lean();
  if (!conversation) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'The conversation was not found for this employee.');
  return conversation.messages.slice(-HISTORY_SENT).map(({ role, content, createdAt, offer }) => ({
    role,
    content,
    offer,
    day: companyToday(createdAt), // so that an earlier "tomorrow" keeps its meaning
  }));
}

async function saveExchange({ conversationId = `CONV-${randomUUID()}`, employeeId, traceId, userText, assistantText, offer }) {
  const createdAt = new Date();
  const messages = [
    { role: 'user', content: userText, traceId, createdAt },
    { role: 'assistant', content: assistantText, traceId, createdAt, ...(offer && { offer }) },
  ];
  await Conversation.updateOne(
    { conversationId, employeeId },
    { $push: { messages: { $each: messages, $slice: -HISTORY_KEPT } } },
    { upsert: true, runValidators: true },
  );
  return conversationId;
}

module.exports = { loadHistory, saveExchange };
