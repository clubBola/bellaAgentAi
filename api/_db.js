const fs = require("fs");
const path = require("path");

const SOURCE_DB = path.join(process.cwd(), "database.json");
const RUNTIME_DB = process.env.VERCEL
  ? path.join("/tmp", "database.json")
  : SOURCE_DB;

const DEFAULT_DB = {
  users: [
    {
      id: "usr_owner_001",
      username: "owner",
      name: "Owner Xata",
      password: "owner123",
      role: "owner",
      xp: 9900,
      level: 100,
      bio: "Pemilik & Pengendali Utama Agent Ai - Bella",
      createdAt: "2026-01-01T00:00:00.000Z"
    }
  ],
  apiKeys: [
    {
      id: "key_xata_primary",
      label: "Xata Router Primary (Hermes)",
      endpoint: "https://api-appsheetrouter.qxifii.easypanel.host/v1",
      key: "sk-d96c5ad3c5aa7273-dqxkuk-e29249a4",
      model: "gpt-4o-mini",
      active: true,
      createdAt: "2026-01-01T00:00:00.000Z"
    }
  ],
  histories: []
};

function ensureDbFile() {
  if (!fs.existsSync(RUNTIME_DB)) {
    if (fs.existsSync(SOURCE_DB)) {
      fs.copyFileSync(SOURCE_DB, RUNTIME_DB);
    } else {
      fs.writeFileSync(RUNTIME_DB, JSON.stringify(DEFAULT_DB, null, 2), "utf-8");
    }
  }
}

function readDB() {
  ensureDbFile();
  try {
    const raw = fs.readFileSync(RUNTIME_DB, "utf-8");
    return JSON.parse(raw);
  } catch {
    fs.writeFileSync(RUNTIME_DB, JSON.stringify(DEFAULT_DB, null, 2), "utf-8");
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }
}

function writeDB(data) {
  ensureDbFile();
  fs.writeFileSync(RUNTIME_DB, JSON.stringify(data, null, 2), "utf-8");
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function calculateLevel(xp) {
  const level = Math.floor((xp || 0) / 100) + 1;
  return Math.min(100, Math.max(1, level));
}

function getRankTitle(level) {
  if (level >= 90) return "Grandmaster Bella";
  if (level >= 70) return "Arsitek AI";
  if (level >= 50) return "Pro Kreator";
  if (level >= 30) return "Spesialis Digital";
  if (level >= 15) return "Penjelajah Aktif";
  if (level >= 5) return "Pemula Berbakat";
  return "Pendatang Baru";
}

module.exports = {
  readDB,
  writeDB,
  parseBody,
  calculateLevel,
  getRankTitle
};
