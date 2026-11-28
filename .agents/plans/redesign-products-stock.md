# Rencana Implementasi: Redesign Manajemen Barang & Harga, Manajemen Stok, dan Integrasi POS

> [!NOTE]
> **Pembaruan Path File Setelah Refactoring:**
> - `MasterProductsTab.tsx` → `src/pages/store-management/MasterProductsPage.tsx` & `src/components/modal/store-management/ProductFormModal.tsx`
> - `StockManagementTab.tsx` → `src/pages/store-management/StockManagementPage.tsx`
> - `UnitPriceModal.tsx` & `CartPanel.tsx` → `src/components/modal/pos/UnitPriceModal.tsx` & `src/components/pos/CartPanel.tsx`

## 1. Deskripsi Tujuan (Goal Description)

Merombak alur **Manajemen Barang & Harga** (`MasterProductsTab.tsx`), **Manajemen Stok** (`StockManagementTab.tsx`), serta kompatibilitas **Kasir / POS** pada prototype **PODOMORO TK** agar mendukung alur operasional warung grosir nyata:

1. **Form Tambah/Edit Barang 4 Section (Top-Down Calculation)**:
   - **Section 1 — Identitas Barang**: Foto, Nama Barang, Kategori (dengan tambah cepat), dan Supplier Utama *(tanpa input Merek & tanpa fitur Paket/Bundle lama)*.
   - **Section 2 — Pengaturan Satuan & Harga Modal**: Preset kemasan cepat + input fleksibel *Qty Acuan*, *Parent Unit*, *Isi per Parent Unit*, *Harga Modal (opsional)*, *Child Unit Terkecil* (mendukung pecahan desimal seperti `0,1 gram`), dan pilihan *Apakah ada varian? (`Ya`/`Tidak`)* + tombol **Submit / Hitung Turunan**.
   - **Section 3 — Pengaturan Child Unit**:
     - **Kelompok Wajib**: Baris pertama otomatis merujuk Child Unit dari Section 2 (terkunci selain Harga Jual); bila nilainya `< 1` (mis. `0,1 gram`), baris kedua otomatis menampilkan angka `1` dengan unit yang sama (`1 gram`); diikuti baris template otomatis berdasarkan **keluarga satuan dasar** (`Berat`, `Volume`, atau `Hitung`).
     - **Kelompok Opsional / Custom**: Otomatis menyertakan baris **Parent Unit** di paling bawah (bisa dihapus jika toko tidak menjual utuh per Parent Unit) serta tombol `+ Tambah` untuk satuan custom (mis. `Pack | 5 kg` atau `Renceng | 10 pcs`).
     - **Aturan Kolom**: `Satuan` | `Dasar Satuan (merujuk satuan baris di atasnya)` | `Harga Modal (kalkulasi otomatis presisi desimal)` | `Harga Jual (opsional per baris, minimal 1 baris wajib terisi)` | `Barcode (Opsional, tampil di Section 3 hanya jika Varian = Tidak)`.
   - **Section 4 — Pengaturan Varian (Jika `Varian = Ya`)**:
     - Daftar kombinasi `Nama Varian` | `Satuan (dari Section 3)` | `Barcode` | `Harga Jual (otomatis mewarisi Harga Jual Section 3 sebagai default, dapat di-override)`.
     - Stok dan HPP tetap **terpusat di produk induk**; varian berfungsi sebagai pemetaan barcode, label di Kasir/Struk, dan pembeda harga jual.
2. **Penanganan Migrasi Bisnis Berjalan & Barang Tanpa Harga Modal**:
   - Stok default saat tambah barang adalah `0` (form tetap bersih 4 section), dilengkapi toggle lipat opsional *"Sudah ada stok fisik di gudang?"* (default OFF) untuk input saldo awal multi-satuan cepat di 3 cabang (`C1`, `C2`, `C3`).
   - Barang yang harga modalnya dikosongkan tersimpan dengan status **`Modal Belum Diatur` (`costStatus: 'pending'`)** — tetap bisa dijual di Kasir pada Harga Jual patokan, namun fitur **Harga Nego** dan **Diskon** otomatis dikunci untuk barang tersebut sampai HPP terisi.
3. **Integrasi Manajemen Stok & Harga Modal Fluktuatif**:
   - Tetap menggunakan **Moving Average Cost (MAC) terpusat 3 cabang**. Jika stok lama `0` atau status barang `Modal Belum Diatur`, penerimaan barang pertama langsung menetapkan 100% harga beli baru sebagai HPP aktif.
   - Menampilkan **Peringatan Margin Menipis / Rugi** beserta fitur cepat **"Update Harga Jual"** langsung di sub-tab *Penerimaan Barang* apabila HPP baru mendekati atau melebihi harga jual satuan mana pun.
   - Mendukung pencatatan **Saldo Awal Migrasi** dengan input multi-satuan di sub-tab *Stok Opname / Saldo Awal* (mencatat tipe mutasi `'saldo_awal'`).

