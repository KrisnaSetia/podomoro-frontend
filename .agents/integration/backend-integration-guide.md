# Panduan Integrasi Frontend (`podomoro-trial`) ↔ Backend (`podomoro-be`) — Fase 5A (Local Hybrid Dev)

Dokumen ini adalah panduan eksekusi **step-by-step** untuk mengganti seluruh layer data di repo frontend **`podomoro-trial`** ke mode **API penuh** (`podomoro-be` lokal) serta mengganti `InMemoryOfflineQueue` menjadi **IndexedDB via Dexie.js**.

> **Lingkup Fase 5A (Local Hybrid Dev)**
> - Backend berjalan lokal di `http://localhost:4000` dengan **PostgreSQL lokal** (`DATABASE_URL=localhost:5432`).
> - **Supabase** hanya dipakai untuk **Auth (termasuk MFA `aal2`)** dan **Storage Bucket** (upload gambar). Migrasi database ke Supabase & deploy Vercel dilakukan terpisah pada **Fase 5B** setelah Fase 5A stabil.
> - Strategi migrasi: **ganti penuh ke mode API** (hapus ketergantungan data mock `DEMO_ACCOUNTS`, `INITIAL_PRODUCTS`, `INITIAL_TRANSACTIONS`, dsb.).

---

## Ringkasan Keputusan Arsitektur (Wajib Dipatuhi)

1. **Penyimpanan Token di Browser**:
   - **`X-Device-Token`** → `localStorage` (key: `purnakas_device_token`), persisten antar restart browser agar PC POS tidak perlu aktivasi ulang tiap hari.
   - **`App JWT`** → `sessionStorage` (key: `podomoro_auth_token`), bertahan saat refresh (`F5`) tetapi otomatis habis saat browser ditutup (aman untuk PC POS bergantian shift).
   - **`Supabase JWT`** → dikelola otomatis oleh `@supabase/supabase-js` (`supabase.auth.getSession()`), hanya dikirim pada endpoint Owner (`POST /stores/register`, `GET /auth/owner-context`, `POST /devices/bind-owner`).
2. **Offline Queue (`Dexie.js`)**:
   - Ubah interface `IOfflineQueue` menjadi **`async` (`Promise<...>`)**.
   - Simpan `pendingOfflineCount` di React state (`SalesContext`) agar UI tetap reaktif tanpa pemanggilan sinkron ke IndexedDB.
3. **Penanganan Endpoint Berbeda / Belum Ada**:
   - Mapping seluruh path & method yang berbeda ke kontrak aktual `podomoro-be` (lihat tabel di Milestone 1).
   - Hapus alur `receiveTransfer` (`POST /stock-transfers/:id/receive`) karena auto-transfer di backend sudah atomik & langsung `BERHASIL` saat checkout.
   - Nonaktifkan/sembunyikan sementara tombol/fitur **Stock Opname** (`POST /stocks/opname`) sampai endpoint backend tersedia.

---

## Peta Jebakan Kritis (Penyebab Error Paling Umum)

Sebelum menyentuh kode, pahami **7 ketidakcocokan aktual** antara kode eksisting `podomoro-trial` dan `podomoro-be` yang **wajib** diperbaiki agar integrasi berjalan mulus:

| # | Kondisi Eksisting di `podomoro-trial` | Kontrak Aktual `podomoro-be` | Dampak Jika Tidak Diperbaiki |
| :--- | :--- | :--- | :--- |
| 1 | `apiClient.ts` mengembalikan JSON mentah & membaca `payload.message` / `payload.code` | Sukses: `{ ok: true, data }` · Error: `{ ok: false, error: { code, message, details } }` | Semua response `undefined` & pesan error selalu fallback generic |
| 2 | `apiClient.ts` tidak mendukung `X-Device-Token`, `FormData`, atau override `Authorization` | Upload gambar pakai `multipart/form-data`; endpoint device pakai `X-Device-Token`; onboarding pakai `Supabase JWT` | `401 UNAUTHORIZED` / `400 VALIDATION_ERROR` saat upload & aktivasi |
| 3 | `endpoints.ts` masih memakai path & method lama (`POST /auth/login`, `PUT /products/:id`, `PUT /store/profile`, `PUT /suppliers/:id`) | `POST /auth/account-login`, `PATCH /products/:id`, `PATCH /store`, `PATCH /suppliers/:id` | `404 NOT_FOUND` |
| 4 | `posService.ts` mengirim `snake_case` + `payment_method: 'cash'\|'transfer'\|'qris'` tanpa `pin` | `camelCase` + `paymentMethod: 'tunai'\|'transfer_qris'` + `pin` (wajib di checkout online) | `400 VALIDATION_ERROR` |
| 5 | `inventoryService.ts` mengirim `qtyInUnit` & `purchasePricePerUnit` | `POST /stocks/receive` meminta `qty` & `purchaseTotalCost` (= `qtyInUnit * purchasePricePerUnit`) | `400 VALIDATION_ERROR` / HPP MAC salah |
| 6 | Fallback `branchId` masih hardcoded `'C1'` (`SessionContext.tsx`, `authService.ts`) | Seluruh `branchId`, `productId`, `unitId`, `userId` di backend wajib **UUID v4** | `400 VALIDATION_ERROR` (invalid uuid) |
| 7 | `offlineQueue.ts` mengharapkan `failedIds: string[]` | `POST /pos/sync-batch` mengembalikan `failedIds: Array<{ id: string; reason: string }>` | Error saat menandai item gagal di UI/Dexie |

---

## Milestone 0 — Persiapan Environment & Dependency di `podomoro-trial`

### 1. Install `dexie`
Jalankan di folder repo `podomoro-trial`:
```bash
npm install dexie
```

### 2. Konfigurasi `.env` Frontend (`podomoro-trial/.env`)
Pastikan file `.env` di root `podomoro-trial` berisi:
```env
VITE_API_BASE_URL=http://localhost:4000
VITE_SUPABASE_URL=<URL_PROJECT_SUPABASE_ANDA>
VITE_SUPABASE_ANON_KEY=<ANON_KEY_SUPABASE_ANDA>
```
> **Penting**: Jangan akhiri `VITE_API_BASE_URL` dengan `/api/v1`, karena seluruh konstanta di `src/services/endpoints.ts` sudah diawali `/api/v1/...`.

