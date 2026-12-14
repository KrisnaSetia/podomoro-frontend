# Data Model, State, Routing & Alur Aplikasi

Dokumen acuan arsitektur data, routing, service layer, pure domain logic, autentikasi, persistensi workspace per `storeId`, cabang dinamis, dan helper global pada platform POS & Manajemen Toko **PurnaKas**.

---

## 1. Arsitektur Data, Domain & Service Layer

- **Routing (`src/routes/`)**:
  - `src/routes/AppRouter.tsx` — Menggunakan `BrowserRouter` (`react-router-dom`) untuk seluruh navigasi berbasis URL:
    - `/login` → `LoginPage` (`RequireGuest`, mendukung login dengan Username atau Email)
    - `/register` → `RegisterStorePage` (`RequireGuest`, wizard 3 langkah onboarding toko baru: Akun & OTP 6 digit → Detail Pemilik & Toko + Logo → Daftar Cabang)
    - `/forgot-password` → `ForgotPasswordPage` (`RequireGuest`, reset password 2 tahap dengan simulasi kode verifikasi 6 digit)
    - `/` → `ModuleSelectPage` + `BranchSelectorModal` (`RequireAuth`)
    - `/pos` & `/pos/history` → `PosPage` (`RequireAuth`, beroperasi penuh saat Online maupun Offline)
    - `/admin/*` (`/admin/dashboard`, `/admin/transactions`, `/admin/products`, `/admin/stock`, `/admin/transfers`, `/admin/suppliers`, `/admin/customers`, `/admin/settings/store`, `/admin/settings/users`, dengan `/admin/settings` dan `/admin/store-info` otomatis redirect ke `/admin/settings/store`) → `StoreManagementPage` dengan `<Outlet />` (`RequireAuth` + `RequireRole(['admin'])` + `RequireOnline`).
  - `src/routes/RouteGuards.tsx` — Menyediakan `RequireGuest`, `RequireAuth`, `RequireRole`, dan `RequireOnline` (otomatis redirect ke `/` disertai toast peringatan bila role tidak sesuai atau koneksi menjadi Offline).
- **State Management per Domain & Isolasi Multi-Store (`src/context/`)**:
  - Setiap toko diidentifikasi oleh `storeId: string` pada `StoreProfile` dan `UserAccount`.
  - **Toko Demo (`storeId: 'demo-podomoro'`)** memuat profil `PODOMORO TK`, 3 cabang bawaan (`C1`, `C2`, `C3`), akun demo (`ahmad`, `budi`, `siti`, `joko`), serta seluruh seed data operasional. Mendaftarkan toko baru melalui `/register` berjalan **1 registrasi untuk 1 toko unik** (`isStoreNameRegistered`) dan membuat `storeId` baru yang terisolasi serta tersimpan persisten di `localStorage` (`src/utils/workspaceStorage.ts`) tanpa pernah menimpa workspace `demo-podomoro` maupun toko terdaftar lainnya.
  - `UiFeedbackContext.tsx` (`useUiFeedback`) — `toasts`, `showToast`, `dismissToast`, `confirmDialog`, `openConfirmDialog`, `closeConfirmDialog`.
  - `SessionContext.tsx` (`useSession`) — `currentUser`, `activePosBranchId`, `isOnline` yang tersimpan persisten di `localStorage` (`purnakas_session_v1`); saat aplikasi di-refresh atau dibuka kembali, sesi langsung auto-login ke workspace `user.storeId` tanpa perlu mendaftar ulang.
  - `SettingsContext.tsx` (`useSettings`) — menyimpan map workspace pengaturan per `storeId` (`activeStoreId`, `switchActiveStore`, `storeProfile`, `branches`/`activeBranches`, `getBranchInfo`, `registerNewStore`), `allUsers` lintas toko untuk autentikasi `/login`/`/register`/`/forgot-password`, `users` terfilter khusus `activeStoreId`, serta `branchSettings` perangkat POS.
  - `PartnerContext.tsx` (`usePartners`) — map per `storeId` untuk `suppliers`, `supplierCompanies`, `customers`.
  - `CatalogContext.tsx` (`useCatalog`) — map per `storeId` untuk `products`, `categories`, CRUD produk/kategori/harga.
  - `InventoryContext.tsx` (`useInventory`) — map per `storeId` untuk `stockMovements`, `stockTransfers` (`BERHASIL` | `REFUND`), penerimaan barang + MAC, opname/saldo awal.
  - `SalesContext.tsx` (`useSales`) — map per `storeId` untuk `transactions`, `heldCarts`, checkout (UUID v4 + trigger transfer otomatis antar-cabang + offline queue), revisi nota, retur/void.
  - `StoreContext.tsx` — Composer `StoreProvider` yang menyusun seluruh domain provider tanpa circular dependency (`UiFeedback` → `Settings` → `Partner` → `Catalog` → `Inventory` → `Sales`) + facade kompatibilitas tipis `useStore()`. Seluruh halaman dan komponen sudah dimigrasikan langsung ke hook domain masing-masing.
