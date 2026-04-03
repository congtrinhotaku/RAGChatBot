/** OpenAPI 3 — chỉnh sửa tại đây; route không cần khai báo Swagger */
module.exports = {
  openapi: "3.0.0",
  info: { title: "Chat API", version: "1.0.0" },
  servers: [{ url: "/", description: "Cùng origin với Swagger UI" }],
  paths: {
    "/api/rag/query": {
      post: {
        tags: ["RAG"],
        summary: "Hỏi đáp RAG trên tài liệu PDF đã index",
        description:
          "Trả lời bằng Llama (Ollama, local) khi tìm được ngữ cảnh; nếu không khớp tài liệu thì trả thông báo mặc định và ghi câu hỏi vào file JSON (server).",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["query"],
                properties: {
                  query: {
                    type: "string",
                    description: "Câu hỏi hoặc từ khóa",
                  },
                  includeContext: {
                    type: "boolean",
                    description:
                      "Nếu true, trả thêm trường context (ngữ cảnh raw đã truy vấn)",
                    default: false,
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description:
              "Có answer; hasContext false khi không tìm thấy chunk đủ ngưỡng",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    query: { type: "string" },
                    answer: {
                      type: "string",
                      description: "Câu trả lời (LLM hoặc thông báo fallback)",
                    },
                    hasContext: {
                      type: "boolean",
                      description: "Có chunk tài liệu đủ ngưỡng retrieval hay không",
                    },
                    chunksReturned: { type: "integer" },
                    scoreMax: {
                      type: "number",
                      description: "Điểm khớp từ khóa cao nhất trong các chunk",
                    },
                    usedLlm: {
                      type: "boolean",
                      description: "Đã gọi LLM hay chỉ fallback (khi hasContext false)",
                    },
                    context: {
                      type: "string",
                      description: "Chỉ có khi includeContext=true",
                    },
                  },
                },
              },
            },
          },
          400: { description: "Thiếu hoặc không hợp lệ trường query" },
          503: {
            description:
              "Không kết nối được Ollama (LLM local) trong khi đã có ngữ cảnh — kiểm tra Ollama đang chạy và OLLAMA_BASE_URL / OLLAMA_MODEL",
          },
          500: { description: "Lỗi máy chủ" },
        },
      },
    },
  },
};