```mermaid
flowchart TD
    subgraph AdminMaster["1. Manajemen Barang & Harga (4 Section)"]
        S1["Section 1: Identitas Barang<br/>(Foto, Nama, Kategori, Supplier)"]
        S2["Section 2: Pengaturan Satuan & Modal<br/>(Preset / Parent Unit + Isi + Modal Opsional + Child Unit + Varian?)"]
        S3["Section 3: Pengaturan Child Unit<br/>(Wajib: Child < 1 -> 1 -> Template Keluarga Satuan)<br/>(Opsional: Custom Unit + Parent Unit)"]
        S4["Section 4: Pengaturan Varian (Jika Varian = Ya)<br/>(Nama Varian, Satuan, Barcode, Override Harga Jual)"]
        S_INIT["Toggle Opsional: Sudah ada stok di gudang?<br/>(Input Multi-Satuan C1/C2/C3 -> Mutasi saldo_awal)"]
        S1 --> S2 -->|"Klik Submit"| S3
        S3 -->|"Varian = Ya"| S4
        S3 -->|"Varian = Tidak"| S_INIT
        S4 --> S_INIT
    end

    subgraph StockMgmt["2. Manajemen Stok (Terima & Opname)"]
        RCV["Penerimaan Barang Supplier<br/>(Bisa pakai Parent Unit walau tidak dijual di POS)"]
        MAC["Kalkulasi Moving Average Cost (3 Cabang)<br/>(Otomatis aktifkan HPP jika status Pending)"]
        ALERT["Deteksi Margin Tipis / Harga Jual < HPP Baru<br/>+ Shortcut Update Harga Jual"]
        OPN["Stok Opname & Saldo Awal Multi-Satuan<br/>(Alasan: Saldo Awal Migrasi vs Opname Rutin)"]
        RCV --> MAC --> ALERT
    end

    subgraph POS["3. Kasir / POS"]
        SCAN["Scan Barcode<br/>(Cek Barcode Varian -> Cek Barcode Satuan)"]
        MODAL["UnitPriceModal<br/>(Pilih Varian -> Pilih Satuan Aktif / Timbangan Curah)"]
        GUARD["Proteksi HPP & Pending HPP<br/>(Kunci Harga Nego & Diskon jika Modal Belum Diatur)"]
        SCAN --> GUARD
        MODAL --> GUARD
    end

    AdminMaster --> StockMgmt
    AdminMaster --> POS
    StockMgmt --> POS
```

---

## 2. Poin Penting untuk Ditinjau User (User Review Required)

> [!IMPORTANT]
> **Presisi Satuan Dasar & Harga Modal Desimal (`0,1 gram` = `Rp 15,50`)**
> Agar kasus seperti *Lada Putih 1 Bal (25 kg) = Rp 3.875.000* dengan satuan terkecil `0,1 gram` tidak mengalami selisih pembulatan:
> - Setiap `ProductUnit` menyimpan `conversion` relatif terhadap **1 satuan dasar referensi** (untuk keluarga berat: `1 gram = 1`, sehingga `0,1 gram` memiliki `conversion = 0.1`, `1/4 kg` = `250`, `1 kg` = `1000`, `Pack 5 kg` = `5000`, `Bal 25 kg` = `25000`).
> - `costPrice` disimpan sebagai angka desimal presisi (hingga 4 desimal, mis. `15.5` untuk `0,1 gram` dan `155` untuk `1 gram`), tidak di-`Math.round()` saat disimpan. Pembulatan Rupiah penuh (`Math.round`) hanya dilakukan pada **subtotal baris & total akhir pembayaran di Kasir**.

> [!NOTE]
> **Penyaringan Satuan yang Tampil di Kasir (`price > 0`)**
> Baris satuan di Section 3 yang kolom **Harga Jual**-nya dikosongkan (`price: 0`) tetap tersimpan di dalam `product.units` untuk referensi konversi stok, Kartu Stok, dan pilihan satuan di *Penerimaan Barang*, tetapi **disembunyikan dari tombol pilih satuan di Kasir (`UnitPriceModal.tsx` & dropdown satuan `CartPanel.tsx`)**. Minimal **1 satuan** wajib memiliki `Harga Jual > 0` saat menyimpan produk.

> [!TIP]
> **Penyederhanaan Form Sesuai Keputusan Diskusi**
> - Field `brand` (Merek) dijadikan opsional (`brand?: string`) di `Product` dan dihapus dari form Section 1.
> - Fitur `bundles` (Paket Grosir lama) dipensiunkan dari UI karena perannya sudah digantikan secara lebih fleksibel oleh **Custom Child Unit** di Section 3 (seperti `Pack | 5 kg` atau `Renceng | 10 pcs`).

---

## 3. Rincian Perubahan Kode per Komponen (Proposed Changes)

### Layer 1: Tipe Data & Struktur Model (`src/types/pos.ts`)

#### [MODIFY] `src/types/pos.ts`
Memperbarui interface `ProductUnit`, `Product`, `CartItem`, dan `StockMovementType`, serta menambahkan tipe untuk **Konfigurasi Parent Unit**, **Varian**, dan **Preset Kemasan**:

