function cosineSimilarity(a, b) {
  if (!a.length || a.length !== b.length) throw new RangeError('Vectors must be non-empty and have equal dimensions.');
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const similarity = dot / Math.sqrt(normA * normB);
  if (!Number.isFinite(similarity)) throw new RangeError('Vectors must be finite and have non-zero magnitude.');
  return similarity;
}

module.exports = { cosineSimilarity };
