import type { BranchId } from '@/src/types/auth';

/**
 * Kontrak Data Transfer Object (DTO) yang selaras 1:1 dengan skema PostgreSQL 16
 * pada Backend REST API PODOMORO ERP & POS.
 *
 * Catatan presisi numerik PostgreSQL:
 * - conversion, qty_base, cost_price: DECIMAL(15,4) (hingga 4 desimal, mis. 0.1g = Rp 15,50)
 * - price, total_amount, subtotal: DECIMAL(15,2)
 * - id transaksi: UUID v4 dari klien sebagai idempotency key untuk FIFO offline sync
 */

export interface BranchDto {
  id: BranchId;
  code: string;
  name: string;
  address: string;
}

export interface ProductUnitDto {
  id: string;
  product_id: string;
  label: string;
  short_label: string;
  base_reference_label?: string | null;
  conversion: number; // DECIMAL(15,4)
  barcode: string;
  price: number; // DECIMAL(15,2)
  cost_price: number; // DECIMAL(15,4)
  is_mandatory: boolean;
  is_parent: boolean;
}

export interface ProductVariantDto {
  id: string;
  product_id: string;
  unit_id: string;
  variant_name: string;
  barcode: string;
  price: number; // DECIMAL(15,2)
  is_price_overridden: boolean;
}

export interface ProductDto {
  id: string;
  name: string;
  category_id: string;
  supplier_id: string;
  is_bulk: boolean;
  has_variants: boolean;
  cost_status: 'set' | 'pending';
  min_stock_base: number; // DECIMAL(15,4)
  image_url?: string | null;
  is_active: boolean;
  units: ProductUnitDto[];
  variants: ProductVariantDto[];
}

export interface StockDto {
  id: string;
  branch_id: BranchId;
  product_id: string;
  qty_base: number; // DECIMAL(15,4)
}

export type StockMovementDtoType =
  | 'in'
  | 'out'
  | 'transfer_in'
  | 'transfer_out'
  | 'opname'
  | 'saldo_awal'
  | 'return';

export interface StockMovementDto {
  id: string;
  branch_id: BranchId;
  product_id: string;
  type: StockMovementDtoType;
  qty_base_delta: number; // DECIMAL(15,4)
  balance_after_base: number; // DECIMAL(15,4)
  reference_id: string;
  actor_name: string;
  note?: string | null;
  created_at: string; // ISO-8601
}

export interface TransactionItemDto {
  id: string;
  transaction_id: string;
  product_id: string | null;
  unit_id: string;
  variant_id: string | null;
  item_name: string;
  qty_sold: number; // DECIMAL(15,4)
  conversion_rate: number; // DECIMAL(15,4)
  qty_base_deducted: number; // DECIMAL(15,4)
  unit_price: number; // DECIMAL(15,2)
  cost_price_snapshot: number; // DECIMAL(15,4)
  subtotal: number; // DECIMAL(15,2)
  is_custom: boolean;
  is_negotiated: boolean;
  transfer_from_branch_id?: BranchId | null;
  transfer_requested_base_units?: number;
}

export type StockTransferStatusDto = 'BERHASIL' | 'REFUND';

export interface StockTransferDto {
  id: string;
  transfer_code: string;
  transaction_id: string;
  invoice_number: string;
  from_branch_id: BranchId;
  to_branch_id: BranchId;
  product_id: string;
  unit_id?: string | null;
  unit_label: string;
  qty: number;
  total_base_units: number; // DECIMAL(15,4)
  status: StockTransferStatusDto;
  requested_by: string;
  created_at: string; // ISO-8601
}

export type TransactionPaymentMethodDto = 'cash' | 'transfer' | 'qris';
export type TransactionStatusDto = 'completed' | 'returned';

export interface TransactionDto {
  id: string; // UUID v4 primary key
  invoice_number: string;
  branch_id: BranchId;
  cashier_name: string;
  logged_in_cashier_name?: string | null;
  customer_id: string | null;
  subtotal: number;
  discount_amount: number;
  total_amount: number;
  amount_paid: number;
  change_amount: number;
  payment_method: TransactionPaymentMethodDto;
  reference_number?: string | null;
  status: TransactionStatusDto;
  revision_count: number;
  offline_created_at: string | null; // ISO-8601
  synced_at: string | null; // ISO-8601
  items: TransactionItemDto[];
}

export interface PosSyncBatchRequestDto {
  transactions: TransactionDto[];
}

export interface PosSyncBatchResponseDto {
  syncedIds: string[];
  failedIds?: string[];
}
