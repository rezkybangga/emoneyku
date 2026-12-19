# emoneyku — Aplikasi Manajemen Keuangan & Arus Kas (Vercel + TiDB Cloud)

Aplikasi manajemen keuangan pribadi/bisnis berbasis **Next.js (App Router)**, **React**, **Tailwind CSS + Shadcn UI**, **TiDB Cloud**, dan tipografi **Inter** (`tabular-nums` aktif pada seluruh nominal saldo).

## Fitur Utama

1. **Login & Register (`/login`, `/register`)** — Sesi aman JWT HTTP-only cookie + tombol **Coba Akun Demo Langsung** (`demo@emoneyku.id` / `password123`).
2. **Sidebar & Navigasi Responsif** —
   - **Desktop / Laptop (`lg+`)**: Sidebar kiri tetap yang dapat diciutkan/diperluas (*collapsible*).
   - **Tablet & HP (`< lg`)**: Header bar dengan tombol menu drawer (*Shadcn Sheet*) + bottom quick-nav mobile.
3. **Atur Arus Kas (`/cashflow`)** — Filter rentang tanggal & rekening, ringkasan Pemasukan, Pengeluaran, Arus Kas Bersih, Rasio Tabungan, Grafik Arus Kas Harian, dan rincian proporsi per kategori.
4. **Catat Keluar Masuk (`/transactions`)** — Pemasukan (`income`), Pengeluaran (`expense`), dan Transfer antar rekening (`transfer`) yang dieksekusi secara atomik di TiDB Cloud dengan `BEGIN` + `SELECT ... FOR UPDATE`, lengkap dengan **upload foto struk/bukti** (kompresi otomatis + pratinjau/unduh), serta aksi **Edit**, **Hapus**, dan **Batalkan/Reversal** yang menyesuaikan saldo otomatis.
5. **Saldo & Masukkan Rekening (`/accounts`)** — Tambah rekening Bank, E-Wallet, Tunai, Kartu, atau Investasi beserta saldo awal.
6. **Kategori (`/categories`)** — Kelola kategori Pemasukan & Pengeluaran secara terpisah.
7. **Manajemen User & Role (`/users`)** — Khusus **Superadmin** & **Administrator**: tambah/edit (nama, email, no. HP/WA, alamat, role), **reset password user**, dan buat **Role user baru** (`Administrator` tidak memiliki akses kontrol terhadap akun `Superadmin`).
8. **Profil & Ganti Password (`/profile`)** — Setiap user hanya dapat memperbarui profil dan mereset kata sandi akunnya sendiri (kecuali `Administrator` dan `Superadmin` lewat Manajemen User).
9. **Panel Superadmin (`/superadmin`)** — Menu eksklusif khusus **Superadmin** (kedudukan tertinggi di atas Administrator) untuk memilih, memantau, dan mengelola data keuangan akun user lain, sedangkan akun non-superadmin terisolasi penuh pada datanya sendiri.
10. **Pengaturan Aplikasi & Login (`/settings`)** — Khusus admin & superadmin: atur **Nama Aplikasi** (tampil di laman login & setelah login), subjudul, teks form login, footer, serta toggle registrasi & login demo.
11. **Dukungan PWA (Android HP/Tablet & iPhone/iPad)** — Dapat diinstal ke layar utama (*Add to Home Screen* / *Install App*) dalam mode *standalone*, lengkap dengan ikon `192x192`, `512x512` (*maskable*), `apple-touch-icon` `180x180`, Service Worker (`public/sw.js`), halaman offline, dan *safe-area* iOS.
12. **Dark Mode & Light Mode** — Tombol switch tema tersedia di header, sidebar, serta laman login/register dan tersimpan otomatis di browser (`localStorage`).
13. **Catatan Kendaraan (`/vehicles`)** — Kelola kendaraan kategori **Mobil** & **Sepeda Motor**, catat **Riwayat Servis** (mis. ganti oli, servis rutin, odometer, bengkel, biaya), serta buat **Plan Servis Kedepan** lengkap dengan target tanggal/KM, prioritas, **Estimasi Budget**, dan aksi cepat **Selesai & Catat** ke riwayat.

---

## Langkah 1: Unggah Schema Database ke TiDB Cloud

Jika belum dilakukan:
1. Buka **TiDB Cloud Console** → pilih cluster Anda → klik **SQL Editor**.
2. Salin & jalankan seluruh isi [`database/schema_tidb.sql`](database/schema_tidb.sql).

---

## Langkah 2: Deploy ke Vercel (Gratis, Tanpa Kartu Kredit)

1. Push kode ke GitHub (`rezkybangga/emoneyku`).
2. Buka **[vercel.com](https://vercel.com)** → **Add New... → Project** → pilih repo **`emoneyku`**.
3. Pastikan **Framework Preset** = **Next.js** dan **Root Directory** = `./` (biarkan default).
4. Buka bagian **Environment Variables**, lalu tambahkan:
   - `DB_HOST` = *(host TiDB Cloud Anda, mis. `gateway01.ap-southeast-1.prod.aws.tidbcloud.com`)*
   - `DB_PORT` = `4000`
   - `DB_DATABASE` = `emoneyku`
   - `DB_USERNAME` = *(username TiDB Cloud Anda)*
   - `DB_PASSWORD` = *(password TiDB Cloud Anda)*
   - `TIDB_SSL` = `true`
   - `JWT_SECRET` = *(string acak minimal 32 karakter)*
5. Klik **Deploy**. Setelah selesai, buka URL Vercel Anda dan klik **Coba Akun Demo Langsung** atau **Daftar sekarang**!

---

## Menjalankan Secara Lokal

```bash
cp .env.example .env.local
# Isi kredensial TiDB Cloud pada .env.local
npm install
npm run dev
```
Lalu buka `http://localhost:3000`.