### 3. Pastikan Backend Lokal Berjalan
Di repo `podomoro-be`:
- `.env` sudah berisi `CORS_ORIGIN=http://localhost:3000` (port dev `podomoro-trial` di `package.json` adalah `--port=3000`).
- Jalankan `npm run dev` dan pastikan `GET http://localhost:4000/api/v1/health` mengembalikan `{ "ok": true, "data": { "status": "ok", "db": "connected", ... } }`.

---

## Milestone 1 — Foundation (`apiClient.ts` & `endpoints.ts`)

### 1.1 Perbarui `src/services/apiClient.ts`
**Apa yang harus diubah:**
1. Tambah helper `getDeviceToken()` / `setDeviceToken()` menggunakan `localStorage` (`purnakas_device_token`).
2. Pertahankan `getAuthToken()` / `setAuthToken()` di `sessionStorage` (`podomoro_auth_token`).
3. Tambah opsi `authMode?: 'app' | 'device' | 'supabase' | 'none'` pada `ApiRequestOptions` (default `'app'`), agar pemanggil tidak perlu menimpa header `Authorization` secara manual.
4. Deteksi `body instanceof FormData`: jika `FormData`, **jangan** set `Content-Type: application/json` dan **jangan** `JSON.stringify(body)` (biarkan browser mengisi `multipart/form-data; boundary=...`).
5. **Unwrap envelope backend**:
   - Sukses: return `payload.data as TResponse` jika berbentuk `{ ok: true, data }`.
   - Error: ekstrak `payload.error.message`, `payload.error.code`, dan `payload.error.details`.
6. **Global Interceptor `DEVICE_REVOKED` & `UNAUTHORIZED`**:
   - Daftarkan callback handler (`registerAuthErrorHandler`) dari `SessionContext` agar setiap `401 DEVICE_REVOKED` otomatis memanggil `setAuthToken(null)`, `setDeviceToken(null)`, membersihkan `deviceBinding`, dan mengarahkan user ke `/welcome` (aktivasi perangkat).
   - Setiap `401 UNAUTHORIZED` (selain saat login) otomatis membersihkan `App JWT` dan mengarahkan ke `/account-login`.

**Contoh penulisan `src/services/apiClient.ts`:**
```ts
import { supabase } from '@/src/services/supabaseClient';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE_URL = (rawBaseUrl ?? 'http://localhost:4000').replace(/\/+$/, '');

const APP_TOKEN_KEY = 'podomoro_auth_token';
const DEVICE_TOKEN_KEY = 'purnakas_device_token';

export type ApiAuthMode = 'app' | 'device' | 'supabase' | 'none';

export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem(APP_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) window.sessionStorage.setItem(APP_TOKEN_KEY, token);
    else window.sessionStorage.removeItem(APP_TOKEN_KEY);
  } catch { /* ignore */ }
}

export function getDeviceToken(): string | null {
  try {
    return window.localStorage.getItem(DEVICE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setDeviceToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(DEVICE_TOKEN_KEY, token);
    else window.localStorage.removeItem(DEVICE_TOKEN_KEY);
  } catch { /* ignore */ }
}

type AuthErrorListener = (code: 'DEVICE_REVOKED' | 'UNAUTHORIZED') => void;
let authErrorListener: AuthErrorListener | null = null;
export function registerAuthErrorHandler(listener: AuthErrorListener | null): void {
  authErrorListener = listener;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  authMode?: ApiAuthMode;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: ApiRequestOptions['query']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let url = `${API_BASE_URL}${normalizedPath}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== '') {
        params.set(key, String(val));
      }
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }
  return url;
}

