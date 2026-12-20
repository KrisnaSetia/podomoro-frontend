# PODOMORO ERP & POS — Konteks Proyek, Spesifikasi Bisnis, & Blueprint Clean Architecture

> **Dokumen Acuan Agen (Antigravity / AI Coding Assistant)**  
> Dokumen ini merangkum keseluruhan konteks bisnis, kondisi kode frontend saat ini (`podomoro-frontend`), serta rencana refaktor menuju **Clean Architecture**, **Routing Terstruktur**, **Offline-First (PWA + IndexedDB)**, dan **Integrasi REST API Backend (PostgreSQL 16 + On-Premise Mini PC Server)**.

---

## 1. Gambaran Umum Proyek & Infrastruktur

### 1.1 Konteks Bisnis (Warung Grosir 3 Cabang)
- **Nama Sistem:** PODOMORO ERP & POS.
- **Model Bisnis:** Toko/Warung Grosir & Eceran dengan **3 Cabang Fisik** (`Cabang 1`, `Cabang 2`, `Cabang 3`).
- **Karakteristik Operasional:**
  - Setiap cabang hanya memiliki **1 PC operasional aktif di menu POS** pada satu waktu (POS Lock per cabang; tidak ada dua user aktif bersamaan di cabang yang sama).
  - **3 Role Sistem (`owner`, `admin`, `kasir`)**:
    - **Owner** (1 per toko, autentikasi **Supabase Auth** Email/Password atau Google OAuth + MFA TOTP Authenticator): akses penuh Manajemen Toko (termasuk Pengaturan & Manajemen Perangkat) + POS bebas pilih cabang.
    - **Admin** (akun Username + PIN tanpa email/password, lintas cabang): akses Manajemen Toko **kecuali Pengaturan**, dan POS terkunci ke cabang perangkat.
    - **Kasir** (akun Username + PIN tanpa email/password, terikat cabang): hanya akses modul **Kasir / POS** cabang perangkat dan dilarang keras melihat Harga Modal (HPP) maupun Laba Bersih.
  - **Tanpa Fitur Piutang / Tempo / DP:** Seluruh transaksi POS bersifat lunas langsung (**Cash / Tunai** dengan kalkulator kembalian, dan **Transfer / QRIS**). *(Catatan: Bila masih terdapat sisa komponen/state piutang di kode lama, wajib dibersihkan).*

### 1.2 Arsitektur Infrastruktur Target (Semi-Online / Offline-First)
```text
[PC Cabang 1 (PWA + Dexie)]   [PC Cabang 2 (PWA + Dexie)]   [PC Cabang 3 (PWA + Dexie)]
             │                             │                             │
             └─────────────────────────────┼─────────────────────────────┘
                                           │
                                  [Tailscale Mesh VPN]
                                   (HTTPS 100.x.x.x)
                                           │
                                           ▼
                         ┌───────────────────────────────────┐
                         │   Mini PC Server (Ubuntu 24.04)   │
                         │  ┌─────────────────────────────┐  │
                         │  │     Nginx Reverse Proxy     │  │
                         │  └──────────────┬──────────────┘  │
                         │                 ▼                 │
                         │  ┌─────────────────────────────┐  │
                         │  │   Backend REST API (Docker) │  │
                         │  └──────────────┬──────────────┘  │
                         │                 ▼                 │
                         │  ┌─────────────────────────────┐  │
                         │  │ PostgreSQL 16 (ACID + Lock) │  │
                         │  └─────────────────────────────┘  │
                         └───────────────────────────────────┘
```
- **Server Pusat:** On-Premise Mini PC Linux (Ubuntu Server + Docker + PostgreSQL 16) diakses via **Tailscale Mesh VPN** (HTTPS).
- **Ketahanan Offline (Semi-Online):**
  - Frontend dikemas sebagai **PWA (Workbox Service Worker)** agar tetap terbuka tanpa internet.
  - Katalog produk dan antrean transaksi offline disimpan di **IndexedDB (Dexie.js)** menggunakan **UUID v4** sebagai Primary Key transaksi dari klien agar tidak terjadi tabrakan ID saat sinkronisasi.
  - Saat koneksi pulih, transaksi lokal dikirim berurutan (**FIFO berdasarkan `offline_created_at`**) ke endpoint bulk sync backend (`POST /api/v1/pos/sync-batch`).
  - Fitur **Transfer Stok Antar-Cabang** wajib dikunci agar hanya berjalan saat status jaringan **Online**.

