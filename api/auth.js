const { readDB, writeDB, parseBody, calculateLevel, getRankTitle } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method tidak diizinkan." });
  }

  try {
    const { action, username, password, name, bio, userId } = parseBody(req);
    const db = readDB();

    if (action === "register") {
      if (!username || !password || !name) {
        return res.status(400).json({ error: "Nama, username, dan password wajib diisi." });
      }
      const exists = db.users.find(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase()
      );
      if (exists) {
        return res.status(409).json({ error: "Username sudah terdaftar. Gunakan username lain." });
      }
      const newUser = {
        id: "usr_" + Date.now(),
        username: username.trim(),
        name: name.trim(),
        password,
        role: "user",
        xp: 0,
        level: 1,
        bio: "Siap produktif bersama Agent Ai - Bella!",
        createdAt: new Date().toISOString()
      };
      db.users.push(newUser);
      writeDB(db);
      const { password: _, ...safeUser } = newUser;
      return res.status(200).json({
        user: { ...safeUser, rank: getRankTitle(safeUser.level) }
      });
    }

    if (action === "login") {
      const found = db.users.find(
        (u) =>
          u.username.toLowerCase() === String(username || "").trim().toLowerCase() &&
          u.password === password
      );
      if (!found) {
        return res.status(401).json({ error: "Username atau password salah." });
      }
      found.level = calculateLevel(found.xp || 0);
      const { password: _, ...safeUser } = found;
      return res.status(200).json({
        user: { ...safeUser, rank: getRankTitle(safeUser.level) }
      });
    }

    if (action === "updateProfile") {
      const user = db.users.find((u) => u.id === userId);
      if (!user) {
        return res.status(404).json({ error: "User tidak ditemukan." });
      }
      if (name) user.name = name.trim();
      if (bio !== undefined) user.bio = String(bio).trim();
      writeDB(db);
      const { password: _, ...safeUser } = user;
      return res.status(200).json({
        user: { ...safeUser, rank: getRankTitle(safeUser.level) }
      });
    }

    if (action === "me") {
      const user = db.users.find((u) => u.id === userId);
      if (!user) {
        return res.status(404).json({ error: "Sesi tidak ditemukan." });
      }
      const { password: _, ...safeUser } = user;
      return res.status(200).json({
        user: { ...safeUser, rank: getRankTitle(safeUser.level) }
      });
    }

    return res.status(400).json({ error: "Aksi tidak dikenali." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error." });
  }
};
