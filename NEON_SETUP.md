# Panduan Konfigurasi Neon PostgreSQL — LQBS

Berikut langkah-langkah menghubungkan **LQBS Package & Logistics Management System** ke **Neon PostgreSQL**:

## 1. Buat Akun & Proyek di Neon
1. Buka [https://console.neon.tech](https://console.neon.tech) dan masuk.
2. Klik **New Project**.
3. Beri nama proyek, misalnya `lqbs-package-logistics`.
4. Pilih region terdekat (contoh: `Singapore (ap-southeast-1)`).
5. Klik **Create Project**.

## 2. Salin Connection String
Pada halaman **Dashboard** Neon Console, klik **Connect**:
1. **Pooled connection** (aktif secara default) — salin sebagai `DATABASE_URL`.
2. **Direct connection** (matikan toggle *Connection pooling*) — salin sebagai `DIRECT_URL`.

Contoh format:
```env
DATABASE_URL="postgresql://USER:PASSWORD@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
```

## 3. Isi Environment Variables
- Di **AI Studio**: buka **Settings → Secrets**, tambahkan `DATABASE_URL`, `DIRECT_URL`, dan `SESSION_SECRET`.
- Secara lokal: salin `.env.example` menjadi `.env`, lalu isi nilainya. Jangan pernah melakukan commit file `.env` ke Git.

## 4. Jalankan Migrasi Schema Prisma (Opsional untuk Tabel Relasional Penuh)
```bash
npm install prisma @prisma/client --save-dev
npx prisma generate
npx prisma db push
```
File schema lengkap sudah tersedia di `/prisma/schema.prisma`.

## 5. Catatan Operasional Server
- Server (`server.ts`) otomatis terhubung ke Neon PostgreSQL menggunakan `pg.Pool` ketika `DATABASE_URL` terisi.
- Seluruh query menggunakan parameter terikat (*parameterized queries*) dan transaksi database (`BEGIN`/`COMMIT`/`ROLLBACK`) untuk mencegah stok negatif dan pengambilan paket ganda.
