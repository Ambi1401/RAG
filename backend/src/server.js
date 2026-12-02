import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import multer from "multer";
import { closeDatabase, connectToDatabase } from "./db.js";
import { ingestFile } from "./ingest/pipeline.js";
import { ObjectId } from "mongodb";
import {answerQuestion} from "./ingest/answer.js";
import { searchChunks } from "./ingest/search.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDirectory, "..", ".env") });

const app = express();
const uploadDirectory = path.resolve(currentDirectory, "..", "uploads");
const allowedExtensions = new Set([".pdf", ".txt", ".md"]);

fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (_req, file, callback) => {
      callback(
        null,
        `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`,
      );
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(extension)) {
      const error = new Error(
        "Only PDF, TXT, and Markdown files are supported.",
      );
      error.status = 400;
      callback(error);
      return;
    }
    callback(null, true);
  },
});

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/search", async (req, res, next) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    res.status(400).json({ error: "Query parameter 'q' is required." });
    return;
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 20);
  const source = req.query.source ? String(req.query.source) : undefined;

  try {
    res.json({ results: await searchChunks(q, { limit, source }) });
  } catch (error) {
    next(error);
  }
});
app.get("/api/ask", async (req, res, next) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    res.status(400).json({ error: "Query parameter 'q' is required." });
    return;
  }
  try {
    res.json(await answerQuestion(q));
  } catch (error) {
    next(error);
  }
});

app.post("/api/ingest", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Attach a file using the "file" field.' });
    return;
  }

  try {
    const result = await ingestFile(req.file.path, req.file.originalname);
    res.status(201).json(result);
  } finally {
    await fs.promises.unlink(req.file.path);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  const isUploadError = error instanceof multer.MulterError;
  const status = isUploadError || error.status === 400 ? 400 : 500;
  res.status(status).json({
    error:
      status === 400 ? error.message : "The request could not be completed.",
  });
});

async function startServer() {
  await connectToDatabase();
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, () => {
    console.log(`RAG API listening on port ${port}`);
  });

  const shutdown = () => {
    server.close(async (error) => {
      if (error) {
        console.error("Failed to stop the HTTP server:", error);
        process.exitCode = 1;
      }
      await closeDatabase();
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  startServer().catch((error) => {
    console.error("Failed to start the RAG API:", error);
    process.exitCode = 1;
  });
}

app.get("/api/documents", async (_req, res, next) => {
  try {
    res.json(
      await getCollection("documents")
        .find({})
        .sort({ uploadedAt: -1 })
        .toArray(),
    );
  } catch (e) {
    next(e);
  }
});

app.delete("/api/documents/:id", async (req, res, next) => {
  try {
    const id = new ObjectId(req.params.id);
    await getCollection().deleteMany({ documentId: id });
    await getCollection("documents").deleteOne({ _id: id });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export { app, startServer };
