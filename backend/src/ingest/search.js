import { getCollection } from "../db.js";
import { embedQuery } from "./embed.js";

async function searchChunks(query, { limit = 5, source } = {}) {
  const queryVector = await embedQuery(query);

  const stage = {
    index: process.env.VECTOR_INDEX_NAME || "chunk_vector_index", 
    path: "embedding",
    queryVector,
    numCandidates: Math.max(limit * 20, 100),
    limit,
  };
  if (source) stage.filter = { source };

  return getCollection()
    .aggregate([
      { $vectorSearch: stage },
      {
        $project: {
          _id: 0,
          content: 1,
          source: 1,
          chunkIndex: 1,
          score: { $meta: "vectorSearchScore" },
        },
      },
    ])
    .toArray();
}

export { searchChunks };
