# Database Schema Specification — PurnaKas (`podomoro-be`)

Database: **PostgreSQL 16** (Local Dev & Supabase Prod) dikelola menggunakan **Drizzle ORM**.

## 1. Konvensi Global & Presisi Numerik
- **Primary Key**: `UUID` (`gen_random_uuid()`), kecuali `transactions.id` yang menerima **UUID v4 dari klien** sebagai *idempotency key* untuk offline FIFO sync.
- **Multi-Tenant**: Seluruh tabel domain menyertakan `store_id UUID NOT NULL REFERENCES stores(id)`.
- **Presisi Numerik**:
  - `DECIMAL(15,4)`: konversi satuan (`conversion`), stok dasar (`qty_base`, `delta_base`, `min_stock_base`), qty terjual (`qty`), dan HPP (`cost_price`, `base_cost`, `internal_unit_cost`) — mendukung pecahan hingga `0.1 gram` dan `Rp 15,50`.
  - `DECIMAL(15,2)`: harga jual (`price`, `unit_price`), subtotal, diskon, total transaksi, dan nominal pembayaran.
- **Timestamp**: Semua kolom waktu memakai `TIMESTAMPTZ` (UTC).

---

## 2. Aturan Soft Delete & Audit Trail
Untuk menjaga integritas riwayat transaksi, laporan laba/rugi, dan kartu stok, data operasional **tidak boleh di-hard-delete sembarangan**:

| Kategori Tabel | Strategi Penghapusan | Kolom Penanda | Alasan |
| :--- | :--- | :--- | :--- |
| `branches`, `users`, `products`, `customers`, `discount_presets` | **Soft Deactivate** (default) | `is_active BOOLEAN NOT NULL DEFAULT true` (+ opsional `deleted_at TIMESTAMPTZ`) | Riwayat nota & mutasi stok tetap merujuk ke ID cabang/kasir/produk/pelanggan |
| `bound_devices` | **Soft Revoke** | `revoked_at TIMESTAMPTZ NULL` | Audit perangkat ter-revoke & pemicu `401 DEVICE_REVOKED` pada sesi aktif |
| `transactions` | **Immutable Ledger** (dilarang DELETE) | `status IN ('lunas', 'retur_sebagian', 'void')` | Pembatalan hanya lewat `void` / `transaction_returns` |
| `stock_movements`, `stock_transfers`, `transaction_returns` | **Append-Only Ledger** (dilarang DELETE) | `stock_transfers.status` (`BERHASIL` → `REFUND`) | Jejak audit pergerakan barang & HPP |
| `device_activation_codes`, `pos_branch_locks` | **Hard Delete / TTL Cleanup** | `expires_at`, `used_at`, `last_heartbeat_at` | Data ephemeral (token/lock sementara) |
| `categories`, `supplier_companies`, `suppliers` | Hard delete **hanya jika tidak dipakai** (`ON DELETE RESTRICT` / `SET NULL`), atau soft delete `deleted_at` | `deleted_at TIMESTAMPTZ NULL` | Mencegah broken FK pada `products` |

---

## 3. Daftar Tabel, Kolom & Relasi (22 Tabel)

### A. Tenant, Auth, Perangkat & POS Lock
1. **`stores`**
   - `id` (UUID PK), `name` (VARCHAR(120) NOT NULL UNIQUE), `logo_url` (TEXT), `owner_name` (VARCHAR(120) NOT NULL), `owner_email` (VARCHAR(160) NOT NULL), `owner_phone` (VARCHAR(30)), `max_custom_amount` (DECIMAL(15,2) DEFAULT 50000), `created_at`, `updated_at`.
2. **`branches`**
   - `id` (UUID PK), `store_id` (FK → `stores.id`), `code` (VARCHAR(16) NOT NULL), `short_code` (VARCHAR(16) NOT NULL), `name` (VARCHAR(120) NOT NULL), `city` (VARCHAR(80)), `address` (TEXT NOT NULL), `phone` (VARCHAR(30)), `is_main_branch` (BOOLEAN DEFAULT false), `is_active` (BOOLEAN DEFAULT true), `receipt_paper_size` (VARCHAR(8) DEFAULT `'58mm'`), `receipt_header_note` (TEXT), `receipt_footer_note` (TEXT DEFAULT `'Terima kasih telah berbelanja'`), `created_at`.
   - Constraint: `UNIQUE (store_id, code)`.
