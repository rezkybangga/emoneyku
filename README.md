# emoneyku — Aplikasi Manajemen Keuangan & Arus Kas

Aplikasi manajemen keuangan pribadi/bisnis berbasis **Laravel 11 + Laravel Octane (FrankenPHP)**, **Rust Ledger Engine (Axum + SQLx)**, **PostgreSQL**, **Redis**, dan **Inertia.js + React + Tailwind CSS (Shadcn UI)** dengan tipografi **Inter** (`tabular-nums` aktif pada seluruh nominal saldo).

## Arsitektur Sistem

```
Browser (Inertia React + Shadcn UI + Inter tabular-nums)
   │
   ▼
Laravel 11 + Octane (FrankenPHP) ──► Redis (Session, Cache, Queue Worker)
   │                                  ▲
   ├── Read / Analytics / Auth ───────┴──► PostgreSQL 16
   │                                          ▲
   └── Mutasi Saldo (HTTP + X-Ledger-Secret)  │
         │                                    │
         ▼                                    │
   Rust Ledger Engine (Axum + SQLx) ──────────┘
     • BEGIN TRANSACTION
     • SELECT ... FOR UPDATE (row-level locking, ordered lock pada transfer)
     • Validasi saldo >= nominal (anti saldo minus saat transaksi bersamaan)
     • Catat `transactions` + double-entry `ledger_entries`
     • Idempotency key & Reversal atomik
     • COMMIT
```

## Fitur Utama

1. **Autentikasi (Login & Register)** — Sesi aman berbasis Redis (`demo@emoneyku.id` / `password123` tersedia dari seeder).
2. **Sidebar & Navigasi Responsif** —
   - **Desktop / Laptop (`lg+`)**: Sidebar kiri tetap yang dapat diciutkan/diperluas (*collapsible*).
   - **Tablet & HP (`< lg`)**: Header bar dengan tombol menu drawer (*Shadcn Sheet*) + bottom quick-nav mobile.
3. **Atur Arus Kas (`/cashflow`)** — Filter rentang tanggal & rekening, ringkasan Pemasukan, Pengeluaran, Arus Kas Bersih, Rasio Tabungan, Grafik Arus Kas Harian, dan rincian proporsi per kategori.
4. **Catat Keluar Masuk (`/transactions`)** — Pemasukan (`income`), Pengeluaran (`expense`), dan Transfer antar rekening (`transfer`) yang dieksekusi oleh Rust Ledger Engine, plus fitur pembatalan/reversal transaksi atomik.
5. **Saldo & Masukkan Rekening (`/accounts`)** — Tambah rekening Bank, E-Wallet, Tunai, Kartu, atau Investasi dengan saldo awal dan pantau saldo real-time.
6. **Kategori (`/categories`)** — Kelola kategori Pemasukan & Pengeluaran secara terpisah.

## Menjalankan dengan Docker Compose (Direkomendasikan)

1. Salin environment:
   ```bash
   cp .env.example .env
   ```
2. Jalankan seluruh layanan (PostgreSQL 16, Redis 7, Rust Ledger Engine, Laravel Octane FrankenPHP, dan Redis Queue Worker):
   ```bash
   docker compose up --build -d
   ```
3. Aplikasi dapat diakses di `http://localhost:8000`.
   - Akun demo seeder: `demo@emoneyku.id` / `password123`

## Menjalankan Secara Lokal (Tanpa Docker)

Pastikan sudah terpasang: **PHP 8.2/8.3**, **Composer**, **Rust & Cargo**, **Node.js 20+**, **PostgreSQL 16**, dan **Redis**.

1. **Siapkan PostgreSQL & Redis**, lalu jalankan Rust Ledger Engine:
   ```bash
   cd ledger-engine
   cp .env.example .env
   cargo run --release
   ```
2. **Siapkan Laravel 11 + Octane & Frontend**:
   ```bash
   cd backend
   cp .env.example .env
   composer install
   php artisan key:generate
   php artisan migrate --seed
   npm install
   npm run build
   ```
3. **Jalankan Server & Worker**:
   ```bash
   # Terminal 1: Laravel Octane FrankenPHP (atau php artisan serve untuk dev lokal Windows)
   php artisan octane:start --server=frankenphp --host=127.0.0.1 --port=8000

   # Terminal 2: Redis Queue Worker
   php artisan queue:work redis
   ```