- **Pure Domain Logic (`src/domain/`)**:
  - `src/domain/unitConversion.ts` — Presisi 4 desimal (`roundCostPrecision`), deteksi keluarga satuan, generator tangga satuan 4-tahap (`generateSection3Units`), dekomposisi multi-satuan, satuan jual/terima, dan pencarian barcode terpadu (varian → satuan → produk).
  - `src/domain/inventoryMath.ts` — Moving Average Cost (`calculateMovingAverageCost`), total stok 3 cabang (`getTotalStockAllBranches`), dan deteksi margin warning (`evaluateUnitMarginWarnings`).
  - `src/domain/pricingGuard.ts` — Pembulatan berat curah (`calculateBulkWeightPrice`), kalkulasi total keranjang (`calculateCartTotals`), Margin Guard Harga Nego & proteksi `costStatus === 'pending'` (`evaluateNegotiatedPrice`), serta pengaman diskon nota (`evaluateCartDiscountGuard`).
- **Service Layer (`src/services/`)**:
  - Infrastruktur: `apiClient.ts` (wrapper HTTP berbasis `VITE_API_BASE_URL` + JWT Bearer token + timeout), `endpoints.ts` (kontrak `/api/v1/*` PostgreSQL 16), dan `offlineQueue.ts` (antrean transaksi offline FIFO berbasis UUID v4 + `offlineCreatedAt`, siap diganti ke Dexie.js).
  - Domain Services (default mock in-memory, otomatis beralih ke REST API bila `VITE_API_BASE_URL` diset): `authService.ts`, `catalogService.ts`, `inventoryService.ts`, `posService.ts`, `partnerService.ts`, `settingsService.ts`.
- **Seed Data & Tipe Data**:
  - `src/data/accounts.ts` — Konstanta toko (`STORE_INFO`), daftar 3 cabang (`BRANCHES`, `BRANCH_MAP`, `getBranchById`), dan akun demo (`DEMO_ACCOUNTS`).
  - `src/data/posData.ts` — Data awal produk (`INITIAL_PRODUCTS`), kategori (`PRODUCT_CATEGORIES`), supplier (`INITIAL_SUPPLIERS`, `INITIAL_SUPPLIER_COMPANIES`), pelanggan (`INITIAL_CUSTOMERS`), transaksi lunas (`INITIAL_TRANSACTIONS`), mutasi stok (`INITIAL_STOCK_MOVEMENTS`), transfer stok (`INITIAL_TRANSFERS`), preset diskon (`INITIAL_DISCOUNT_PRESETS`), dan pengaturan perangkat cabang (`INITIAL_BRANCH_SETTINGS`).
  - `src/types/auth.ts`, `src/types/pos.ts`, & `src/types/apiDto.ts` — Kontrak entitas domain (tanpa fitur Piutang/Tempo/DP/Cicilan; transaksi menggunakan UUID v4 serta opsional `offlineCreatedAt` & `syncedAt`) dan DTO 1:1 skema PostgreSQL 16 (`mapTransactionToDto` di `src/services/posService.ts`, payload `PosSyncBatchRequestDto` di `src/services/offlineQueue.ts`).
- **Helper UI (`src/utils/posHelpers.ts`)**: Format Rupiah (`formatRupiah`, `formatCostRupiah`), format stok multi-satuan, generator EAN-13 & UUID v4, filter rentang tanggal, serta re-export kompatibilitas fungsi dari `src/domain/`.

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

- **Shell Aplikasi (`src/App.tsx` + `src/routes/AppRouter.tsx`)**:
  - Jika belum login, `RequireAuth` mengarahkan ke `/login` (`LoginPage.tsx`).
  - Setelah login, pengguna masuk ke `/` (`TopBar.tsx` + `ModuleSelectPage.tsx`).
  - Memilih **Kasir / POS** membuka `BranchSelectorModal.tsx` untuk menentukan cabang operasional awal sebelum navigasi ke `/pos`.
  - Memilih **Pengelolaan & Laporan** mengarah ke `/admin/dashboard` (dilindungi `RequireRole(['admin'])` dan `RequireOnline`).
- **Komponen Lintas Modul (`src/components/`)**:
  - `ToastNotificationItem.tsx` & `ToastContainer.tsx` — Stack toast kanan-atas (`success`/`info`/`warning`), modal pop-up `error`, dan host `ConfirmDialogModal.tsx`.
  - `DataTable.tsx` & `DetailSlidePanel.tsx` — Tabel generik 2 mode (`table-only` dan `with-detail`) + panel detail slide-in.
  - `ModalShell.tsx`, `SelectDropdown.tsx`, `DateRangeFilterBar.tsx`, `ProductThumbnail.tsx`.
