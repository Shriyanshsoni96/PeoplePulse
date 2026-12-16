// Phase 0 check: real Atlas connectivity, write/read and transaction support.
// Only ever touches the dedicated peoplepulse_test database.
const path = require('node:path');
const { randomUUID } = require('node:crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mongoose = require('mongoose');
const { applyDnsFallback } = require('../src/config/dns');

const TEST_DB = 'peoplepulse_test';
const COLLECTION = 'phase0_verification';
const redact = (text) => String(text).replace(/mongodb(\+srv)?:\/\/\S+/gi, '<redacted-uri>');
const report = (check, detail) => console.log(JSON.stringify({ check, ...detail }));

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');

  const dnsFallback = applyDnsFallback(process.env.MONGODB_URI);
  const startedAt = Date.now();
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: TEST_DB,
    serverSelectionTimeoutMS: 15000,
  });
  const { db } = mongoose.connection;
  if (db.databaseName !== TEST_DB) throw new Error('Refusing to run outside the test database');

  const hello = await db.admin().command({ hello: 1 });
  const { version } = await db.admin().command({ buildInfo: 1 });
  report('connect', {
    ok: true,
    ms: Date.now() - startedAt,
    dnsFallback,
    database: db.databaseName,
    serverVersion: version,
    topology: hello.setName ? 'replicaSet' : hello.msg === 'isdbgrid' ? 'sharded' : 'standalone',
  });

  const runId = randomUUID();
  const coll = db.collection(COLLECTION);
  try {
    await coll.insertOne({ runId, kind: 'write-read', value: 42 });
    const found = await coll.findOne({ runId, kind: 'write-read' });
    report('write-read', { ok: found?.value === 42 });

    // Commit must persist writes made across two collections.
    const second = db.collection(`${COLLECTION}_b`);
    await mongoose.connection.transaction(async (session) => {
      await coll.insertOne({ runId, kind: 'txn-commit' }, { session });
      await second.insertOne({ runId, kind: 'txn-commit' }, { session });
    });
    const committed =
      (await coll.countDocuments({ runId, kind: 'txn-commit' })) +
      (await second.countDocuments({ runId, kind: 'txn-commit' }));
    report('transaction-commit', { ok: committed === 2, documentsPersisted: committed });

    // Abort must discard them.
    await mongoose.connection
      .transaction(async (session) => {
        await coll.insertOne({ runId, kind: 'txn-abort' }, { session });
        await second.insertOne({ runId, kind: 'txn-abort' }, { session });
        throw new Error('intentional-abort');
      })
      .catch((error) => {
        if (error.message !== 'intentional-abort') throw error;
      });
    const leaked =
      (await coll.countDocuments({ runId, kind: 'txn-abort' })) +
      (await second.countDocuments({ runId, kind: 'txn-abort' }));
    report('transaction-rollback', { ok: leaked === 0, documentsLeaked: leaked });

    if (found?.value !== 42 || committed !== 2 || leaked !== 0) process.exitCode = 1;
  } finally {
    const removed =
      (await coll.deleteMany({ runId })).deletedCount +
      (await db.collection(`${COLLECTION}_b`).deleteMany({ runId })).deletedCount;
    report('cleanup', { documentsRemoved: removed });
  }
}

main()
  .catch((error) => {
    report('failure', { ok: false, name: error.name, code: error.code, message: redact(error.message) });
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