export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<TResponse> {
  const {
    method = 'GET',
    body,
    query,
    headers = {},
    authMode = 'app',
    timeoutMs = 15_000,
    signal,
  } = options;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);

  try {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const mergedHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...headers,
    };

    if (body !== undefined && !isFormData) {
      mergedHeaders['Content-Type'] = 'application/json';
    }

    if (authMode === 'app') {
      const token = getAuthToken();
      if (token) mergedHeaders.Authorization = `Bearer ${token}`;
    } else if (authMode === 'device') {
      const deviceToken = getDeviceToken();
      if (deviceToken) mergedHeaders['X-Device-Token'] = deviceToken;
    } else if (authMode === 'supabase') {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) mergedHeaders.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(buildUrl(path, query), {
      method,
      headers: mergedHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal: controller.signal,
    });

    const isJson = response.headers.get('content-type')?.includes('application/json');
    const payload = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const errObj =
        typeof payload === 'object' && payload !== null && 'error' in payload
          ? (payload as { error?: { code?: string; message?: string; details?: unknown } }).error
          : undefined;
      const code = errObj?.code;
      const message = errObj?.message ?? `Permintaan API gagal (${response.status})`;

      if (response.status === 401 && code === 'DEVICE_REVOKED') {
        setAuthToken(null);
        setDeviceToken(null);
        authErrorListener?.('DEVICE_REVOKED');
      } else if (response.status === 401 && authMode === 'app' && code === 'UNAUTHORIZED') {
        setAuthToken(null);
        authErrorListener?.('UNAUTHORIZED');
      }

      throw new ApiClientError(message, response.status, code, errObj?.details ?? payload);
    }

    if (typeof payload === 'object' && payload !== null && 'ok' in payload && 'data' in payload) {
      return (payload as { ok: true; data: TResponse }).data;
    }
    return payload as TResponse;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiClientError('Koneksi ke server melebihi batas waktu (timeout).', 408, 'TIMEOUT');
    }
    throw new ApiClientError('Tidak dapat terhubung ke server backend.', 0, 'NETWORK_ERROR', error);
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
```

### 1.2 Perbarui `src/services/endpoints.ts`
Ganti seluruh isi `src/services/endpoints.ts` agar 100% cocok dengan route `podomoro-be`:
```ts
export const API_ENDPOINTS = {
  health: '/api/v1/health',
  stores: {
    register: '/api/v1/stores/register',
    current: '/api/v1/store',
  },
  auth: {
    ownerContext: '/api/v1/auth/owner-context',
    accountLogin: '/api/v1/auth/account-login',
    verifyPin: '/api/v1/auth/verify-pin',
    logout: '/api/v1/auth/logout',
  },
  devices: {
    list: '/api/v1/devices',
    bindOwner: '/api/v1/devices/bind-owner',
    activate: '/api/v1/devices/activate',
    meAccounts: '/api/v1/devices/me/accounts',
    revoke: (deviceId: string) => `/api/v1/devices/${deviceId}/revoke`,
    activationCodes: '/api/v1/devices/activation-codes',
    activationCodeById: (id: string) => `/api/v1/devices/activation-codes/${id}`,
  },
  branches: {
    list: '/api/v1/branches',
    byId: (branchId: string) => `/api/v1/branches/${branchId}`,
    settings: (branchId: string) => `/api/v1/branches/${branchId}/settings`,
  },
  users: {
    list: '/api/v1/users',
    byId: (userId: string) => `/api/v1/users/${userId}`,
    toggleActive: (userId: string) => `/api/v1/users/${userId}/toggle-active`,
  },
  uploads: {
    image: '/api/v1/uploads/image',
  },
  catalog: {
    categories: '/api/v1/categories',
    categoryById: (id: string) => `/api/v1/categories/${id}`,
    products: '/api/v1/products',
    productById: (productId: string) => `/api/v1/products/${productId}`,
    toggleProductActive: (productId: string) => `/api/v1/products/${productId}/toggle-active`,
  },
  inventory: {
    stocks: '/api/v1/stocks',
    movements: '/api/v1/stock-movements',
    receive: '/api/v1/stocks/receive',
    transfers: '/api/v1/stock-transfers',
  },
  partners: {
    supplierCompanies: '/api/v1/supplier-companies',
    supplierCompanyById: (id: string) => `/api/v1/supplier-companies/${id}`,
    suppliers: '/api/v1/suppliers',
    supplierById: (supplierId: string) => `/api/v1/suppliers/${supplierId}`,
    customers: '/api/v1/customers',
    customerById: (customerId: string) => `/api/v1/customers/${customerId}`,
  },
  pos: {
    locks: '/api/v1/pos/locks',
    acquireLock: '/api/v1/pos/locks/acquire',
    heartbeatLock: '/api/v1/pos/locks/heartbeat',
    releaseLock: '/api/v1/pos/locks/release',
    transactions: '/api/v1/pos/transactions',
    syncBatch: '/api/v1/pos/sync-batch',
    history: '/api/v1/transactions',
    revise: (transactionId: string) => `/api/v1/transactions/${transactionId}/revise`,
    returnVoid: (transactionId: string) => `/api/v1/transactions/${transactionId}/return`,
  },
  settings: {
    discountPresets: '/api/v1/settings/discount-presets',
    discountPresetById: (id: string) => `/api/v1/settings/discount-presets/${id}`,
    maxCustomAmount: '/api/v1/settings/max-custom-amount',
    reviewFlags: '/api/v1/admin/review-flags',
    resolveReviewFlag: (flagId: string) => `/api/v1/admin/review-flags/${flagId}/resolve`,
  },
  analytics: {
    summary: '/api/v1/analytics/summary',
  },
} as const;
```

**Checklist Verifikasi Milestone 1:**
- [ ] `npm run lint` (`tsc --noEmit`) tidak error setelah pembaruan `apiClient.ts` & `endpoints.ts`.
- [ ] Panggil `apiRequest(API_ENDPOINTS.health, { authMode: 'none' })` dari console/hook sementara → mengembalikan `{ status: 'ok', db: 'connected', timestamp }`.

---

## Milestone 2 — Auth, Onboarding, Device Binding & Remote Revoke

### File Frontend yang Dimodifikasi
- `src/services/authService.ts` (tambah fungsi onboarding, owner-context, device binding, activation codes, account-login, verify-pin, logout, CRUD users)
- `src/context/SessionContext.tsx` (hapus fallback `'C1'`, pasang `registerAuthErrorHandler`, sambungkan `login`, `logout`, `bindDevice`, `unbindDevice`)
- `src/pages/auth/RegisterStorePage.tsx` (panggil `POST /api/v1/stores/register`)
- `src/pages/auth/LoginPage.tsx` & `src/pages/auth/SsoCallbackPage.tsx` (setelah Supabase Auth + MFA `aal2` sukses, panggil `GET /api/v1/auth/owner-context` → lanjut `POST /api/v1/devices/bind-owner` atau arahkan ke `/register-store` jika belum punya toko)
- `src/pages/auth/WelcomePage.tsx` (aktivasi perangkat kasir via `POST /api/v1/devices/activate`)
- `src/pages/auth/AccountLoginPage.tsx` (load daftar akun dari `GET /api/v1/devices/me/accounts`, login via `POST /api/v1/auth/account-login`)
- `src/pages/store-management/SettingsDevicesPage.tsx` (CRUD kode aktivasi & tombol Remote Revoke)

### Kontrak & Cara Penulisan per Alur
1. **Onboarding Toko Baru (`RegisterStorePage.tsx`)**:
   - Syarat: Owner sudah login Supabase Auth dan lolos MFA (`aal2`).
   - Panggil `POST /api/v1/stores/register` dengan `authMode: 'supabase'`:
     ```ts
     const res = await apiRequest<{
       store: StoreDto;
       branches: BranchDto[];
       owner: UserDto;
       device: BoundDeviceDto;
       deviceToken: string;
       appToken: string;
     }>(API_ENDPOINTS.stores.register, {
       method: 'POST',
       authMode: 'supabase',
       body: {
         username,
         pin, // wajib /^\d{4,6}$/
         ownerName,
         ownerEmail,
         ownerPhone,
         storeName,
         logoUrl, // opsional; jika upload logo, upload dulu atau PATCH /store setelahnya
         deviceType, // 'owner_personal' | 'branch_pos'
         deviceName,
         branches: [{ name, code, address, phone }],
       },
     });
     setDeviceToken(res.deviceToken);
     setAuthToken(res.appToken);
     ```
2. **Owner Bind Perangkat Tambahan (`LoginPage.tsx`)**:
   - Panggil `GET /api/v1/auth/owner-context` (`authMode: 'supabase'`) untuk mengambil daftar `branches` dan kuota `ownerPersonalDevicesActive` / `ownerPersonalDevicesLimit` (`2`).
   - Jika `404 NOT_FOUND` (Owner belum punya toko) → arahkan ke `/register-store`.
   - Jika `401 MFA_REQUIRED` → tampilkan `MfaSetupPanel` untuk verifikasi TOTP hingga `aal2`.
   - Saat Owner memilih cabang & tipe perangkat (`owner_personal` / `branch_pos`), panggil `POST /api/v1/devices/bind-owner` (`authMode: 'supabase'`).
   - Tangani error `409 OWNER_DEVICE_LIMIT_REACHED` → tampilkan toast bahwa kuota 2 perangkat pribadi Owner sudah penuh (arahkan untuk revoke perangkat lama atau pilih `branch_pos`).
   - Simpan `res.deviceToken` via `setDeviceToken(res.deviceToken)` dan simpan metadata `deviceBinding` di `SessionContext`.
3. **Aktivasi Perangkat Kasir (`WelcomePage.tsx`)**:
   - Panggil `POST /api/v1/devices/activate` (`authMode: 'none'`, body `{ code, deviceName }`).
   - Simpan `res.deviceToken` via `setDeviceToken(res.deviceToken)` dan `deviceBinding` (selalu `deviceType: 'branch_pos'`).
   - Tangani `409 CONFLICT` (kode kedaluwarsa > 10 menit / sudah dipakai) & `429 RATE_LIMITED`.
4. **Isi Cepat & Login PIN (`AccountLoginPage.tsx`)**:
   - On mount: panggil `GET /api/v1/devices/me/accounts` (`authMode: 'device'`). Backend otomatis memfilter hanya `owner` jika perangkat adalah `owner_personal`.
   - On submit: panggil `POST /api/v1/auth/account-login` (`authMode: 'device'`, body `{ username, pin }`).
   - Simpan `res.appToken` via `setAuthToken(res.appToken)` dan set `currentUser` dari `res.user`.
   - Jika `403 FORBIDDEN` (mis. akun `kasir`/`admin` mencoba login di perangkat `owner_personal`) → tampilkan pesan error dari `error.message`.
5. **Logout & Verifikasi PIN**:
   - `logout()`: panggil `POST /api/v1/auth/logout` (`authMode: 'app'`), lalu `setAuthToken(null)` (jangan hapus `deviceToken`!).
   - `verifyPin(pin, branchId?)`: panggil `POST /api/v1/auth/verify-pin` (`authMode: 'app'`). Jangan lagi membandingkan `user.pin === cleaned` di frontend karena backend **tidak pernah** mengirim `pin_hash`/PIN ke klien.
6. **Manajemen Perangkat (`SettingsDevicesPage.tsx`, khusus Owner)**:
   - List perangkat: `GET /api/v1/devices` (return `{ devices, ownerPersonalDevicesActive, ownerPersonalDevicesLimit }`).
   - Generate kode aktivasi 10 menit: `POST /api/v1/devices/activation-codes` (`{ branchId, deviceLabel }`).
   - Hapus kode aktivasi: `DELETE /api/v1/devices/activation-codes/:id`.
   - Remote Revoke: `POST /api/v1/devices/:deviceId/revoke` → perangkat target akan otomatis kena `401 DEVICE_REVOKED` pada request berikutnya.

**Checklist Verifikasi Milestone 2:**
- [ ] Owner bisa register toko baru (via Supabase Auth `aal2`), `deviceToken` tersimpan di `localStorage`, `appToken` di `sessionStorage`.
- [ ] Refresh browser tetap menjaga sesi; tutup & buka ulang browser mengarahkan ke `/account-login` (bukan `/welcome`).
- [ ] Generate kode aktivasi di Owner → aktivasi di browser/incognito lain → login akun Kasir berhasil.
- [ ] Remote Revoke dari Owner langsung menendang sesi kasir ke `/welcome` dengan toast pemberitahuan.

---

## Milestone 3 — POS Concurrency Lock (Server-Side)

### File Frontend yang Dimodifikasi
- `src/context/SessionContext.tsx`
- `src/pages/pos/PosPage.tsx`
- `src/pages/home/ModuleSelectPage.tsx` (atau `BranchSelectorModal.tsx`)

### Cara Penulisan
Saat ini `SessionContext.tsx` masih menyimpan lock di `localStorage` + `BroadcastChannel`. Ganti ke endpoint backend agar penguncian bekerja **lintas perangkat fisik**:
1. **Ambil daftar lock aktif**: `GET /api/v1/pos/locks` → return `{ locks }`.
2. **Acquire saat masuk POS / ganti cabang (Owner)**:
   - Panggil `POST /api/v1/pos/locks/acquire` dengan `{ branchId }`.
   - Jika `409 POS_BRANCH_LOCKED` → tampilkan `err.message` (mis. *"POS Cabang 1 sedang aktif digunakan oleh Budi Santoso."*) dan batalkan navigasi masuk POS.
3. **Heartbeat berkala saat berada di `PosPage.tsx`**:
   - Jalankan `setInterval` setiap **20–30 detik** (lebih singkat dari TTL stale lock di server) memanggil `POST /api/v1/pos/locks/heartbeat` dengan `{ branchId: activePosBranchId }`.
   - Pastikan interval di-clear pada cleanup `useEffect`.
4. **Release saat keluar POS / logout**:
   - Panggil `POST /api/v1/pos/locks/release` (`{ branchId }`) saat unmount `PosPage` atau klik tombol keluar POS (dan `POST /auth/logout` juga otomatis melepas lock di server).
   - Catatan: untuk `admin`/`kasir`, `activePosBranchId` harus selalu dikunci ke `deviceBinding.branchId` (backend juga memaksa cabang perangkat).

**Checklist Verifikasi Milestone 3:**
- [ ] Buka POS cabang A di browser 1 → coba buka POS cabang A di browser 2 (incognito, user lain atau Owner) → ditolak `409 POS_BRANCH_LOCKED`.
- [ ] Keluar dari POS di browser 1 → browser 2 langsung bisa masuk POS cabang A.

---

## Milestone 4 — Store, Branches, Users, Upload, Partners, Catalog & Inventory

### Prinsip Umum Hydrate Context
Hapus inisialisasi data dari `src/data/accounts.ts` & `src/data/posData.ts`. Setelah `isAuthenticated === true` (di `StoreContext`, `SettingsContext`, `CatalogContext`, `InventoryContext`, `PartnerContext`), lakukan fetch paralel (`Promise.all`) sesuai role user:
- **`kasir`**: hanya boleh fetch endpoint yang diizinkan RBAC (`GET /branches`, `GET /products`, `GET /stocks`, `GET /customers`, `GET /transactions`, `GET /settings/discount-presets`). **Jangan** panggil `GET /users`, `GET /devices`, `GET /store`, `GET /suppliers`, `GET /stock-movements`, `GET /analytics/summary` untuk role `kasir` (akan memicu `403 FORBIDDEN`).
- **`admin`**: boleh fetch semua kecuali `GET /users` dan `GET /devices`.
- **`owner`**: boleh fetch semua.

### Mapping Detail per Service

#### 4.1 `src/services/settingsService.ts` & `StoreContext.tsx` / `SettingsContext.tsx`
- `GET /api/v1/store` → `{ store, branches }` (role: `owner`, `admin`).
- `PATCH /api/v1/store` → body `{ storeName?, logoUrl?, ownerName?, ownerEmail?, ownerPhone? }` (ganti dari `PUT /api/v1/store/profile`).
- CRUD Cabang (khusus `owner`):
  - `GET /api/v1/branches` → `{ branches }`
  - `POST /api/v1/branches` → `{ code?, name, city?, address, phone?, isMainBranch? }`
  - `PATCH /api/v1/branches/:branchId` → partial + `isActive?`
  - `DELETE /api/v1/branches/:branchId` (tangani `400 BUSINESS_RULE_VIOLATION` bila sisa 1 cabang aktif).
- Pengaturan Struk Cabang: `PATCH /api/v1/branches/:branchId/settings` → `{ receiptPaperSize?: '58mm'|'80mm', receiptHeaderNote?, receiptFooterNote? }`.

#### 4.2 `src/services/authService.ts` (Users — khusus `owner`)
- `GET /api/v1/users` → `{ users }` (tanpa `pin_hash`).
- `POST /api/v1/users` → `{ fullName, username, role: 'admin'|'kasir', branchId: uuid | null, pin: /^\d{4,6}$/ }` (tidak ada field `password`).
- `PATCH /api/v1/users/:userId` → `{ fullName?, role?, branchId?, pin? }`.
- `PATCH /api/v1/users/:userId/toggle-active` → `{ user }`.
- `DELETE /api/v1/users/:userId` → `{ deleted: true }`.

#### 4.3 Upload Gambar (Baru — taruh di `src/services/uploadService.ts` atau `catalogService.ts`)
Digunakan di `StoreInfoPage.tsx` (logo toko) dan `ProductFormModal.tsx` (foto produk):
```ts
export async function uploadImage(
  file: File,
  folder: 'logos' | 'products'
): Promise<string> {
  if (file.size > 200 * 1024) {
    throw new Error('Ukuran gambar maksimal 200 KB.');
  }
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  const res = await apiRequest<{ url: string }>(API_ENDPOINTS.uploads.image, {
    method: 'POST',
    body: formData,
  });
  return res.url;
}
```
> Pastikan kompresi/validasi ≤ 200 KB dan format JPG/PNG/WEBP dilakukan di UI sebelum upload, lalu kirim `res.url` ke `PATCH /api/v1/store` (`logoUrl`) atau `POST/PATCH /api/v1/products` (`imageUrl`).

#### 4.4 `src/services/partnerService.ts` & `PartnerContext.tsx`
- **Supplier Companies**: `GET/POST /api/v1/supplier-companies`, `PATCH/DELETE /api/v1/supplier-companies/:id`.
- **Suppliers**: `GET/POST /api/v1/suppliers`, `PATCH/DELETE /api/v1/suppliers/:id` (ganti `PUT` → `PATCH`).
- **Customers**:
  - `GET /api/v1/customers` → `{ customers }`
  - `POST /api/v1/customers` → `{ name, phone?, type: 'Eceran'|'Grosir'|'Langganan', segment: 'Reguler'|'Langganan'|'VIP', originBranchId: uuid, initialMonthlySpend? }`
  - `PATCH /api/v1/customers/:id` → untuk edit maupun toggle aktif (`{ isActive: !customer.isActive }`).

#### 4.5 `src/services/catalogService.ts` & `CatalogContext.tsx`
- **Categories**: `GET /api/v1/categories` → `{ categories }`, `POST /api/v1/categories` (`{ name }`), `DELETE /api/v1/categories/:id`.
- **Products**:
  - `GET /api/v1/products` → `{ products }` (mendukung query `?search=&categoryId=&activeOnly=true`).
  - **Perhatian Isolasi HPP Kasir**: untuk role `kasir`, backend menghapus `costPrice` / `baseCost` dari setiap unit & varian. Pastikan di UI/mapper frontend selalu pakai fallback `unit.costPrice ?? 0` dan tidak menampilkan kolom HPP ke kasir.
  - `POST /api/v1/products`: perhatikan struktur `variants[]` dan `bundles[]` backend memakai **`unitIndex`** (indeks 0-based ke array `units[]`):
    ```ts
    {
      name, brand, barcode, categoryId, supplierId, imageUrl,
      isBulk, hasVariants, costStatus, parentUnitConfig, minStockBase,
      units: [{ label, shortLabel, baseReferenceLabel, conversion, barcode, price, costPrice, isMandatoryTemplate, isParentUnitRow }],
      variants: [{ unitIndex, variantName, barcode, price, baseCost, isPriceOverridden }],
      bundles: [{ unitIndex, label, quantityInUnit, baseUnitsDeducted, price, normalPrice, costPrice }]
    }
    ```
  - `PATCH /api/v1/products/:productId`: ganti dari `PUT` ke `PATCH`. Untuk fungsi `updateProductUnitPrices`, panggil `PATCH /api/v1/products/:productId` dengan array `units` yang sudah diperbarui harganya.
  - `PATCH /api/v1/products/:productId/toggle-active`.

#### 4.6 `src/services/inventoryService.ts` & `InventoryContext.tsx`
- **Stocks**: `GET /api/v1/stocks` (`?branchId=&productId=`) → `{ stocks }`.
- **Stock Movements**: `GET /api/v1/stock-movements` (`?branchId=&productId=&from=&to=`) → `{ movements }`.
- **Stock Transfers**: `GET /api/v1/stock-transfers` (`?status=BERHASIL|REFUND&search=`) → `{ transfers }`.
  - Hapus tombol/call `receiveTransfer` karena transfer di backend sudah langsung berstatus `BERHASIL` secara atomik saat checkout.
- **Penerimaan Barang (`POST /api/v1/stocks/receive`)**:
  - **Kritis — Perbedaan Field**: ubah mapping payload dari `ReceiveStockPayload` frontend menjadi:
    ```ts
    const body = {
      branchId: payload.branchId,
      productId: payload.productId,
      variantName: payload.variantName ?? '',
      unitId: payload.unitId,
      qty: payload.qtyInUnit,
      purchaseTotalCost: payload.qtyInUnit * payload.purchasePricePerUnit,
      note: payload.note,
    };
    const res = await apiRequest(API_ENDPOINTS.inventory.receive, {
      method: 'POST',
      body,
    });
    // Response: { stock, movement, updatedUnits, marginWarnings }
    ```
  - Setelah sukses, perbarui state stok & produk (atau re-fetch `GET /stocks` dan `GET /products`) dan tampilkan `res.marginWarnings` jika ada satuan yang harga jualnya di bawah HPP baru.
- **Stock Opname**: sembunyikan/nonaktifkan sementara tombol Opname di `StockManagementPage.tsx` (beri komentar `// TODO: aktifkan setelah endpoint POST /api/v1/stocks/opname tersedia di backend`).

