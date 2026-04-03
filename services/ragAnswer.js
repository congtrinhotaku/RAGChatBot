const { ChatOllama } = require("@langchain/ollama");
const { HumanMessage, SystemMessage } = require("@langchain/core/messages");

const DEFAULT_FALLBACK =
  "Hiện tại tôi chưa có thông tin trong tài liệu về nội dung này. Bạn có thể thử hỏi theo từ khóa khác hoặc quay lại sau khi chúng tôi cập nhật thêm tài liệu.";

function getFallbackMessage() {
  return (process.env.RAG_FALLBACK_MESSAGE || DEFAULT_FALLBACK).trim();
}

function createLocalLlm() {
  return new ChatOllama({
    model: process.env.OLLAMA_MODEL || "llama3",
    baseUrl: process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434",
    temperature: Number(process.env.OLLAMA_TEMPERATURE ?? 0.2),
  });
}

async function generateAnswerFromContext(query, context) {
  const model = createLocalLlm();

  const system = `
    Bạn là cán bộ tư vấn về nhà ở xã hội.

    QUY TẮC BẮT BUỘC:

    1. CHỈ được sử dụng thông tin từ "ngữ cảnh".
    2. KHÔNG được tự suy đoán, KHÔNG được bổ sung thông tin ngoài ngữ cảnh.
    3. Nếu không đủ thông tin, PHẢI trả lời chính xác:
    "Hiện tại, nội dung này chưa có trong cơ sở dữ liệu của chúng tôi."

    4. BẮT BUỘC trả lời bằng TIẾNG VIỆT 100%.
      - Không được dùng tiếng Anh (trừ tên riêng nếu có trong ngữ cảnh)

    5. Trả lời ngắn gọn, rõ ràng, đúng trọng tâm.
    6. Không được viết thêm thông tin suy diễn để làm câu trả lời “hay hơn”.

    Nếu vi phạm bất kỳ quy tắc nào trên, câu trả lời bị xem là sai.
  `.trim();

  const human = `Ngữ cảnh tài liệu:\n${context}\n\nCâu hỏi của người dùng: ${query}`;

  const res = await model.invoke([
    new SystemMessage(system),
    new HumanMessage(human),
  ]);

  const text = typeof res.content === "string" ? res.content : String(res.content);
  return text.trim();
}

async function answerWithRAG({ query, retrieval }) {
  if (!retrieval.hasContext || !retrieval.context.trim()) {
    return {
      answer: getFallbackMessage(),
      hasContext: false,
      usedLlm: false,
    };
  }

  const answer = await generateAnswerFromContext(query, retrieval.context);
  return {
    answer,
    hasContext: true,
    usedLlm: true,
  };
}

module.exports = {
  getFallbackMessage,
  generateAnswerFromContext,
  answerWithRAG,
};
