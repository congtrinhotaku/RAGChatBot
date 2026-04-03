const { retrieveForQuery } = require("../config/rag");
const { answerWithRAG, getFallbackMessage } = require("../services/ragAnswer");
const { recordUnansweredQuestion } = require("../services/unansweredLog");

function isOllamaConnectionError(err) {
  const code = err?.code || err?.cause?.code;
  if (code === "ECONNREFUSED" || code === "ENOTFOUND") return true;
  const msg = String(err?.message || "");
  return /ECONNREFUSED|fetch failed|Failed to fetch/i.test(msg);
}

async function query(req, res, next) {
  try {
    const userQuery = req.body.query;
    if (!userQuery || typeof userQuery !== "string" || !userQuery.trim()) {
      return res.status(400).json({
        error: "Bad Request",
        message: "Trường 'query' là bắt buộc và phải là chuỗi không rỗng.",
      });
    }

    const includeContext =
      req.body.includeContext === true ||
      req.query.includeContext === "true";

    const trimmed = userQuery.trim();
    const retrieval = retrieveForQuery(trimmed);

    if (!retrieval.hasContext) {
      

      const body = {
        query: trimmed,
        answer: getFallbackMessage(),
        hasContext: false,
        chunksReturned: 0,
        scoreMax: retrieval.scoreMax,
        usedLlm: false,
      };
      if (includeContext) {
        body.context = "";
      }
      return res.json(body);
    }

    let result;
    try {
      result = await answerWithRAG({
        query: trimmed,
        retrieval,
      });
    } catch (err) {
      if (isOllamaConnectionError(err)) {
        return res.status(503).json({
          error: "Service Unavailable",
          message:
            "Không kết nối được Ollama. Hãy chạy Ollama, kéo model (ví dụ: ollama pull llama3) và kiểm tra OLLAMA_BASE_URL.",
        });
      }
      throw err;
    }

    const { answer, hasContext, usedLlm } = result;

    const body = {
      query: trimmed,
      answer,
      hasContext,
      chunksReturned: retrieval.chunksReturned,
      scoreMax: retrieval.scoreMax,
      usedLlm,
    };
    if (includeContext) {
      body.context = retrieval.context;
    }

    return res.json(body);
  } catch (err) {
    next(err);
  }
}

module.exports = { query };