---

## 2. Audit Struktur Kode Saat Ini (`podomoro-frontend`)

Kode saat ini merupakan hasil generasi cepat dari Google AI Studio menggunakan **React + TypeScript + Vite + Tailwind CSS**, yang sudah memiliki dokumentasi desain internal di folder `.agents/` serta file `AGENTS.md`.

### 2.1 Inventaris Struktur Direktori Saat Ini
```text
podomoro-frontend/
├── AGENTS.md                         # Panduan aturan dasar agen lama
├── .agents/                          # Dokumentasi domain & rencana UI sebelumnya
│   ├── data-model.md
│   ├── pos.md
│   ├── store-management.md
│   ├── ux-guidelines.md
│   ├── plans/redesign-products-stock.md
│   └── skills/reusable-ui-components/SKILL.md
├── src/
│   ├── main.tsx
│   ├── App.tsx                       # Routing manual berbasis state (belum pakai React Router)
│   ├── index.css
│   ├── context/
│   │   └── StoreContext.tsx          # ⚠️ God-Context (~54 KB): seluruh state & mock logic menumpuk di satu file
│   ├── data/
│   │   ├── accounts.ts               # Mock akun login
│   │   └── posData.ts                # ⚠️ Mock dataset besar (~54 KB)
│   ├── types/
│   │   ├── auth.ts
│   │   └── pos.ts                    # Definisi interface domain
│   ├── utils/
│   │   └── posHelpers.ts             # ⚠️ File helper besar (~32 KB) mencampur formatting & kalkulasi bisnis
│   ├── pages/
│   │   ├── auth/LoginPage.tsx
│   │   ├── home/ModuleSelectPage.tsx # Halaman awal 2 kotak modul (POS vs Store Management)
│   │   ├── pos/
│   │   │   ├── PosPage.tsx           # (~32 KB) Layar kasir utama
│   │   │   └── TransactionHistoryPage.tsx
│   │   └── store-management/
│   │       ├── StoreManagementPage.tsx
│   │       ├── DashboardPage.tsx
│   │       ├── MasterProductsPage.tsx
│   │       ├── StockManagementPage.tsx
│   │       ├── TransferStockPage.tsx
│   │       ├── StoreTransactionsPage.tsx
│   │       ├── SuppliersPage.tsx
│   │       ├── CustomersDebtPage.tsx # ⚠️ Perlu diaudit & dihapus fitur piutang/tempo-nya
│   │       └── SettingsUsersPage.tsx
│   └── components/
│       ├── auth/
│       ├── home/
│       ├── pos/
│       ├── store-management/
│       ├── modal/
│       └── top-bar/
```

