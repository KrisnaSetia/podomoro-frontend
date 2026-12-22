# Backend PRD — PurnaKas ERP & POS (`podomoro-be`)

## 1. Ringkasan Masalah
Frontend **PurnaKas** (`podomoro-trial`) saat ini menyimpan seluruh data operasional (toko, cabang, akun, katalog, stok, transaksi, perangkat terikat, kode aktivasi, dan lock POS) di `localStorage` browser. Hal ini menyebabkan:
- Data tidak tersinkronisasi antar perangkat fisik di cabang yang berbeda (`C1`, `C2`, `C3`).
- Remote Revoke perangkat dan **POS Lock (1 user aktif per cabang)** hanya bekerja di tab browser yang sama, belum lintas perangkat nyata.
- Validasi keamanan kritis (PIN hash, Margin Guard HPP anti-rugi, diskon Kasir maks. 10%, isolasi HPP dari UI Kasir) belum ditegakkan di server.
- Transaksi offline dari PWA (Dexie.js / IndexedDB) belum memiliki endpoint sinkronisasi FIFO yang idempotent ke database pusat.

Backend **`podomoro-be`** hadir sebagai REST API terpusat yang aman, ACID-compliant, multi-tenant (`store_id`), dan siap di-deploy serverless.

---

## 2. Target Pengguna & Peran (RBAC 3-Role)
1. **Owner** (1 per toko, autentikasi **Supabase Auth** Email/Password atau Google OAuth + wajib MFA TOTP):
   - Akses penuh seluruh modul Manajemen Toko (termasuk **Pengaturan**: Profil Toko & Cabang, Pengguna & Akun, **Manajemen Perangkat**) + modul **POS** bebas memilih cabang mana saja.
2. **Admin** (akun **Username + PIN** tanpa email/password, lintas cabang):
   - Akses modul Manajemen Toko **KECUALI Pengaturan** (`/admin/settings/*`), serta modul **POS** terkunci pada cabang perangkat tempat ia login.
3. **Kasir** (akun **Username + PIN** tanpa email/password, terikat 1 cabang):
   - Hanya mengakses modul **POS** pada cabang perangkat tempat ia login. Dilarang keras melihat Harga Modal (`cost_price` / HPP) maupun Laba Bersih.

---

## 3. Fitur Inti Backend
1. **Onboarding & Dual-Token Auth**:
   - Registrasi toko baru via Supabase Auth (`aal2` MFA verified) → membuat `store`, `branches`, akun `owner`, dan `bound_device` utama (pilihan `owner_personal` atau `branch_pos`).
   - Pengikatan perangkat melalui Login Owner (pilihan **Perangkat Pribadi Owner** maks. 2 perangkat aktif per toko atau **Perangkat Cabang**) atau **Kode Aktivasi Sekali Pakai** (TTL 10 menit, selalu `branch_pos`, tanpa kredensial Owner).
   - Login operasional (`/account-login`) menggunakan `Device Token` + `username` + `PIN` → menerbitkan `App JWT` (pada perangkat `owner_personal`, hanya akun `owner` yang diizinkan masuk).
2. **Manajemen Perangkat & Remote Revoke**:
   - Monitoring daftar perangkat terikat (`owner_personal` dengan indikator kuota `X/2` & `branch_pos` per cabang) beserta waktu terakhir aktif & status sesi.
   - **Remote Revoke** langsung membatalkan akses perangkat (`revoked_at`), membebaskan kuota `owner_personal` jika terkait, dan melepas lock POS yang dipegangnya.
3. **POS Concurrency Lock (1 User Aktif per Cabang)**:
   - Hanya 1 sesi POS aktif diperbolehkan per `(store_id, branch_id)` pada satu waktu (termasuk Owner tidak dapat masuk jika cabang sedang digunakan).
   - Heartbeat 15 detik + auto-expire bila stale (> 45 detik) + pelepasan instan saat keluar/logout/revoke.
4. **Master Katalog Multi-Satuan & Varian**:
   - Produk mendukung tangga satuan bertingkat (`DECIMAL(15,4)` konversi & HPP), produk curah/timbangan (`is_bulk`), varian, bundle, dan barcode unik.
   - Response API otomatis menghapus field `cost_price` / `base_cost` untuk role `kasir`.
5. **Inventaris, MAC & Transfer Otomatis**:
   - Penerimaan barang supplier memperbarui stok dan menghitung ulang HPP dengan rumus **Moving Average Cost (MAC)** secara atomik.
   - Checkout POS dengan stok cabang kurang (mode Online) otomatis memicu transfer stok dari cabang lain (`transfer_keluar` + `transfer_masuk` + `penjualan`) dalam 1 transaksi database ACID.
6. **POS Transaksi, Revisi Nota, Retur/Void & Offline FIFO Sync**:
   - Pembayaran hanya mendukung **Tunai** (`tunai`) dan **Transfer / QRIS** (`transfer_qris`).
   - Revisi nota (*Tambah Barang*), Retur sebagian / Void (wajib verifikasi PIN; barang layak jual kembali ke cabang aktif; transfer terkait berubah menjadi `REFUND`).
   - Endpoint `POST /api/v1/pos/sync-batch` memproses antrean transaksi offline dari **Dexie.js (Frontend)** secara FIFO dan idempotent (Primary Key UUID v4 dari klien).
7. **Dashboard Analitik & Partner**:
   - KPI Omzet Reguler vs Item Custom, Laba Bersih, perbandingan performa cabang, Top Products, Supplier & Perusahaan, Pelanggan & Top Spender.

---

## 4. Non-Goals (Di Luar Ruang Lingkup Saat Ini)
- **Tidak ada fitur Piutang / Tempo / DP / Cicilan** (seluruh transaksi wajib lunas).
- **Tidak ada Redis cache** pada fase awal (PostgreSQL indexing & ACID locking sudah mencukupi; evaluasi ulang hanya saat skala ribuan toko aktif).
- **Tidak ada WebSocket/Socket.IO server di Express** (Vercel Serverless bersifat stateless; sinkronisasi revoke & POS lock memakai heartbeat REST + middleware check, atau opsional Supabase Realtime di frontend).
- **Dexie.js / IndexedDB tidak diterapkan di backend** (offline-first storage adalah tanggung jawab 100% frontend PWA).
- **Tidak ada fitur multi-owner per toko** (strict 1 toko = 1 Owner).

---

## 5. Tech Stack Backend
| Layer | Development Phase | Production Phase |
| :--- | :--- | :--- |
| **Runtime & Framework** | Node.js 20+ / Express.js + TypeScript | Node.js 20+ / Express.js (Vercel Serverless via `api/index.ts`) |
| **ORM & Query Builder** | **Drizzle ORM** (`drizzle-orm` + `postgres` + `drizzle-kit`) | **Drizzle ORM** (`prepare: false` untuk Transaction Pooler) |
| **Database** | PostgreSQL 16 Local (`localhost:5432`) | **Supabase PostgreSQL** (Supavisor Pooler port `6543`, Direct `5432` untuk migrasi) |
| **Owner Identity & Storage** | Supabase Auth + Supabase Storage | Supabase Auth + Supabase Storage |
| **Validasi & Security** | Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit` | Sama |
| **Testing** | Vitest + Supertest | Vitest + Supertest (CI / lokal) |
| **Deploy** | `tsx watch src/index.ts` | **Vercel** (`vercel.json`) |
