# Rencana Implementasi: Redesign Manajemen Barang & Harga, Manajemen Stok, dan Integrasi POS

> [!NOTE]
> Dokumen ini sudah diselaraskan penuh dengan struktur folder hasil refactor (`src/pages/`, `src/components/`, `src/components/modal/`) serta konvensi proyek di `AGENTS.md` (impor langsung memakai alias `@/src/...`, tanpa barrel `index.ts`, palet warm-stone & forest-sage, serta larangan menampilkan HPP di seluruh UI POS).

## 1. Deskripsi Tujuan (Goal Description)

Merombak alur **Manajemen Barang & Harga** (`MasterProductsPage.tsx` & komponen terkait), **Manajemen Stok** (`StockManagementPage.tsx` & komponen terkait), serta kompatibilitas **Kasir / POS** (`PosPage.tsx` & komponen terkait) pada prototype **PODOMORO TK** agar mendukung alur operasional warung grosir nyata:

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
> Baris satuan di Section 3 yang kolom **Harga Jual**-nya dikosongkan (`price: 0`) tetap tersimpan di dalam `product.units` untuk referensi konversi stok, Kartu Stok, dan pilihan satuan di *Penerimaan Barang*, tetapi **disembunyikan dari tombol pilih satuan di Kasir (`UnitPriceModal.tsx` & dropdown satuan `CartItemRow.tsx`)**. Minimal **1 satuan** wajib memiliki `Harga Jual > 0` saat menyimpan produk.

> [!TIP]
> **Penyederhanaan Form Sesuai Keputusan Diskusi**
> - Field `brand` (Merek) dijadikan opsional (`brand?: string`) di `Product` dan dihapus dari form Section 1.
> - Fitur `bundles` (Paket Grosir lama) dipensiunkan dari UI karena perannya sudah digantikan secara lebih fleksibel oleh **Custom Child Unit** di Section 3 (seperti `Pack | 5 kg` atau `Renceng | 10 pcs`).

---

## 3. Rincian Perubahan Kode per Komponen (Proposed Changes)

### Layer 1: Tipe Data & Struktur Model

#### [MODIFY] `src/types/pos.ts`
Memperbarui interface `ProductUnit`, `Product`, `CartItem`, dan `StockMovementType`, serta menambahkan tipe untuk **Konfigurasi Parent Unit**, **Varian**, dan **Preset Kemasan**:

```typescript
export type UnitFamily = 'weight' | 'volume' | 'count';
export type ProductCostStatus = 'set' | 'pending';

export interface PackagingPreset {
  id: string;
  label: string;
  parentUnitName: string;
  containedQtyPerParent: number;
  containedUnitLabel: string;
  smallestChildValue: number;
  smallestChildUnit: string;
  unitFamily: UnitFamily;
  intermediateUnit?: {
    name: string;
    qtyPerChild: number;
  };
}

export interface ParentPurchaseUnitConfig {
  parentUnitName: string;        // mis. 'Bal', 'Dus', 'Karung'
  referenceParentQty: number;    // default 1 (mis. 2 jika input '2 Dus = Rp 200.000')
  containedQtyPerParent: number; // mis. 25 (untuk 25 kg) atau 100 (untuk 100 pcs)
  containedUnitLabel: string;    // mis. 'kg', 'gram', 'pcs', 'liter'
  conversionToBase: number;      // total konversi 1 Parent Unit ke base unit (mis. 25000 gram atau 100 pcs)
  totalReferenceCost: number;    // harga modal yang diinput di Section 2 (0 jika belum diatur)
  smallestChildValue: number;    // mis. 0.1 (untuk 0.1 gram) atau 1 (untuk 1 pcs)
  smallestChildUnit: string;     // mis. 'gram', 'pcs', 'ml'
  unitFamily: UnitFamily;
}

export interface ProductUnit {
  id: string;
  label: string;                 // mis. 'GRAM (0.1)', '1/4 KG', 'PACK (5 KG)', 'RENCENG (10 PCS)'
  shortLabel: string;            // mis. '0.1g', 'g', '1/4kg', 'pack', 'pcs', 'renceng'
  baseReferenceLabel?: string;   // tampilan kolom "Dasar Satuan", mis. '0.1', '1', '250 gram', '10 pcs'
  conversion: number;            // mendukung desimal (mis. 0.1 untuk 0.1 gram, 1 untuk 1 gram, 250 untuk 1/4 kg)
  barcode: string;               // opsional (kosong jika produk bervarian atau curah tanpa barcode)
  price: number;                 // 0 jika dikosongkan (tidak ditampilkan sebagai tombol jual di Kasir)
  costPrice: number;             // mendukung desimal (mis. 15.50), 0 jika costStatus === 'pending'
  isMandatoryTemplate?: boolean; // true jika bagian dari kotak WAJIB di Section 3
  isParentUnitRow?: boolean;     // true jika baris representasi Parent Unit
}

export interface ProductVariantRow {
  id: string;
  variantName: string;           // mis. 'Vanila', 'Coklat'
  unitId: string;                // merujuk ke ProductUnit.id di Section 3 (mis. 'pcs', 'renceng')
  unitLabel: string;             // mis. 'Pcs', 'Renceng'
  barcode: string;               // barcode spesifik kombinasi Varian x Satuan
  price: number;                 // harga jual efektif (hasil warisan Section 3 atau override manual)
  isPriceOverridden?: boolean;   // penanda apakah harga di-override dari harga Section 3
}

export interface Product {
  id: string;
  barcode: string;
  imageUrl?: string;
  name: string;
  brand?: string;                // dijadikan opsional, dihapus dari form Section 1
  category: ProductCategory;
  supplierId: string;
  isBulk: boolean;               // otomatis true jika unitFamily === 'weight' atau 'volume' dengan pecahan
  hasVariants?: boolean;
  costStatus?: ProductCostStatus;// 'set' | 'pending' (Modal Belum Diatur)
  parentUnitConfig?: ParentPurchaseUnitConfig;
  stockByBranch: Record<BranchId, number>; // disimpan dalam satuan dasar standar (gram / ml / pcs)
  minStockBase: number;
  units: ProductUnit[];
  variants?: ProductVariantRow[];
  bundles?: ProductBundle[];     // dipertahankan opsional hanya untuk backward-compatibility tipe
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

### Layer 2: Mesin Kalkulasi, Generator Template & Helper

#### [MODIFY] `src/utils/posHelpers.ts`
1. **Formatting Rupiah Presisi Desimal (`formatCostRupiah` & `roundCostPrecision`)**:
   - `formatRupiah(amount)` tetap membulatkan ke Rupiah terdekat untuk harga jual & total belanja di Kasir.
   - Tambahkan `formatCostRupiah(amount: number): string` untuk menampilkan HPP modal yang memiliki nilai desimal (misal `15.5` ditampilkan sebagai `Rp 15,50`, sedangkan `155` tetap `Rp 155`).
   - Tambahkan `roundCostPrecision(value: number, decimals = 4): number` untuk menjaga kestabilan floating-point tanpa pembulatan dini ke bilangan bulat.
2. **Deteksi Keluarga Satuan & Generator Template Section 3 (`generateSection3Units`)**:
   - Fungsi murni yang menerima konfigurasi Section 2 (`parentUnitName`, `referenceParentQty`, `containedQtyPerParent`, `containedUnitLabel`, `totalReferenceCost`, `smallestChildValue`, `smallestChildUnit`, `intermediateUnit?`).
   - Menghitung `baseCostPerStandardUnit` (mis. per `1 gram` = `Rp 155`, atau per `1 pcs` = `Rp 1.000`).
   - Menghasilkan daftar baris **Wajib** dan **Opsional**:
     - **Keluarga Berat (`gram` / `kg`)**:
       1. Jika `smallestChildValue < 1` (mis. `0.1 gram`):
          - Baris 1 (Wajib, Terkunci): `Gram` | Dasar: `0.1` | `conversion: 0.1` | Modal: `Rp 15,50`
          - Baris 2 (Wajib, Terkunci): `Gram` | Dasar: `1` | `conversion: 1` | Modal: `Rp 155`
       2. Jika `smallestChildValue >= 1` (`1 gram`):
          - Baris 1 (Wajib, Terkunci): `Gram` | Dasar: `1` | `conversion: 1` | Modal: `Rp 155`
       3. Template Turunan Berat (Wajib, bila `1 Parent Unit >= 1 kg`):
          - `1/4 kg` | Dasar: `250 gram` | `conversion: 250` | Modal: `250 × baseCost`
          - `1/2 kg` | Dasar: `500 gram` | `conversion: 500` | Modal: `500 × baseCost`
          - `1 kg` | Dasar: `1000 gram` | `conversion: 1000` | Modal: `1000 × baseCost`
       4. Baris Parent Unit (Opsional, di bawah kotak Wajib):
          - `[ParentUnitName]` (mis. `Bal`) | Dasar: `25 kg` | `conversion: 25000` | Modal: `Rp 3.875.000`.
     - **Keluarga Volume (`ml` / `liter`)**:
       - `smallestChild` → `1 ml` bila `< 1` → `250 ml` → `500 ml` → `1 Liter (1000 ml)` → `Parent Unit`.
     - **Keluarga Satuan Hitung (`pcs`, `bks`, `pouch`, `botol`, `sachet`)**:
       - Baris 1 (Wajib, Terkunci): `[ChildUnit]` (mis. `Pcs`) | Dasar: `1` | `conversion: 1` | Modal: `baseCost`.
       - Jika preset memiliki satuan tengah (mis. `Renceng = 10 pcs` atau `Slop = 10 bks`), otomatis tampilkan baris tengah tersebut.
       - Baris Parent Unit (Opsional): `[ParentUnitName]` (mis. `Dus`) | Dasar: mengikuti baris di atasnya (mis. `10 Renceng` atau `100 Pcs`) | Modal: `costPerParent`.
3. **Helper Satuan Jual Aktif & Stok Multi-Satuan**:
   - Tambahkan `getSellableUnits(product: Product): ProductUnit[]` (mengembalikan `units` dengan `price > 0` atau yang memiliki varian dengan `price > 0`) dan `getPrimaryDisplayUnit(product: Product): ProductUnit` (untuk tampilan harga utama di kartu/tabel).
   - Perbarui `formatStockBaseWithUnits` & `decomposeStockToUnits` agar aman terhadap satuan dengan `conversion < 1` (seperti `0.1 gram`) dan mendukung satuan parent dari `parentUnitConfig` meskipun baris Parent dihapus dari Section 3.
4. **Pencarian Barcode Terpadu (`findProductAndUnitByBarcode`)**:
   - Diperbarui agar mengembalikan `{ product: Product; unit: ProductUnit; variant?: ProductVariantRow }`:
     - **Prioritas 1**: Cek kecocokan barcode di `product.variants`.
     - **Prioritas 2**: Cek kecocokan barcode di `product.units`.
     - **Prioritas 3**: Fallback ke `product.barcode` (memilih satuan jual aktif pertama).
5. **Proteksi `Modal Belum Diatur` pada Nego & Diskon**:
   - Pada `evaluateNegotiatedPrice`: terima parameter opsional `isPendingCost?: boolean`; jika `true`, kembalikan `'blocked'` dengan pesan `"Harga Nego dikunci karena Harga Modal barang belum diatur Admin."`
   - Pada `evaluateCartDiscountGuard`: jika ada item di keranjang dengan `isPendingCost === true`, blokir diskon dengan alasan `"Diskon dikunci karena ada barang yang Harga Modalnya belum diatur."`
   - Pada `calculateMovingAverageCost`: dukung presisi desimal (tidak memaksa `Math.round()` saat dipanggil untuk barang pecahan/desimal).

---

### Layer 3: Preset Kemasan & Data Awal

#### [MODIFY] `src/data/posData.ts`
1. Menambahkan konstanta `PACKAGING_PRESETS: PackagingPreset[]` untuk tombol pilihan cepat di Section 2:
   - `Bal 25 kg (Curah/Rempah)` → Parent: `Bal`, Isi: `25 kg`, Child: `0.1 gram`, Family: `weight`
   - `Karung 50 kg (Beras/Gula)` → Parent: `Karung`, Isi: `50 kg`, Child: `1 gram`, Family: `weight`
   - `Bal 5 kg (Bawang/Kerupuk)` → Parent: `Bal`, Isi: `5 kg`, Child: `1 gram`, Family: `weight`
   - `Dus 10 Renceng (100 Pcs)` → Parent: `Dus`, Isi: `100 pcs` (`Renceng = 10 pcs`), Child: `1 pcs`, Family: `count`
   - `Dus 12 Renceng (120 Pcs)` → Parent: `Dus`, Isi: `120 pcs` (`Renceng = 10 pcs`), Child: `1 pcs`, Family: `count`
   - `Dus 40 Pcs (Mie Instan)` → Parent: `Dus`, Isi: `40 pcs` (`Pak = 5 pcs`), Child: `1 pcs`, Family: `count`
   - `Dus 6 Pouch (Minyak 2L)` → Parent: `Dus`, Isi: `6 pouch`, Child: `1 pouch`, Family: `count`
   - `Bal 20 Slop (200 Bks Rokok)` → Parent: `Bal`, Isi: `200 bks` (`Slop = 10 bks`), Child: `1 bks`, Family: `count`
2. Memperbarui `OPNAME_REASONS` dengan menambahkan `'Saldo Awal Migrasi Gudang'`.
3. Memperbarui `INITIAL_PRODUCTS` agar mencakup 4 kasus kanonik (tanpa `bundles`):
   - **Kasus 1 (Non-Varian + Pecahan `< 1`)**: *Lada Putih Curah* (`1 Bal = 25 kg`, Modal `Rp 3.875.000`, `0,1 gram` = `Rp 15,50`, `1 gram` = `Rp 155`, `1/4 kg`, `1/2 kg`, `1 kg`, `Pack 5 kg`).
   - **Kasus 2 (Bervarian)**: *Susu Sachet Kental Manis* (`2 Dus @ 100 pcs = Rp 200.000`, `Pcs = Rp 1.000`, `Renceng 10 pcs = Rp 10.000`, Varian `Vanila` & `Coklat` dengan barcode masing-masing).
   - **Kasus 3 (Modal Belum Diatur)**: *Kerupuk Udang Mentah* (`costStatus: 'pending'`, HPP `0`, harga jual sudah terisi).
   - Produk eksisting (*Indomie Goreng*, *Minyak Goreng Sania 2L*, *Gula Pasir Curah*, *Beras Ramos*, *Rokok Djarum 76*, *2000 Bawang Goreng*) disesuaikan ke struktur `parentUnitConfig` & `costStatus: 'set'`.

---

### Layer 4: State & Business Logic Terpusat

#### [MODIFY] `src/context/StoreContext.tsx`
1. **`addProduct` & `updateProduct`**:
   - Jika saat tambah barang baru user mengaktifkan toggle *"Sudah ada stok fisik di gudang?"* dan mengisi stok awal > 0 untuk `C1`/`C2`/`C3`, otomatis mencatat riwayat `StockMovement` bertipe `'saldo_awal'`.
   - Menetapkan `costStatus: 'pending'` jika harga modal di Section 2 dikosongkan (`0`), atau `'set'` jika `> 0`.
2. **`receiveGoods` (Fluktuasi HPP & Penyelesaian Pending HPP)**:
   - Mendukung penerimaan memakai satuan dari `product.units` **maupun** `product.parentUnitConfig` (sekalipun baris Parent Unit dihapus dari Section 3).
   - Jika `product.costStatus === 'pending'` atau `totalCurrentBaseAllBranches <= 0`, maka `nextBaseCost = incomingUnitCostBase` (100% harga beli baru) dan status berubah ke `costStatus: 'set'`.
   - Jika stok lama `> 0` dan `costStatus === 'set'`, hitung menggunakan Moving Average Cost dengan presisi desimal, lalu perbarui `costPrice` seluruh `product.units` dan `parentUnitConfig.totalReferenceCost`.
   - Mengembalikan hasil evaluasi margin (`{ nextBaseCost, activatedPendingCost, marginWarnings }`) agar UI *Penerimaan Barang* bisa langsung menawarkan tombol cepat **Update Harga Jual**.
3. **`updateProductUnitPrices` (Action Baru di Context)**:
   - Memperbarui harga jual pada `units` (dan `variants` yang tidak di-override) secara langsung dari layar *Penerimaan Barang* saat modal kulakan naik.
4. **`submitStockOpname`**:
   - Tambahkan parameter opsional `movementType: 'opname' | 'saldo_awal' = 'opname'` agar pencatatan migrasi gudang masuk sebagai `SALDO AWAL` di Kartu Stok.

---

### Layer 5: Redesign Manajemen Barang & Harga (`store-management/products`)

#### [MODIFY] `src/components/store-management/products/productFormHelpers.ts`
- Merombak helper draft form dari model "Tangga Tarik ke Atas" menjadi model **4 Section Top-Down**:
  - Tipe draft `Section2ConfigDraft`, `ChildUnitRowDraft`, `VariantRowDraft`, dan `BranchMultiUnitStock`.
  - Fungsi pembantu kalkulasi berantai (*Dasar Satuan mengikuti baris di atasnya*), konversi ke `ProductUnit[]` & `ProductVariantRow[]`, serta hidrasi state saat mode **Edit Barang**.

#### [MODIFY] `src/components/store-management/products/ProductUnitTierEditor.tsx`
- Dirombak menjadi editor **Section 2 (Pengaturan Satuan & Modal)** + **Section 3 (Pengaturan Child Unit)**:
  - **Section 2**: Chip *Preset Kemasan Cepat*, *Qty Acuan* + *Parent Unit* + *Isi per Parent Unit*, *Harga Modal (opsional)* + pemilih referensi satuan modal (*per Parent Unit / per Satuan Dasar*), *Nilai & Satuan Child Terkecil*, pilihan `Apakah ada varian? (Ya/Tidak)`, dan tombol **Submit / Hitung Turunan**.
  - **Section 3**:
    - **Kotak `WAJIB` (Berbingkai)**: Baris 1 terkunci (merujuk Child Unit Section 2, hanya Harga Jual & Barcode opsional yang fillable); bila `< 1`, baris 2 otomatis berisi `1` dengan unit sama; diikuti baris template keluarga satuan (*Berat/Volume/Hitung*).
    - **Area Opsional / Custom & Parent Unit**: Baris satuan tengah/custom (mis. `Pack | 5 kg`, `Renceng | 10 pcs`) dan baris **Parent Unit** otomatis di bawah (bisa dihapus bila tidak dijual utuh) + tombol **`+ Tambah Satuan`**.
    - Kolom `Barcode (Opsional)` + tombol generate EAN-13 tampil di Section 3 **hanya saat `Varian = Tidak`**.

#### [NEW] `src/components/store-management/products/ProductVariantEditor.tsx`
- Komponen modular baru khusus **Section 4 (Pengaturan Varian)** — hanya dirender ketika `Varian = Ya`:
  - Input cepat tambah varian baru atau tombol **`+ Tambah Baris Varian`**.
  - Kolom per baris: `Nama Varian`, `Satuan` (dropdown dari daftar satuan Section 3), `Barcode` (input scan/manual + tombol generate EAN-13), dan `Harga Jual` (otomatis mewarisi harga jual Section 3 sebagai default, dapat di-override per baris).

#### [MODIFY] `src/components/modal/store-management/ProductFormModal.tsx`
- Menyusun keseluruhan modal Tambah/Edit Barang menjadi 4 section terstruktur:
  - **Section 1**: Foto Produk, Nama Barang, Kategori (+ tambah cepat), Supplier Utama *(hapus input Merek)*.
  - **Section 2 & 3**: Menggunakan `ProductUnitTierEditor`.
  - **Section 4**: Menggunakan `ProductVariantEditor` (saat `Varian = Ya`).
  - **Panel Lipat Opsional**: Toggle *"Sudah ada stok fisik di gudang saat ini?"* (default OFF → jika ON menampilkan input stok awal multi-satuan untuk `C1`, `C2`, `C3` bertipe `saldo_awal`).
  - **Validasi Simpan**: Minimal 1 satuan wajib memiliki `Harga Jual > 0`; Harga Modal boleh `0` (`costStatus: 'pending'`); bila Harga Modal > 0, validasi `Harga Jual >= Harga Modal` pada setiap satuan yang diisi harga jualnya; validasi keunikan barcode non-kosong.

#### [MODIFY] `src/pages/store-management/MasterProductsPage.tsx`, `src/components/store-management/products/ProductTable.tsx`, & `src/components/modal/store-management/ProductDetailModal.tsx`
- **`MasterProductsPage.tsx`**: Pencarian ikut mencocokkan nama varian & barcode varian (`prod.variants`), dan aman bila `prod.brand` kosong.
- **`ProductTable.tsx`**: Menampilkan badge kuning **`Modal Belum Diatur`** (`costStatus === 'pending'`), badge jumlah varian (mis. `2 Varian`), serta harga jual utama dari `getPrimaryDisplayUnit(prod)`.
- **`ProductDetailModal.tsx`**: Menampilkan tabel tangga satuan lengkap dengan `formatCostRupiah` (presisi desimal), indikator status satuan (*Aktif di Kasir* vs *Konversi/Kulakan saja*), info `Parent Unit` kulakan, serta tabel rincian **Varian & Barcode** bila produk bervarian.

---

### Layer 6: Pembaruan Manajemen Stok (`store-management/stock`)

#### [MODIFY] `src/pages/store-management/StockManagementPage.tsx`
- Pencarian barang aman terhadap `brand` opsional dan mencocokkan varian/barcode varian.
- Membangun daftar **Satuan Terima** yang otomatis menyertakan `parentUnitConfig` sebagai opsi default teratas (meski baris Parent dihapus dari Section 3) + seluruh satuan di `product.units`.
- Menghubungkan hasil `marginWarnings` dari `receiveGoods` ke state modal/panel cepat **"Sesuaikan Harga Jual Sekarang"** (memanggil `updateProductUnitPrices`).
- Menambahkan state `opnameMode: 'opname' | 'saldo_awal'` dan input multi-satuan per produk (`Record<productId, Record<unitId, string>>`) yang diteruskan ke `StockOpnameSection`.

#### [MODIFY] `src/components/store-management/stock/StockReceiveForm.tsx`
- Menampilkan banner hijau khusus bila barang berstatus **`Modal Belum Diatur`** (*"Penerimaan ini akan otomatis menetapkan HPP seluruh satuan dan membuka fitur Nego/Diskon di Kasir"*).
- Menampilkan preview HPP dengan `formatCostRupiah` (presisi desimal).
- Menampilkan **kotak peringatan Margin Menipis / Rugi** secara live (sebelum posting) dan panel cepat **"Update Harga Jual"** (setelah posting bila ada satuan yang harganya tergerus/lebih rendah dari HPP baru).

#### [MODIFY] `src/components/store-management/stock/StockOpnameSection.tsx`
- Menambahkan toggle mode di header: **`Opname Fisik Rutin`** vs **`Saldo Awal Migrasi`**.
- Mengganti input angka tunggal menjadi **input multi-satuan** (mis. `Bal` + `Kg` atau `Dus` + `Renceng` + `Pcs`) dengan preview total konversi real-time dan selisih otomatis.

#### [MODIFY] `src/components/store-management/stock/StockMovementHistoryCard.tsx`
- Menambahkan badge warna khusus untuk tipe mutasi `saldo_awal` (`SALDO AWAL`).

---

### Layer 7: Integrasi Layar Kasir / POS (`pages/pos` & `components/pos` & `components/modal/pos`)

> [!CAUTION]
> **Aturan Keras Kerahasiaan HPP**: Seluruh perubahan di layer POS ini **tidak boleh pernah** menampilkan angka `costPrice` atau `internalUnitCost` ke layar Kasir.

#### [MODIFY] `src/pages/pos/PosPage.tsx`
- Memperbarui `handleBarcodeUnitScan(product, unit, variant?)` agar menerima parameter `variant` opsional dari hasil scan barcode Section 4.
- Membedakan penggabungan baris keranjang (`handleAddItemToCart`) berdasarkan `productId + unitId + (variantName ?? '')`, sementara pengecekan stok cabang (`alreadyInCartBase`, `handleUpdateQty`, `handleChangeUnit`) tetap menjumlahkan seluruh item dengan `productId` yang sama ke stok produk induk (`product.stockByBranch[activeBranchId]`).
- Mengisi `isPendingCost: product.costStatus === 'pending'` pada `CartItem`.

#### [MODIFY] `src/components/pos/CatalogPanel.tsx` & `src/components/pos/CatalogProductCard.tsx`
- **`CatalogPanel.tsx`**: Pencarian teks & submit scan barcode memakai `findProductAndUnitByBarcode` yang mengenali barcode varian Section 4 dan barcode satuan Section 3.
- **`CatalogProductCard.tsx`**: Menampilkan harga dari `getPrimaryDisplayUnit(product)`, badge jumlah varian (`2 Varian`), dan penanda kecil bila barang `Modal Belum Diatur` *(tanpa menampilkan angka HPP)*; menghapus badge `Paket` lama.

#### [MODIFY] `src/components/modal/pos/UnitPriceModal.tsx`
- **Pemilih Varian**: Jika `product.hasVariants && product.variants.length > 0`, tampilkan barisan tombol **"Pilih Varian"** (`Vanila`, `Coklat`, dst.) di bagian atas modal; harga satuan di bawahnya otomatis menyesuaikan varian terpilih.
- **Filter Satuan Aktif**: Hanya menampilkan satuan yang memiliki harga jual efektif `> 0` (`getSellableUnits`).
- **Produk Berat/Curah (`isBulk`)**: Menampilkan tombol satuan jadi dari Section 3 (`1/4 kg`, `1/2 kg`, `1 kg`, `Pack 5 kg`, dll.) **sekaligus** mempertahankan tab *Input Berat Bebas* & *Per Nominal (Rp)*.
- **Proteksi `Modal Belum Diatur`**: Bila `product.costStatus === 'pending'`, nonaktifkan kolom *SEADANYA (Harga Kesepakatan)* dengan keterangan *"Harga Nego dikunci karena Harga Modal belum diatur Admin."*
- Menghapus blok UI *Paket Grosir (`bundles`)* lama.

#### [MODIFY] `src/components/pos/CartPanel.tsx` & `src/components/pos/CartItemRow.tsx`
- Menampilkan nama varian secara jelas pada item keranjang (mis. `Susu Sachet - Vanila`).
- Dropdown ganti satuan di `CartItemRow.tsx` hanya menampilkan satuan jual aktif (`price > 0`) dan menjaga harga sesuai varian item.

#### [MODIFY] `src/components/modal/pos/PosDeviceSettingsModal.tsx` & `src/components/modal/pos/DiscountModal.tsx`
- **`PosDeviceSettingsModal.tsx`**: Hasil *Tes Scan Barcode* menampilkan nama varian jika barcode yang di-scan milik varian Section 4.
- **`DiscountModal.tsx`**: Otomatis menampilkan pesan blokir dari `evaluateCartDiscountGuard` apabila di dalam keranjang terdapat item berstatus `Modal Belum Diatur`.

---

## 4. Rencana Verifikasi & Pengujian (Verification Plan)

### A. Verifikasi Otomatis (Type-Check & Build)
Menjalankan pemeriksaan TypeScript dan build produksi Vite:
```bash
npm.cmd run lint
npm.cmd run build
```

### B. Skenario Verifikasi Manual (End-to-End Use Cases)
1. **Skenario 1 — Barang Non-Varian dengan Satuan `< 1` (Lada Putih 1 Bal = 25 kg)**:
   - Buka *Pengelolaan & Laporan → Manajemen Barang & Harga → Tambah Barang*.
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
   - Uji input stok awal multi-satuan baik melalui toggle *"Sudah ada stok di gudang?"* di `ProductFormModal` maupun melalui mode **Saldo Awal Migrasi** di `StockOpnameSection`. Pastikan Kartu Stok mencatat badge `SALDO AWAL`.
   - Uji *Penerimaan Barang* di `StockReceiveForm` dengan harga beli yang melonjak di atas Harga Jual lama: pastikan muncul peringatan margin tipis/rugi beserta tombol cepat **Update Harga Jual**.