3. **`users`**
   - `id` (UUID PK), `store_id` (FK → `stores.id`), `auth_user_id` (UUID UNIQUE NULL — `auth.users.id` Supabase khusus `owner`), `username` (VARCHAR(60) NOT NULL), `email` (VARCHAR(160) NULL — khusus `owner`), `full_name` (VARCHAR(120) NOT NULL), `role` (VARCHAR(16) NOT NULL CHECK IN `('owner','admin','kasir')`), `branch_id` (FK → `branches.id` NULL — `NULL` untuk `owner`/`admin`, wajib terisi untuk `kasir`), `pin_hash` (TEXT NOT NULL), `is_active` (BOOLEAN DEFAULT true), `created_at`, `updated_at`.
   - Constraints: `UNIQUE (store_id, username)`, partial unique index `UNIQUE (store_id) WHERE role = 'owner'` (menjamin **1 toko = 1 Owner** di level database!).
4. **`bound_devices`**
   - `id` (UUID PK), `store_id` (FK → `stores.id`), `branch_id` (FK → `branches.id` NOT NULL — untuk `owner_personal` diisi cabang utama sebagai cabang default), `device_type` (VARCHAR(20) NOT NULL DEFAULT `'branch_pos'` CHECK IN `('owner_personal','branch_pos')`), `device_token_hash` (TEXT NOT NULL UNIQUE), `name` (VARCHAR(120) NOT NULL), `bound_by_label` (VARCHAR(120) NOT NULL), `active_user_id` (FK → `users.id` NULL), `bound_at` (TIMESTAMPTZ DEFAULT now()), `last_active_at` (TIMESTAMPTZ DEFAULT now()), `revoked_at` (TIMESTAMPTZ NULL).
   - Aturan Kuota: maksimal **2 perangkat aktif** (`revoked_at IS NULL`) bertipe `owner_personal` per `store_id` (divalidasi secara atomik saat binding).
5. **`device_activation_codes`**
   - `id` (UUID PK), `store_id` (FK → `stores.id`), `branch_id` (FK → `branches.id`), `code` (VARCHAR(16) NOT NULL UNIQUE), `device_label` (VARCHAR(120)), `created_by_user_id` (FK → `users.id`), `created_at` (TIMESTAMPTZ DEFAULT now()), `expires_at` (TIMESTAMPTZ NOT NULL — `created_at + 10 min`), `used_at` (TIMESTAMPTZ NULL), `used_by_device_id` (FK → `bound_devices.id` NULL).
6. **`pos_branch_locks`**
   - `store_id` (FK → `stores.id`), `branch_id` (FK → `branches.id`), `user_id` (FK → `users.id` NOT NULL), `device_id` (FK → `bound_devices.id` NOT NULL), `started_at` (TIMESTAMPTZ DEFAULT now()), `last_heartbeat_at` (TIMESTAMPTZ DEFAULT now()).
   - Constraint: `PRIMARY KEY (store_id, branch_id)` (menjamin keras maks. 1 user aktif POS per cabang).

### B. Partners
7. **`supplier_companies`**: `id` (PK), `store_id` (FK), `name` (VARCHAR(140) NOT NULL), `deleted_at` (TIMESTAMPTZ NULL). `UNIQUE (store_id, name)`.
8. **`suppliers`**: `id` (PK), `store_id` (FK), `company_id` (FK → `supplier_companies.id` NULL), `company_name` (VARCHAR(140) NOT NULL), `sales_name` (VARCHAR(120) NOT NULL), `whatsapp` (VARCHAR(30)), `visit_days` (VARCHAR(120)), `categories` (JSONB DEFAULT `'[]'`), `notes` (TEXT), `deleted_at` (TIMESTAMPTZ NULL).
9. **`customers`**: `id` (PK), `store_id` (FK), `origin_branch_id` (FK → `branches.id`), `name` (VARCHAR(120) NOT NULL), `phone` (VARCHAR(30)), `type` (VARCHAR(20) CHECK IN `('Eceran','Grosir','Langganan')`), `segment` (VARCHAR(20) CHECK IN `('Reguler','Langganan','VIP')`), `initial_monthly_spend` (DECIMAL(15,2) DEFAULT 0), `is_active` (BOOLEAN DEFAULT true), `created_at`.

