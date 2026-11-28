// Soalan kuiz + pemarkahan. Pemetaan jawapan -> profil HANYA wujud di server,
// supaya orang tak boleh "Inspect" browser dan kira keputusan sendiri.

const ORDER = ["R", "I", "A", "S", "E", "C"];

// Versi kuiz. Naikkan nombor ini setiap kali kod profil sesuatu pilihan berubah,
// dan catat perubahan dalam LEGACY supaya pesanan lama dikira semula dengan cara asal.
const QUIZ_VERSION = 2;

// [soalan, [[teks pilihan, kod profil] x4]]
// Setiap profil muncul 10 atau 11 kali dalam 64 pilihan (R, I, A, S: 11 · E, C: 10).
const QUESTIONS = [
  ["Hujung minggu yang bebas, anda paling seronok…", [["Membaiki atau membina sesuatu sendiri", "R"], ["Membaca atau menonton dokumentari yang mendalam", "I"], ["Melukis, menulis atau menyunting video", "A"], ["Menyertai aktiviti komuniti atau membantu kawan", "S"]]],
  ["Dalam kerja berkumpulan, peranan semula jadi anda ialah…", [["Ketua yang menetapkan hala tuju", "E"], ["Pengurus jadual, fail dan bajet", "C"], ["Penjaga semangat ahli pasukan", "S"], ["Pencari data dan fakta", "I"]]],
  ["Bila berdepan masalah besar, langkah pertama anda…", [["Pecahkan masalah dan cari puncanya", "I"], ["Terus cuba dengan tangan dan lihat apa jadi", "R"], ["Cari cara luar kotak yang orang tak fikir", "A"], ["Cari peluang yang tersembunyi dalam masalah itu", "E"]]],
  ["Pujian mana yang paling bermakna untuk anda?", [["\"Kerja kau kemas dan tepat.\"", "C"], ["\"Idea kau memang original.\"", "A"], ["\"Kau banyak tolong aku.\"", "S"], ["\"Kau berani ambil risiko dan menjadi.\"", "E"]]],
  ["Tempat kerja yang paling sesuai dengan anda…", [["Bengkel, tapak projek atau lapangan", "R"], ["Pejabat tersusun dengan prosedur yang jelas", "C"], ["Studio bebas tanpa banyak peraturan", "A"], ["Pasaran yang laju, ada sasaran dan urus niaga", "E"]]],
  ["Tiba-tiba ada RM10,000 lebihan. Anda akan…", [["Mulakan bisnes kecil", "E"], ["Simpan dan labur ikut pelan yang tersusun", "C"], ["Kaji dulu semua pilihan pelaburan sebelum buat apa-apa", "I"], ["Bantu keluarga atau orang yang memerlukan", "S"]]],
  ["Subjek sekolah yang paling anda nikmati…", [["Sains atau Matematik", "I"], ["Seni atau Bahasa", "A"], ["Kemahiran Hidup atau subjek teknikal", "R"], ["Perakaunan atau Ekonomi", "C"]]],
  ["Bila menggunakan AI seperti ChatGPT atau Claude, anda paling teruja untuk…", [["Faham bagaimana ia sebenarnya berfungsi", "I"], ["Guna untuk jana pendapatan atau bisnes", "E"], ["Hasilkan kandungan kreatif", "A"], ["Kawal robot, dron atau peralatan pintar di rumah", "R"]]],
  ["Kawan-kawan selalu datang kepada anda untuk…", [["Nasihat tentang masalah peribadi", "S"], ["Baiki telefon, komputer atau barang rosak", "R"], ["Jawapan fakta atau penjelasan", "I"], ["Idea bisnes atau kenalan yang berguna", "E"]]],
  ["Cara anda paling cepat belajar perkara baru…", [["Buat terus, cuba dan silap", "R"], ["Baca teorinya dulu sampai faham", "I"], ["Belajar bersama orang lain atau mentor", "S"], ["Ikut panduan langkah demi langkah", "C"]]],
  ["Sikap anda terhadap risiko…", [["Sanggup cuba, asalkan saya boleh uji sendiri dulu", "R"], ["Lebih suka kestabilan dan kepastian", "C"], ["Sanggup ambil risiko demi kebebasan berkarya", "A"], ["Ambil risiko hanya selepas kira dengan data", "I"]]],
  ["Projek impian anda…", [["Membina rumah, kebun atau mesin sendiri", "R"], ["Menghasilkan filem, buku atau jenama", "A"], ["Program yang membantu anak yatim atau komuniti", "S"], ["Syarikat sendiri yang terus berkembang", "E"]]],
  ["Bila menyiapkan tugasan, anda paling fokus pada…", [["Semak semula butiran sampai tiada silap", "C"], ["Gambaran besar dan rupa yang menarik", "A"], ["Hasil yang benar-benar berfungsi", "R"], ["Kesannya kepada orang yang menggunakannya", "S"]]],
  ["Dalam mesyuarat, anda biasanya…", [["Memujuk orang supaya bersetuju", "E"], ["Pastikan semua orang didengar", "S"], ["Mencadangkan idea baharu yang lain daripada biasa", "A"], ["Mencatat minit dan senarai tindakan", "C"]]],
  ["Di hujung hari, apa yang buat anda paling puas?", [["Nampak hasil kerja di depan mata", "R"], ["Berjaya selesaikan teka-teki yang sukar", "I"], ["Tahu ada orang hidupnya lebih baik", "S"], ["Semua tugasan dalam senarai sudah ditanda", "C"]]],
  ["Sepuluh tahun lagi, anda mahu dikenali sebagai…", [["Pemilik bisnes atau pelabur", "E"], ["Pencipta karya yang orang ingat", "A"], ["Pakar rujukan dalam bidang tertentu", "I"], ["Mentor, guru atau pembimbing", "S"]]],
];