```typescript
export type UnitFamily = 'weight' | 'volume' | 'count';
export type ProductCostStatus = 'set' | 'pending';

export interface ParentPurchaseUnitConfig {
  parentUnitName: string;       // mis. 'Bal', 'Dus', 'Karung'
  referenceParentQty: number;   // default 1 (mis. 2 jika input '2 Dus = Rp 200.000')
  containedQtyPerParent: number;// mis. 25 (untuk 25 kg) atau 100 (untuk 100 pcs)
  containedUnitLabel: string;   // mis. 'kg', 'gram', 'pcs', 'liter'
  conversionToBase: number;     // total konversi 1 Parent Unit ke base unit (mis. 25000 gram atau 100 pcs)
  totalReferenceCost: number;   // harga modal yang diinput di Section 2 (0 jika belum diatur)
  smallestChildValue: number;   // mis. 0.1 (untuk 0.1 gram) atau 1 (untuk 1 pcs)
  smallestChildUnit: string;    // mis. 'gram', 'pcs', 'ml'
  unitFamily: UnitFamily;
}

export interface ProductUnit {
  id: string;
  label: string;                // mis. 'GRAM (0.1)', '1/4 KG', 'PACK (5 KG)', 'RENCENG (10 PCS)'
  shortLabel: string;           // mis. '0.1g', 'g', '1/4kg', 'pack', 'pcs', 'renceng'
  baseReferenceLabel?: string;  // tampilan kolom "Dasar Satuan", mis. '0.1', '1', '250 gram', '10 pcs'
  conversion: number;           // mendukung desimal (mis. 0.1 untuk 0.1 gram, 1 untuk 1 gram, 250 untuk 1/4 kg)
  barcode: string;              // opsional (kosong jika produk bervarian atau curah tanpa barcode)
  price: number;                // 0 jika dikosongkan (tidak ditampilkan sebagai tombol jual di Kasir)
  costPrice: number;            // mendukung desimal (mis. 15.50), 0 jika costStatus === 'pending'
  isMandatoryTemplate?: boolean;// true jika bagian dari kotak WAJIB di Section 3
  isParentUnitRow?: boolean;    // true jika baris representasi Parent Unit
}

export interface ProductVariantRow {
  id: string;
  variantName: string;          // mis. 'Vanila', 'Coklat'
  unitId: string;               // merujuk ke ProductUnit.id di Section 3 (mis. 'pcs', 'renceng')
  unitLabel: string;            // mis. 'Pcs', 'Renceng'
  barcode: string;              // barcode spesifik kombinasi Varian x Satuan
  price: number;                // harga jual efektif (hasil warisan Section 3 atau override manual)
  isPriceOverridden?: boolean;  // penanda apakah harga di-override dari harga Section 3
}

export interface Product {
  id: string;
  barcode: string;
  imageUrl?: string;
  name: string;
  brand?: string;               // dijadikan opsional, dihapus dari form Section 1
  category: ProductCategory;
  supplierId: string;
  isBulk: boolean;              // otomatis true jika unitFamily === 'weight' atau 'volume' dengan pecahan
  hasVariants?: boolean;
  costStatus?: ProductCostStatus; // 'set' | 'pending' (Modal Belum Diatur)
  parentUnitConfig?: ParentPurchaseUnitConfig;
  stockByBranch: Record<BranchId, number>; // disimpan dalam satuan dasar standar (gram / ml / pcs)
  minStockBase: number;
  units: ProductUnit[];
  variants?: ProductVariantRow[];
  bundles?: ProductBundle[];    // dipertahankan opsional hanya untuk backward-compatibility tipe
  isBestSeller?: boolean;
  soldCount?: number;
  isActive?: boolean;
}
```

- Pada `CartItem`, tambahkan field opsional:
  - `variantId?: string;`
  - `variantName?: string;`
  - `isPendingCost?: boolean;` (menandai item dari produk yang statusnya `Modal Belum Diatur` agar blokir diskon/nego bekerja konsisten).
- Pada `StockMovementType`, tambahkan `'saldo_awal'`:
  ```typescript
  export type StockMovementType =
    | 'saldo_awal'
    | 'penjualan'
    | 'penerimaan'
    | 'opname'
    | 'transfer_keluar'
    | 'transfer_masuk'
    | 'retur';
  ```

---

### Layer 2: Mesin Kalkulasi, Generator Template & Helper (`src/utils/posHelpers.ts`)

#### [MODIFY] `src/utils/posHelpers.ts`
1. **Formatting Rupiah Presisi Desimal (`formatCostRupiah`)**:
   - `formatRupiah(amount)` tetap membulatkan ke Rupiah terdekat untuk harga jual & total belanja di Kasir.
   - Tambahkan `formatCostRupiah(amount: number): string` untuk menampilkan HPP modal yang memiliki nilai desimal (misal `15.5` ditampilkan sebagai `Rp 15,50`, sedangkan `155` tetap `Rp 155`).
