# Set Evaluasi Foto Nyata (`golden/dev` & `golden/heldout`)

Letakkan minimal 15 foto label nyata (jangan di-commit ke git; sudah diabaikan di `.gitignore`):
- `__tests__/fixtures/ocr/golden/dev/` — dipakai selama pengembangan (botol, kaleng, kotak UHT, miring, silau, terpotong, bilingual, dua kolom).
- `__tests__/fixtures/ocr/golden/heldout/` — **jangan dilihat** saat mengubah prompt/kamus; hanya dipakai mengukur generalisasi.

Untuk setiap `<nama>.jpg`, buat `<nama>.expected.json`:
```json
{
  "servingSize": 250,
  "sugar": 17,
  "sodium": 75,
  "fat": 0
}
```
(Gunakan `null` untuk field yang memang tidak terlihat pada foto.)

Jalankan evaluasi:
```bash
EXPO_PUBLIC_GEMINI_API_KEY=your-key node scripts/ocr-eval.mjs
```
Skrip akan gagal (`exit code 1`) bila ada **FALSE ACCEPT > 0**.