/** Soalan untuk browser: teks sahaja, tanpa kod profil. */
function publicQuestions() {
  return QUESTIONS.map(([q, opts]) => ({ q, opts: opts.map((o) => o[0]) }));
}

/** Pastikan jawapan ialah array 16 nombor 0–3. Pulang null jika tidak sah. */
function validateAnswers(answers) {
  if (!Array.isArray(answers) || answers.length !== QUESTIONS.length) return null;
  const clean = answers.map((a) => Number(a));
  if (clean.some((a) => !Number.isInteger(a) || a < 0 || a > 3)) return null;
  return clean;
}

// Kod profil yang berbeza dalam versi lama: { versi: [[indeks soalan, indeks pilihan, kod lama], ...] }
const LEGACY = {
  1: [[7, 3, "C"], [10, 0, "E"], [13, 2, "I"]],
};

/** Kod profil bagi setiap pilihan, ikut versi kuiz semasa pesanan dibuat. */
function codesFor(version = QUIZ_VERSION) {
  const codes = QUESTIONS.map(([, opts]) => opts.map((o) => o[1]));
  for (let v = QUIZ_VERSION - 1; v >= version; v--) {
    (LEGACY[v] || []).forEach(([qi, oi, code]) => (codes[qi][oi] = code));
  }
  return codes;
}

/**
 * Kira skor setiap profil.
 * - Kadar = berapa kerap profil dipilih bila ia ditawarkan, supaya profil yang
 *   kurang kerap muncul tidak rugi atau untung.
 * - pct = bahagian minat setiap profil, dibundarkan supaya jumlahnya tepat 100.
 * - Kedudukan disusun ikut kadar sebenar, bukan peratus yang sudah dibundarkan.
 * - tie = true jika dua profil teratas sama kuat.
 * `version` = versi kuiz pesanan. Pesanan lama tanpa versi dianggap versi 1.
 */
function score(answers, version = QUIZ_VERSION) {
  const codes = codesFor(version);
  const got = {}, max = {};
  ORDER.forEach((k) => { got[k] = 0; max[k] = 0; });
  codes.forEach((opts, i) => {
    opts.forEach((c) => max[c]++);
    got[opts[answers[i]]]++;
  });
  const rate = {};
  ORDER.forEach((k) => (rate[k] = max[k] ? got[k] / max[k] : 0));
  const total = ORDER.reduce((s, k) => s + rate[k], 0) || 1;

  // Pembundaran baki terbesar: jumlah peratus sentiasa 100
  const parts = ORDER.map((k) => { const v = (rate[k] / total) * 100; return { k, f: Math.floor(v), rem: v - Math.floor(v) }; });
  let left = 100 - parts.reduce((s, x) => s + x.f, 0);
  [...parts].sort((a, b) => b.rem - a.rem).forEach((x) => { if (left > 0) { x.f++; left--; } });
  const pct = {};
  parts.forEach((x) => (pct[x.k] = x.f));

  const rank = [...ORDER].sort((a, b) => rate[b] - rate[a] || got[b] - got[a] || ORDER.indexOf(a) - ORDER.indexOf(b));
  const tie = Math.abs(rate[rank[0]] - rate[rank[1]]) < 1e-9;
  return { pct, rank, got, tie };
}

module.exports = { ORDER, QUESTIONS, QUIZ_VERSION, publicQuestions, validateAnswers, score };