2. **Deteksi Keluarga Satuan & Generator Template Section 3 (`generateSection3Units`)**:
   - Fungsi murni yang menerima input Section 2:
     - `parentUnitName` (mis. `Bal`, `Dus`)
     - `referenceParentQty` (mis. `1` atau `2`)
     - `containedQtyPerParent` & `containedUnit` (mis. `25 kg` atau `100 pcs`)
     - `totalReferenceCost` (mis. `3875000` atau `0` jika kosong)
     - `smallestChildValue` & `smallestChildUnit` (mis. `0.1 gram` atau `1 pcs`)
   - Menghitung `baseCostPerStandardUnit` (mis. per `1 gram` = `Rp 155`, atau per `1 pcs` = `Rp 1.000`).
   - Menghasilkan daftar baris **Wajib** dan **Opsional**:
     - **Kasus Berat (`gram` / `kg`)**:
       1. Jika `smallestChildValue < 1` (mis. `0.1 gram`):
          - Baris 1 (Wajib, Terkunci): `Gram` | Dasar: `0.1` | `conversion: 0.1` | Modal: `Rp 15,50`
          - Baris 2 (Wajib, Terkunci): `Gram` | Dasar: `1` | `conversion: 1` | Modal: `Rp 155`
       2. Jika `smallestChildValue === 1` (`1 gram`):
          - Baris 1 (Wajib, Terkunci): `Gram` | Dasar: `1` | `conversion: 1` | Modal: `Rp 155`
       3. Template Turunan Berat (Wajib, jika `1 Parent Unit >= 1 kg`):
          - `1/4 kg` | Dasar: `250 gram` | `conversion: 250` | Modal: `250 × baseCost`
          - `1/2 kg` | Dasar: `500 gram` | `conversion: 500` | Modal: `500 × baseCost`
          - `1 kg` | Dasar: `1000 gram` | `conversion: 1000` | Modal: `1000 × baseCost`
       4. Baris Parent Unit (Opsional, di bawah kotak Wajib):
          - `[ParentUnitName]` (mis. `Bal`) | Dasar: `25 kg` (atau mengikuti satuan di atasnya) | `conversion: 25000` | Modal: `Rp 3.875.000`.
     - **Kasus Volume (`ml` / `liter`)**:
       - Serupa dengan berat (`smallestChild` → `1 ml` bila `< 1` → `250 ml` → `500 ml` → `1 Liter (1000 ml)` → `Parent Unit`).
     - **Kasus Satuan Hitung (`pcs`, `bks`, `pouch`, `botol`, `sachet`)**:
       - Baris 1 (Wajib, Terkunci): `[ChildUnit]` (mis. `Pcs`) | Dasar: `1` | `conversion: 1` | Modal: `baseCost`.
       - Jika preset atau parent memiliki satuan tengah (mis. `Renceng = 10 pcs` atau `Slop = 10 bks`), tampilkan baris tengah tersebut.
       - Baris Parent Unit (Opsional): `[ParentUnitName]` (mis. `Dus`) | Dasar: mengikuti baris di atasnya (mis. `10 Renceng` atau `100 Pcs`) | Modal: `costPerParent`.
3. **Kalkulasi Berantai "Dasar Satuan Mengikuti Atasnya" (`recalculateSection3Ladder`)**:
   - Ketika user menambahkan satuan custom di Section 3 (mis. `Pack` dengan dasar `5 kg`, atau `Renceng` dengan dasar `10 pcs`), fungsi ini menghitung konversi terhadap baris referensi di atasnya hingga bermuara ke `conversion = 1`, lalu otomatis menghitung Harga Modal tiap baris.
4. **Pencarian Barcode Terpadu (`findProductAndUnitByBarcode`)**:
   - Diperbarui agar mengembalikan `{ product: Product; unit: ProductUnit; variant?: ProductVariantRow }`:
     - **Prioritas 1**: Cek kecocokan barcode di `product.variants` (jika produk memiliki varian). Jika cocok, ambil `unit` terkait dan gunakan harga jual efektif dari `variant.price`.
     - **Prioritas 2**: Cek kecocokan barcode di `product.units` (untuk produk non-varian).
     - **Prioritas 3**: Fallback ke `product.barcode` (memilih satuan pertama yang memiliki `price > 0`).
5. **Proteksi `Modal Belum Diatur` pada Nego & Diskon**:
   - Pada `evaluateNegotiatedPrice`: jika `costStatus === 'pending'`, kembalikan status `'blocked'` dengan pesan `"Harga Nego dikunci karena Harga Modal barang ini belum diatur."`
   - Pada `evaluateCartDiscountGuard`: jika ada item di keranjang dengan `isPendingCost === true`, blokir diskon transaksi dengan alasan `"Diskon tidak dapat diterapkan karena ada barang yang Harga Modalnya belum diatur."`

---

### Layer 3: Preset Kemasan & Data Awal (`src/data/posData.ts`)

#### [MODIFY] `src/data/posData.ts`
1. Menambahkan konstanta `PACKAGING_PRESETS` untuk tombol pilihan cepat di Section 2:
   - `Bal 25 kg (Curah/Rempah)` → Parent: `Bal`, Isi: `25 kg`, Child: `0.1 gram`, Family: `weight`
   - `Karung 50 kg (Beras/Gula)` → Parent: `Karung`, Isi: `50 kg`, Child: `1 gram`, Family: `weight`
   - `Bal 5 kg (Bawang/Kerupuk)` → Parent: `Bal`, Isi: `5 kg`, Child: `1 gram`, Family: `weight`
   - `Dus 10 Renceng (100 Pcs)` → Parent: `Dus`, Isi: `100 pcs` (tengah: `Renceng = 10 pcs`), Child: `1 pcs`, Family: `count`
   - `Dus 12 Renceng (120 Pcs)` → Parent: `Dus`, Isi: `120 pcs` (tengah: `Renceng = 10 pcs`), Child: `1 pcs`, Family: `count`
   - `Dus 40 Pcs (Mie Instan)` → Parent: `Dus`, Isi: `40 pcs` (tengah: `Pak = 5 pcs`), Child: `1 pcs`, Family: `count`
   - `Dus 6 Pouch (Minyak 2L)` → Parent: `Dus`, Isi: `6 pouch`, Child: `1 pouch`, Family: `count`
   - `Bal 20 Slop (200 Bks Rokok)` → Parent: `Bal`, Isi: `200 bks` (tengah: `Slop = 10 bks`), Child: `1 bks`, Family: `count`
