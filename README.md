# PurnaKas — Sistem Kasir & Manajemen Toko Multi-Cabang

Frontend aplikasi white-label **PurnaKas** untuk **Kasir / POS** dan **Pengelolaan & Laporan** multi-cabang (dengan profil toko & cabang dinamis per `storeId`, termasuk workspace demo bawaan **PODOMORO TK** 3 cabang), disusun dengan **Clean Architecture** yang siap disambungkan ke Backend REST API + PostgreSQL 16 (On-Premise Mini PC) dan mode **Offline-First**.

> **Mode Data:** Secara default aplikasi berjalan dengan **Mock + Persistensi Lokal per `storeId`** (`localStorage`), sehingga 1 registrasi toko beserta sesi login tersimpan otomatis tanpa menimpa workspace toko lain. Isi `VITE_API_BASE_URL` di `.env` (lihat `.env.example`) untuk mengaktifkan adapter REST API pada `src/services/`.

---

## Tech Stack

- **React 19** + **TypeScript 7**
- **Vite 8** + **React Router (`react-router-dom`)**
- **Tailwind CSS v4** (palet warm-stone & forest-sage, tanpa `#FFFFFF` / `bg-white`)
- **Recharts**, **Lucide React**, & **Motion**

---

## Cara Menjalankan di Lokal

1. **Install dependencies:**
   ```bash
   npm install --legacy-peer-deps
   ```
   *(Di Windows PowerShell, jika eksekusi `npm.ps1` diblokir oleh ExecutionPolicy, gunakan `npm.cmd install --legacy-peer-deps`.)*

2. **Jalankan development server:**
   ```bash
   npm run dev
   ```
   Aplikasi berjalan di `http://localhost:3000`.

3. **Cek TypeScript & build produksi:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Akun Demo

| Username | Password | Role | Cabang | PIN Kasir | Akses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ahmad` | `123456` | `admin` | Semua Cabang | `123456` | Kasir/POS (`/pos/*`) & Pengelolaan (`/admin/*`) |
| `budi` | `123456` | `kasir` | `C1` (Bantargebang) | `1234` | Kasir/POS (`/pos/*`) |
| `siti` | `123456` | `kasir` | `C2` (Cikarang) | `2222` | Kasir/POS (`/pos/*`) |
| `joko` | `123456` | `kasir` | `C3` (Bekasi) | `3333` | Kasir/POS (`/pos/*`) |

---

## Peta Rute & Guard

- `/login` — Halaman login (`RequireGuest`)
- `/` — Pilihan 2 Modul: Kasir / POS & Pengelolaan & Laporan (`RequireAuth`)
- `/pos` & `/pos/history` — Layar Kasir & Riwayat Transaksi cabang aktif (`RequireAuth`, beroperasi Online & Offline; pembayaran **Tunai** & **Transfer / QRIS** saja)
- `/admin/dashboard`, `/admin/transactions`, `/admin/products`, `/admin/stock`, `/admin/transfers`, `/admin/suppliers`, `/admin/customers`, `/admin/settings` — Pengelolaan & Laporan (`RequireAuth` + `RequireRole(['admin'])` + `RequireOnline`)

---

## Struktur Folder Utama

```text
src/
├── App.tsx                  # Root shell: StoreProvider, SessionProvider, AppRouter, ToastContainer
├── routes/                  # AppRouter.tsx & RouteGuards.tsx (auth, role, online guard)
├── context/                 # 6 domain context + SessionContext + StoreProvider composer
│   ├── UiFeedbackContext.tsx
│   ├── SessionContext.tsx
│   ├── SettingsContext.tsx
│   ├── PartnerContext.tsx
│   ├── CatalogContext.tsx
│   ├── InventoryContext.tsx
│   ├── SalesContext.tsx
│   └── StoreContext.tsx
├── domain/                  # Pure TypeScript business logic (bebas React)
│   ├── unitConversion.ts    # Tangga satuan, presisi desimal 0.1g, barcode lookup
│   ├── inventoryMath.ts     # Moving Average Cost (MAC) & deteksi margin warning
│   └── pricingGuard.ts      # Margin Guard anti-rugi, proteksi pending HPP, diskon guard
├── services/                # Abstraksi data layer (Mock default -> siap REST API + Offline Queue)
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
├── data/                    # Seed data awal akun, cabang, produk, transaksi, stok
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
