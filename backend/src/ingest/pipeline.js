import { getCollection } from "../db.js";
import { chunkText } from "./chunk.js";
import { embedTexts } from "./embed.js";
import { extractText } from "./extractText.js";

export async function ingestFile(filePath, originalName) {
  const documents = getCollection("documents");
  const chunksCol = getCollection("chunks");

  // replace an older upload of the same file
  const old = await documents.findOne({ fileName: originalName });
  if (old) {
    await chunksCol.deleteMany({ documentId: old._id });
    await documents.deleteOne({ _id: old._id });
  }

  const { insertedId: documentId } = await documents.insertOne({
    fileName: originalName,
    status: "processing",
    uploadedAt: new Date(),
  });

  try {
    const text = await extractText(filePath);
    const chunks = chunkText(text);
    const embeddings = await embedTexts(chunks);

    const createdAt = new Date();
    const rows = chunks.map((content, index) => ({
      documentId,
      content,
      embedding: embeddings[index],
      source: originalName,
      chunkIndex: index,
      createdAt,
    }));
    await chunksCol.insertMany(rows);

    await documents.updateOne(
      { _id: documentId },
      { $set: { status: "ready", chunkCount: rows.length } }
    );
    return { documentId, source: originalName, chunksInserted: rows.length };
  } catch (error) {
    await documents.updateOne(
      { _id: documentId },
      { $set: { status: "failed", error: error.message } }
    );
    throw error;
  }
}