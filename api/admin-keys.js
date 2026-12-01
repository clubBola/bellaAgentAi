const { readDB, writeDB, parseBody } = require("./_db");

function isOwner(db, ownerId) {
  const u = db.users.find((user) => user.id === ownerId);
  return u && u.role === "owner";
}

module.exports = async function handler(req, res) {
  try {
    const db = readDB();

    if (req.method === "GET") {
      const ownerId = req.query.ownerId;
      if (!isOwner(db, ownerId)) {
        return res.status(403).json({ error: "Akses ditolak. Khusus Owner." });
      }
      return res.status(200).json({ apiKeys: db.apiKeys });
    }

    if (req.method === "POST") {
      const { ownerId, action, label, endpoint, key, model, keyId } = parseBody(req);
      if (!isOwner(db, ownerId)) {
        return res.status(403).json({ error: "Akses ditolak. Khusus Owner." });
      }

      if (action === "check") {
        const target = keyId ? db.apiKeys.find((k) => k.id === keyId) : { endpoint, key };
        if (!target || !target.endpoint || !target.key) {
          return res.status(400).json({ error: "Endpoint atau API Key tidak lengkap." });
        }
        const cleanEndpoint = target.endpoint.replace(/\/$/, "");
        const apiRes = await fetch(`${cleanEndpoint}/models`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${target.key}`,
            "Content-Type": "application/json"
          }
        });

        if (!apiRes.ok) {
          const errText = await apiRes.text();
          return res.status(200).json({
            valid: false,
            status: apiRes.status,
            message: `API Key ditolak atau endpoint bermasalah (${apiRes.status}): ${errText.slice(0, 150)}`,
            models: []
          });
        }

        const data = await apiRes.json();
        const models = Array.isArray(data.data)
          ? data.data.map((m) => m.id)
          : Array.isArray(data.models)
          ? data.models
          : [];

        return res.status(200).json({
          valid: true,
          status: apiRes.status,
          message: `API Key AKTIF! Ditemukan ${models.length} model tersedia.`,
          models
        });
      }

      if (!endpoint || !key) {
        return res.status(400).json({ error: "Endpoint dan API Key wajib diisi." });
      }
      const newKey = {
        id: "key_" + Date.now(),
        label: label || "API Key Baru",
        endpoint: endpoint.trim().replace(/\/$/, ""),
        key: key.trim(),
        model: (model || "gpt-4o-mini").trim(),
        active: true,
        createdAt: new Date().toISOString()
      };
      db.apiKeys.push(newKey);
      writeDB(db);
      return res.status(200).json({ apiKeys: db.apiKeys, added: newKey });
    }

    if (req.method === "PATCH") {
      const { ownerId, keyId, label, endpoint, key, model, active } = parseBody(req);
      if (!isOwner(db, ownerId)) {
        return res.status(403).json({ error: "Akses ditolak. Khusus Owner." });
      }
      const idx = db.apiKeys.findIndex((k) => k.id === keyId);
      if (idx === -1) {
        return res.status(404).json({ error: "API Key tidak ditemukan." });
      }
      if (label !== undefined) db.apiKeys[idx].label = label;
      if (endpoint !== undefined) db.apiKeys[idx].endpoint = endpoint.trim().replace(/\/$/, "");
      if (key !== undefined) db.apiKeys[idx].key = key.trim();
      if (model !== undefined) db.apiKeys[idx].model = model.trim();
      if (typeof active === "boolean") db.apiKeys[idx].active = active;

      writeDB(db);
      return res.status(200).json({ apiKeys: db.apiKeys });
    }

    if (req.method === "DELETE") {
      const ownerId = req.query.ownerId;
      const keyId = req.query.keyId;
      if (!isOwner(db, ownerId)) {
        return res.status(403).json({ error: "Akses ditolak." });
      }
      db.apiKeys = db.apiKeys.filter((k) => k.id !== keyId);
      writeDB(db);
      return res.status(200).json({ apiKeys: db.apiKeys });
    }

    return res.status(405).json({ error: "Method tidak diizinkan." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error." });
  }
};