2. Memperbarui `OPNAME_REASONS` agar menyertakan `'Saldo Awal Migrasi Gudang'` sebagai opsi pertama saat mode Saldo Awal dipilih.
3. Memperbarui `INITIAL_PRODUCTS` agar merepresentasikan 4 kasus nyata secara langsung:
   - **Kasus 1 (No Variant + Pecahan `< 1`)**: *Lada Putih Curah* (`1 Bal = 25 kg`, Modal `Rp 3.875.000`, Child terkecil `0,1 gram` = `Rp 15,50`, `1 gram` = `Rp 155`, `1/4 kg`, `1/2 kg`, `1 kg`, `Pack 5 kg`).
   - **Kasus 2 (With Variants)**: *Susu Sachet Kental Manis* (`2 Dus @ 100 pcs = Rp 200.000`, Child `Pcs = Rp 1.000`, `Renceng 10 pcs = Rp 10.000`, Varian `Vanila` & `Coklat` dengan barcode masing-masing).
   - **Kasus 3 (Barang Baru Tanpa Harga Modal)**: *Kerupuk Udang Mentah* (`costStatus: 'pending'`, harga modal `0`, harga jual sudah terisi) untuk mendemonstrasikan badge *Modal Belum Diatur* dan auto-update HPP saat *Penerimaan Barang*.
   - Produk sembako & rokok eksisting (*Indomie Goreng*, *Minyak Goreng Sania 2L*, *Gula Pasir Curah*, *Beras Ramos*, *Rokok Djarum 76*) disesuaikan ke struktur baru tanpa `bundles`.

---

### Layer 4: State & Business Logic Terpusat (`src/context/StoreContext.tsx`)

#### [MODIFY] `src/context/StoreContext.tsx`
1. **`addProduct` & `updateProduct`**:
   - Jika saat tambah barang baru user mengaktifkan toggle *"Sudah ada stok fisik di gudang?"* dan mengisi stok awal > 0 untuk `C1`/`C2`/`C3`, otomatis mencatat riwayat `StockMovement` bertipe `'saldo_awal'` dengan keterangan `"Saldo awal gudang saat pendaftaran barang"`.
   - Menetapkan `costStatus: 'pending'` jika harga modal di Section 2 dikosongkan (`0`), atau `'set'` jika `> 0`.
2. **`receiveGoods` (Integrasi Fluktuasi Harga Modal & Penyelesaian Pending HPP)**:
   - Mendukung penerimaan menggunakan satuan apa pun di `product.units` **maupun** `product.parentUnitConfig` (sekalipun baris Parent Unit dihapus dari daftar satuan jual Section 3).
   - **Perhitungan HPP Baru**:
     - Apabila `product.costStatus === 'pending'` atau `totalCurrentBaseAllBranches <= 0`, maka `nextBaseCost = incomingUnitCostBase` (100% mengikuti harga beli baru) dan status barang otomatis berubah menjadi `costStatus: 'set'`.
     - Apabila stok lama `> 0` dan `costStatus === 'set'`, hitung menggunakan `calculateMovingAverageCost` dengan tetap menjaga presisi desimal untuk satuan dasar.
   - Memperbarui `costPrice` seluruh `product.units` (`nextBaseCost * u.conversion`) dan `parentUnitConfig.totalReferenceCost`.
   - Mengembalikan informasi evaluasi margin (`marginWarnings`: daftar satuan jual yang memiliki `price > 0` namun `price <= nextUnitCost` atau margin `< 5%`) agar `StockManagementTab.tsx` dapat langsung menawarkan dialog cepat **Update Harga Jual**.
3. **`updateProductUnitPrices` (Helper Baru di Context)**:
   - Memungkinkan admin memperbarui Harga Jual satuan (dan varian) secara cepat langsung dari layar *Penerimaan Barang* ketika terjadi lonjakan harga modal kulakan, tanpa harus keluar dari menu *Manajemen Stok*.
4. **`submitStockOpname` (Mendukung Tipe `'saldo_awal'` & `'opname'`)**:
   - Menerima parameter opsional `movementType: 'opname' | 'saldo_awal'` agar pencatatan stok awal di tengah bisnis berjalan tercatat sebagai `SALDO AWAL` di Kartu Stok.

---

### Layer 5: Redesign Manajemen Barang & Harga (`src/components/admin/MasterProductsTab.tsx`)

#### [MODIFY] `src/components/admin/MasterProductsTab.tsx`
Merombak modal Tambah/Edit Barang dan tampilan Detail Barang menjadi alur **4 Section** sesuai spesifikasi & wireframe:

1. **Section 1: Identitas Barang**
   - Upload/URL Foto Produk (`ProductThumbnail`).
   - Input `Nama Barang` (wajib).
   - Dropdown `Kategori` + tombol `+ Baru` (quick add category).
   - Dropdown `Supplier Utama`.
   - *(Input Merek dihapus sesuai kesepakatan).*

2. **Section 2: Pengaturan Satuan & Harga Modal**
   - **Baris Preset Cepat**: Deretan tombol chip (*Bal 25kg*, *Karung 50kg*, *Dus 10 Renceng (100 Pcs)*, *Dus 40 Pcs*, dll.) untuk mengisi otomatis kolom Parent Unit, Isi, dan Child Unit.
   - **Input Parent Unit & Isi**:
     - `Qty Acuan` (default `1`, mis. `2`) + `Nama Parent Unit` (dropdown/combobox: `Bal`, `Dus`, `Karung`, `Slop`, `Pak`, `Karton`, atau ketik bebas).
     - `Isi per 1 Parent Unit` (mis. `25` `kg`, atau `100` `pcs`) agar konversi ke segala jenis barang selalu akurat.
   - **Input Harga Modal**:
     - Nominal `Rp` untuk `Qty Acuan × Parent Unit` tersebut (atau opsi pilih referensi satuan modal bila menginput dari catatan manual per satuan kecil).
     - Boleh dikosongkan (menampilkan info badge kuning: *"Kosongkan jika belum tahu harga modal — barang akan ditandai Modal Belum Diatur"*).
   - **Input Child Unit Terkecil & Varian**:
     - `Nilai Satuan Terkecil` (mis. `0.1` atau `1`) + `Satuan Terkecil` (`gram`, `kg`, `ml`, `liter`, `pcs`, `bks`, `pouch`, `botol`).
     - Pilihan radio/toggle `Apakah ada varian?` (`Tidak` / `Ya`).
   - **Tombol `Submit / Hitung Turunan`**:
     - Mengkalkulasi dan membuka Section 3 (serta Section 4 bila `Varian = Ya`).

3. **Section 3: Pengaturan Child Unit**
   - **Kotak `WAJIB` (Berbingkai khusus seperti pada wireframe)**:
     - Baris 1: `Satuan` & `Dasar Satuan` otomatis terisi dari Child Unit Section 2 dan bersifat *disabled* (terkunci), `Harga Modal` terhitung otomatis, `Harga Jual` dapat diisi (*fillable*).
     - Jika nilai Child Unit `< 1` (mis. `0.1 gram`), Baris 2 otomatis berisi `Gram | 1 | Modal Otomatis | Harga Jual` (juga terkunci di dalam kotak Wajib).
     - Baris-baris template otomatis sesuai keluarga satuan dasar (untuk berat: `1/4 kg | 250 gram`, `1/2 kg | 500 gram`, `1 kg | 1000 gram`).
   - **Area Satuan Tambahan / Custom & Parent Unit (Di bawah kotak Wajib)**:
     - Menampilkan baris intermediate/custom (mis. `Pack | 5 kg` atau `Renceng | 10 pcs`) dan baris **Parent Unit** (`Bal | 25 kg` atau `Dus | 10 Renceng`) yang masing-masing dilengkapi tombol hapus (`Trash2`) bila tidak ingin dijual di Kasir.
     - Tombol **`+ Tambah Satuan`** untuk menyisipkan satuan custom baru dengan memilih kuantitas & satuan referensi di atasnya (mis. `5` × `1 kg` atau `10` × `Pcs`).
   - **Kolom Barcode Kondisional**:
     - Jika `Varian = Tidak`, setiap baris di Section 3 menampilkan kolom `Barcode (Opsional)` + tombol auto-generate EAN-13.
     - Jika `Varian = Ya`, kolom Barcode di Section 3 disembunyikan karena barcode diatur per varian di Section 4.

4. **Section 4: Pengaturan Varian (Hanya tampil jika `Varian = Ya`)**
   - Input cepat tambah nama varian (mis. `Vanila`, `Coklat`) atau tombol **`+ Tambah Baris Varian`**.
   - Setiap baris berisi:
     - `Nama Varian` (mis. `Vanila`)
     - `Satuan` (dropdown dari daftar satuan yang ada di Section 3, mis. `Pcs`, `Renceng`)
     - `Barcode` (input scan / ketik manual + tombol auto-generate EAN-13, boleh kosong jika satuan tersebut tidak punya barcode)
     - `Harga Jual` (otomatis menampilkan placeholder/nilai default dari Harga Jual satuan tersebut di Section 3; jika diisi berbeda akan meng-override harga khusus untuk varian itu).

5. **Panel Lipat Opsional: Saldo Awal Gudang (Migrasi Bisnis Berjalan)**
   - Toggle *"Sudah ada stok fisik di gudang saat ini?"* (default `OFF`).
   - Jika `ON`, menampilkan input stok multi-satuan untuk `Cabang 1`, `Cabang 2`, dan `Cabang 3` (mis. berapa `Bal`, berapa `Kg`) yang saat disimpan otomatis membuat mutasi `saldo_awal`.