**Checklist Verifikasi Milestone 4:**
- [ ] Upload foto produk & logo toko berhasil masuk ke bucket Supabase Storage dan URL tampil di UI.
- [ ] Penerimaan barang (`POST /stocks/receive`) menambah stok & menghitung ulang HPP MAC di backend.
- [ ] Login sebagai `kasir`: tidak ada request `403` di DevTools Network dan UI tidak crash meski field `costPrice` tidak ada di JSON.

---

## Milestone 5 — POS Checkout ACID, Revisi Nota & Retur/Void

### File Frontend yang Dimodifikasi
- `src/services/posService.ts`
- `src/types/apiDto.ts`
- `src/context/SalesContext.tsx`
- `src/components/modal/pos/PaymentModal.tsx` & `ReturnVoidModal.tsx`
- `src/pages/pos/PosPage.tsx`, `src/pages/pos/TransactionHistoryPage.tsx`, `src/pages/store-management/StoreTransactionsPage.tsx`

### 5.1 Mapper Checkout (`posService.ts`) — WAJIB `camelCase`
Hapus `mapTransactionToDto` versi lama (`snake_case`) dan buat mapper yang cocok 1:1 dengan `createPosTransactionSchema` & `offlineSyncTransactionSchema` di backend:

```ts
export interface CheckoutItemPayload {
  productId?: string | null;
  unitId?: string | null;
  variantId?: string | null;
  bundleId?: string | null;
  itemName?: string;
  qty: number;
  unitPrice: number;
  isCustom?: boolean;
  isBundle?: boolean;
  isNegotiated?: boolean;
  negotiatedPackQty?: number | null;
  negotiatedPackPrice?: number | null;
  transferRequest?: {
    fromBranchId: string;
    requestedBaseUnits?: number;
  } | null;
}

export function mapTransactionToCreatePayload(trx: Transaction, pin: string) {
  return {
    id: trx.id, // UUID v4
    branchId: trx.branchId,
    paymentMethod: trx.paymentMethod, // wajib 'tunai' | 'transfer_qris'
    amountPaid: trx.amountPaid,
    referenceNumber: trx.referenceNumber ?? null,
    customerId: trx.customer?.id ?? null,
    discount: trx.discount
      ? {
          type: trx.discount.type, // 'amount' | 'percent'
          value: trx.discount.value,
          label: trx.discount.label,
        }
      : null,
    pin, // wajib 4-6 digit angka
    items: trx.items.map((item): CheckoutItemPayload => ({
      productId: item.isCustom ? null : item.productId,
      unitId: item.isCustom ? null : item.unitId,
      variantId: item.variantId ?? null,
      bundleId: item.bundleId ?? null,
      itemName: item.name,
      qty: item.qty,
      unitPrice: item.unitPrice,
      isCustom: Boolean(item.isCustom),
      isBundle: Boolean(item.isBundle),
      isNegotiated: Boolean(item.isNegotiated),
      negotiatedPackQty: item.negotiatedPackQty ?? null,
      negotiatedPackPrice: item.negotiatedPackPrice ?? null,
      transferRequest: item.transferRequest
        ? {
            fromBranchId: item.transferRequest.fromBranchId,
            requestedBaseUnits: item.transferRequest.requestedBaseUnits,
          }
        : null,
    })),
  };
}
```
> **Penting**:
> - `PaymentModal.tsx` harus meneruskan **`pin`** yang diinput kasir/supervisor ke `submitTransaction(trx, isOnline, pin)`.
> - Jika transaksi berhasil (`POST /api/v1/pos/transactions`), backend mengembalikan `{ transaction, transfers }`. Gunakan `res.transaction` (yang sudah memiliki `receiptNumber` resmi dari server) untuk struk & state riwayat, lalu refresh stok (`GET /stocks`).
> - Tangani `400 BUSINESS_RULE_VIOLATION` (mis. Margin Guard, diskon kasir > 10%, stok tidak cukup) dengan menampilkan `err.message` ke toast/modal.

