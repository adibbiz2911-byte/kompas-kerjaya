// Simpanan ringkas dalam fail JSON. Cukup untuk ratusan hingga beberapa ribu pesanan.
// Jika jualan sudah besar, tukar kepada pangkalan data (MySQL/PostgreSQL/SQLite).
const fs = require("fs");
const path = require("path");

const FILE = process.env.DATA_FILE || path.join(__dirname, "..", "data", "orders.json");
let cache = null;

function load() {
  if (cache) return cache;
  try { cache = JSON.parse(fs.readFileSync(FILE, "utf8")); }
  catch { cache = {}; }
  return cache;
}
function persist() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
  fs.renameSync(tmp, FILE); // tulis atomik supaya fail tak rosak jika server mati di tengah jalan
}

const get = (id) => load()[id] || null;
function put(id, data) { load()[id] = { ...(cache[id] || {}), ...data, updatedAt: new Date().toISOString() }; persist(); return cache[id]; }

module.exports = { get, put };
