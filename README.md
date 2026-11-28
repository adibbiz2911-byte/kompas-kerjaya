# Kompas Kerjaya

Kuiz kerjaya berbayar. Orang boleh jawab 16 soalan secara percuma dan nampak profil utama mereka. Untuk dapatkan laporan PDF penuh (±9 halaman), mereka perlu bayar RM10 melalui CHIP. Laporan kemudian dihantar ke emel mereka secara automatik.

## Aliran sistem

```
Jawab kuiz -> Teaser (profil utama sahaja) -> Isi nama & emel -> Bayar di CHIP
     -> CHIP hantar callback ke /api/chip/callback (tandatangan disahkan)
     -> Server semak semula status di CHIP -> jana PDF -> hantar emel (Resend)
     -> Halaman terima kasih: butang muat turun PDF sebagai sandaran
```

Ciri keselamatan yang sudah dibina:
- Pemetaan jawapan kepada profil hanya ada di server, jadi orang tak boleh "Inspect" untuk dapat keputusan percuma.
- Tandatangan `X-Signature` daripada CHIP disahkan (RSA-SHA256) sebelum callback diproses.
- Status bayaran sentiasa disemak terus dengan API CHIP, termasuk rujukan dan jumlah bayaran.
- Idempotent: CHIP boleh hantar callback lebih sekali, tetapi emel hanya dihantar sekali.
- Jika callback lambat, halaman terima kasih akan semak status sendiri sebagai sandaran.

## Keperluan

1. **Node.js 20.6 atau lebih baharu**
2. **Akaun CHIP** (https://www.chip-in.asia). Dari portal, ambil *Secret Key* dan *Brand ID* di bahagian Developers.
3. **Akaun Resend** (https://resend.com) untuk hantar emel. Pelan percuma membenarkan 3,000 emel sebulan. Anda **mesti sahkan domain** anda dalam Resend (tambah rekod DNS) supaya emel tidak masuk spam.
4. **Hosting dengan HTTPS dan domain**, contohnya VPS, Railway, Render atau cPanel yang menyokong Node.js. CHIP tidak terima URL callback yang mengandungi nombor port.

## Cara pasang

```bash
npm install
cp .env.example .env      # kemudian isi semua nilai dalam .env
npm start
```

Buka `BASE_URL` anda di browser untuk cuba.

## Uji sebelum lancar

1. Dalam portal CHIP, guna mod ujian (test) dahulu dan buat satu bayaran ujian.
2. Pastikan emel dengan PDF sampai ke peti masuk anda.
3. Lihat log server. Anda sepatutnya nampak `Laporan dihantar: <id> -> <emel>`.
4. Kemudian tukar kepada kunci *live*.

**Nota pembangunan tempatan:** callback CHIP tidak boleh sampai ke `localhost`. Tetapi halaman terima kasih akan tetap mengesahkan bayaran dan menghantar emel melalui `/api/status`. Untuk menguji callback sebenar, guna `cloudflared tunnel` atau `ngrok`.

## Struktur fail

| Fail | Fungsi |
|---|---|
| `server.js` | Pelayan HTTP dan semua laluan API |
| `lib/quiz.js` | Soalan dan pemarkahan (edit soalan di sini) |
| `lib/content.js` | Isi laporan untuk 6 profil dan 15 kombinasi (edit teks laporan di sini) |
| `lib/report.js` | Susun atur PDF |
| `lib/chip.js` | Integrasi CHIP |
| `lib/email.js` | Templat emel dan penghantaran melalui Resend |
| `lib/store.js` | Simpan pesanan dalam `data/orders.json` |
| `public/` | Halaman kuiz, terima kasih dan notis privasi |

## Perkara yang perlu ditukar sebelum lancar

- `public/privasi.html`: masukkan emel hubungan sebenar. Jika guna jenama lain, tukar juga nama syarikat.
- Harga: ubah `PRICE_CENTS` dalam `.env` (1000 = RM10).
- `data/orders.json` menyimpan semua pesanan, termasuk lead yang isi emel tetapi tidak bayar. Medan `marketingOptIn: true` menandakan orang yang setuju menerima emel pemasaran. Hanya emel pemasaran kepada mereka. **Buat backup fail ini.**
- Jika jualan sudah mencecah ribuan sebulan, tukar `lib/store.js` kepada pangkalan data sebenar.

## Rujukan API CHIP

- Cipta purchase: https://docs.chip-in.asia/chip-collect/api-reference/purchases/create
- Callback: https://docs.chip-in.asia/chip-collect/overview/callbacks
- Tandatangan: https://docs.chip-in.asia/chip-collect/overview/webhook-signatures