### 5.2 Riwayat, Revisi Nota & Retur/Void
- **Riwayat Transaksi**: `GET /api/v1/transactions` (`?branchId=&from=&to=&search=`) → `{ transactions }`.
- **Revisi Nota (`POST /api/v1/transactions/:id/revise`)**:
  ```ts
  body: {
    addedItems: CheckoutItemPayload[],
    additionalPaymentMethod: 'tunai' | 'transfer_qris',
    additionalPaid: number,
    referenceNumber?: string | null,
    pin: string, // wajib 4-6 digit
  }
  ```
- **Retur / Full Void (`POST /api/v1/transactions/:id/return`)**:
  ```ts
  body: {
    reason: string,        // min 2 karakter
    isResellable: boolean, // true = stok kembali ke cabang aktif
    isFullVoid: boolean,
    items: Array<{ transactionItemId: string; returnQty: number }>, // wajib isi jika isFullVoid === false
    pin: string,           // wajib 4-6 digit
  }
  ```
  Setelah sukses, refresh `GET /transactions`, `GET /stocks`, dan `GET /stock-transfers` (transfer terkait otomatis berubah ke `REFUND`).

**Checklist Verifikasi Milestone 5:**
- [ ] Checkout online tunai & transfer/QRIS berhasil, stok berkurang di PostgreSQL lokal, struk menampilkan `receiptNumber` dari backend.
- [ ] Checkout dengan `transferRequest` otomatis mengurangi stok cabang sumber & mencatat di `GET /stock-transfers` dengan status `BERHASIL`.
- [ ] Revisi nota & Retur/Void dengan PIN berhasil; jika Full Void, stok kembali dan transfer berubah jadi `REFUND`.

