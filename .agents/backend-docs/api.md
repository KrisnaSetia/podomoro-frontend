# REST API Contract — PurnaKas (`podomoro-be`)

Base URL: `/api/v1` · Content-Type: `application/json` (kecuali upload multipart `POST /api/v1/uploads/image`).

---

## 1. Format Response & Skema Error Standar

### Sukses (`200 OK` / `201 Created`)
```json
{
  "ok": true,
  "data": {}
}
```

### Error (`4xx` / `5xx`)
```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input tidak valid.",
    "details": [{ "field": "pin", "message": "PIN harus 4-6 digit angka." }]
  }
}
```

### Katalog Error Code Standar
| HTTP | `error.code` | Arti |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Payload tidak lolos skema Zod |
| `400` | `BUSINESS_RULE_VIOLATION` | Melanggar aturan bisnis (Margin Guard, diskon Kasir > 10%, stok kurang online, hapus cabang aktif terakhir) |
| `401` | `UNAUTHORIZED` | Token tidak ada / tidak valid / kedaluwarsa |
| `401` | `MFA_REQUIRED` | Token Supabase Owner belum berstatus `aal2` |
| `401` | `DEVICE_REVOKED` | Perangkat sudah diputus oleh Owner (`revoked_at IS NOT NULL`) |
| `403` | `FORBIDDEN` | Role tidak diizinkan mengakses endpoint (mis. `admin` akses `/users` atau `/devices`) |
| `404` | `NOT_FOUND` | Resource tidak ditemukan pada `store_id` aktif |
| `409` | `CONFLICT` | Duplikat username/email/kode cabang, atau kode aktivasi sudah terpakai/kedaluwarsa |
| `409` | `POS_BRANCH_LOCKED` | Cabang sedang memiliki 1 user aktif di POS |
| `409` | `OWNER_DEVICE_LIMIT_REACHED` | Kuota Perangkat Pribadi Owner sudah penuh (maks. 2 perangkat aktif per toko) |
| `429` | `RATE_LIMITED` | Terlalu banyak percobaan login / PIN / kode aktivasi |
| `500` | `INTERNAL_ERROR` | Error server tak terduga (tanpa stack trace di production) |

---

## 2. Daftar Endpoint, Payload Validasi & Response

### A. Health, Onboarding & Auth
| Method & Path | Auth / Role | Request Body (Zod) | Response `data` |
| :--- | :--- | :--- | :--- |
| `GET /health` | Public | — | `{ status: "ok", db: "connected", timestamp }` |
| `POST /stores/register` | Supabase JWT (`aal2`) | `{ username: min(3), pin: /^\d{4,6}$/, ownerName, ownerEmail, ownerPhone?, storeName, logoUrl?, deviceType?: 'owner_personal' \| 'branch_pos', branches: [{ name, code?, address, phone? }].min(1) }` | `{ store, branches, owner, device, deviceToken, appToken }` |
| `GET /auth/owner-context` | Supabase JWT (`aal2`) | — | `{ store, branches, owner, ownerPersonalDevicesActive, ownerPersonalDevicesLimit: 2 }` |
| `POST /devices/bind-owner` | Supabase JWT (`aal2`) | `{ branchId: uuid, deviceType?: 'owner_personal' \| 'branch_pos', deviceName?: string }` *(untuk `owner_personal`, cek kuota aktif `< 2` atau `409 OWNER_DEVICE_LIMIT_REACHED`)* | `{ device, deviceToken }` |
| `POST /devices/activate` | Public (Rate-limited) | `{ code: string, deviceName?: string }` *(selalu `deviceType: 'branch_pos'`)* | `{ device, deviceToken, store, branch }` |
| `GET /devices/me/accounts` | `X-Device-Token` | — | `{ store, branch, device, accounts: [{ id, username, role }] }` *(tanpa PIN/email; khusus `owner_personal` hanya mengembalikan akun `owner`)* |
| `POST /auth/account-login` | `X-Device-Token` | `{ username: string, pin: /^\d{4,6}$/ }` *(pada `owner_personal`, tolak `403` untuk `admin`/`kasir`)* | `{ appToken, user, device }` |
| `POST /auth/verify-pin` | App JWT | `{ pin: /^\d{4,6}$/, branchId?: uuid }` | `{ verified: true, actor: { id, fullName, role } }` |
| `POST /auth/logout` | App JWT | — | `{ loggedOut: true }` *(sekaligus lepas POS lock)* |