### C. Katalog Produk
10. **`categories`**: `id` (PK), `store_id` (FK), `name` (VARCHAR(80) NOT NULL), `deleted_at` (TIMESTAMPTZ NULL). `UNIQUE (store_id, name)`.
11. **`products`**: `id` (PK), `store_id` (FK), `category_id` (FK → `categories.id`), `supplier_id` (FK → `suppliers.id` NULL), `barcode` (VARCHAR(64)), `image_url` (TEXT), `name` (VARCHAR(180) NOT NULL), `brand` (VARCHAR(80)), `is_bulk` (BOOLEAN DEFAULT false), `has_variants` (BOOLEAN DEFAULT false), `cost_status` (VARCHAR(16) DEFAULT `'set'` CHECK IN `('set','pending')`), `parent_unit_config` (JSONB NULL), `min_stock_base` (DECIMAL(15,4) DEFAULT 0), `is_active` (BOOLEAN DEFAULT true), `created_at`, `updated_at`.
12. **`product_units`**: `id` (PK), `product_id` (FK → `products.id` ON DELETE CASCADE), `label` (VARCHAR(60) NOT NULL), `short_label` (VARCHAR(24) NOT NULL), `base_reference_label` (VARCHAR(40)), `conversion` (DECIMAL(15,4) NOT NULL), `barcode` (VARCHAR(64)), `price` (DECIMAL(15,2) NOT NULL DEFAULT 0), `cost_price` (DECIMAL(15,4) NOT NULL DEFAULT 0), `is_mandatory_template` (BOOLEAN DEFAULT false), `is_parent_unit_row` (BOOLEAN DEFAULT false).
13. **`product_variants`**: `id` (PK), `product_id` (FK → `products.id` ON DELETE CASCADE), `unit_id` (FK → `product_units.id` ON DELETE CASCADE), `variant_name` (VARCHAR(80) NOT NULL), `barcode` (VARCHAR(64)), `price` (DECIMAL(15,2) NOT NULL), `base_cost` (DECIMAL(15,4) NOT NULL DEFAULT 0), `is_price_overridden` (BOOLEAN DEFAULT false).
14. **`product_bundles`**: `id` (PK), `product_id` (FK → `products.id` ON DELETE CASCADE), `unit_id` (FK → `product_units.id` ON DELETE CASCADE), `label` (VARCHAR(80) NOT NULL), `quantity_in_unit` (DECIMAL(15,4) NOT NULL), `base_units_deducted` (DECIMAL(15,4) NOT NULL), `price` (DECIMAL(15,2) NOT NULL), `normal_price` (DECIMAL(15,2) NOT NULL), `cost_price` (DECIMAL(15,4) NOT NULL DEFAULT 0).

### D. Inventaris & Transfer Stok
15. **`stocks`**: `id` (PK), `store_id` (FK), `branch_id` (FK → `branches.id`), `product_id` (FK → `products.id`), `variant_name` (VARCHAR(80) NOT NULL DEFAULT `''`), `qty_base` (DECIMAL(15,4) NOT NULL DEFAULT 0), `updated_at`.
    - Constraint: `UNIQUE (branch_id, product_id, variant_name)`.
16. **`stock_movements`**: `id` (PK), `store_id` (FK), `branch_id` (FK), `product_id` (FK), `variant_name` (VARCHAR(80) DEFAULT `''`), `type` (VARCHAR(24) CHECK IN `('saldo_awal','penjualan','penerimaan','opname','transfer_keluar','transfer_masuk','retur')`), `delta_base` (DECIMAL(15,4) NOT NULL), `balance_after_base` (DECIMAL(15,4) NOT NULL), `reference` (VARCHAR(80) NOT NULL), `actor_name` (VARCHAR(120) NOT NULL), `note` (TEXT), `created_at`.
17. **`stock_transfers`**: `id` (PK), `store_id` (FK), `transfer_code` (VARCHAR(40) NOT NULL UNIQUE), `transaction_id` (FK → `transactions.id`), `receipt_number` (VARCHAR(40) NOT NULL), `from_branch_id` (FK → `branches.id`), `to_branch_id` (FK → `branches.id`), `product_id` (FK → `products.id`), `variant_name` (VARCHAR(80) DEFAULT `''`), `unit_id` (FK → `product_units.id` NULL), `unit_label` (VARCHAR(60) NOT NULL), `unit_conversion` (DECIMAL(15,4)), `qty` (DECIMAL(15,4) NOT NULL), `total_base_units` (DECIMAL(15,4) NOT NULL), `status` (VARCHAR(16) NOT NULL CHECK IN `('BERHASIL','REFUND')`), `requested_by` (VARCHAR(120) NOT NULL), `note` (TEXT), `created_at`.