6. **Tabel Daftar Barang & Modal Detail Barang**:
   - Menampilkan badge kuning **`Modal Belum Diatur`** pada barang dengan `costStatus === 'pending'`.
   - Menampilkan badge jumlah varian (mis. `2 Varian`) jika `hasVariants === true`.
   - Di Modal Detail, menampilkan tabel tangga satuan (lengkap dengan HPP presisi desimal & status apakah satuan tersebut dijual di Kasir atau hanya konversi/kulakan) serta tabel daftar Varian & Barcode-nya.

---

### Layer 6: Pembaruan Manajemen Stok (`src/components/admin/StockManagementTab.tsx`)

#### [MODIFY] `src/components/admin/StockManagementTab.tsx`
1. **Sub-tab 2 — Penerimaan Barang (`receive`)**:
   - **Pilihan Satuan Terima**: Menyertakan `parentUnitConfig` (mis. `Bal (25 kg)` atau `Dus (100 pcs)`) sebagai pilihan default meskipun satuan parent tersebut tidak ikut dijual di Kasir, diikuti seluruh satuan lain dari Section 3.
   - **Preview Moving Average & Penyelesaian Pending HPP**:
     - Jika barang sebelumnya berstatus `Modal Belum Diatur`, kotak preview menampilkan banner hijau: *"Penerimaan pertama ini akan otomatis menetapkan HPP seluruh satuan dan mengaktifkan fitur Nego/Diskon di Kasir."*
     - Menampilkan perbandingan HPP Lama vs Harga Beli Baru vs HPP Moving Average Baru per satuan dasar dan per satuan terima.
   - **Deteksi Fluktuasi Modal & Shortcut Update Harga Jual**:
     - Jika HPP Moving Average baru menyebabkan ada satuan jual yang **rugi (`Harga Jual < HPP Baru`)** atau **margin menipis (`< 5%`)**, tampilkan kotak peringatan kuning/merah langsung di bawah preview beserta tombol **"Sesuaikan Harga Jual Sekarang"**.
     - Saat diklik (atau setelah simpan penerimaan), admin bisa langsung mengedit Harga Jual satuan-satuan produk tersebut di tempat.
2. **Sub-tab 3 — Stok Opname & Saldo Awal (`opname`)**:
   - Menambahkan switcher mode di bagian atas tabel: **`Mode Saldo Awal Migrasi`** (mencatat mutasi `'saldo_awal'`) vs **`Mode Opname Fisik Rutin`** (mencatat mutasi `'opname'`).
   - Mendukung **Input Multi-Satuan per Baris Produk** (misal user bisa mengisi `2 Bal` + `7,5 Kg` atau `3 Dus` + `2 Renceng` + `5 Pcs`, yang otomatis dikonversi sistem menjadi total satuan dasar) sehingga staf gudang tidak perlu menghitung manual ke gram atau pcs saat migrasi bisnis berjalan.
3. **Sub-tab 1 — Kartu Stok (`overview`)**:
   - Menambahkan badge warna khusus untuk tipe mutasi baru `SALDO AWAL`.

---

### Layer 7: Integrasi Layar Kasir / POS (`src/components/pos/`)

#### [MODIFY] `src/components/pos/CatalogPanel.tsx`
- Pencarian teks & scan barcode mencocokkan nama produk, nama varian (`product.variants`), barcode varian, dan barcode satuan (`product.units`).
- Menampilkan indikator badge kecil di kartu produk apabila produk memiliki varian (mis. `2 Varian`) atau berstatus `Modal Belum Diatur`.
- Ketika barcode di-scan:
  - Jika cocok dengan baris varian di Section 4, panggil `onBarcodeUnitScan(product, unit, variant)` agar langsung masuk keranjang dengan nama varian & harga varian tersebut.

#### [MODIFY] `src/components/pos/UnitPriceModal.tsx`
- **Pemilih Varian**: Jika `product.hasVariants && product.variants.length > 0`, tampilkan barisan tombol **"Pilih Varian"** (mis. `Vanila`, `Coklat`) di bagian paling atas modal.
- **Filter Satuan Jual Aktif**: Hanya menampilkan satuan dari Section 3 yang memiliki Harga Jual (`unit.price > 0` atau varian pada satuan tersebut memiliki `price > 0`).
- **Kombinasi Satuan Berat/Curah (`isBulk`)**:
  - Menampilkan tombol-tombol satuan jual yang telah diatur harganya di Section 3 (mis. `1/4 kg`, `1/2 kg`, `1 kg`, `Pack 5 kg`) **sekaligus** mempertahankan tab *Input Berat Bebas* dan *Per Nominal (Rp)* yang mengacu pada harga per kg/gram.
- **Kunci Harga Nego untuk `Modal Belum Diatur`**:
  - Jika `product.costStatus === 'pending'`, kolom input *SEADANYA (Harga Kesepakatan)* dinonaktifkan (*disabled*) dengan pesan informasi bahwa harga nego dikunci sampai Admin mengatur Harga Modal barang tersebut.