### B. Manajemen Perangkat & POS Concurrency Lock
| Method & Path | Auth / Role | Request Body (Zod) | Response `data` |
| :--- | :--- | :--- | :--- |
| `GET /devices` | App JWT (`owner`) | Query `?branchId=&deviceType=` | `{ devices: BoundDevice[], ownerPersonalDevicesActive, ownerPersonalDevicesLimit: 2 }` |
| `POST /devices/:deviceId/revoke` | App JWT (`owner`) | — | `{ revoked: true, deviceId }` |
| `GET /devices/activation-codes` | App JWT (`owner`) | — | `{ codes: DeviceActivationCode[] }` |
| `POST /devices/activation-codes` | App JWT (`owner`) | `{ branchId: uuid, deviceLabel?: string }` | `{ code: DeviceActivationCode }` *(TTL 10 menit)* |
| `DELETE /devices/activation-codes/:id` | App JWT (`owner`) | — | `{ deleted: true }` |
| `GET /pos/locks` | App JWT | — | `{ locks: PosBranchLock[] }` |
| `POST /pos/locks/acquire` | App JWT | `{ branchId: uuid }` *(diabaikan & dipaksa ke cabang perangkat utk `admin`/`kasir`)* | `{ lock: PosBranchLock }` atau `409 POS_BRANCH_LOCKED` |
| `POST /pos/locks/heartbeat` | App JWT | `{ branchId: uuid }` | `{ lock: PosBranchLock }` |
| `POST /pos/locks/release` | App JWT | `{ branchId?: uuid }` | `{ released: true }` |

### C. Store, Branches, Users & Upload
| Method & Path | Auth / Role | Request Body (Zod) | Response `data` |
| :--- | :--- | :--- | :--- |
| `GET /store` | `owner`, `admin` | — | `{ store, branches }` |
| `PATCH /store` | `owner` | `{ storeName?, logoUrl?, ownerName?, ownerEmail?, ownerPhone? }` | `{ store }` |
| `POST /uploads/image` | `owner`, `admin` | `multipart/form-data` (`file`: JPG/PNG/WEBP ≤ 200 KB, `folder`: `logos\|products`) | `{ url: string }` |
| `GET /branches` | `owner`, `admin`, `kasir` | — | `{ branches }` |
| `POST /branches` | `owner` | `{ code?, name, address, phone?, isMainBranch? }` | `{ branch }` |
| `PATCH /branches/:branchId` | `owner` | `{ code?, name?, address?, phone?, isMainBranch?, isActive? }` | `{ branch }` |
| `DELETE /branches/:branchId` | `owner` | — | `{ deleted: true }` *(tolak `400` jika sisa 1 cabang aktif)* |
| `PATCH /branches/:branchId/settings` | `owner`, `admin`, `kasir` | `{ receiptPaperSize?, receiptHeaderNote?, receiptFooterNote? }` | `{ branch }` |
| `GET /users` | `owner` | — | `{ users }` *(tanpa `pin_hash`)* |
| `POST /users` | `owner` | `{ fullName, username, role: 'admin'\|'kasir', branchId: uuid\|null, pin: /^\d{4,6}$/ }` | `{ user }` |
| `PATCH /users/:userId` | `owner` | `{ fullName?, role?, branchId?, pin? }` | `{ user }` |
| `PATCH /users/:userId/toggle-active` | `owner` | — | `{ user }` *(tolak `400` untuk `owner`)* |
| `DELETE /users/:userId` | `owner` | — | `{ deleted: true }` *(tolak `400` untuk `owner` / diri sendiri)* |

