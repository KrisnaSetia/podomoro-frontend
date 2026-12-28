# PurnaKas — Sistem Kasir & Manajemen Toko Multi-Cabang

PurnaKas menyediakan **Kasir / POS** serta **Pengelolaan & Laporan** untuk beberapa cabang. Data operasional berasal dari REST API `podomoro-backend` dan PostgreSQL. Kasir yang sudah login dapat mencatat penjualan tunai saat koneksi terputus.

---

## Tech Stack

- **React 19** + **TypeScript 7**
- **Vite 8** + **React Router (`react-router-dom`)**
- **Tailwind CSS v4** (palet warm-stone & forest-sage, tanpa `#FFFFFF` / `bg-white`)
- **Recharts**, **Lucide React**, & **Motion**

---

## Menjalankan aplikasi secara lokal

Gunakan dua terminal. Jalankan perintah berikut di folder masing-masing proyek. Di PowerShell, gunakan `npm.cmd` jika `npm.ps1` diblokir.

### Backend

Di `podomoro-backend`, salin `.env.example` ke `.env` jika file tersebut belum ada. Isi koneksi PostgreSQL lokal, `JWT_SECRET`, konfigurasi Supabase dan `CORS_ORIGIN=http://localhost:3000`. Pastikan `DATABASE_URL` serta `DIRECT_DATABASE_URL` mengarah ke database pengembangan sebelum migrasi. Kunci service role hanya disimpan di backend.

```sh
npm install
npm run db:migrate
npm run dev
```

Cek `http://localhost:4000/api/v1/health`. Status database harus `connected`. Untuk data contoh, gunakan `npm run db:seed` hanya pada database pengembangan kosong.

#### PostgreSQL Supabase

Untuk jaringan IPv4, ambil URL **Session pooler** dari menu **Connect** proyek Supabase. Backend lokal dapat memakai URL ini untuk `DATABASE_URL` dan `DIRECT_DATABASE_URL`. Pilih port 5432 dan gunakan nama pengguna dari dashboard. Pisahkan daftar origin CORS dengan koma.

Konfigurasi proyek ini menggunakan skema privat `purnakas`. Simpan sertifikat CA database dari Supabase sebagai `.env.supabase-ca.crt` di root backend. Sertakan parameter `sslmode=verify-full&sslrootcert=.env.supabase-ca.crt&search_path=purnakas` pada kedua URL dan jalankan perintah dari folder backend. Pada database baru, buat skema tersebut sebelum menjalankan migrasi. Hanya backend yang mengakses tabel operasional.

Jalankan tes integrasi backend pada database uji terpisah. Periksa kedua URL koneksi sebelum migrasi atau pengujian.

### Frontend

Salin `.env.example` ke `.env` jika belum ada. `VITE_API_BASE_URL` menggunakan `http://localhost:4000` secara default. Path `/api/v1` sudah ditambahkan oleh aplikasi. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari proyek Supabase yang sama dengan backend untuk autentikasi Owner.

```sh
npm install --legacy-peer-deps
npm run dev
```

