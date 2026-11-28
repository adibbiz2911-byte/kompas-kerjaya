// Penjana laporan PDF (pdf-lib, tanpa kebergantungan lain).
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
const { TYPES, comboText } = require("./content");
const { ORDER } = require("./quiz");

const W = 595.28, H = 841.89, M = 56; // A4, margin
const INK = rgb(0.08, 0.19, 0.17), MUTED = rgb(0.36, 0.44, 0.42), LINE = rgb(0.85, 0.89, 0.88), SOFT = rgb(0.94, 0.96, 0.95);
const TEAL = rgb(0.06, 0.48, 0.40);

// Buang aksara yang tidak disokong font PDF standard (emoji, tulisan bukan Latin)
const safe = (s) => String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
const col = (c) => rgb(c[0], c[1], c[2]);
const tint = (c, t) => rgb(c[0] + (1 - c[0]) * t, c[1] + (1 - c[1]) * t, c[2] + (1 - c[2]) * t);

async function buildReport({ name, pct, rank, tie = false, date = new Date() }) {
  const doc = await PDFDocument.create();
  doc.setTitle("Laporan Kompas Kerjaya");
  doc.setAuthor("Kompas Kerjaya");
  const F = {
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    ital: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  const P = TYPES[rank[0]], S = TYPES[rank[1]], L = TYPES[rank[5]];
  const pc = col(P.warna);
  const nama = safe(name).trim() || "Peserta";
  const tarikh = date.toLocaleDateString("ms-MY", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });

  let page, y;
  const pages = [];

  function newPage() {
    page = doc.addPage([W, H]);
    pages.push(page);
    y = H - M;
  }
  function ensure(h) { if (y - h < M + 24) newPage(); }

  function wrap(text, font, size, width) {
    const words = safe(text).split(/\s+/);
    const lines = [];
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (font.widthOfTextAtSize(test, size) > width && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  function para(text, { size = 10.5, font = F.reg, color = INK, x = M, width = W - 2 * M, gap = 1.5, after = 10 } = {}) {
    const lines = wrap(text, font, size, width);
    const lh = size * gap;
    for (const ln of lines) {
      ensure(lh);
      page.drawText(ln, { x, y: y - size, size, font, color });
      y -= lh;
    }
    y -= after;
  }
  function eyebrow(text, color = TEAL) {
    ensure(40);
    page.drawText(safe(text).toUpperCase(), { x: M, y: y - 9, size: 8.5, font: F.bold, color });
    y -= 18;
  }
  function h1(text, color = INK) { ensure(50); para(text, { size: 24, font: F.bold, color, gap: 1.2, after: 8 }); }
  function h2(text, color = INK) { ensure(60); y -= 6; para(text, { size: 15, font: F.bold, color, gap: 1.25, after: 6 }); }
  function bullets(items, { color = INK, mark = TEAL } = {}) {
    for (const it of items) {
      const lines = wrap(it, F.reg, 10.5, W - 2 * M - 16);
      ensure(lines.length * 15.75);
      page.drawCircle({ x: M + 4, y: y - 6.5, size: 2.2, color: mark });
      para(it, { x: M + 16, width: W - 2 * M - 16, after: 4, color });
    }
    y -= 6;
  }
  function rule() { ensure(16); page.drawLine({ start: { x: M, y: y - 4 }, end: { x: W - M, y: y - 4 }, thickness: 0.6, color: LINE }); y -= 16; }

  // ---------- Halaman 1: Muka depan ----------
  newPage();
  page.drawRectangle({ x: 0, y: H - 300, width: W, height: 300, color: pc });
  page.drawText("LAPORAN KOMPAS KERJAYA", { x: M, y: H - 80, size: 10, font: F.bold, color: rgb(1, 1, 1) });
  page.drawText(safe(P.nama), { x: M, y: H - 170, size: 48, font: F.bold, color: rgb(1, 1, 1) });
  page.drawText(safe("dengan sisi " + S.nama), { x: M, y: H - 205, size: 20, font: F.reg, color: rgb(1, 1, 1) });
  page.drawText(safe(P.tag), { x: M, y: H - 250, size: 12, font: F.ital, color: rgb(1, 1, 1) });
  y = H - 350;
  para("Disediakan untuk", { size: 10, color: MUTED, after: 2 });
  para(nama, { size: 20, font: F.bold, after: 4 });
  para(tarikh, { size: 10.5, color: MUTED, after: 30 });
  para("Kod profil anda", { size: 10, color: MUTED, after: 2 });
  para(`${rank[0]}-${rank[1]}-${rank[2]}`, { size: 20, font: F.bold, color: pc, after: 30 });
  para("Isi kandungan", { size: 11, font: F.bold, after: 6 });
  ["Ringkasan keputusan dan peta minat", `Profil utama: ${P.nama}`, "Kerjaya yang sepadan di zaman AI", `Profil kedua: ${S.nama}`, "Kemahiran untuk dibangunkan dan cara guna AI", "Pelan tindakan 90 hari", "Profil paling rendah dan soalan refleksi"]
    .forEach((t, i) => para(`${i + 1}.  ${t}`, { size: 10.5, after: 2, color: MUTED }));

  // ---------- Halaman 2: Ringkasan ----------
  newPage();
  eyebrow("Bahagian 1");
  h1("Ringkasan keputusan");
  para("Laporan ini menggunakan model minat kerjaya Holland (RIASEC), teori yang banyak digunakan oleh kaunselor kerjaya di seluruh dunia. Model ini membahagikan minat kerja kepada enam profil. Setiap orang ada campuran keenam-enamnya, tetapi dua atau tiga profil teratas biasanya paling mempengaruhi kepuasan kerja.", { color: MUTED });
  y -= 4;
  // carta bar: bar tertinggi penuh, yang lain ikut kadar (peratus berjumlah 100)
  const top = pct[rank[0]] || 1;
  for (const k of rank) {
    const t = TYPES[k];
    ensure(30);
    page.drawText(safe(t.nama), { x: M, y: y - 12, size: 11, font: F.bold, color: INK });
    page.drawText(safe(t.kod), { x: M, y: y - 24, size: 8, font: F.reg, color: MUTED });
    const bx = M + 120, bw = W - 2 * M - 170;
    page.drawRectangle({ x: bx, y: y - 18, width: bw, height: 10, color: SOFT });
    page.drawRectangle({ x: bx, y: y - 18, width: Math.max(2, (bw * pct[k]) / top), height: 10, color: col(t.warna) });
    const label = `${pct[k]}%`;
    page.drawText(label, { x: W - M - F.bold.widthOfTextAtSize(label, 11), y: y - 17, size: 11, font: F.bold, color: INK });
    y -= 38;
  }
  y -= 6;
  h2(`Kombinasi anda: ${P.nama} + ${S.nama}`);
  para(comboText(rank[0], rank[1]));
  if (tie) para(`Skor ${P.nama} dan ${S.nama} anda sama tinggi. Baca kedua-dua profil dengan teliti, kerana anda sama kuat di kedua-dua arah.`, { font: F.bold });
  para("Cara membaca keputusan ini: peratus menunjukkan bahagian minat anda bagi setiap profil, dan jumlah keenam-enamnya ialah 100%. Ia dikira ikut berapa kerap anda memilih jawapan sesuatu profil apabila profil itu ditawarkan. Ia mengukur minat dan kecenderungan, bukan kecerdasan atau kebolehan. Profil yang rendah tidak bermakna anda tidak boleh berjaya dalam bidang itu, cuma ia mungkin kurang memberi tenaga kepada anda.", { color: MUTED, size: 10 });

  // ---------- Profil utama ----------
  newPage();
  eyebrow("Bahagian 2 - Profil utama", pc);
  h1(P.nama, pc);
  para(P.tag, { font: F.ital, size: 12, after: 12 });
  para(P.ringkasan);
  h2("Kekuatan semula jadi anda");
  bullets(P.kekuatan, { mark: pc });
  h2("Titik buta yang perlu dijaga");
  bullets(P.titikButa, { mark: MUTED });
  h2("Gaya kerja anda");
  para(P.gayaKerja);
  h2("Persekitaran kerja");
  para("Paling sesuai:", { font: F.bold, after: 2 });
  para(P.persekitaranIdeal);
  para("Lebih baik dielakkan:", { font: F.bold, after: 2 });
  para(P.persekitaranElak);

  // ---------- Kerjaya ----------
  newPage();
  eyebrow("Bahagian 3", pc);
  h1("Kerjaya yang sepadan di zaman AI");
  para("Senarai ini dipilih berdasarkan profil utama anda dan permintaan semasa di Malaysia. Label 'Risiko automasi' menunjukkan anggaran sejauh mana tugasan teras kerja itu boleh diambil alih AI dalam 5 hingga 10 tahun akan datang.", { color: MUTED, size: 10 });
  for (const [title, sebab, risiko, laluan] of P.kerjaya) {
    const inner = W - 2 * M - 28;
    const chip = `Risiko automasi: ${risiko}`;
    const cw = F.bold.widthOfTextAtSize(chip, 7.5) + 12;
    const h = 30 + wrap(sebab, F.reg, 10, inner - cw).length * 15 + 2 + wrap("Laluan: " + laluan, F.reg, 9, inner).length * 13.5 + 12;
    ensure(h + 10);
    const top = y;
    page.drawRectangle({ x: M, y: top - h, width: W - 2 * M, height: h, color: tint(P.warna, 0.92) });
    page.drawRectangle({ x: M, y: top - h, width: 4, height: h, color: pc });
    y = top - 10;
    page.drawText(safe(title), { x: M + 14, y: y - 11, size: 11.5, font: F.bold, color: INK });
    const cc = risiko === "Rendah" ? rgb(0.12, 0.54, 0.36) : rgb(0.75, 0.5, 0.05);
    page.drawRectangle({ x: W - M - cw - 10, y: y - 13, width: cw, height: 14, color: cc });
    page.drawText(chip, { x: W - M - cw - 4, y: y - 9, size: 7.5, font: F.bold, color: rgb(1, 1, 1) });
    y -= 20;
    para(sebab, { x: M + 14, width: inner - cw, size: 10, gap: 1.5, after: 2 });
    para("Laluan: " + laluan, { x: M + 14, width: inner, size: 9, color: MUTED, after: 0 });
    y = top - h - 10;
  }
  h2("Kenapa profil anda kekal relevan");
  para(aiNote(rank[0]));

  // ---------- Profil kedua ----------
  newPage();
  const sc = col(S.warna);
  eyebrow("Bahagian 4 - Profil kedua", sc);
  h1(S.nama, sc);
  para(S.tag, { font: F.ital, size: 12, after: 12 });
  para(S.ringkasan);
  h2("Kekuatan tambahan dari profil ini");
  bullets(S.kekuatan.slice(0, 3), { mark: sc });
  h2(`Kerjaya ${S.nama} yang patut dipertimbangkan`);
  bullets(S.kerjaya.slice(0, 4).map(([t, s]) => `${t}: ${s}`), { mark: sc });
  para("Tip: kerjaya yang paling memuaskan biasanya berada di pertemuan dua profil teratas anda. Cari peranan yang menggunakan kekuatan " + P.nama + " dan " + S.nama + " serentak.", { color: MUTED, size: 10 });

  // ---------- Kemahiran & AI ----------
  newPage();
  eyebrow("Bahagian 5", pc);
  h1("Kemahiran & cara guna AI");
  h2("5 kemahiran untuk dibangunkan");
  bullets(P.kemahiran.map((k, i) => k), { mark: pc });
  h2("Cara jadikan AI sebagai pembantu anda");
  para("Orang yang paling selamat di zaman AI bukanlah yang mengelak AI, tetapi yang tahu menggunakannya untuk menguatkan kelebihan sendiri.", { color: MUTED, size: 10 });
  bullets(P.alatAI, { mark: pc });
  h2("Prinsip umum untuk semua profil");
  bullets([
    "Belajar menulis arahan (prompt) yang jelas kepada alat AI",
    "Sentiasa semak semula fakta dan angka yang dihasilkan AI",
    "Fokus pada kemahiran manusia: pertimbangan, empati, tanggungjawab dan kepercayaan",
    "Bina reputasi dan rangkaian kenalan, kerana AI tidak boleh menggantikan hubungan",
  ]);

  // ---------- Pelan 90 hari ----------
  newPage();
  eyebrow("Bahagian 6", pc);
  h1("Pelan tindakan 90 hari");
  para("Pengetahuan tanpa tindakan tidak mengubah apa-apa. Pelan ini kecil dan realistik. Tandakan setiap langkah yang anda selesaikan.", { color: MUTED });
  for (const [bulan, langkah] of P.pelan90) {
    h2(bulan, pc);
    for (const l of langkah) {
      const lines = wrap(l, F.reg, 10.5, W - 2 * M - 22);
      ensure(lines.length * 15.75 + 4);
      page.drawRectangle({ x: M, y: y - 11, width: 10, height: 10, borderColor: pc, borderWidth: 1 });
      para(l, { x: M + 22, width: W - 2 * M - 22, after: 6 });
    }
  }

  // ---------- Profil rendah, refleksi, penafian ----------
  newPage();
  eyebrow("Bahagian 7");
  h1("Profil paling rendah: " + L.nama);
  para(L.rendah);
  h2("Soalan refleksi");
  para("Ambil masa 15 minit untuk menjawab soalan ini secara bertulis. Jawapan anda akan membantu memperhalusi pilihan kerjaya.", { color: MUTED, size: 10 });
  bullets([
    "Bila kali terakhir anda terlupa masa kerana terlalu asyik dengan sesuatu? Apa yang anda buat?",
    `Antara kerjaya dalam Bahagian 3, mana satu yang membuat anda rasa teruja? Kenapa?`,
    "Apakah satu kemahiran yang orang selalu minta bantuan anda?",
    "Jika wang tidak menjadi masalah, kerja apa yang anda masih mahu buat?",
    "Siapa satu orang yang anda boleh hubungi minggu ini untuk bertanya tentang bidang pilihan anda?",
  ]);
  rule();
  para("Penafian", { font: F.bold, size: 9.5, after: 2 });
  para("Laporan ini ialah alat refleksi diri berdasarkan minat, bukan ujian psikometrik klinikal atau diagnosis profesional. Keputusan bergantung kepada kejujuran jawapan dan keadaan anda semasa menjawab. Gunakannya sebagai titik permulaan perbincangan bersama kaunselor kerjaya, mentor atau keluarga, bukan sebagai keputusan muktamad.", { size: 9, color: MUTED });

  // Pengaki setiap halaman (kecuali muka depan)
  pages.forEach((pg, i) => {
    if (i === 0) return;
    pg.drawText(safe(`Kompas Kerjaya  |  ${nama}`), { x: M, y: 30, size: 8, font: F.reg, color: MUTED });
    const n = `${i + 1} / ${pages.length}`;
    pg.drawText(n, { x: W - M - F.reg.widthOfTextAtSize(n, 8), y: 30, size: 8, font: F.reg, color: MUTED });
  });

  return Buffer.from(await doc.save());
}

function aiNote(k) {
  return {
    R: "AI boleh menulis dan mengira, tetapi belum boleh memanjat bumbung, membaiki pendawaian atau menjaga ladang. Kerja teknikal di lapangan antara yang paling sukar diganti, dan permintaannya meningkat apabila negara melabur dalam tenaga hijau dan pusat data.",
    I: "AI menghasilkan jawapan dengan pantas, tetapi seseorang perlu menyoal, menguji dan mengesahkannya. Pemikir yang tahu bertanya soalan yang betul dan menyemak bukti semakin dicari.",
    A: "AI boleh menjana seribu imej, tetapi masih perlukan manusia yang tahu cerita mana yang patut diceritakan dan apa yang menyentuh hati penonton. Citarasa dan suara peribadi menjadi kemahiran utama.",
    S: "Kepercayaan, belas kasihan dan sentuhan manusia tidak boleh diautomasi. Bila semakin banyak kerja dibuat mesin, nilai kerja yang menjaga dan membimbing manusia semakin tinggi.",
    E: "AI menjadikan bisnes lebih murah untuk dimulakan. Seorang usahawan kini boleh melakukan kerja satu pasukan kecil, asalkan dia faham apa yang pasaran mahu dan berani bergerak.",
    C: "Tugas rutin seperti kemasukan data akan diautomasi, tetapi seseorang tetap perlu menyemak, mematuhi undang-undang dan bertanggungjawab ke atas angka. Itu peranan yang semakin penting.",
  }[k];
}

module.exports = { buildReport };
