# PODOMORO APP — Sistem POS & ERP Warung Grosir

Prototype frontend aplikasi **Kasir / POS** dan **Pengelolaan & Laporan** multi-cabang untuk warung grosir **PODOMORO APP** (Cabang 1 Bantargebang, Cabang 2 Cikarang, Cabang 3 Bekasi).

> **Catatan Arsitektur:** Seluruh data dan interaksi saat ini berjalan **100% client-side (in-memory)** menggunakan React Context (`StoreContext`) dengan seed data lokal. Refresh browser akan mengembalikan data ke kondisi awal.

---

## Tech Stack

- **React 19** + **TypeScript 7**
- **Vite 8**
- **Tailwind CSS v4**
- **Lucide React** & **Motion**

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
   Aplikasi berjalan di `http://localhost:3000`. *(Tidak perlu membuat `.env` atau mengisi API key karena tidak ada backend/API eksternal.)*

3. **Cek TypeScript & build produksi:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Akun Demo

| Username | Password | Role | Cabang | PIN Kasir | Akses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ahmad` | `123456` | `admin` | Semua Cabang | `123456` | Kasir/POS & Pengelolaan/Laporan |
| `budi` | `123456` | `kasir` | `C1` (Bantargebang) | `1234` | Kasir/POS |
| `siti` | `123456` | `kasir` | `C2` (Cikarang) | `2222` | Kasir/POS |
| `joko` | `123456` | `kasir` | `C3` (Bekasi) | `3333` | Kasir/POS |

---

## Struktur Folder Utama

```text
src/
├── App.tsx                  # Shell autentikasi, pilihan modul & cabang aktif
├── pages/                   # Halaman utama (auth, home, pos, store-management)
├── components/              # Komponen UI granular, top-bar, dan modal per domain
├── context/StoreContext.tsx # State management & aturan bisnis in-memory
├── data/                    # Data awal akun, cabang, produk, transaksi, stok
├── types/                   # Definisi tipe TypeScript (auth & pos)
└── utils/posHelpers.ts      # Helper kalkulasi harga, diskon, stok, & barcode
```

---

## Dokumentasi untuk AI Coding Agent

Aturan singkat pengembangan tersedia di [AGENTS.md](AGENTS.md), dan rincian domain/modul tersimpan di folder `.agents/`:
- `.agents/pos.md` — Spesifikasi & aturan bisnis Modul Kasir / POS
- `.agents/store-management.md` — Spesifikasi 8 menu Modul Pengelolaan & Laporan
- `.agents/data-model.md` — Arsitektur data, state, cabang, akun demo, & alur Auth/Home
- `.agents/plans/redesign-products-stock.md` — Rencana implementasi redesign manajemen barang & stok