### 2.2 Temuan Masalah Teknis (Technical Debt) yang Harus Dirapikan
1. **Tidak Ada URL Routing Sesungguhnya:** `App.tsx` masih mengatur perpindahan halaman menggunakan state React (`currentView`), sehingga tombol *Back/Forward* browser, *deep-linking* URL (misal `/pos`, `/admin/products`), dan *Route Guard* berbasis Role belum standar.
2. **Monolithic State (`StoreContext.tsx` ~54 KB):** Seluruh operasi CRUD produk, stok, transaksi, mutasi, dan kalkulasi bisnis tercampur di dalam satu React Context yang memanipulasi array memori lokal. Sulit diganti dengan panggilan API asinkron (`fetch`/`axios` + React Query).
3. **Ketiadaan Lapisan Service / Repository (API Abstraction):** Komponen UI langsung memanggil fungsi mutasi state lokal tanpa kontrak DTO (*Data Transfer Object*) atau *Adapter Pattern* yang memisahkan sumber data (Mock vs REST API PostgreSQL vs IndexedDB Offline Queue).
4. **Domain Logic Tercampur di UI & Helper Besar:** Logika kalkulasi tangga satuan, *Moving Average Cost* (MAC), validasi *Margin Guard* anti-rugi, dan aturan presisi desimal (`0.1 gram`) berada di file `posHelpers.ts` (32 KB) dan komponen modal besar (`ProductFormModal.tsx` 30 KB, `PaymentModal.tsx` 28 KB, `PosTransferModal.tsx` 28 KB).
5. **Sisa Fitur Piutang / Tempo:** Masih terdapat `CustomersDebtPage.tsx`, `CustomerDebtList.tsx`, dan `RecordInstallmentModal.tsx` yang bertentangan dengan aturan bisnis terbaru (pembayaran hanya lunas: Cash / Transfer / QRIS).

---

## 3. Aturan Bisnis Inti (Domain Rules — Wajib Dipertahankan)

Agen wajib menjaga agar seluruh aturan domain berikut tidak rusak selama proses refaktor:

1. **Navigasi Awal 2 Kotak Modul (`ModuleSelectPage`):**
   - Setelah login, tampil layar sederhana berisi **2 Kotak Modul**:
     - **Kotak 1: Modul Kasir / POS** (Akses: `Admin` & `Kasir`).
     - **Kotak 2: Modul Pengelolaan Toko / Backoffice** (Akses: `Admin` saja; dikunci/disembunyikan untuk `Kasir`).
2. **Konversi Multi-Satuan & Presisi Desimal HPP:**
   - Stok di database PostgreSQL (`stocks.qty_base`) selalu disimpan dalam **1 Satuan Dasar Terkecil (`Base Unit`)** per cabang (contoh: `gram`, `ml`, atau `pcs`).
   - Mendukung pecahan desimal (misal: `1 Bal = 30 kg = 30.000 gram`, satuan terkecil `0.1 gram`).
   - Harga modal (`cost_price`) disimpan dengan presisi hingga **4 angka di belakang koma** (`DECIMAL(15,4)` di PostgreSQL, misal `Rp 15,50` untuk `0.1 gram`), tidak dibulatkan di level unit. Pembulatan Rupiah (`Math.round`) hanya dilakukan pada subtotal & total akhir struk kasir.
3. **Alur Pengaturan Satuan & Harga 4 Tahap (Top-Down Calculation):**
   - **Tahap 1 (Identitas):** Upload foto lokal saja (maksimal `200 KB`, tanpa input URL), Nama Barang (tanpa input Merek), Kategori, Supplier Utama.
   - **Tahap 2 (Parameter Dasar & Kalkulasi):** Input `Parent Unit & Qty`, `Total Harga Modal` (opsional; jika kosong berstatus `costStatus = 'pending'` / *Modal Belum Diatur*), `Satuan Terkecil & Angkanya`, serta `Status Varian (Ya/Tidak)` -> tombol **Kalkulasi**.
   - **Tahap 3 (Tabel Tangga Konversi):**
     - Baris **Wajib** otomatis ter-generate sesuai keluarga satuan (`Berat`: `0.1g` -> `1g` -> `1/4 kg` -> `1/2 kg` -> `1 kg`; `Volume`; atau `Hitung`: `Pcs`).
     - Baris **Opsional/Custom** (`Renceng`, `Pack`, `Bal`, `Dus`) mengacu kelipatan ke satuan tepat di atasnya.
     - Satuan dengan `Harga Jual = 0` tetap disimpan untuk konversi stok/penerimaan barang, tetapi **disembunyikan dari layar Kasir**.
   - **Tahap 4 (Varian & Barcode):** Jika `Varian = Ya`, memetakan kombinasi `Varian x Satuan x Barcode x Harga Jual Override` dengan stok tetap menginduk pada produk utama.
