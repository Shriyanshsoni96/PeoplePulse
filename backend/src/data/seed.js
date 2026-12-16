const { createHash } = require('node:crypto');
const { Employee, PolicyDocument } = require('../models');
const { EMPLOYEES, POLICY_DOCS } = require('./mockHrData');

const hash = (content) => createHash('sha256').update(content, 'utf8').digest('hex');

// Safe to run repeatedly. Existing employees are never modified, so leave balances
// survive. Policies are rewritten only when their source text or title changes.
async function seedDatabase() {
  const now = new Date();

  const employees = await Employee.bulkWrite(
    Object.values(EMPLOYEES).map(({ id, ...profile }) => ({
      updateOne: {
        filter: { employeeId: id },
        update: { $setOnInsert: { ...profile, createdAt: now, updatedAt: now } },
        upsert: true,
        // Automatic timestamps would touch updatedAt on existing records.
        timestamps: false,
      },
    })),
  );

  const policies = { inserted: 0, updated: 0, unchanged: 0 };
  for (const { id: documentId, title, content } of POLICY_DOCS) {
    const contentHash = hash(content);
    const existing = await PolicyDocument.findOne({ documentId });
    if (!existing) {
      await PolicyDocument.create({ documentId, title, content, contentHash });
      policies.inserted += 1;
    } else if (existing.contentHash !== contentHash || existing.title !== title) {
      await existing.set({ title, content, contentHash }).save();
      policies.updated += 1;
    } else {
      policies.unchanged += 1;
    }
  }

  return {
    employees: { inserted: employees.upsertedCount, unchanged: employees.matchedCount },
    policies,
  };
}

module.exports = { seedDatabase };
