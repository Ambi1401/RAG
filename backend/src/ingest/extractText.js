import fs from "node:fs/promises";
import path from "node:path";
import pdfParse from "pdf-parse/lib/pdf-parse.js";


async function extractText(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  let text;
  if (extension === ".pdf") {
    const buffer = await fs.readFile(filePath);
    const parsed = await pdfParse(buffer);
    text = parsed.text;
  } else if (extension === ".txt" || extension === ".md") {
    text = await fs.readFile(filePath, "utf8");
  } else {
    throw new Error(`Unsupported file type: ${extension || "unknown"}`);
  }

  const normalizedText = text.replace(/\u0000/g, "").trim();
  if (!normalizedText) {
    throw new Error("The uploaded file contains no extractable text.");
  }
  return normalizedText;
}

export { extractText };
