// Integrasi CHIP Collect: cipta purchase, semak status, sahkan tandatangan callback.
// Rujukan: https://docs.chip-in.asia/chip-collect/api-reference/purchases/create
const crypto = require("crypto");

const API = process.env.CHIP_API_URL || "https://gate.chip-in.asia/api/v1";
const headers = () => ({
  Authorization: `Bearer ${process.env.CHIP_SECRET_KEY}`,
  "Content-Type": "application/json",
});

async function call(method, path, body) {
  const res = await fetch(API + path, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`CHIP ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

/** Cipta purchase dan pulangkan { id, checkout_url } */
function createPurchase({ orderId, email, name, priceCents, baseUrl }) {
  return call("POST", "/purchases/", {
    brand_id: process.env.CHIP_BRAND_ID,
    client: { email, full_name: name },
    purchase: {
      currency: "MYR",
      products: [{ name: "Laporan Kompas Kerjaya (PDF)", price: priceCents, quantity: "1" }],
    },
    reference: orderId,
    success_redirect: `${baseUrl}/terima-kasih.html?order=${orderId}`,
    failure_redirect: `${baseUrl}/?bayaran=gagal`,
    cancel_redirect: `${baseUrl}/?bayaran=batal`,
    // Mesti di peringkat atas (bukan dalam "purchase"), dan URL tidak boleh ada port
    success_callback: `${baseUrl}/api/chip/callback`,
    send_receipt: true,
  });
}

const getPurchase = (id) => call("GET", `/purchases/${encodeURIComponent(id)}/`);

let publicKey = null;
/** Kunci awam untuk success_callback. API pulangkan string JSON berisi PEM. */
async function getPublicKey() {
  if (publicKey) return publicKey;
  const res = await fetch(API + "/public_key/", { headers: headers() });
  if (!res.ok) throw new Error(`CHIP public_key -> ${res.status}`);
  publicKey = JSON.parse(await res.text());
  return publicKey;
}

/** Sahkan X-Signature (RSA PKCS#1 v1.5 + SHA-256, base64) terhadap body mentah. */
async function verifySignature(rawBody, signature) {
  if (!signature) return false;
  try {
    const v = crypto.createVerify("RSA-SHA256");
    v.update(rawBody);
    v.end();
    return v.verify(await getPublicKey(), signature, "base64");
  } catch (e) {
    console.error("Ralat sahkan tandatangan:", e.message);
    return false;
  }
}

module.exports = { createPurchase, getPurchase, verifySignature };
