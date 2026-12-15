# NutriSip Admin Panel

Panel administrasi berbasis web (Vite + React) untuk mengelola ambang batas Nutri-Grade, bobot skor, palet warna A–D, dataset minuman, riwayat versi konfigurasi, log audit, dan antrean kiriman anonim.

## 1. Menjalankan Secara Lokal

```bash
cd admin
npm install
cp .env.example .env.local
npm run dev
```

Aplikasi admin berjalan di `http://localhost:5173`.
Jika `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` belum diisi, panel otomatis menyediakan **Mode Demo Lokal** (data tersimpan di `localStorage` browser) agar seluruh layar, penggaris ambang, simulator, uji emas, dan dataset dapat diuji langsung.

## 2. Setup Supabase & Membuat Admin Pertama

1. Jalankan migrasi SQL di `../supabase/migrations/001_init_nutrisip_admin.sql` dan `002_submission_queue.sql` melalui Supabase SQL Editor.
2. Buka **Authentication → Users → Add user** di dashboard Supabase, lalu buat akun admin pertama dengan email dan kata sandi.
3. Salin `User UID` dari akun tersebut, lalu jalankan SQL berikut di SQL Editor untuk memberi role `admin`:

```sql
insert into public.profiles (user_id, email, role)
values ('<USER_UID_DARI_AUTH>', 'admin@nutrisip.id', 'admin')
on conflict (user_id) do update set role = 'admin';
```

4. Untuk menguji bahwa `anon` tidak bisa menulis ke tabel konfigurasi/dataset/audit, jalankan `../supabase/tests/rls_anon_test.sql`.

## 3. Deploy ke Vercel (Proyek Terpisah)

- Buat proyek Vercel baru dengan **Root Directory**: `admin`.
- File `admin/vercel.json` sudah mengatur header `X-Robots-Tag: noindex, nofollow`.
- Tambahkan Environment Variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di Vercel (jangan pernah menaruh `service_role` key).
