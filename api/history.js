const { readDB, writeDB } = require("./_db");

module.exports = async function handler(req, res) {
  try {
    const db = readDB();
    const userId = req.query.userId;

    if (req.method === "GET") {
      const userHistories = db.histories
        .filter((h) => h.userId === userId)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      return res.status(200).json({ histories: userHistories });
    }

    if (req.method === "DELETE") {
      const sessionId = req.query.sessionId;
      db.histories = db.histories.filter(
        (h) => !(h.id === sessionId && h.userId === userId)
      );
      writeDB(db);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: "Method tidak diizinkan." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error." });
  }
};