### D. Katalog, Inventaris & Partners
| Method & Path | Auth / Role | Request Body / Query | Response `data` |
| :--- | :--- | :--- | :--- |
| `GET /products` | `owner`, `admin`, `kasir` | `?search=&categoryId=&activeOnly=` | `{ products }` *(tanpa `cost_price`/`base_cost` utk `kasir`)* |
| `POST /products` | `owner`, `admin` | `{ name, categoryId, supplierId?, isBulk, hasVariants, minStockBase, imageUrl?, parentUnitConfig?, units[], variants?[] }` | `{ product }` |
| `PATCH /products/:productId` | `owner`, `admin` | Partial product + units/variants | `{ product }` |
| `PATCH /products/:productId/toggle-active` | `owner`, `admin` | — | `{ product }` |
| `GET/POST/DELETE /categories` | `owner`, `admin` | `{ name }` | `{ categories }` / `{ category }` |
| `GET /stocks` | `owner`, `admin`, `kasir` | `?branchId=&productId=` | `{ stocks }` |
| `GET /stock-movements` | `owner`, `admin` | `?branchId=&productId=&from=&to=` | `{ movements }` |
| `POST /stocks/receive` | `owner`, `admin` | `{ branchId, productId, variantName?, unitId, qty > 0, purchaseTotalCost >= 0, note? }` | `{ stock, movement, updatedUnits, marginWarnings }` |
| `GET /stock-transfers` | `owner`, `admin` | `?status=BERHASIL\|REFUND&search=` | `{ transfers }` |
| `GET/POST/PATCH/DELETE /supplier-companies` | `owner`, `admin` | `{ name }` | `{ companies }` / `{ company }` |
| `GET/POST/PATCH/DELETE /suppliers` | `owner`, `admin` | `{ companyId?, companyName, salesName, whatsapp?, visitDays?, categories?, notes? }` | `{ suppliers }` / `{ supplier }` |
| `GET/POST/PATCH /customers` | `owner`, `admin`, `kasir` (`GET`/`POST`) | `{ name, phone?, type, segment, originBranchId }` | `{ customers }` / `{ customer }` |

### E. POS Transaksi, Offline Sync, Settings & Analytics
| Method & Path | Auth / Role | Request Body (Zod) | Response `data` |
| :--- | :--- | :--- | :--- |
| `POST /pos/transactions` | `owner`, `admin`, `kasir` | `{ id: uuid, branchId, paymentMethod: 'tunai'\|'transfer_qris', amountPaid, referenceNumber?, customerId?, discount?, pin: /^\d{4,6}$/, items: [{ productId, unitId, variantId?, qty, unitPrice, isCustom?, isNegotiated?, transferRequest? }].min(1) }` | `{ transaction, transfers }` |
| `POST /pos/sync-batch` | `owner`, `admin`, `kasir` | `{ transactions: TransactionSyncPayload[] }` *(urut FIFO `offlineCreatedAt`)* | `{ syncedIds: string[], failedIds: { id, reason }[] }` |
| `GET /transactions` | `owner`, `admin`, `kasir` | `?branchId=&from=&to=&search=` | `{ transactions }` *(tanpa HPP utk `kasir`)* |
| `POST /transactions/:id/revise` | `owner`, `admin`, `kasir` | `{ addedItems[], additionalPaymentMethod, additionalPaid, referenceNumber?, pin }` | `{ transaction }` |
| `POST /transactions/:id/return` | `owner`, `admin`, `kasir` | `{ reason, isResellable, isFullVoid, items: [{ transactionItemId, returnQty }], pin }` | `{ transaction, returnRecord, updatedTransfers }` |
| `GET/POST/PATCH/DELETE /settings/discount-presets` | `owner`, `admin`, `kasir` (`GET`) | `{ label, type: 'amount'\|'percent', value }` | `{ presets }` |
| `PATCH /settings/max-custom-amount` | `owner` | `{ amount: number >= 0 }` | `{ maxCustomAmount }` |
| `GET /admin/review-flags` & `PATCH /admin/review-flags/:id/resolve` | `owner`, `admin` | — | `{ reviewFlags }` / `{ reviewFlag }` |
| `GET /analytics/summary` | `owner`, `admin` | `?from=YYYY-MM-DD&to=YYYY-MM-DD&branchId=` | `{ kpi, branchComparison, topProducts }` |
