# Fixture & Checklist QA Manual OCR Fail-Closed

## 1. Membuat Gambar Uji Dummy (Node.js)
Jalankan perintah berikut di terminal untuk membuat gambar PNG 1x1 / polos (hijau, hitam, putih) untuk diuji di perangkat atau browser:

```bash
node -e "
const fs = require('fs');
// PNG 1x1 hijau polos (#008000)
const greenPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync('dummy-green.png', greenPng);
"
```

## 2. Checklist QA Manual di Perangkat / Browser
- [ ] Unggah `dummy-green.png` (atau foto tembok/meja tanpa teks) → harus muncul dialog **"Tabel Informasi Nilai Gizi tidak terdeteksi pada foto ini."** dan form verifikasi **TIDAK** boleh terbuka.
- [ ] Unggah foto tampak depan kemasan tanpa tabel gizi → harus berakhir di dialog `NO_TABLE`, bukan mengambil angka dari dataset.
- [ ] Unggah foto tabel gizi yang terpotong (mis. baris Gula tidak terlihat) → form verifikasi terbuka dengan kolom Gula **kosong** (bukan `0`) dan tombol **Hitung grade** nonaktif sampai diisi.
- [ ] Unggah foto tabel gizi asli yang jelas → semua angka terisi sesuai label dan pengguna tetap mengonfirmasi sebelum menghitung grade.
