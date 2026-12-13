# Modul Pengelolaan & Laporan (Store Management)

Dokumen acuan struktur file, komponen, dan aturan bisnis Modul **Pengelolaan & Laporan** pada **PODOMORO TK**. Modul ini khusus untuk **Admin Pusat** (`role: 'admin'`) melalui rute `/admin/*` dan **wajib Online** (dilindungi `RequireRole(['admin'])` + `RequireOnline` di `src/routes/RouteGuards.tsx`, otomatis kembali ke `/` jika koneksi berubah menjadi Offline).

---

## 1. Struktur File

### Shell & Layout
- `src/pages/store-management/StoreManagementPage.tsx` — Shell utama dengan 8 menu sidebar, `<Outlet />` untuk nested route `/admin/*`, dan penghitung badge notifikasi (*low stock*, *IN_TRANSIT transfers*).
- `src/components/top-bar/StoreManagementTopBar.tsx` — Top bar Admin Pusat (**tanpa** badge cabang), tombol Menu Utama, toggle Online/Offline, info akun, dan tombol Keluar.
- `src/components/store-management/layout/StoreManagementSidebar.tsx` — Navigasi 8 menu sidebar berbasis `<NavLink>` beserta badge.
- `src/components/DataTable.tsx` & `src/components/DetailSlidePanel.tsx` — Komponen tabel generik 2 mode (`table-only` dan `with-detail`) beserta panel detail slide-in kanan.

### Halaman & Komponen per Menu (`/admin/*`)
1. **Dashboard Analitik (`/admin/dashboard`)**:
   - Halaman: `src/pages/store-management/DashboardPage.tsx`
   - Komponen (`src/components/store-management/dashboard/`): `DashboardFilterBar.tsx`, `DashboardKpiCards.tsx`, `BranchComparisonCard.tsx`, `TopProductsCard.tsx`.
2. **Riwayat Transaksi 3 Cabang (`/admin/transactions`)**:
   - Halaman: `src/pages/store-management/StoreTransactionsPage.tsx`
   - Komponen (`src/components/store-management/transactions/`): `StoreTransactionFilterBar.tsx`, `StoreTransactionTable.tsx` (`DataTable` mode `with-detail`), `StoreTransactionDetailCard.tsx` (konten panel slide-in; cetak salinan memakai `@/src/components/modal/pos/ReceiptModal`).
3. **Manajemen Barang & Harga (`/admin/products`)**:
   - Halaman: `src/pages/store-management/MasterProductsPage.tsx`
   - Komponen (`src/components/store-management/products/`): `ProductFilterBar.tsx`, `ProductTable.tsx` (`DataTable` mode `with-detail`), `ProductDetailPanelContent.tsx`, `ProductUnitTierEditor.tsx`, `ProductVariantEditor.tsx`, `productFormHelpers.ts`.
   - Modal (`src/components/modal/store-management/`): `ProductFormModal.tsx`, `CategoryManagerModal.tsx`.
4. **Stok, Terima & Opname (`/admin/stock`)**:
   - Halaman: `src/pages/store-management/StockManagementPage.tsx`
   - Komponen (`src/components/store-management/stock/`): `StockOverviewTable.tsx` (`DataTable` mode `with-detail`), `StockMovementHistoryCard.tsx`, `StockReceiveForm.tsx`, `StockOpnameSection.tsx` (`DataTable` mode `table-only`).
   - Modal (`src/components/modal/store-management/`): `LowStockAlarmModal.tsx`, `WhatsAppPreviewModal.tsx`.
5. **Transfer Antar-Cabang (`/admin/transfers`)**:
   - Halaman: `src/pages/store-management/TransferStockPage.tsx`
   - Komponen (`src/components/store-management/transfer/`): `TransferFilterBar.tsx`, `TransferMutationCard.tsx`.