Buka [localhost:3000](http://localhost:3000). Owner bisa mendaftarkan toko atau menghubungkan perangkat melalui Supabase. Untuk perangkat cabang, buat kode sekali pakai melalui menu **Pengaturan → Perangkat** milik Owner, aktifkan perangkat lewat **Kode Aktivasi**, lalu masuk dengan akun dan PIN yang sesuai.

Jika konfirmasi email aktif, buka tautan dari Supabase untuk melanjutkan aktivasi autentikator. Daftarkan URL `http://localhost:3000/register?sso=1` pada redirect Auth yang diizinkan untuk pengembangan lokal. PIN Owner diisi kembali saat pendaftaran dilanjutkan dari tab baru.

### Akses dan pembayaran

- `/account-login` tersedia untuk perangkat yang sudah terhubung. Token perangkat bertahan di browser, sedangkan sesi akun berakhir saat tab ditutup.
- `/pos` dan `/pos/history` melayani kasir, Admin, dan Owner. Hanya Owner dapat memilih cabang di luar cabang perangkat. **Tunai** aktif. **Transfer / QRIS** sementara dinonaktifkan untuk pembayaran baru, revisi, dan sinkronisasi. Riwayat lama tetap terbaca.
- `/admin/dashboard` dan menu pengelolaan memerlukan akses online sebagai Owner atau Admin. Profil toko, pengguna, dan perangkat hanya dapat dikelola Owner.
- Penjualan offline menggunakan PIN akun yang sedang masuk. Antrean IndexedDB dipisahkan per toko, perangkat, pengguna, dan peran. Setelah terhubung, periksa apakah antrean sudah kosong sebelum menghapus data browser atau mencabut akses perangkat. Retur, revisi dan transfer stok memerlukan jaringan.

### Verifikasi

```sh
npm run lint
node --import tsx --test tests/integration.test.mjs
npm run build
npm run preview -- --port 3000
```

Untuk menguji muat ulang offline, gunakan hasil build di localhost atau HTTPS. Masuk secara online, buka POS, tunggu service worker aktif, lalu putuskan jaringan. Catat dua pembayaran tunai, muat ulang halaman dan periksa jumlah antrean. Sambungkan jaringan kembali lalu pastikan setiap nota hanya muncul satu kali. Service worker hanya menyimpan berkas aplikasi.

---

## Struktur Folder Utama

```text
src/
├── App.tsx                  # Root shell: StoreProvider, SessionProvider, AppRouter, ToastContainer
├── routes/                  # AppRouter.tsx & RouteGuards.tsx (auth, role, online guard)
├── context/                 # Sesi, data toko, aksi per domain, dan transaksi
│   ├── UiFeedbackContext.tsx
│   ├── SessionContext.tsx
│   ├── SettingsContext.tsx
│   ├── PartnerContext.tsx
│   ├── CatalogContext.tsx
│   ├── InventoryContext.tsx
│   ├── SalesContext.tsx
│   ├── StoreHydrationBridge.tsx
│   └── StoreContext.tsx
├── domain/                  # Pure TypeScript business logic (bebas React)
│   ├── unitConversion.ts    # Tangga satuan, presisi desimal 0.1g, barcode lookup
│   ├── inventoryMath.ts     # Moving Average Cost (MAC) & deteksi margin warning
│   └── pricingGuard.ts      # Margin Guard anti-rugi, proteksi pending HPP, diskon guard
├── services/                # REST API, Supabase Auth, dan antrean penjualan offline
│   ├── apiClient.ts         # HTTP wrapper (VITE_API_BASE_URL, JWT Bearer, timeout)
│   ├── endpoints.ts         # Kontrak endpoint /api/v1/*
│   ├── offlineQueue.ts      # Antrean FIFO transaksi offline (UUID v4 + sync-batch)
│   ├── authService.ts
│   ├── catalogService.ts
│   ├── inventoryService.ts
│   ├── posService.ts
│   ├── partnerService.ts
│   └── settingsService.ts
├── pages/                   # Halaman layar penuh (auth, home, pos, store-management)
├── components/              # Komponen UI granular, top-bar, modal, dan shared UI
├── data/                    # Konstanta UI dan data contoh nonoperasional
├── types/                   # Model domain (auth.ts, pos.ts) & kontrak DTO PostgreSQL (apiDto.ts)
└── utils/posHelpers.ts      # Formatting UI, helper tanggal, EAN-13, UUID v4
```

---

## Dokumentasi untuk AI Coding Agent

Aturan pengembangan tersedia di [AGENTS.md](AGENTS.md), blueprint arsitektur di [konteks_proyek_blueprint_clean_architecture_podomoro.md](konteks_proyek_blueprint_clean_architecture_podomoro.md), dan rincian domain di folder `.agents/`:
- `.agents/pos.md` — Spesifikasi & aturan bisnis Modul Kasir / POS
- `.agents/store-management.md` — Spesifikasi 8 menu Modul Pengelolaan & Laporan
- `.agents/data-model.md` — Arsitektur routing, context per domain, pure domain logic, & service layer
- `.agents/ux-guidelines.md` — Standar warna warm-ivory, anti-clipping, & responsivitas 320px–ultrawide
- `.agents/skills/reusable-ui-components/SKILL.md` — Panduan komponen UI reusable
