# Modul Kasir / POS

Dokumen acuan struktur file, komponen, dan aturan bisnis Modul **Kasir / POS** pada platform **PurnaKas** (dengan profil & cabang toko dinamis per `storeId`). Modul ini dapat diakses oleh **Owner** (bebas memilih cabang), **Admin**, dan **Kasir** (terkunci pada cabang perangkat yang terikat) melalui rute `/pos` dan `/pos/history`, serta tetap beroperasi dalam mode **Offline**. Setiap cabang hanya memperbolehkan **1 user aktif di menu POS** pada satu waktu (termasuk Owner tidak dapat masuk jika cabang sedang aktif digunakan).

---

## 1. Struktur File

### Halaman (`src/pages/pos/`)
- `src/pages/pos/PosPage.tsx` — Shell utama kasir (split panel keranjang & katalog, state keranjang, revisi nota, held carts, dan orchestrator modal; tampilan `cashier` vs `history` dikendalikan oleh URL `/pos` dan `/pos/history`).
- `src/pages/pos/TransactionHistoryPage.tsx` — Halaman riwayat transaksi cabang aktif (`/pos/history`), cetak ulang struk, revisi tambah barang, dan retur/void.

### Top Bar (`src/components/top-bar/`)
- `src/components/top-bar/PosTopBar.tsx` — Navigasi Menu Utama (`/`) / Kembali ke Kasir (`/pos`), dropdown ganti cabang (`C1`/`C2`/`C3`), toggle Online/Offline, tombol Riwayat Transaksi (`/pos/history`), pengaturan perangkat (indikator status printer), info akun, dan tombol keluar. *(Tidak ada lagi tombol Transfer Stok manual; transfer dipicu otomatis dari permintaan barang saat stok cabang kurang di `UnitPriceModal`.)*

### Komponen UI (`src/components/pos/`)
- **Keranjang Belanja**:
  - `CartPanel.tsx` — Toolbar pelanggan/diskon/tahan/hapus, banner mode revisi, daftar item, dan footer pembayaran.
  - `CartItemRow.tsx` — Baris item keranjang (thumbnail, kontrol qty dengan kelipatan paket SEADANYA, dropdown ganti satuan, klik kartu untuk edit via `UnitPriceModal`, status `locked` saat revisi nota).
  - `CartSummaryFooter.tsx` — Subtotal, diskon, total hemat, selisih tambahan bayar (saat revisi), dan tombol `BAYAR` / `BAYAR SELISIH`.
  - `HeldCartsPopover.tsx` — Popover daftar transaksi ditahan (*hold cart*) per cabang (lanjutkan / hapus).
- **Katalog & Input Custom**:
  - `CatalogPanel.tsx` — Wrapper pencarian barcode/teks (`CatalogFilterBar.tsx`), Combo Box filter kategori (`SelectDropdown` tanpa strip scroll horizontal maupun ikon kategori berlebih), grid produk, dan numpad item custom.
  - `CatalogFilterBar.tsx` — Input search/scan barcode.
  - `CatalogProductCard.tsx` — Kartu produk katalog (status stok cabang, badge varian, penanda `Offline` jika stok habis).
  - `CustomNominalNumpad.tsx` — Keypad angka nominal bebas + keterangan wajib untuk item custom (tanpa mengurangi stok gudang).
- **Riwayat Transaksi Cabang**:
  - `TransactionHistoryList.tsx` — Daftar nota cabang dengan filter periode (*Hari Ini*, *Kemarin*, *7 Hari Terakhir*, *Tanggal Spesifik*) dan pencarian.
  - `TransactionDetailPanel.tsx` — Rincian nota terpilih dan 3 aksi (*Cetak Struk*, *Tambah Barang*, *Retur / Void*).

### Modal POS (`src/components/modal/pos/`)
- `UnitPriceModal.tsx` — Pilih varian, satuan bertingkat jual aktif, timbangan curah (`isBulk`), input Harga Nego (total sesuai qty), mode edit (`Update Barang`), serta section **"Stok Cabang Lain Tersedia"** + form **"Minta Barang"** saat stok cabang aktif kurang (khusus mode Online).
- `DiscountModal.tsx` — Pilih preset diskon aktif atau input diskon manual (Nominal `Rp` / Persen `%`).
- `PaymentModal.tsx` — Metode bayar **Tunai** (smart cash suggestions & kalkulator kembalian) dan **Transfer / QRIS** (nomor referensi wajib), plus verifikasi **PIN**. *(Tanpa Tempo / DP / Piutang).*
- `CustomerModal.tsx` — Pilih pelanggan terdaftar atau tambah pelanggan baru cepat dari POS.
- `PosDeviceSettingsModal.tsx` — Simulasi koneksi printer thermal, pilih ukuran kertas (`58mm` / `80mm`), tes cetak, dan tes scan barcode.
- `ReceiptModal.tsx` — Pratinjau & cetak struk (`58mm` / `80mm`) dengan banner *SALINAN CETAK ULANG* atau *REVISI KE-N* (mempertahankan kelas CSS `receipt-modal-overlay` & `receipt-modal-card`).
- `ReturnVoidModal.tsx` — Pilih item retur/void, alasan, status layak jual kembali vs rusak, dan otorisasi **PIN**.

