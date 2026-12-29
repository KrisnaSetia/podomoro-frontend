---
name: backend-integration
description: >-
  Panduan dan kontrak baku integrasi frontend podomoro-trial dengan backend
  podomoro-be (Fase 5A Local Hybrid Dev: REST API PostgreSQL lokal, Supabase
  Auth + Storage, server-side POS lock, dan Dexie.js offline queue). Gunakan
  skill ini saat mengimplementasikan, memodifikasi, atau men-debug integrasi
  API di src/services/, src/context/, halaman auth/POS/store-management, atau
  offline sync batch.
---

# Skill Integrasi Backend — PurnaKas (Fase 5A Local Hybrid Dev)

Acuan lengkap dengan contoh implementasi ada di:
`.agents/integration/backend-integration-guide.md`.

## Keputusan Arsitektur Wajib

1. **Lingkup Fase 5A**:
   - Backend lokal di `http://localhost:4000` (PostgreSQL lokal). `VITE_API_BASE_URL` **tidak boleh** diakhiri `/api/v1`.
   - Supabase hanya dipakai untuk **Auth (MFA `aal2`)** dan **Storage Bucket** (upload gambar ≤ 200 KB).
   - Mode API penuh: hapus ketergantungan data mock (`src/data/accounts.ts`, `src/data/posData.ts`).
2. **Penyimpanan Token**:
   - `X-Device-Token` → `localStorage` (`purnakas_device_token`), persisten antar restart browser.
   - `App JWT` → `sessionStorage` (`podomoro_auth_token`), bertahan saat `F5`, habis saat browser ditutup.
   - `Supabase JWT` → dari `supabase.auth.getSession()`, hanya untuk endpoint Owner (`POST /stores/register`, `GET /auth/owner-context`, `POST /devices/bind-owner`).
3. **Offline Queue (`Dexie.js`)**:
   - Interface `IOfflineQueue` wajib `async` (`Promise<...>`), DB `purnakas_offline_db`, chunk maks. `100` transaksi per `POST /api/v1/pos/sync-batch`.
   - Simpan `pendingOfflineCount` di React state (`SalesContext`).
4. **Fitur yang Dihapus / Ditunda**:
   - Hapus `receiveTransfer` (`POST /stock-transfers/:id/receive`) karena transfer POS atomik langsung `BERHASIL`.
   - Nonaktifkan/sembunyikan sementara tombol **Stock Opname** sampai endpoint `POST /api/v1/stocks/opname` tersedia.

## 7 Jebakan Kritis yang Wajib Dihindari

1. **Envelope Response**: Sukses `{ ok: true, data }` (wajib unwrap `payload.data`); error `{ ok: false, error: { code, message, details } }`.
2. **Auth Mode & FormData**: `apiRequest` wajib mendukung `authMode: 'app' | 'device' | 'supabase' | 'none'`, `FormData` tanpa set `Content-Type` manual, serta global handler untuk `401 DEVICE_REVOKED` (bersihkan semua token → `/welcome`) dan `401 UNAUTHORIZED` (bersihkan `App JWT` → `/account-login`).
3. **Path & Method**: Gunakan `POST /api/v1/auth/account-login`, `PATCH /api/v1/products/:id`, `PATCH /api/v1/store`, `PATCH /api/v1/suppliers/:id` (bukan path/PUT lama).
4. **Checkout Payload**: Wajib `camelCase`, `paymentMethod: 'tunai' | 'transfer_qris'`, dan sertakan `pin` (4–6 digit) untuk checkout online (`POST /pos/transactions`), revisi, dan retur. Untuk `POST /pos/sync-batch`, **jangan** kirim `pin`, wajib kirim `offlineCreatedAt`.
5. **Receive Goods Payload**: `POST /api/v1/stocks/receive` menerima `qty` dan `purchaseTotalCost` (`qtyInUnit * purchasePricePerUnit`), bukan `qtyInUnit`/`purchasePricePerUnit`.
6. **UUID v4 Wajib**: Hapus seluruh fallback hardcoded seperti `'C1'`. Semua `branchId`, `productId`, `unitId`, `userId` wajib UUID v4 valid.
7. **Sync Batch Failed Format**: `failedIds` dari backend bertipe `Array<{ id: string; reason: string }>`, bukan `string[]`.

## Batasan Fetch RBAC Saat Hydrate Context

- **`kasir`**: hanya fetch `/branches`, `/products`, `/stocks`, `/customers`, `/transactions`, `/settings/discount-presets`. Jangan panggil `/users`, `/devices`, `/store`, `/suppliers`, `/stock-movements`, `/analytics/summary`. Selalu pakai fallback `costPrice ?? 0` karena HPP dihapus backend untuk kasir.
- **`admin`**: semua kecuali `/users` dan `/devices`.
- **`owner`**: akses penuh.

## Urutan Eksekusi Milestone

Kerjakan berurutan dan verifikasi checklist di setiap milestone sebelum lanjut:
- **M0**: `npm install dexie`, konfigurasi `.env`, pastikan `GET /api/v1/health` mengembalikan `db: "connected"`.
- **M1**: Perbarui `src/services/apiClient.ts` & `src/services/endpoints.ts`.
- **M2**: Auth, onboarding (`/stores/register`), `owner-context`, device binding/activate, `account-login`, `verify-pin`, remote revoke.
- **M3**: Server-side POS concurrency lock (`acquire`, `heartbeat` 20–30 dtk, `release`).
- **M4**: Hydrate & CRUD Store, Branches, Users, Upload Gambar (`≤ 200 KB`), Partners, Catalog (`unitIndex`), Inventory (`receive` MAC).
- **M5**: POS Checkout ACID, riwayat, revisi nota, retur/void.
- **M6**: `DexieOfflineQueue` (`purnakas_offline_db`) & `POST /api/v1/pos/sync-batch` FIFO.
- **M7**: Discount presets, max custom amount, admin review flags, analytics summary.
- **Final**: Hapus import `src/data/accounts.ts` & `src/data/posData.ts`, jalankan `npm run lint` & `npm run build`, uji penuh 3 role (`owner`, `admin`, `kasir`).
