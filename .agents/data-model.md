# Data Model, State & Alur Aplikasi

Dokumen acuan arsitektur data, state management, autentikasi, cabang, dan helper global pada **PODOMORO TK**.

---

## 1. Arsitektur Data (100% Client-Side In-Memory)

- **State Management**: Seluruh data dan mutasi bisnis dikelola oleh React Context + `useState` di `src/context/StoreContext.tsx` (diakses lewat hook `useStore()`).
- **Persistensi**: Belum menggunakan backend, database, `localStorage`, maupun `sessionStorage`. Refresh browser akan mereset data ke kondisi awal.
- **Seed Data**:
  - `src/data/accounts.ts` — Konstanta toko (`STORE_INFO`), daftar 3 cabang (`BRANCHES`, `BRANCH_MAP`, `getBranchById`), dan akun demo (`DEMO_ACCOUNTS`).
  - `src/data/posData.ts` — Data awal produk (`INITIAL_PRODUCTS`), kategori (`PRODUCT_CATEGORIES`), supplier (`INITIAL_SUPPLIERS`), pelanggan (`INITIAL_CUSTOMERS`), transaksi (`INITIAL_TRANSACTIONS`), mutasi stok (`INITIAL_STOCK_MOVEMENTS`), transfer stok (`INITIAL_TRANSFERS`), preset diskon (`INITIAL_DISCOUNT_PRESETS`), dan pengaturan perangkat cabang (`INITIAL_BRANCH_SETTINGS`).
- **Tipe Data**:
  - `src/types/auth.ts` — `BranchId` (`'C1' | 'C2' | 'C3'`), `UserRole` (`'admin' | 'kasir'`), `ActiveModule`, `BranchInfo`, `UserAccount`.
  - `src/types/pos.ts` — `Product`, `ProductUnit`, `ProductBundle`, `CartItem`, `CartDiscount`, `HeldCart`, `Customer`, `Supplier`, `Transaction`, `StockMovement`, `StockTransfer`, `AdminReviewFlag`, `DiscountPreset`, `BranchSettings`, `ToastNotification`, `ConfirmDialogConfig`.
- **Helper Murni**: `src/utils/posHelpers.ts` — Format Rupiah, format stok multi-satuan (`formatMultiUnitStock`, `decomposeStockToUnits`), kalkulasi berat curah (`calculateBulkWeightPrice`), guard harga nego & diskon (`evaluateNegotiatedPrice`, `evaluateCartDiscountGuard`), Moving Average Cost (`calculateMovingAverageCost`), pencarian barcode (`findProductAndUnitByBarcode`), generator EAN-13 (`generateEan13Barcode`), serta filter rentang tanggal.

---

## 2. Daftar Cabang & Akun Demo

### Cabang (`src/data/accounts.ts`)
- `C1` — **Cabang 1 - Bantargebang** (Jl. Raya Narogong KM 11, Bantargebang)
- `C2` — **Cabang 2 - Cikarang** (Jl. Raya Industri Jababeka No. 48, Cikarang)
- `C3` — **Cabang 3 - Bekasi** (Jl. Cut Mutia Raya No. 21, Bekasi Timur)

### Akun Demo Awal (`DEMO_ACCOUNTS`)

| Username | Password | Role | Cabang | PIN Kasir | Keterangan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ahmad` | `123456` | `admin` | `null` (Semua) | `123456` | Akses POS & Pengelolaan/Laporan |
| `budi` | `123456` | `kasir` | `C1` (Bantargebang) | `1234` | Akses POS |
| `siti` | `123456` | `kasir` | `C2` (Cikarang) | `2222` | Akses POS |
| `joko` | `123456` | `kasir` | `C3` (Bekasi) | `3333` | Akses POS |

---

## 3. Alur Auth, Home & Komponen Global

- **Shell Aplikasi (`src/App.tsx`)**:
  - Jika belum login (`currentUser === null`), render `src/pages/auth/LoginPage.tsx` (memakai `src/components/auth/LoginForm.tsx` dan `src/components/auth/QuickFillAccountList.tsx`).
  - Setelah login, tampil `src/components/top-bar/TopBar.tsx` + `src/pages/home/ModuleSelectPage.tsx` (memakai `src/components/home/ModuleCard.tsx`).
  - Memilih **Kasir / POS** membuka `src/components/modal/home/BranchSelectorModal.tsx` untuk menentukan cabang operasional awal sebelum masuk ke `PosPage`.
  - Memilih **Pengelolaan & Laporan** hanya tersedia untuk `role === 'admin'` dan saat `isOnline === true`.
- **Komponen Lintas Modul (`src/components/`)**:
  - `ToastNotificationItem.tsx` — Komponen *toast banner* reusable dengan 4 varian (`success`, `info`, `warning`, `error`), progress bar durasi (default 3 detik), dan *pause-on-hover*.
  - `ToastContainer.tsx` — Merender stack toast kanan-atas (`success`/`info`/`warning`), modal pop-up `error` di tengah layar (klik `OK / Tutup`), dan `src/components/modal/ConfirmDialogModal.tsx` untuk konfirmasi aksi kritis.
  - `DateRangeFilterBar.tsx` — Filter tanggal cepat (*Hari Ini*, *Kemarin*, *Minggu Ini*, *Bulan Ini*) + pemilih rentang tanggal kustom.
  - `ProductThumbnail.tsx` — Thumbnail gambar produk dengan fallback ikon paket jika URL kosong atau gagal dimuat.