#### [MODIFY] `src/components/pos/PosWorkspace.tsx` & `src/components/pos/CartPanel.tsx`
- `handleBarcodeUnitScan` dan `handleAddItemToCart` membedakan item keranjang berdasarkan kombinasi `productId + unitId + (variantName ?? '')`, sehingga *Susu Sachet - Vanila (Pcs)* dan *Susu Sachet - Coklat (Pcs)* tampil sebagai baris terpisah di keranjang & struk, namun **validasi stok cabang (`alreadyInCartBase`) tetap menjumlahkan seluruh varian ke stok produk induk (`product.stockByBranch`)**.
- Dropdown ganti satuan langsung di keranjang (`CartPanel.tsx`) hanya menampilkan satuan yang memiliki `price > 0` dan otomatis menyesuaikan harga jual dengan varian item tersebut.

#### [MODIFY] `src/components/pos/PosDeviceSettingsModal.tsx`
- Memperbarui fitur *Tes Scan Barcode* agar menampilkan juga nama varian ketika barcode yang diuji adalah barcode milik salah satu varian dari Section 4.

---

## 4. Rencana Verifikasi & Pengujian (Verification Plan)

### A. Verifikasi Otomatis (Build & Type-Checking)
Menjalankan pemeriksaan TypeScript dan build produksi Vite untuk memastikan tidak ada error tipe atau regresi lintas komponen:
```bash
npm.cmd run lint
npm.cmd run build
```

### B. Skenario Verifikasi Manual (End-to-End Use Cases)
1. **Skenario 1 — Barang Non-Varian dengan Satuan `< 1` (Lada Putih 1 Bal = 25 kg)**:
   - Buka *Admin → Manajemen Barang & Harga → Tambah Barang*.
   - Isi Section 1 (*Lada Putih*, *Bumbu*, *Supplier*), lalu di Section 2 pilih preset/isi `1 Bal = 25 kg`, Harga Modal `3.875.000`, Child Unit `0.1 gram`, Varian `Tidak`, klik **Submit**.
   - Pastikan Section 3 otomatis menampilkan kotak **WAJIB** berisi `Gram | 0.1 | Rp 15,50`, `Gram | 1 | Rp 155`, `1/4 kg | 250 gram | Rp 38.750`, `1/2 kg | 500 gram | Rp 77.500`, `1 kg | 1000 gram | Rp 155.000`, ditambah baris `Bal | 25 kg | Rp 3.875.000` di bawahnya.
   - Tambahkan satuan custom `Pack | 5 kg`, pastikan modalnya otomatis terhitung `Rp 775.000`.
   - Kosongkan Harga Jual pada `0.1 gram` dan `1 gram`, isi Harga Jual pada `1/4 kg`, `1/2 kg`, `1 kg`, dan `Pack`, lalu simpan. Pastikan di Kasir hanya satuan yang memiliki Harga Jual yang muncul sebagai tombol, ditambah mode timbangan curah.
2. **Skenario 2 — Barang dengan Varian (Susu Sachet 2 Dus = Rp 200.000)**:
   - Tambah barang *Susu Sachet*, di Section 2 isi `2 Dus` (isi `100 pcs/dus`), Harga Modal `200.000`, Child Unit `1 pcs`, Varian `Ya`, klik **Submit**.
   - Pastikan Section 3 menampilkan `Pcs | 1 | Rp 1.000` dan `Renceng | 10 pcs | Rp 10.000` (serta `Dus | 10 Renceng | Rp 100.000` yang opsional). Isi Harga Jual di Section 3.
   - Di Section 4, tambahkan varian `Vanila` (`Pcs` barcode `00112345`, `Renceng`) dan `Coklat` (`Pcs` barcode `00112346`, `Renceng`). Pastikan Harga Jual Section 4 otomatis mewarisi Section 3 dan bisa di-override.
   - Uji di Kasir: scan barcode `00112345` → langsung masuk *Susu Sachet - Vanila (Pcs)*; klik kartu produk → pilih varian `Coklat` & satuan `Renceng` → masuk keranjang dan memotong stok gabungan produk induk.
3. **Skenario 3 — Barang Baru Tanpa Harga Modal (`Modal Belum Diatur`) & Update Otomatis Saat Terima Barang**:
   - Tambah barang baru dengan kolom Harga Modal dikosongkan. Pastikan tersimpan dengan badge **`Modal Belum Diatur`**.
   - Buka Kasir: pastikan barang bisa dijual dengan harga patokan, tetapi input *Harga Nego* dan *Diskon* terkunci.
   - Buka *Manajemen Stok → Penerimaan Barang*: terima barang tersebut dengan harga beli baru. Pastikan status **`Modal Belum Diatur`** hilang, seluruh HPP satuan terisi otomatis, dan fitur Nego/Diskon di Kasir terbuka.
4. **Skenario 4 — Migrasi Stok Awal Gudang & Fluktuasi Harga Modal**:
   - Uji input stok awal multi-satuan baik melalui toggle *"Sudah ada stok di gudang?"* di form Barang maupun melalui mode **Saldo Awal Migrasi** di *Stok Opname*. Pastikan Kartu Stok mencatat badge `SALDO AWAL`.
   - Uji *Penerimaan Barang* dengan harga beli yang melonjak di atas Harga Jual lama: pastikan muncul peringatan margin tipis/rugi beserta tombol cepat **Update Harga Jual**.
