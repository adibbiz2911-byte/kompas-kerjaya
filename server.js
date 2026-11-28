// Kompas Kerjaya - kuiz berbayar dengan CHIP + laporan PDF melalui emel.
// Jalankan: node --env-file=.env server.js
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const { publicQuestions, validateAnswers, score, QUIZ_VERSION } = require("./lib/quiz");
// Pesanan lama (sebelum medan quizVersion wujud) dikira dengan kuiz versi 1
const scoreOrder = (o) => score(o.answers, o.quizVersion || 1);
const { TYPES } = require("./lib/content");
const { buildReport } = require("./lib/report");
const chip = require("./lib/chip");
const { sendReport } = require("./lib/email");
const store = require("./lib/store");

const PORT = Number(process.env.PORT || 3000);
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
const PRICE_CENTS = Number(process.env.PRICE_CENTS || 1000);
const PUBLIC = path.join(__dirname, "public");

const required = ["CHIP_SECRET_KEY", "CHIP_BRAND_ID", "RESEND_API_KEY", "EMAIL_FROM"];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) console.warn("AMARAN: tetapan .env belum lengkap:", missing.join(", "));

// ---------- utiliti ----------
const json = (res, code, data) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" }); res.end(JSON.stringify(data)); };
const isEmail = (s) => typeof s === "string" && s.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const validOrderId = (s) => typeof s === "string" && /^[a-f0-9]{24}$/.test(s);

function readBody(req, limit = 20000) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new Error("too_large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
const parseJson = (buf) => { try { return JSON.parse(buf.toString("utf8")); } catch { return null; } };

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };
function serveStatic(req, res, pathname) {
  const rel = pathname === "/" ? "index.html" : decodeURIComponent(pathname).replace(/^\/+/, "");
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) return json(res, 403, { error: "forbidden" });
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Tidak dijumpai"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}

// ---------- penghantaran laporan (idempotent) ----------
const inflight = new Map();

function fulfill(orderId) {
  if (inflight.has(orderId)) return inflight.get(orderId);
  const p = (async () => {
    const order = store.get(orderId);
    if (!order) throw new Error("order_not_found");
    if (order.emailed) return order;

    // Sentiasa sahkan terus dengan CHIP, jangan percaya data dari browser
    if (!order.paid) {
      const purchase = await chip.getPurchase(order.purchaseId);
      if (purchase.status !== "paid") return order;
      if (purchase.reference !== orderId) throw new Error("reference_mismatch");
      if (purchase.purchase && Number(purchase.purchase.total) < order.priceCents) throw new Error("amount_mismatch");
      store.put(orderId, { paid: true, paidAt: new Date().toISOString() });
    }

    const o = store.get(orderId);
    const { pct, rank, tie } = scoreOrder(o);
    const pdf = await buildReport({ name: o.name, pct, rank, tie, date: new Date(o.createdAt) });
    await sendReport({ to: o.email, name: o.name, pct, rank, pdf, downloadUrl: `${BASE_URL}/api/report?order=${orderId}` });
    console.log(`Laporan dihantar: ${orderId} -> ${o.email}`);
    return store.put(orderId, { emailed: true, emailedAt: new Date().toISOString() });
  })();
  inflight.set(orderId, p);
  p.finally(() => inflight.delete(orderId)).catch(() => {});
  return p;
}

