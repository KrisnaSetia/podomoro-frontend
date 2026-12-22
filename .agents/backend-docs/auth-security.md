# Auth & Security Specification — PurnaKas (`podomoro-be`)

## 1. Arsitektur Dual-Token & Session Flow

### Jalur 1 — Owner Identity (Supabase Auth JWT)
Digunakan **hanya** saat Owner melakukan onboarding toko baru (`POST /api/v1/stores/register`), mengambil konteks toko (`GET /api/v1/auth/owner-context`), atau mengikat perangkat baru (`POST /api/v1/devices/bind-owner`):
1. Frontend melakukan autentikasi Owner ke **Supabase Auth** (Email+Password atau Google OAuth) + verifikasi **MFA TOTP** hingga sesi berlevel **`aal2`**.
2. Frontend mengirim `Authorization: Bearer <supabase_access_token>` ke Express.
3. Middleware `verifySupabaseJwt`:
   - Memverifikasi token lewat Supabase Auth (`supabase.auth.getUser(token)`) atau JWKS publik Supabase.
   - Memeriksa klaim `aal === 'aal2'` (wajib MFA). Jika masih `aal1`, kembalikan `401 MFA_REQUIRED`.

### Jalur 2 — Device Binding Token (`X-Device-Token`)
Diterbitkan saat perangkat diikat lewat `POST /devices/bind-owner` (`deviceType: 'owner_personal' | 'branch_pos'`) atau `POST /devices/activate` (Kode Aktivasi 10 menit, selalu `'branch_pos'`):
1. Server menghasilkan 32-byte random token (`crypto.randomBytes(32).toString('hex')`), mengembalikannya **1 kali** ke klien, dan hanya menyimpan hash `SHA-256` di `bound_devices.device_token_hash`.
2. Khusus `device_type = 'owner_personal'`, server membatasi **maksimal 2 perangkat aktif (`revoked_at IS NULL`) per `store_id`** dan menolak binding baru dengan `409 OWNER_DEVICE_LIMIT_REACHED` sampai salah satu perangkat lama di-revoke.
3. Klien menyimpan `deviceToken` secara lokal dan mengirimkannya pada header `X-Device-Token` saat membuka `/account-login` (`GET /devices/me/accounts` dan `POST /auth/account-login`).
4. Middleware `verifyDeviceAuth` mencari `device_token_hash` dan menolak dengan `401 DEVICE_REVOKED` jika `revoked_at IS NOT NULL`.

### Jalur 3 — Account Operational Session (`App JWT`)
Diterbitkan saat `owner`, `admin`, atau `kasir` login di `/account-login` (`POST /auth/account-login` dengan `X-Device-Token` + `username` + `pin`):
1. Server memverifikasi `bcrypt.compare(pin, user.pin_hash)`, `user.is_active === true`, dan hak akses perangkat & cabang:
   - Jika `device.device_type === 'owner_personal'`: **hanya `role === 'owner'`** yang diizinkan (`admin`/`kasir` ditolak `403` dan tidak dikembalikan di `GET /devices/me/accounts`).
   - Jika `device.device_type === 'branch_pos'`: `owner`/`admin` boleh di semua cabang toko; `kasir` hanya di `device.branch_id`.
2. Server menerbitkan **App JWT** (HS256, signed dengan `JWT_SECRET`, TTL `12h` atau `24h`):
   ```json
   {
     "sub": "<user_id>",
     "storeId": "<store_id>",
     "role": "owner | admin | kasir",
     "branchId": "<device_branch_id>",
     "deviceId": "<bound_device_id>"
   }
   ```
3. Middleware `verifyAppAuth` pada setiap request terproteksi:
   - Memverifikasi signature & expiry `App JWT`.
   - Mengecek `bound_devices.revoked_at IS NULL` dan `users.is_active === true` (sehingga **Remote Revoke** atau penonaktifan akun langsung memutus akses pada request berikutnya dengan `401 DEVICE_REVOKED` / `401 ACCOUNT_DISABLED`).

---

## 2. Matriks Role & Permission (RBAC)
| Modul / Aksi | `owner` | `admin` | `kasir` |
| :--- | :---: | :---: | :---: |
| POS — Bebas Pilih & Pindah Cabang | Ya *(jika cabang tidak terkunci)* | Tidak *(terkunci cabang perangkat)* | Tidak *(terkunci cabang perangkat)* |
| POS — Diskon Nota > 10% | Ya *(tetap patuh Margin Guard HPP)* | Ya *(tetap patuh Margin Guard HPP)* | Tidak *(maks. 10%)* |
| Melihat HPP (`cost_price` / `base_cost`) & Laba | Ya | Ya | **Dilarang Keras (stripped di API)** |
| Manajemen Toko (Dashboard, Transaksi, Produk, Stok, Transfer, Supplier, Pelanggan) | Ya | Ya | Tidak (`403`) |
| Pengaturan — Toko & Cabang (`PATCH /store`, CRUD `/branches`) | Ya | Tidak (`403`) | Tidak (`403`) |
| Pengaturan — Pengguna & Akun (`/users`) | Ya | Tidak (`403`) | Tidak (`403`) |
| Pengaturan — Manajemen Perangkat & Kode Aktivasi (`/devices*`) | Ya | Tidak (`403`) | Tidak (`403`) |

---

## 3. Rate Limiting
Gunakan `express-rate-limit` (in-memory per instance Vercel, cukup untuk proteksi brute-force dasar; dapat di-upgrade ke Upstash Redis bila skala SaaS membesar):
- **Global API**: `120 req / menit / IP`.
- **Login Akun (`POST /auth/account-login`) & Verifikasi PIN (`POST /auth/verify-pin`)**: `10 percobaan / 15 menit / (IP + deviceId)` — mengembalikan `429 RATE_LIMITED`.
- **Redeem Kode Aktivasi (`POST /devices/activate`)**: `5 percobaan / 15 menit / IP` — mencegah tebakan kode 6 karakter.

---

## 4. Kebijakan CORS & HTTP Security Headers
- Gunakan `helmet()` pada `app.ts` untuk header keamanan standar (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, dll.).
- Konfigurasi **CORS strict whitelist** dari env `CORS_ORIGIN` (comma-separated):
  - Dev: `http://localhost:3000`
  - Prod: domain resmi frontend Vercel/custom domain (contoh `https://purnakas.vercel.app`) — **dilarang** memakai wildcard `*` bersama `credentials: true`.
  - Allowed Headers: `Content-Type`, `Authorization`, `X-Device-Token`.
  - Allowed Methods: `GET`, `POST`, `PATCH`, `DELETE`, `OPTIONS`.

---

## 5. Kebijakan Webhook Signature (Jika Mengaktifkan Supabase Auth / Storage Webhooks)
Saat ini tidak ada webhook eksternal wajib di Fase 1–4. Namun jika kelak menambahkan webhook (mis. sinkronisasi hapus user dari Supabase Auth ke `users` atau payment gateway QRIS):
1. **Verifikasi Signature Wajib**:
   - Baca raw request body (`express.raw({ type: 'application/json' })`) **sebelum** `express.json()`.
   - Verifikasi HMAC-SHA256 header signature (mis. `x-supabase-signature` / `x-webhook-signature`) memakai `crypto.timingSafeEqual` terhadap `WEBHOOK_SECRET` di environment variable.
2. **Replay Protection**:
   - Tolak payload bila timestamp webhook lebih tua dari **5 menit** (`±300 detik`).
3. **Idempotency**:
   - Simpan `webhook_event_id` yang sudah diproses agar pengiriman ulang tidak memicu mutasi ganda.
