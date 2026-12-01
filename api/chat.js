const { readDB, writeDB, parseBody, calculateLevel, getRankTitle } = require("./_db");

const MODE_PROMPTS = {
  all: "Kamu adalah Agent Ai - Bella (Hermes Agent AI), asisten cerdas serba bisa berbahasa Indonesia yang ramah, suportif, dan sangat membantu untuk kebutuhan sehari-hari, belajar, kerja, dan kreativitas.",
  coding: "Kamu adalah Agent Ai - Bella mode Senior Software Engineer. Berikan kode yang bersih, modern, lengkap, bebas bug, mudah dicopy, disertai penjelasan singkat cara menjalankannya.",
  tugas: "Kamu adalah Agent Ai - Bella mode Mentor Tugas Sekolah & Kuliah. Bantu menyusun makalah, esai, jawaban soal langkah demi langkah, rumus matematika, dan struktur akademis yang rapi agar siap diekspor ke PDF.",
  video: "Kamu adalah Agent Ai - Bella mode Video Editing Director. Bantu pengguna membuat skrip video, storyboard, saran cut/transisi CapCut/Premiere/DaVinci, serta perintah FFmpeg siap pakai untuk editing video."
};

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method tidak diizinkan." });
  }

  try {
    const {
      userId,
      sessionId,
      message,
      mode = "all",
      imageBase64,
      fileAttachment
    } = parseBody(req);

    const db = readDB();
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      return res.status(401).json({ error: "Silakan login terlebih dahulu." });
    }

    const activeKey = db.apiKeys.find((k) => k.active === true);
    if (!activeKey) {
      return res.status(503).json({
        error: "Semua API Key sedang dinonaktifkan oleh Owner. Hubungi admin."
      });
    }

    let session = db.histories.find((h) => h.id === sessionId && h.userId === userId);
    if (!session) {
      session = {
        id: sessionId || "chat_" + Date.now(),
        userId,
        title: (message || (fileAttachment && fileAttachment.name) || "Sesi Baru").slice(0, 40),
        mode,
        messages: [],
        updatedAt: new Date().toISOString()
      };
      db.histories.push(session);
    }

    let combinedText = message || "";
    if (fileAttachment && fileAttachment.content) {
      combinedText += `\n\n[Lampiran File: ${fileAttachment.name}]\n\`\`\`\n${fileAttachment.content.slice(0, 15000)}\n\`\`\``;
    }

    const systemPrompt = `${MODE_PROMPTS[mode] || MODE_PROMPTS.all}\nNama pengguna saat ini: ${user.name} (Level ${user.level}).`;

    const recentHistory = session.messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.text
    }));

    const currentUserContent = imageBase64
      ? [
          { type: "text", text: combinedText || "Tolong analisa gambar ini." },
          { type: "image_url", image_url: { url: imageBase64 } }
        ]
      : combinedText;

    const endpoint = `${activeKey.endpoint.replace(/\/$/, "")}/chat/completions`;
    const apiRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${activeKey.key}`
      },
      body: JSON.stringify({
        model: activeKey.model || "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          ...recentHistory,
          { role: "user", content: currentUserContent }
        ],
        temperature: 0.7
      })
    });

    if (!apiRes.ok) {
      const errText = await apiRes.text();
      return res.status(apiRes.status).json({
        error: `Gagal menghubungi Hermes Router (${apiRes.status}): ${errText.slice(0, 200)}`
      });
    }

    const aiData = await apiRes.json();
    const reply =
      (aiData.choices && aiData.choices[0] && aiData.choices[0].message && aiData.choices[0].message.content) ||
      "Maaf, Bella tidak menerima jawaban dari server AI.";

    session.messages.push({
      id: "msg_u_" + Date.now(),
      role: "user",
      text: message || (fileAttachment ? `Mengirim file: ${fileAttachment.name}` : "Mengirim foto"),
      hasImage: Boolean(imageBase64),
      fileName: (fileAttachment && fileAttachment.name) || null,
      createdAt: new Date().toISOString()
    });

    session.messages.push({
      id: "msg_a_" + (Date.now() + 1),
      role: "assistant",
      text: reply,
      createdAt: new Date().toISOString()
    });
    session.updatedAt = new Date().toISOString();

    const gainedXp = imageBase64 || fileAttachment ? 40 : 25;
    user.xp = (user.xp || 0) + gainedXp;
    const oldLevel = user.level || 1;
    user.level = calculateLevel(user.xp);
    const leveledUp = user.level > oldLevel;

    writeDB(db);

    const { password: _, ...safeUser } = user;
    return res.status(200).json({
      sessionId: session.id,
      reply,
      gainedXp,
      leveledUp,
      user: { ...safeUser, rank: getRankTitle(user.level) }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error." });
  }
};