---

## Milestone 6 — Dexie.js Offline Queue (`offlineQueue.ts`) & Sync Batch

### File Frontend yang Dimodifikasi
- `src/services/offlineQueue.ts` (ganti `InMemoryOfflineQueue` → `DexieOfflineQueue`)
- `src/services/posService.ts` (update pemanggil menjadi `async` + mapper `offlineSyncTransactionSchema`)
- `src/context/SalesContext.tsx` (simpan `pendingOfflineCount` di React state, auto-sync saat event `window.addEventListener('online', ...)` dan saat tombol sinkron manual diklik)

### 6.1 Implementasi `DexieOfflineQueue` (`src/services/offlineQueue.ts`)
```ts
import Dexie, { type Table } from 'dexie';
import { apiRequest } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { Transaction } from '@/src/types/pos';

export interface OfflineTransactionQueueItem {
  id: string; // UUID v4 primary key (idempotency key)
  offlineCreatedAt: string; // ISO-8601 (index untuk urutan FIFO)
  payload: Transaction;
  retryCount: number;
  lastError?: string;
}

export interface OfflineSyncFailedItem {
  id: string;
  reason: string;
}

export interface OfflineSyncBatchResult {
  syncedIds: string[];
  failedIds: OfflineSyncFailedItem[];
  remainingCount: number;
}

export interface IOfflineQueue {
  enqueue: (transaction: Transaction) => Promise<OfflineTransactionQueueItem>;
  listPendingFifo: () => Promise<OfflineTransactionQueueItem[]>;
  markSynced: (transactionIds: string[]) => Promise<void>;
  markFailed: (transactionId: string, errorMessage: string) => Promise<void>;
  clear: () => Promise<void>;
  count: () => Promise<number>;
  flushFifo: (
    toSyncPayload: (trx: Transaction) => Record<string, unknown>
  ) => Promise<OfflineSyncBatchResult>;
}

class PurnaKasOfflineDb extends Dexie {
  offlineTransactions!: Table<OfflineTransactionQueueItem, string>;

  constructor() {
    super('purnakas_offline_db');
    this.version(1).stores({
      offlineTransactions: 'id, offlineCreatedAt',
    });
  }
}

const offlineDb = new PurnaKasOfflineDb();
const MAX_BATCH_SIZE = 100; // sesuai batas syncBatchSchema di backend

class DexieOfflineQueue implements IOfflineQueue {
  async enqueue(transaction: Transaction): Promise<OfflineTransactionQueueItem> {
    const item: OfflineTransactionQueueItem = {
      id: transaction.id,
      offlineCreatedAt: transaction.offlineCreatedAt ?? new Date().toISOString(),
      payload: transaction,
      retryCount: 0,
    };
    await offlineDb.offlineTransactions.put(item);
    return item;
  }

  async listPendingFifo(): Promise<OfflineTransactionQueueItem[]> {
    return offlineDb.offlineTransactions.orderBy('offlineCreatedAt').toArray();
  }

  async markSynced(transactionIds: string[]): Promise<void> {
    if (transactionIds.length === 0) return;
    await offlineDb.offlineTransactions.bulkDelete(transactionIds);
  }

  async markFailed(transactionId: string, errorMessage: string): Promise<void> {
    const existing = await offlineDb.offlineTransactions.get(transactionId);
    if (!existing) return;
    await offlineDb.offlineTransactions.put({
      ...existing,
      retryCount: existing.retryCount + 1,
      lastError: errorMessage,
    });
  }

  async clear(): Promise<void> {
    await offlineDb.offlineTransactions.clear();
  }

  async count(): Promise<number> {
    return offlineDb.offlineTransactions.count();
  }

  async flushFifo(
    toSyncPayload: (trx: Transaction) => Record<string, unknown>
  ): Promise<OfflineSyncBatchResult> {
    const pending = await this.listPendingFifo();
    if (pending.length === 0) {
      return { syncedIds: [], failedIds: [], remainingCount: 0 };
    }

    const allSyncedIds: string[] = [];
    const allFailed: OfflineSyncFailedItem[] = [];

    // Kirim per chunk maks. 100 transaksi sesuai limit Zod backend
    for (let i = 0; i < pending.length; i += MAX_BATCH_SIZE) {
      const chunk = pending.slice(i, i + MAX_BATCH_SIZE);
      try {
        const res = await apiRequest<{
          syncedIds: string[];
          failedIds: OfflineSyncFailedItem[];
        }>(API_ENDPOINTS.pos.syncBatch, {
          method: 'POST',
          body: {
            transactions: chunk.map((item) => toSyncPayload(item.payload)),
          },
        });

        await this.markSynced(res.syncedIds);
        allSyncedIds.push(...res.syncedIds);

        for (const failed of res.failedIds ?? []) {
          await this.markFailed(failed.id, failed.reason);
          allFailed.push(failed);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal mengirim batch offline.';
        for (const item of chunk) {
          await this.markFailed(item.id, msg);
          allFailed.push({ id: item.id, reason: msg });
        }
        break; // Hentikan chunk berikutnya jika jaringan terputus lagi
      }
    }

    return {
      syncedIds: allSyncedIds,
      failedIds: allFailed,
      remainingCount: await this.count(),
    };
  }
}

export const offlineTransactionQueue: IOfflineQueue = new DexieOfflineQueue();
```

