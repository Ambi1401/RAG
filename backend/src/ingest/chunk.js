function chunkText(text, options = {}) {
  const chunkSize = options.chunkSize || 1000;
  const overlap = options.overlap === undefined ? 150 : options.overlap;

  if (!Number.isInteger(chunkSize) || chunkSize < 1) {
    throw new RangeError("chunkSize must be a positive integer.");
  }
  if (!Number.isInteger(overlap) || overlap < 0 || overlap >= chunkSize) {
    throw new RangeError("overlap must be a non-negative integer smaller than chunkSize.");
  }

  const normalizedText = text.trim();
  if (!normalizedText) {
    return [];
  }

   const chunks = [];
  const step = chunkSize - overlap;
  for (let start = 0; start < normalizedText.length; start += step) {
    const end = start + chunkSize;
    const chunk = normalizedText.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= normalizedText.length) break; // reached the end, no duplicate tail
  }
  return chunks;
}

export { chunkText };
