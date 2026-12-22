# Implementation Plan — Backend PurnaKas (`podomoro-be`)

Checklist bertahap untuk membangun backend **Express.js + Drizzle ORM + PostgreSQL (Local Dev / Supabase Prod) + Vercel Serverless** dan menyambungkannya ke frontend `podomoro-trial`.

---

## Fase 1 — Project Scaffold, Config & Database Schema
- [ ] Inisialisasi repo `podomoro-be` (`package.json`, `tsconfig.json`, `.env.example`, `.gitignore`).
- [ ] Install dependensi inti: `express`, `cors`, `helmet`, `express-rate-limit`, `zod`, `drizzle-orm`, `postgres`, `bcryptjs`, `jsonwebtoken`, `@supabase/supabase-js`, `dotenv`.
- [ ] Install devDependencies: `typescript`, `tsx`, `drizzle-kit`, `vitest`, `supertest`, `@types/*`.
- [ ] Buat `src/config/env.ts` (validasi Zod untuk `DATABASE_URL`, `DIRECT_DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, `CORS_ORIGIN`).
- [ ] Buat `src/config/db.ts` (Drizzle client dengan `prepare: false` agar kompatibel dengan Supabase Supavisor Transaction Pooler port `6543`).
- [ ] Buat `src/app.ts`, `src/index.ts` (local dev), `api/index.ts`, dan `vercel.json` (Serverless routing).
- [ ] Buat `src/utils/appError.ts`, `src/utils/response.ts`, dan `src/middlewares/errorHandler.ts`.
- [ ] Implementasikan seluruh 22 tabel Drizzle di `src/db/schema/` sesuai `schema.md` (termasuk `DECIMAL(15,4)`, `DECIMAL(15,2)`, unique constraints, dan indexes).
- [ ] Jalankan `npm run db:generate` dan `npm run db:migrate` ke PostgreSQL lokal.
- [ ] Buat `src/db/seed.ts` untuk data demo `PODOMORO TK` (3 cabang, 5 akun demo, produk awal) dan pastikan `GET /api/v1/health` mengembalikan `200 OK`.

## Fase 2 — Auth, Device Binding, RBAC & POS Concurrency Lock
- [ ] Implementasikan middleware `verifySupabaseJwt.ts` (validasi token Supabase Auth + pengecekan `aal2` MFA).
- [ ] Implementasikan middleware `verifyDeviceAuth.ts` dan `verifyAppAuth.ts` (cek `revoked_at IS NULL` + inject `req.auth`).
- [ ] Implementasikan `requireRole.ts` dan `rateLimiter.ts`.
- [ ] Bangun modul `stores` & `auth` onboarding:
  - [ ] `POST /api/v1/stores/register` (buat toko + cabang awal + akun `owner` + bind perangkat utama dalam 1 transaksi).
  - [ ] `GET /api/v1/auth/owner-context` (ambil toko & cabang milik Owner).
- [ ] Bangun modul `devices`:
  - [ ] `POST /api/v1/devices/bind-owner` (ikat perangkat via Owner).
  - [ ] `POST /api/v1/devices/activation-codes` (generate kode 10 menit, khusus `owner`).
  - [ ] `POST /api/v1/devices/activate` (tukar kode sekali pakai 10 menit → return `deviceToken`).
  - [ ] `GET /api/v1/devices`, `DELETE /api/v1/devices/activation-codes/:id`, `POST /api/v1/devices/:deviceId/revoke` (**Remote Revoke** + hapus POS lock perangkat tsb).
  - [ ] `GET /api/v1/devices/me/accounts` (daftar `username` & `role` untuk Isi Cepat `/account-login`).
- [ ] Bangun modul `auth` operasional:
  - [ ] `POST /api/v1/auth/account-login` (`Device Token` + `username` + `pin` → `App JWT`).
  - [ ] `POST /api/v1/auth/verify-pin` & `POST /api/v1/auth/logout`.
- [ ] Bangun **POS Branch Lock** (`/api/v1/pos/locks`, `/acquire`, `/heartbeat`, `/release`) dengan jaminan 1 user aktif per cabang (tolak `409` bila terkunci user lain, termasuk Owner).
- [ ] Tulis integration test untuk alur Auth, Activation Code (expired/reused), Remote Revoke (`401`), dan POS Lock conflict (`409`).

## Fase 3 — Master Data, Upload, Inventaris & MAC
- [ ] Bangun modul `stores` & `branches` (`GET/PATCH /store`, CRUD `/branches` minimal 1 aktif, `PATCH /branches/:id/settings`).
- [ ] Bangun modul `users` (khusus `owner`: CRUD `admin` & `kasir` hanya Username + PIN, lindungi akun `owner`, validasi PIN unik).
- [ ] Bangun modul `uploads` (`POST /api/v1/uploads/image` validasi JPG/PNG/WEBP ≤ 200 KB → upload ke Supabase Storage).
- [ ] Bangun modul `partners` (CRUD `supplier-companies`, `suppliers`, `customers` tanpa piutang).
- [ ] Bangun modul `catalog` (CRUD `categories`, CRUD `products` + `product_units` + `product_variants` + `product_bundles`, wajib strip `cost_price` untuk role `kasir`).
- [ ] Bangun modul `inventory`:
  - [ ] `GET /api/v1/stocks`, `GET /api/v1/stock-movements`, `GET /api/v1/stock-transfers`.
  - [ ] `POST /api/v1/stocks/receive` (penerimaan barang + kalkulasi ulang HPP **Moving Average Cost** + mutasi `penerimaan` dalam transaksi ACID).

## Fase 4 — POS Checkout ACID, Revisi, Retur/Void, Offline Sync & Analytics
- [ ] Port pure domain logic dari frontend (`pricingGuard.ts`, `inventoryMath.ts`, `unitConversion.ts`) ke `src/domain/`.
- [ ] Implementasikan `POST /api/v1/pos/transactions`:
  - [ ] Validasi server-side: Margin Guard, harga nego `> HPP`, diskon Kasir maks. `10%`, metode bayar hanya `tunai` / `transfer_qris`.
  - [ ] Row lock `SELECT ... FOR UPDATE` pada `stocks`.
  - [ ] Auto-transfer stok antar-cabang jika ada `transferRequest` (`transfer_keluar` + `transfer_masuk` + `penjualan` + insert `stock_transfers` status `BERHASIL`).
- [ ] Implementasikan `POST /api/v1/pos/sync-batch` (FIFO berdasarkan `offline_created_at`, idempotent `ON CONFLICT (id) DO NOTHING` dengan UUID v4, catat `admin_review_flags` bila stok offline minus).
- [ ] Implementasikan `GET /api/v1/transactions`, `POST /api/v1/transactions/:id/revise`, dan `POST /api/v1/transactions/:id/return` (wajib verifikasi PIN; stok layak jual kembali ke cabang aktif; ubah `stock_transfers` terkait menjadi `REFUND`).
- [ ] Implementasikan `settings` (`discount-presets`, `max-custom-amount`, `admin/review-flags`) dan `analytics` (`GET /api/v1/analytics/summary`).
- [ ] Tulis integration test ACID untuk checkout + auto-transfer, retur/void, margin guard, isolasi HPP Kasir, dan idempotency `sync-batch`.

## Fase 5 — Integrasi Frontend (`podomoro-trial`), Dexie.js & Deploy Vercel
- [ ] Di frontend `podomoro-trial`: implementasikan `DexieOfflineQueue` (IndexedDB via `dexie`) menggantikan `InMemoryOfflineQueue` di `src/services/offlineQueue.ts`.
- [ ] Sambungkan `src/services/*` frontend ke `VITE_API_BASE_URL` (mode `api`).
- [ ] Jalankan migrasi Drizzle ke **Supabase Postgres Production** (`DIRECT_DATABASE_URL` port `5432`).
- [ ] Deploy `podomoro-be` ke **Vercel** dengan `DATABASE_URL` Supavisor Pooler (`port 6543`) dan uji smoke test end-to-end.
