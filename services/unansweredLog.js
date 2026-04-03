const fs = require("fs").promises;
const path = require("path");

const defaultLogPath = () =>
  path.join(__dirname, "..", "data", "unanswered-questions.json");

let writeChain = Promise.resolve();

/**
 * Ghi câu hỏi không có đáp án (đọc JSON → push → ghi) theo hàng đợi để tránh race.
 * @param {{ query: string, reason: string }} param0
 */
function recordUnansweredQuestion({ query, reason }) {
  const logPath =
    process.env.UNANSWERED_LOG_PATH || defaultLogPath();

  const entry = {
    query,
    reason,
    recordedAt: new Date().toISOString(),
  };

  writeChain = writeChain
    .then(() => appendEntry(logPath, entry))
    .catch((err) => {
      console.error("unansweredLog:", err);
    });

  return writeChain;
}

async function appendEntry(logPath, entry) {
  await fs.mkdir(path.dirname(logPath), { recursive: true });

  let data = { items: [] };
  try {
    const raw = await fs.readFile(logPath, "utf8");
    data = JSON.parse(raw);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }

  if (!Array.isArray(data.items)) {
    data.items = [];
  }

  data.items.push(entry);
  await fs.writeFile(logPath, JSON.stringify(data, null, 2), "utf8");
}

module.exports = { recordUnansweredQuestion };