---

## 2. Aturan Bisnis Kritis POS

1. **Kerahasiaan HPP (Hard Rule)**: Nilai modal (`costPrice` / `internalUnitCost`) **tidak boleh pernah** ditampilkan di seluruh UI POS. Validasi modal hanya berjalan diam-diam di background melalui `src/domain/pricingGuard.ts`.
2. **Pembayaran Lunas Saja**: Transaksi POS hanya mendukung **Tunai** dan **Transfer / QRIS**. Tidak ada fitur Tempo, DP, Piutang, atau Cicilan. Setiap transaksi baru mendapat ID **UUID v4** (`posService.createTransactionId()`), dan saat mode **Offline** otomatis dimasukkan ke `offlineTransactionQueue` (FIFO).
3. **Harga Nego / "Seadanya"**: Kasir menginput harga kesepakatan **total** untuk jumlah satuan/berat yang dipilih. Sistem memblokir jika harga nego `<= internalUnitCost × qty` atau jika produk berstatus `costStatus === 'pending'` (*Modal Belum Diatur*).
4. **Pengaman Diskon (`evaluateCartDiscountGuard`)**:
   - Role `kasir` dibatasi maksimal **10%** (atau ekuivalen nominalnya); role `owner` & `admin` bebas.
   - Diskon ditolak jika ada item berstatus `pending` HPP atau jika total akhir jatuh di bawah total HPP internal item non-custom.
5. **Produk Curah / Timbangan (`isBulk`)**:
   - Mode **Berat (kg)**: Mendukung pembulatan ke atas per Rp 50 untuk pecahan `1/2 kg` dan `1/4 kg` (`calculateBulkWeightPrice`).
   - Mode **Per Nominal Rupiah**: Menghitung berat otomatis hingga 3 desimal kg.
   - Barcode scan produk `isBulk` selalu membuka `UnitPriceModal`.
6. **Validasi Online vs Offline**:
   - **Online**: Pembelian melebihi stok cabang **diblokir**.
   - **Offline**: Tetap diizinkan dengan peringatan, lalu otomatis dicatat ke `reviewFlags` (*Daftar Tinjauan Admin*) dan antrean sinkronisasi offline.
7. **Ganti Cabang & Logout**: Jika keranjang masih berisi item atau sedang revisi nota, wajib memunculkan `openConfirmDialog` sebelum mengosongkan keranjang.
8. **Revisi Nota (*Tambah Barang*)**: Item dari nota sebelumnya dikunci (`locked: true`); kasir hanya menambah item baru dan membayar selisihnya.
9. **Transfer Otomatis Berbasis Kebutuhan POS & Retur/Void**:
   - Wajib verifikasi **PIN** pengguna aktif (`findActiveUserByPin`) saat pembayaran maupun Retur/Void.
   - Saat stok cabang aktif kurang di mode **Online**, kasir dapat memilih cabang lain yang stoknya cukup di `UnitPriceModal` dan menekan **"Minta Barang"**. Item masuk keranjang dengan badge transfer (`CartItem.transferRequest`).
   - Saat checkout berhasil (`completeSale`), sistem otomatis memotong stok cabang asal (`transfer_keluar`), menambah stok cabang aktif (`transfer_masuk`), memotong penjualan (`penjualan`), dan mencatat `StockTransfer` berstatus **`BERHASIL`** terhubung ke `transactionId` & `receiptNumber`.
   - Pada Retur/Void (`processReturnVoid`), hanya barang **Layak Jual Kembali** yang stoknya dikembalikan — dan selalu dikembalikan ke **cabang aktif (cabang penerima)**, tidak ke cabang asal; catatan `StockTransfer` terkait otomatis berubah status dari `'BERHASIL'` menjadi **`'REFUND'`**.