### 6.2 Mapper `toSyncPayload` di `posService.ts`
Sesuai `offlineSyncTransactionSchema` di backend (`pin` **tidak** dikirim di `sync-batch`, tetapi `offlineCreatedAt` **wajib**):
```ts
export function mapTransactionToOfflineSyncPayload(trx: Transaction) {
  return {
    id: trx.id, // UUID v4
    branchId: trx.branchId,
    receiptNumber: trx.receiptNumber,
    paymentMethod: trx.paymentMethod, // 'tunai' | 'transfer_qris'
    amountPaid: trx.amountPaid,
    referenceNumber: trx.referenceNumber ?? null,
    customerId: trx.customer?.id ?? null,
    discount: trx.discount
      ? { type: trx.discount.type, value: trx.discount.value, label: trx.discount.label }
      : null,
    offlineCreatedAt: trx.offlineCreatedAt ?? new Date().toISOString(),
    cashierName: trx.cashierName,
    items: trx.items.map((item) => ({
      productId: item.isCustom ? null : item.productId,
      unitId: item.isCustom ? null : item.unitId,
      variantId: item.variantId ?? null,
      bundleId: item.bundleId ?? null,
      itemName: item.name,
      qty: item.qty,
      unitPrice: item.unitPrice,
      isCustom: Boolean(item.isCustom),
      isBundle: Boolean(item.isBundle),
      isNegotiated: Boolean(item.isNegotiated),
      negotiatedPackQty: item.negotiatedPackQty ?? null,
      negotiatedPackPrice: item.negotiatedPackPrice ?? null,
      transferRequest: item.transferRequest
        ? {
            fromBranchId: item.transferRequest.fromBranchId,
            requestedBaseUnits: item.transferRequest.requestedBaseUnits,
          }
        : null,
    })),
  };
}
```

