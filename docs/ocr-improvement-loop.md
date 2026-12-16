# Roda Perbaikan Berkelanjutan OCR NutriSip

1. **Kumpulkan kasus gagal**: saat pengguna mengoreksi angka di `VerificationModal` atau OCR menghasilkan `NO_TABLE`/`INCOMPLETE` pada foto yang sebenarnya terbaca, salin JSON dari **Profil → Diagnostik OCR → Salin laporan** (tanpa gambar & tanpa API key).
2. **Tambahkan sebagai fixture**: masukkan kasus `rows` + `columnHeaders` tersebut ke `__tests__/nutritionTableParser.test.js` atau foto + `.expected.json` ke `__tests__/fixtures/ocr/golden/dev/`.
3. **Perbaiki secara UMUM**: perbarui kamus acuan di `src/data/labelReference.js` (sinonim/satuan) atau aturan umum di `src/services/nutritionTableParser.js` — **dilarang** menambah aturan khusus untuk satu produk/merek/angka.
4. **Verifikasi**: jalankan `npm test` (termasuk 600 kasus property-based), `npx expo lint`, dan `node scripts/ocr-eval.mjs` untuk memastikan `FALSE ACCEPT = 0` di `dev` dan `heldout`.