### E. Transaksi POS, Retur & Pengaturan Operasional
18. **`transactions`**: `id` (UUID PK — client idempotency key), `store_id` (FK), `branch_id` (FK), `receipt_number` (VARCHAR(40) NOT NULL), `cashier_user_id` (FK → `users.id`), `cashier_name` (VARCHAR(120) NOT NULL), `logged_in_cashier_name` (VARCHAR(120)), `customer_id` (FK → `customers.id` NULL), `subtotal` (DECIMAL(15,2)), `discount_amount` (DECIMAL(15,2) DEFAULT 0), `discount_label` (VARCHAR(120)), `total_savings` (DECIMAL(15,2) DEFAULT 0), `total` (DECIMAL(15,2)), `payment_method` (VARCHAR(20) CHECK IN `('tunai','transfer_qris')`), `amount_paid` (DECIMAL(15,2)), `change_amount` (DECIMAL(15,2)), `reference_number` (VARCHAR(80)), `revision_count` (INT DEFAULT 1), `status` (VARCHAR(20) DEFAULT `'lunas'` CHECK IN `('lunas','retur_sebagian','void')`), `offline_created_at` (TIMESTAMPTZ NULL), `synced_at` (TIMESTAMPTZ NULL), `created_at`.
    - Constraint: `UNIQUE (store_id, receipt_number)`.
19. **`transaction_items`**: `id` (PK), `transaction_id` (FK → `transactions.id` ON DELETE CASCADE), `product_id` (FK → `products.id` NULL — `NULL` untuk item custom), `unit_id` (VARCHAR(64)), `variant_id` (FK → `product_variants.id` NULL), `variant_name` (VARCHAR(80)), `item_name` (VARCHAR(180) NOT NULL), `unit_label` (VARCHAR(60)), `qty` (DECIMAL(15,4) NOT NULL), `unit_price` (DECIMAL(15,2) NOT NULL), `standard_unit_price` (DECIMAL(15,2) NOT NULL), `internal_unit_cost` (DECIMAL(15,4) NOT NULL DEFAULT 0), `base_units_per_qty` (DECIMAL(15,4) NOT NULL DEFAULT 0), `is_custom` (BOOLEAN DEFAULT false), `is_bulk` (BOOLEAN DEFAULT false), `is_bundle` (BOOLEAN DEFAULT false), `is_negotiated` (BOOLEAN DEFAULT false), `negotiated_pack_qty` (DECIMAL(15,4)), `negotiated_pack_price` (DECIMAL(15,2)), `returned_qty` (DECIMAL(15,4) DEFAULT 0), `transfer_from_branch_id` (FK → `branches.id` NULL), `transfer_requested_base_units` (DECIMAL(15,4) DEFAULT 0).
20. **`transaction_returns`**: `id` (PK), `transaction_id` (FK → `transactions.id` ON DELETE CASCADE), `reason` (TEXT NOT NULL), `cashier_name` (VARCHAR(120) NOT NULL), `logged_in_cashier_name` (VARCHAR(120)), `item_names` (JSONB NOT NULL), `refund_amount` (DECIMAL(15,2) NOT NULL), `is_full_void` (BOOLEAN DEFAULT false), `is_resellable` (BOOLEAN DEFAULT true), `created_at`.
21. **`discount_presets`**: `id` (PK), `store_id` (FK), `label` (VARCHAR(100) NOT NULL), `type` (VARCHAR(16) CHECK IN `('amount','percent')`), `value` (DECIMAL(15,2) NOT NULL), `is_active` (BOOLEAN DEFAULT true).
22. **`admin_review_flags`**: `id` (PK), `store_id` (FK), `branch_id` (FK), `category` (VARCHAR(32) CHECK IN `('offline_custom_limit','offline_stock_shortage','transfer_shortage')`), `title` (VARCHAR(160) NOT NULL), `detail` (TEXT NOT NULL), `actor_name` (VARCHAR(120) NOT NULL), `reference` (VARCHAR(80)), `resolved` (BOOLEAN DEFAULT false), `created_at`.

---

## 4. Index Wajib (Performa Query)
- `idx_users_store_active` ON `users (store_id, is_active)`
- `idx_devices_store_active` ON `bound_devices (store_id, branch_id) WHERE revoked_at IS NULL`
- `idx_products_store_active` ON `products (store_id, is_active)`
- `idx_product_units_barcode` ON `product_units (barcode) WHERE barcode IS NOT NULL AND barcode <> ''`
- `idx_product_variants_barcode` ON `product_variants (barcode) WHERE barcode IS NOT NULL AND barcode <> ''`
- `idx_stocks_store_branch` ON `stocks (store_id, branch_id, product_id)`
- `idx_movements_store_branch_date` ON `stock_movements (store_id, branch_id, created_at DESC)`
- `idx_transactions_store_branch_date` ON `transactions (store_id, branch_id, created_at DESC)`
- `idx_transfers_store_status` ON `stock_transfers (store_id, status, created_at DESC)`
