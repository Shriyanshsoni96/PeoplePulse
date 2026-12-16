const mongoose = require('mongoose');
const { applyDnsFallback } = require('./dns');
const models = require('../models');

const PING_TIMEOUT_MS = 3000;

async function connectDatabase({ uri, dbName }) {
  applyDnsFallback(uri);
  await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: 10000,
    // Fail fast rather than queueing queries while disconnected.
    bufferCommands: false,
    autoCreate: false,
    autoIndex: false,
  });
  // Done explicitly so that unique indexes are guaranteed to exist before the first
  // write relies on them, and any index failure stops startup.
  await Promise.all(
    Object.values(models).map(async (model) => {
      await model.createCollection();
      await model.createIndexes();
    }),
  );
  return mongoose.connection;
}

async function pingDatabase() {
  if (mongoose.connection.readyState !== 1) return false;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(resolve, PING_TIMEOUT_MS, false);
  });
  const ping = mongoose.connection.db.admin().ping().then(() => true, () => false);
  try {
    return await Promise.race([ping, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { connectDatabase, pingDatabase, disconnectDatabase: () => mongoose.disconnect() };
