// Hantar emel laporan melalui Resend (https://resend.com). Guna fetch biasa, tiada SDK.
const { TYPES } = require("./content");

const API = process.env.RESEND_API_URL || "https://api.resend.com";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function sendReport({ to, name, rank, pct, pdf, downloadUrl }) {
  const P = TYPES[rank[0]], S = TYPES[rank[1]];
  const bars = rank.map((k) => `<tr><td style="padding:4px 12px 4px 0;font-size:14px">${TYPES[k].nama}</td><td style="padding:4px 0;font-size:14px;font-weight:bold;text-align:right">${pct[k]}%</td></tr>`).join("");
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#14302b;line-height:1.6">
    <p>Assalamualaikum dan salam sejahtera ${esc(name)},</p>
    <p>Terima kasih kerana menjawab kuiz <b>Kompas Kerjaya</b>. Laporan penuh anda dilampirkan bersama emel ini dalam bentuk PDF.</p>
    <div style="border-left:4px solid rgb(${P.warna.map((c) => Math.round(c * 255)).join(",")});padding:12px 16px;background:#f2f6f5;margin:20px 0">
      <div style="font-size:12px;letter-spacing:1px;color:#5b6f6a">PROFIL ANDA</div>
      <div style="font-size:24px;font-weight:bold">${P.nama} + ${S.nama}</div>
      <div style="font-style:italic">${esc(P.tag)}</div>
    </div>
    <table style="border-collapse:collapse">${bars}</table>
    <p>Di dalam laporan, anda akan dapati analisis profil, 8 kerjaya yang sepadan di zaman AI, kemahiran untuk dibangunkan dan pelan tindakan 90 hari.</p>
    <p>Jika lampiran tidak dapat dibuka, muat turun laporan di sini:<br><a href="${downloadUrl}">${downloadUrl}</a></p>
    <p style="color:#5b6f6a;font-size:12px">Laporan ini ialah alat refleksi diri, bukan ujian psikometrik klinikal.</p>
  </div>`;

  const res = await fetch(API + "/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      reply_to: process.env.EMAIL_REPLY_TO || undefined,
      subject: `Laporan Kompas Kerjaya anda: ${P.nama} + ${S.nama}`,
      html,
      attachments: [{ filename: "Laporan-Kompas-Kerjaya.pdf", content: pdf.toString("base64") }],
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

module.exports = { sendReport };