// ---------- laluan API ----------
async function handle(req, res) {
  const url = new URL(req.url, BASE_URL);
  const p = url.pathname;

  if (req.method === "GET" && p === "/api/questions") return json(res, 200, { questions: publicQuestions(), price: PRICE_CENTS });

  if (req.method === "POST" && p === "/api/teaser") {
    const body = parseJson(await readBody(req));
    const answers = validateAnswers(body?.answers);
    if (!answers) return json(res, 400, { error: "Jawapan tidak lengkap." });
    const { rank } = score(answers);
    const t = TYPES[rank[0]];
    // Hanya dedahkan profil utama. Selebihnya dikunci sehingga bayar.
    return json(res, 200, { nama: t.nama, kod: rank[0], tag: t.tag });
  }

  if (req.method === "POST" && p === "/api/checkout") {
    const body = parseJson(await readBody(req));
    const answers = validateAnswers(body?.answers);
    const name = String(body?.name || "").trim().slice(0, 80);
    const email = String(body?.email || "").trim().toLowerCase();
    if (!answers) return json(res, 400, { error: "Jawapan tidak lengkap." });
    if (!name) return json(res, 400, { error: "Sila isi nama anda." });
    if (!isEmail(email)) return json(res, 400, { error: "Alamat emel tidak sah." });
    if (!body?.consent) return json(res, 400, { error: "Sila tandakan persetujuan notis privasi." });

    const orderId = crypto.randomBytes(12).toString("hex");
    store.put(orderId, { name, email, answers, quizVersion: QUIZ_VERSION, priceCents: PRICE_CENTS, paid: false, emailed: false, createdAt: new Date().toISOString(), marketingOptIn: !!body?.marketing });
    try {
      const purchase = await chip.createPurchase({ orderId, email, name, priceCents: PRICE_CENTS, baseUrl: BASE_URL });
      store.put(orderId, { purchaseId: purchase.id });
      return json(res, 200, { checkout_url: purchase.checkout_url, order: orderId });
    } catch (e) {
      console.error(e.message);
      return json(res, 502, { error: "Tidak dapat menyambung ke sistem pembayaran. Cuba lagi sebentar." });
    }
  }

  if (req.method === "POST" && p === "/api/chip/callback") {
    const raw = await readBody(req, 200000);
    if (!(await chip.verifySignature(raw, req.headers["x-signature"]))) {
      console.warn("Callback ditolak: tandatangan tidak sah");
      return json(res, 401, { error: "invalid_signature" });
    }
    const data = parseJson(raw);
    const orderId = data?.reference;
    if (!validOrderId(orderId) || !store.get(orderId)) return json(res, 200, { ignored: true });
    if (data.status !== "paid") return json(res, 200, { ignored: true });
    try {
      await fulfill(orderId);
      return json(res, 200, { ok: true });
    } catch (e) {
      console.error("Gagal proses callback:", orderId, e.message);
      return json(res, 500, { error: "retry" }); // CHIP akan cuba semula
    }
  }

  if (req.method === "GET" && p === "/api/status") {
    const orderId = url.searchParams.get("order");
    if (!validOrderId(orderId) || !store.get(orderId)) return json(res, 404, { error: "Pesanan tidak dijumpai." });
    try {
      const o = await fulfill(orderId); // sandaran jika callback lambat
      const out = { paid: !!o.paid, emailed: !!o.emailed, email: o.email };
      if (o.paid) { const { rank } = scoreOrder(o); out.profil = `${TYPES[rank[0]].nama} + ${TYPES[rank[1]].nama}`; }
      return json(res, 200, out);
    } catch (e) {
      console.error("Status:", orderId, e.message);
      const o = store.get(orderId);
      return json(res, 200, { paid: !!o.paid, emailed: false, email: o.email, error: "Laporan sedang diproses." });
    }
  }

  if (req.method === "GET" && p === "/api/report") {
    const orderId = url.searchParams.get("order");
    const o = validOrderId(orderId) && store.get(orderId);
    if (!o || !o.paid) return json(res, 403, { error: "Laporan hanya tersedia selepas bayaran disahkan." });
    const { pct, rank, tie } = scoreOrder(o);
    const pdf = await buildReport({ name: o.name, pct, rank, tie, date: new Date(o.createdAt) });
    res.writeHead(200, { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="Laporan-Kompas-Kerjaya.pdf"' });
    return res.end(pdf);
  }

  if (req.method === "GET" && !p.startsWith("/api/")) return serveStatic(req, res, p);
  json(res, 404, { error: "not_found" });
}

http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) json(res, e.message === "too_large" ? 413 : 500, { error: "Ralat pelayan." });
  });
}).listen(PORT, () => console.log(`Kompas Kerjaya berjalan di ${BASE_URL} (port ${PORT})`));