4. **Margin Guard (Anti-Rugi) & Proteksi `Pending HPP`:**
   - Sistem memblokir input diskon atau harga nego jika harga akhir jatuh di bawah `cost_price` satuan tersebut.
   - Jika produk berstatus `Modal Belum Diatur` (`pending`), fitur **Harga Nego** dan **Diskon** otomatis dikunci di POS hingga stok diterima beserta harga belinya di modul **Penerimaan Barang** (yang otomatis menghitung *Moving Average Cost* terpusat untuk 3 cabang).
5. **Relasi 1 Supplier : Banyak Tim Sales:**
   - Setiap **Supplier** memiliki daftar **Tim Sales** (`One-to-Many`). Saat menerima barang masuk di Manajemen Stok, pemilihan Supplier otomatis memfilter daftar nama Sales yang bertugas.
6. **Dashboard Dinamis & Transaksi Full-Width:**
   - **Dashboard:** Banner *Stok Alert* berada di paling atas; grafik menampilkan **Bar Chart Perbandingan Antar-Cabang** saat filter `Semua Cabang`, dan otomatis berubah menjadi **Line Chart Tren** saat filter `1 Cabang`.
   - **Transaksi:** Tabel *full-width* dengan panel *Slide-Over Drawer* detail di sisi kanan; format item `[Satuan] [Nama Item]` disertai `(@Rp X / [satuan terkecil])`; tanpa info konversi; tombol **Cetak** disembunyikan jika status transaksi adalah `Retur`.

---

## 4. Target Arsitektur Baru (Clean Architecture & Feature-Based)

Refaktor struktur `src/` menjadi arsitektur modular berbasis **Domain/Feature** dengan pemisahan ketat antara **UI**, **State/Use-Case**, **Domain Logic**, dan **Data/Infrastructure Layer**.

```text
src/
├── app/                              # Konfigurasi aplikasi, Router, & Providers
│   ├── router.tsx                    # React Router v6+ dengan ProtectedRoute & RoleGuard
│   ├── providers.tsx                 # QueryClientProvider (TanStack Query), AuthProvider, ToastProvider
│   └── App.tsx
├── core/                             # Lapisan inti lintas fitur (Framework-agnostic)
│   ├── api/
│   │   ├── httpClient.ts             # Axios/Fetch wrapper (Base URL Tailscale, JWT Interceptor, Timeout)
│   │   └── endpoints.ts              # Konstanta seluruh endpoint REST API Backend
│   ├── offline/
│   │   ├── dexieDb.ts                # Skema IndexedDB (products_cache, offline_transactions_queue)
│   │   ├── networkMonitor.ts         # Deteksi status Online/Offline & ping health-check Mini PC
│   │   └── syncEngine.ts             # Background worker FIFO sync saat koneksi pulih
│   ├── domain/                       # Pure TypeScript Business Logic (100% unit-testable, tanpa React)
│   │   ├── unitConversion.ts         # Kalkulasi tangga satuan, pecahan desimal 0.1g, & HPP
│   │   ├── pricingGuard.ts           # Validasi anti-rugi (Margin Guard) & proteksi pending HPP
│   │   └── inventoryMath.ts          # Kalkulasi Moving Average Cost (MAC) & konversi base unit
│   ├── types/                        # Kontrak entitas & DTO API (selaras dengan skema PostgreSQL)
│   │   ├── auth.types.ts
│   │   ├── branch.types.ts
│   │   ├── product.types.ts
│   │   ├── inventory.types.ts
│   │   ├── transaction.types.ts
│   │   └── supplier.types.ts
│   └── utils/
│       ├── formatters.ts             # formatRupiah, formatCostRupiah (desimal), formatDate
│       └── uuid.ts                   # Generator UUID v4 untuk transaksi offline
├── repositories/                     # Pola Repository (Abstraksi sumber data: API vs Mock vs IndexedDB)
│   ├── interfaces/                   # Kontrak IProductRepo, IInventoryRepo, ITransactionRepo, dll.
│   ├── api/                          # Implementasi REST API nyata ke Backend PostgreSQL
│   └── offline/                      # Implementasi fallback IndexedDB untuk POS offline
├── features/                         # Modul fitur terisolasi (Components + Hooks + Feature State)
│   ├── auth/
│   ├── home/
│   ├── pos/
│   ├── dashboard/
│   ├── products/
│   ├── inventory/                    # Penerimaan barang, Kartu stok, Stok opname, Transfer antar-cabang
│   ├── transactions/
│   ├── suppliers/                    # Supplier & Tim Sales
│   ├── customers/                    # Direktori pelanggan & total spend (tanpa piutang/tempo)
│   └── settings/                     # Manajemen user (Admin vs Kasir) & preset diskon
└── shared/                           # Komponen UI reusable murni (DataTable, SlideOverDrawer, ModalShell, dll.)
```