6. **Supplier & Tim Sales (`/admin/suppliers`)**:
   - Halaman: `src/pages/store-management/SuppliersPage.tsx`
   - Komponen (`src/components/store-management/suppliers/`): `SupplierTable.tsx` (`DataTable` mode `with-detail`), `SupplierDetailPanelContent.tsx`.
   - Modal (`src/components/modal/store-management/`): `AddSupplierModal.tsx` (tambah & edit sales beserta dropdown/tambah langsung master perusahaan `supplierCompanies`).
7. **Pelanggan & Top Spender (`/admin/customers`)**:
   - Halaman: `src/pages/store-management/CustomersPage.tsx` *(tanpa Piutang / Tempo / Cicilan)*.
   - Komponen (`src/components/store-management/customers/`): `CustomerDirectoryTable.tsx`, `TopSpenderList.tsx`.
   - Modal (`src/components/modal/store-management/`): `AddCustomerModal.tsx`.
8. **Pengaturan & Pengguna (`/admin/settings`)**:
   - Halaman: `src/pages/store-management/SettingsUsersPage.tsx`
   - Komponen (`src/components/store-management/settings/`): `UsersTable.tsx`, `DiscountPresetsSection.tsx`.
   - Modal (`src/components/modal/store-management/`): `AddUserModal.tsx`.

---

## 2. Aturan Bisnis Kritis

1. **Kalkulasi KPI & Grafik Dashboard (`DashboardPage.tsx`)**:
   - Transaksi berstatus `void` dikecualikan.
   - **Penjualan Item Custom** dipisahkan dari **Omzet Reguler** dan **Laba Bersih Produk** agar margin barang tidak terdistorsi.
   - Diskon nota dialokasikan secara proporsional ke pendapatan reguler sebelum dikurangi HPP item yang tidak diretur.
   - **Perbandingan Performa 3 Cabang (`BranchComparisonCard.tsx`)** ditampilkan sebagai *Line Area Chart* (`recharts`) dengan toggle metrik **Omzet** vs **Laba Bersih**, sumbu waktu otomatis, serta menyesuaikan cabang yang dipilih pada filter atas.
2. **Master Produk & Kategori**:
   - Setiap satuan pada tangga konversi wajib memiliki **barcode unik** (jika diisi) dan harga jual `>=` modal otomatis.
   - `CategoryManagerModal.tsx` mengekspor `hasDistributorPrefix` untuk memperingatkan jika nama kategori diawali `PT`/`CV`/`UD`.
   - Nonaktifkan produk hanya menyembunyikannya dari katalog POS (`isActive: false`) tanpa menghapus riwayat stok/transaksi.
3. **Penerimaan Barang & Moving Average Cost**:
   - Penerimaan barang dari supplier menambah stok cabang penerima, mencatat mutasi `penerimaan` di Kartu Stok (`stockMovements`), dan menghitung ulang HPP dasar dengan rumus **Moving Average Cost** (`src/domain/inventoryMath.ts`) lalu menskalakan HPP satuan bertingkat.
4. **Stok Opname & Saldo Awal**:
   - Input stok fisik per cabang (multi-satuan) dibandingkan terhadap stok sistem; selisih otomatis dicatat ke `stockMovements` sebagai `opname` atau `saldo_awal`.
5. **Monitoring Transfer (`TransferStockPage.tsx`)**:
   - Bersifat **read-only monitoring** untuk kiriman/penerimaan yang dieksekusi di POS. Filter `SHORTAGE` menyorot transfer `RECEIVED` dengan `receivedQty < qty`.
6. **Pelanggan & Pengguna**:
   - Nama pelanggan baru diperingatkan jika mengandung kata `"Podomoro"` atau `"Cabang"` (`hasForbiddenCustomerNameKeyword`).
   - Seluruh transaksi bersifat lunas; tidak ada limit kredit, piutang, atau cicilan pelanggan.
   - Sistem melarang menonaktifkan **Admin aktif terakhir** di `SettingsUsersPage.tsx`.