**Checklist Verifikasi Milestone 6:**
- [ ] Matikan jaringan (DevTools → Network → Offline) → lakukan 2 transaksi POS → cek DevTools Application → IndexedDB → `purnakas_offline_db` berisi 2 item.
- [ ] Refresh browser (`F5`) → badge `pendingOfflineCount` tetap menampilkan `2`.
- [ ] Nyalakan jaringan kembali → `POST /api/v1/pos/sync-batch` terpanggil → IndexedDB kosong (`0`), transaksi muncul di `GET /transactions`.
- [ ] Uji idempotency: kirim ulang payload yang sama tidak membuat transaksi ganda di database.

---

## Milestone 7 — Settings, Admin Review Flags & Analytics

### File Frontend yang Dimodifikasi
- `src/services/settingsService.ts` & `src/context/SettingsContext.tsx`
- `src/pages/store-management/DashboardPage.tsx`

### Mapping Endpoint
1. **Discount Presets**:
   - `GET /api/v1/settings/discount-presets` → `{ presets }`
   - `POST /api/v1/settings/discount-presets` → `{ label, type: 'amount'|'percent', value }`
   - `PATCH /api/v1/settings/discount-presets/:id`
   - `DELETE /api/v1/settings/discount-presets/:id`
2. **Max Custom Amount** (khusus `owner`):
   - `PATCH /api/v1/settings/max-custom-amount` → `{ amount }` (return `{ maxCustomAmount }`).
3. **Admin Review Flags** (stok offline minus saat `sync-batch`, role `owner`/`admin`):
   - `GET /api/v1/admin/review-flags` → `{ reviewFlags }`
   - `PATCH /api/v1/admin/review-flags/:id/resolve` → `{ reviewFlag }`.
4. **Analytics Dashboard (`DashboardPage.tsx`, role `owner`/`admin`)**:
   - `GET /api/v1/analytics/summary` dengan query `?from=YYYY-MM-DD&to=YYYY-MM-DD&branchId=` → `{ kpi, branchComparison, topProducts }`.

**Checklist Verifikasi Milestone 7:**
- [ ] Dashboard menampilkan angka KPI, perbandingan cabang, dan top products langsung dari PostgreSQL lokal.
- [ ] Jika transaksi offline membuat stok minus saat `sync-batch`, muncul flag di `GET /admin/review-flags` dan bisa di-resolve oleh Owner/Admin.

---

## Checklist Final Sebelum Lanjut ke Fase 5B (Migrasi DB Supabase & Deploy Vercel)

- [ ] Seluruh import dari `src/data/accounts.ts` & `src/data/posData.ts` sudah tidak dipakai untuk data operasional.
- [ ] `npm run lint` (`tsc --noEmit`) & `npm run build` di `podomoro-trial` lulus tanpa error.
- [ ] Uji penuh 3 role di lokal:
  - **Owner**: register/bind (`owner_personal` & `branch_pos`), kelola cabang/user/device, upload gambar, terima stok MAC, checkout & retur, lihat analytics.
  - **Admin**: kelola produk/stok/partner, tidak bisa akses `/users` atau `/devices`, POS terkunci cabang perangkat.
  - **Kasir**: login via perangkat teraktivasi, HPP tidak bocor di Network tab & UI tidak crash, diskon > 10% ditolak backend, checkout online & offline (Dexie) berjalan mulus.