---

## 5. Kontrak Integrasi Backend (PostgreSQL 16 REST API)

Backend di Mini PC Server menggunakan **PostgreSQL 16** dengan prinsip **ACID** dan *row-level locking* (`SELECT ... FOR UPDATE`) saat pemotongan stok. Frontend wajib berkomunikasi melalui kontrak endpoint standar berikut:

| Modul | Method | Endpoint | Keterangan & Payload Utama |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/api/v1/auth/login` | Mengembalikan JWT Token + objek User (`id`, `name`, `role: 'ADMIN' \| 'KASIR'`, `assignedBranchId`). |
| **Cabang** | `GET` | `/api/v1/branches` | Daftar 3 cabang (`id`, `code`, `name`, `address`). |
| **Produk** | `GET` | `/api/v1/products` | Mengambil master produk beserta relasi `units[]` dan `variants[]` (sekaligus di-cache ke Dexie.js). |
| **Produk** | `POST` / `PUT` | `/api/v1/products` | Menyimpan produk baru/edit beserta `parentUnitConfig`, tangga `units[]`, `variants[]`, dan opsional `initialStocks[]` (`saldo_awal`). |
| **Stok** | `GET` | `/api/v1/stocks?branchId=` | Saldo stok `qty_base` per cabang dan status *Low Stock Alert*. |
| **Stok** | `POST` | `/api/v1/stocks/receive` | Penerimaan barang dari Supplier + Sales tertentu; backend menghitung MAC baru & memperbarui `cost_price`. |
| **Stok** | `POST` | `/api/v1/stocks/opname` | Penyesuaian stok fisik (`opname`) atau migrasi awal (`saldo_awal`) multi-satuan. |
| **Transfer** | `POST` / `PATCH` | `/api/v1/stock-transfers` | Mutasi stok antar-cabang (`REQUESTED` -> `IN_TRANSIT` -> `RECEIVED`). **Wajib Online.** |
| **POS** | `POST` | `/api/v1/pos/transactions` | Transaksi tunggal saat Online (`id` menggunakan UUID v4 dari klien). |
| **POS Sync** | `POST` | `/api/v1/pos/sync-batch` | Mengirim array `transactions[]` dari antrean offline IndexedDB secara berurutan (FIFO). |
| **Transaksi** | `GET` / `POST` | `/api/v1/transactions` | Riwayat transaksi, filter cabang/tanggal, dan proses `Retur`. |
| **Supplier** | `GET` / `POST` | `/api/v1/suppliers` | Master supplier beserta array `salesTeam[]` (*One-to-Many*). |
| **Analitik** | `GET` | `/api/v1/analytics/summary` | KPI omzet, laba bersih, top 5 produk, & grafik (perbandingan cabang vs tren harian). |

### 5.1 Pemetaan Tabel PostgreSQL Utama (Referensi DTO Frontend)
- `branches` (`id`, `name`, `address`)
- `products` (`id`, `name`, `category_id`, `supplier_id`, `is_bulk`, `has_variants`, `cost_status`, `min_stock_base`, `image_url`)
- `product_units` (`id`, `product_id`, `label`, `short_label`, `base_reference_label`, `conversion` `DECIMAL(15,4)`, `barcode`, `price` `DECIMAL(15,2)`, `cost_price` `DECIMAL(15,4)`, `is_mandatory`, `is_parent`)
- `product_variants` (`id`, `product_id`, `unit_id`, `variant_name`, `barcode`, `price` `DECIMAL(15,2)`, `is_price_overridden`)
- `stocks` (`id`, `branch_id`, `product_id`, `qty_base` `DECIMAL(15,4)`)
- `stock_movements` (`id`, `branch_id`, `product_id`, `type`: `'in' | 'out' | 'transfer_in' | 'transfer_out' | 'opname' | 'saldo_awal' | 'return'`, `qty_base_delta`, `reference_id`, `created_at`)
- `transactions` (`id` `UUID PRIMARY KEY`, `invoice_number`, `branch_id`, `cashier_id`, `customer_id`, `total_amount`, `payment_method`: `'cash' | 'transfer' | 'qris'`, `status`: `'completed' | 'returned'`, `offline_created_at`, `synced_at`)
- `transaction_items` (`id`, `transaction_id`, `product_id`, `unit_id`, `variant_id`, `qty_sold`, `conversion_rate`, `qty_base_deducted`, `unit_price`, `cost_price_snapshot`, `subtotal`)

---

## 6. Roadmap Eksekusi Refaktor untuk Antigravity

Saat diminta mengerjakan refaktor pada proyek ini, ikuti urutan tahapan berikut agar aplikasi selalu dalam keadaan dapat di-build (`npm run build` bebas error):

1. **Fase 1 — Pembersihan & Ekstraksi Pure Domain Logic:**
   - Hapus seluruh file, route, tipe, dan state terkait **Piutang / Tempo / DP** (`CustomersDebtPage.tsx`, `CustomerDebtList.tsx`, `RecordInstallmentModal.tsx`, dll.).
   - Ekstrak logika kalkulasi satuan, HPP desimal, dan *Margin Guard* dari `posHelpers.ts` & `StoreContext.tsx` ke dalam `src/core/domain/`.
2. **Fase 2 — Routing & Role-Based Access Control (RBAC):**
   - Pasang `react-router-dom` dan buat peta rute standar (`/login`, `/`, `/pos`, `/pos/history`, `/admin/dashboard`, `/admin/products`, `/admin/stock`, `/admin/transfers`, `/admin/transactions`, `/admin/suppliers`, `/admin/customers`, `/admin/settings`).
   - Terapkan `RoleGuard` agar akun `Kasir` otomatis diarahkan ke `/pos` dan diblokir dari seluruh rute `/admin/*`.
3. **Fase 3 — Lapisan Repository & TanStack Query:**
   - Pecah `StoreContext.tsx` menjadi *hooks* berbasis fitur (`useProducts`, `useStocks`, `useTransactions`, `useSuppliers`) yang memanggil `Repository Interface`.
   - Sediakan implementasi **Mock/LocalStorage Repository** (agar demo tetap jalan tanpa backend) dan **REST API Repository** (siap dihubungkan ke endpoint backend PostgreSQL via `VITE_API_BASE_URL`).
4. **Fase 4 — Infrastruktur Offline-First (PWA + Dexie.js):**
   - Konfigurasi `vite-plugin-pwa` dan buat `src/core/offline/dexieDb.ts` serta `syncEngine.ts` untuk menyimpan cache katalog lokal dan antrean transaksi offline (`UUID v4` + FIFO sync).