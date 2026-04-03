const fs = require("fs");
const path = require("path");
const { PDFParse } = require("pdf-parse");

const CHATBOT_DATA_DIR = path.join(__dirname, "..", "public", "chatbotdata");


const STOPWORDS = new Set([
  "tôi", "bạn", "có", "thể", "là", "và", "của", "cho", "với", "được", "không", "các",
  "một", "những", "này", "đó", "đã", "đang", "sẽ", "thì", "hay", "hoặc", "như", "từ",
  "tại", "về", "để", "trong", "khi", "nếu", "gì", "đi", "em", "anh", "chị", "ơi", "ạ",
  "the", "a", "an", "is", "are", "was", "were", "to", "of", "in", "for", "on", "with",
]);

const MIN_TOKEN_LEN = 2;
const DEFAULT_TOP_K = 5;
const DEFAULT_MIN_SCORE = 1;

let documents = [];

async function loadPDF(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const parser = new PDFParse({ data: dataBuffer });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
}

function chunkText(text, size = 500) {
  const chunks = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

function tokenizeQuery(raw) {
  const trimmed = raw.trim().toLowerCase();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  const keywords = [];
  for (const p of parts) {
    const w = p.replace(/[^\p{L}\p{N}]/gu, "");
    if (w.length < MIN_TOKEN_LEN) continue;
    if (STOPWORDS.has(w)) continue;
    keywords.push(w);
  }
  return [...new Set(keywords)];
}

function scoreChunk(chunkLower, keywords) {
  let score = 0;
  for (const kw of keywords) {
    if (chunkLower.includes(kw)) score += 1;
  }
  return score;
}

async function initRAG() {
  if (!fs.existsSync(CHATBOT_DATA_DIR)) {
    throw new Error(`Thư mục không tồn tại: ${CHATBOT_DATA_DIR}`);
  }

  const pdfFiles = fs
    .readdirSync(CHATBOT_DATA_DIR)
    .filter((f) => f.toLowerCase().endsWith(".pdf"));

  if (pdfFiles.length === 0) {
    throw new Error(`Không có file .pdf trong ${CHATBOT_DATA_DIR}`);
  }

  const parts = [];
  for (const name of pdfFiles) {
    const fullPath = path.join(CHATBOT_DATA_DIR, name);
    const text = await loadPDF(fullPath);
    parts.push(text);
  }

  const combined = parts.join("\n\n");
  documents = chunkText(combined);
}

/**
 * @returns {{
 *   context: string,
 *   chunksReturned: number,
 *   scoreMax: number,
 *   hasContext: boolean,
 *   keywords: string[]
 * }}
 */
function retrieveForQuery(query) {
  const topK = Number(process.env.RAG_TOP_K || DEFAULT_TOP_K);
  const minScore = Number(process.env.MIN_RETRIEVAL_SCORE || DEFAULT_MIN_SCORE);

  let keywords = tokenizeQuery(query);
  if (keywords.length === 0) {
    const fallback = query.trim().toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "");
    const single = fallback.split(/\s+/).find((w) => w.length >= MIN_TOKEN_LEN);
    if (single) keywords = [single];
  }

  const queryLower = query.trim().toLowerCase();
  const scored = documents.map((doc) => {
    const lower = doc.toLowerCase();
    let s = keywords.length ? scoreChunk(lower, keywords) : 0;
    if (queryLower.length >= 3 && lower.includes(queryLower)) {
      s += Math.max(keywords.length, 1);
    }
    return { doc, score: s };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ?? 0;
  const picked = scored.filter((x) => x.score > 0).slice(0, topK);
  const context = picked.map((x) => x.doc).join("\n");
  const chunksReturned = picked.length;
  const hasContext = best >= minScore && chunksReturned > 0;

  return {
    context,
    chunksReturned,
    scoreMax: best,
    hasContext,
    keywords,
  };
}


function searchDocs(query) {
  return retrieveForQuery(query).context;
}

module.exports = { initRAG, searchDocs, retrieveForQuery };
