import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import dotenv from "dotenv";
import { closeDatabase, connectToDatabase } from "../db.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDirectory, "..", "..", ".env") });

async function createVectorIndex() {
  const dimensions = Number(process.env.EMBEDDING_DIMENSIONS || 768);
  if (!Number.isInteger(dimensions) || dimensions < 1) {
    throw new Error("EMBEDDING_DIMENSIONS must be a positive integer.");
  }

  const database = await connectToDatabase();
  const collectionName = process.env.MONGODB_COLLECTION || "chunks";

  const exists = await database
    .listCollections({ name: collectionName })
    .hasNext();
  if (!exists) await database.createCollection(collectionName);
  const collection = database.collection(collectionName);
  

  const indexName = process.env.VECTOR_INDEX_NAME || "chunk_vector_index";
  const definition = {
    fields: [
      {
        type: "vector",
        path: "embedding",
        numDimensions: dimensions,
        similarity: "cosine",
      },
      { type: "filter", path: "source" },
      { type: "filter", path: "documentId" },
    ],
  };

  const existingIndexes = await collection.listSearchIndexes().toArray();
  if (existingIndexes.some((index) => index.name === indexName)) {
    console.log(`Vector search index "${indexName}" already exists.`);
    return;
  }

  await collection.createSearchIndex({
    name: indexName,
    type: "vectorSearch",
    definition,
  });
  console.log(
    `Created vector search index "${indexName}". It may take a minute to become queryable.`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  createVectorIndex()
    .catch((error) => {
      console.error("Failed to create the vector search index:", error);
      process.exitCode = 1;
    })
    .finally(closeDatabase);
}

export { createVectorIndex };
