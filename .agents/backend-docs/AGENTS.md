# AGENTS.md — Panduan Engineering Backend (`podomoro-be`)

## 1. Stack & Prinsip Utama
- **Stack**: Node.js 20+, TypeScript (strict), Express.js, **Drizzle ORM** (`postgres` driver), Zod, PostgreSQL 16 (Local Dev) / Supabase Postgres (Prod), Deploy Vercel Serverless.
- **Prinsip**: Clean Modular Architecture (Routes → Controller → Service → Drizzle DB), ACID transaction untuk semua mutasi stok & transaksi, zero over-engineering.

---

## 2. Konvensi Folder
```text
podomoro-be/
├── api/
│   └── index.ts                 # Entry point Vercel Serverless (export default app)
├── src/
│   ├── index.ts                 # Entry point local dev (app.listen)
│   ├── app.ts                   # Express app factory (cors, helmet, routes, errorHandler)
│   ├── config/
│   │   ├── env.ts               # Validasi environment variables wajib via Zod
│   │   ├── db.ts                # Inisialisasi Drizzle + postgres (prepare: false)
│   │   └── supabase.ts          # Client Supabase untuk verifikasi JWT & Storage
│   ├── db/
│   │   ├── schema/              # File schema per domain (auth.ts, partners.ts, catalog.ts, inventory.ts, sales.ts, index.ts)
│   │   ├── migrations/          # Generated SQL oleh drizzle-kit
│   │   └── seed.ts              # Seed data demo PODOMORO TK (opsional untuk dev)
│   ├── domain/                  # Pure TS logic bebas Express/DB (pricingGuard.ts, inventoryMath.ts, unitConversion.ts, rbac.ts)
│   ├── middlewares/
│   │   ├── verifySupabaseJwt.ts # Verifikasi token Supabase Auth (Owner onboarding & bind)
│   │   ├── verifyDeviceAuth.ts  # Verifikasi X-Device-Token + tolak jika revoked_at != null
│   │   ├── verifyAppAuth.ts     # Verifikasi Bearer App JWT + cek device tidak revoked
│   │   ├── requireRole.ts       # Guard RBAC ('owner' | 'admin' | 'kasir')
│   │   ├── rateLimiter.ts       # Rate limit endpoint sensitif
│   │   └── errorHandler.ts      # Global error handler standar
│   ├── modules/                 # Feature-based: <name>.routes.ts, <name>.controller.ts, <name>.service.ts, <name>.schema.ts
│   │   ├── auth/
│   │   ├── devices/
│   │   ├── stores/
│   │   ├── users/
│   │   ├── catalog/
│   │   ├── inventory/
│   │   ├── pos/
│   │   ├── partners/
│   │   ├── settings/
│   │   ├── analytics/
│   │   └── uploads/
│   └── utils/
│       ├── appError.ts          # Kelas AppError(statusCode, code, message, details?)
│       └── response.ts          # Helper sendSuccess / sendError konsisten
├── tests/                       # Unit & integration tests (Vitest + Supertest)
├── drizzle.config.ts
├── vercel.json
└── package.json
```

---

## 3. Gaya Penulisan Error & Response
- Semua error operasional dilempar melalui `throw new AppError(statusCode, code, message, details?)`.
- Controller **tidak** menulis `try/catch` berulang bila memakai Express 5 atau wrapper `asyncHandler`; semua error bermuara ke `errorHandler.ts`.
- Format response error **wajib seragam**:
  ```json
  {
    "ok": false,
    "error": {
      "code": "POS_BRANCH_LOCKED",
      "message": "POS Cabang 1 sedang aktif digunakan oleh Budi Santoso.",
      "details": { "lockedBy": "Budi Santoso" }
    }
  }
  ```
- Format response sukses **wajib seragam**:
  ```json
  {
    "ok": true,
    "data": { ... }
  }
  ```
- Di production (`NODE_ENV === 'production'`), **jangan pernah** mengirim `stack trace` atau raw error SQL PostgreSQL ke klien.

---

## 4. Aturan Auth, RBAC & Data Isolation (Hard Rules)
1. **Multi-Tenant Isolation**: Setiap query `SELECT`, `UPDATE`, `DELETE` wajib memfilter `store_id = req.auth.storeId`. Dilarang mengambil resource hanya berdasarkan `:id` tanpa cek `store_id`.
2. **Kerahasiaan HPP (Hard Rule)**: Endpoint yang dapat diakses role `kasir` (`GET /api/v1/products`, `GET /api/v1/transactions`, dll.) **WAJIB** menghapus/men-strip `cost_price`, `base_cost`, dan `internal_unit_cost` sebelum mengirim JSON bila `req.auth.role === 'kasir'`.
3. **RBAC Strict**:
   - `owner`: All-in (Manajemen + Pengaturan + POS bebas cabang).
   - `admin`: Manajemen **exclude** `/api/v1/users*`, `/api/v1/devices*`, `/api/v1/store` (`PATCH`), `/api/v1/branches` (`POST/PATCH/DELETE`), serta POS terkunci `req.auth.branchId` (cabang perangkat).
   - `kasir`: Hanya POS & read-only master terkait POS pada `req.auth.branchId`.
4. **Device Revocation Enforcement**: Middleware `verifyAppAuth` dan `verifyDeviceAuth` wajib memeriksa `bound_devices.revoked_at IS NULL`. Jika sudah di-revoke, langsung kembalikan `401 DEVICE_REVOKED`.
5. **Larangan Piutang**: Jangan tambahkan kolom/endpoint Piutang, Tempo, DP, atau Cicilan.

---

## 5. Larangan Hardcode Secret & Konfigurasi Aman
- **DILARANG KERAS** meng-hardcode `DATABASE_URL`, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, atau API key apa pun di dalam kode atau commit `.env`.
- Semua environment variable wajib dideklarasikan dan divalidasi di `src/config/env.ts` dengan Zod saat startup.
- Simpan contoh variabel tanpa nilai rahasia di `.env.example`.
- PIN (`users.pin_hash`) dan Device Token (`bound_devices.device_token_hash`) wajib disimpan dalam bentuk hash (`bcryptjs` / `SHA-256` untuk random high-entropy token), tidak pernah plaintext.

---

## 6. Perintah Pengembangan, Migrasi & Tes
```bash
# Install dependensi
npm install

# Jalankan dev server lokal (watch mode)
npm run dev

# Type-check TypeScript
npm run typecheck          # tsc --noEmit

# Drizzle ORM (migrasi PostgreSQL lokal / Supabase Direct URL)
npm run db:generate        # drizzle-kit generate
npm run db:migrate         # drizzle-kit migrate
npm run db:studio          # drizzle-kit studio
npm run db:seed            # tsx src/db/seed.ts

# Jalankan unit & integration tests
npm test                   # vitest run
npm run test:watch         # vitest

# Build produksi
npm run build              # tsc
```
