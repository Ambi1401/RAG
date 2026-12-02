import { GoogleGenAI } from "@google/genai";

let client;

function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY must be set in the environment.");
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return client;
}

const BATCH_SIZE = 100;

// taskType: "RETRIEVAL_DOCUMENT" for chunks, "RETRIEVAL_QUERY" for the user's question
async function embed(texts, taskType) {
  if (texts.length === 0) return [];

  const model = process.env.EMBEDDING_MODEL || "gemini-embedding-001";
  const dimensions = Number(process.env.EMBEDDING_DIMENSIONS || 768);
  const embeddings = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const response = await getClient().models.embedContent({
      model,
      contents: batch,
      config: { taskType, outputDimensionality: dimensions },
    });

    const vectors = response.embeddings.map((e) => e.values);
    if (vectors.length !== batch.length) {
      throw new Error("The embedding service returned an unexpected number of vectors.");
    }
    embeddings.push(...vectors);
  }
  return embeddings;
}

async function embedTexts(texts) {
  return embed(texts, "RETRIEVAL_DOCUMENT");
}

async function embedQuery(text) {
  const [vector] = await embed([text], "RETRIEVAL_QUERY");
  return vector;
}

export { embedTexts, embedQuery };