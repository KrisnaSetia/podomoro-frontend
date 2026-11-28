import type { BranchId } from './auth';

export type ProductCategory = string;

export interface ProductUnit {
  id: string;
  label: string;
  shortLabel: string;
  conversion: number; // conversion to base unit (pcs/bks/ktk/pouch, or grams for bulk)
  barcode: string; // unit-specific SKU / EAN-13 barcode (product_uoms)
  price: number;
  costPrice: number; // INTERNAL ONLY on Kasir UI; visible in Admin Master Barang
}

export interface ProductBundle {
  id: string;
  label: string;
  unitId: string;
  quantityInUnit: number;
  baseUnitsDeducted: number;
  price: number;
  normalPrice: number;
  costPrice: number; // INTERNAL ONLY on Kasir UI
}

export interface Product {
  id: string;
  barcode: string; // primary/base unit barcode for quick reference
  imageUrl?: string; // optional product image URL or uploaded data URI
  name: string;
  brand: string;
  category: ProductCategory;
  supplierId: string;
  isBulk: boolean;
  stockByBranch: Record<BranchId, number>; // base unit per branch (pcs or grams)
  minStockBase: number; // threshold for Alarm Stok Menipis
  units: ProductUnit[];
  bundles?: ProductBundle[];
  isBestSeller?: boolean;
  soldCount?: number;
  isActive?: boolean;
}

export type CustomerType = 'Eceran' | 'Grosir' | 'Langganan';
export type CustomerSegment = 'Reguler' | 'Langganan' | 'VIP';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  type: CustomerType;
  originBranchId: BranchId;
  segment: CustomerSegment;
  creditLimit: number; // max allowed outstanding tempo/DP debt
  initialMonthlySpend: number; // historical spend before today's transactions
  frequentProductIds: string[];
  isActive?: boolean;
}

export interface CartItem {
  id: string;
  productId: string | null; // null for Custom nominal item
  name: string;
  unitId: string;
  unitLabel: string;
  qty: number; // for bulk items, qty in kg (e.g. 0.25, 0.5, 1)
  unitPrice: number;
  standardUnitPrice: number;
  internalUnitCost: number; // HPP snapshot at sale time
  baseUnitsPerQty: number; // conversion factor to stockBase (1000 for bulk kg, 0 for custom)
  isCustom?: boolean;
  isBulk?: boolean;
  isBundle?: boolean;
  bundleLabel?: string;
  isNegotiated?: boolean;
  locked?: boolean; // true for existing items during Revisi Nota
  returnedQty?: number;
  offlineStockExceeded?: boolean;
  offlineCustomOverLimit?: boolean;
}

export interface CartDiscount {
  type: 'amount' | 'percent';
  value: number;
  label: string;
}

export interface HeldCart {
  id: string;
  branchId: BranchId;
  heldAt: string;
  customer: Customer | null;
  items: CartItem[];
  discount: CartDiscount | null;
}

export type PaymentMethod = 'tunai' | 'transfer_qris' | 'tempo_dp';

export interface ReturnRecord {
  id: string;
  createdAt: string;
  reason: string;
  cashierName: string;
  loggedInCashierName?: string;
  itemNames: string[];
  refundAmount: number;
  isFullVoid: boolean;
  isResellable: boolean;
  debtReducedAmount?: number;
}

export interface DebtPaymentRecord {
  id: string;
  createdAt: string;
  amount: number;
  method: 'Tunai' | 'Transfer / QRIS';
  note?: string;
}

export interface Transaction {
  id: string;
  receiptNumber: string;
  branchId: BranchId;
  branchName?: string;
  createdAt: string;
  dateIso?: string; // YYYY-MM-DD for calendar date range filtering
  dateBucket: 'today' | 'week' | 'month';
  cashierName: string;
  loggedInCashierName?: string;
  customer: Customer | null;
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  discountLabel?: string;
  totalSavings: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeAmount: number;
  remainingDebt: number;
  referenceNumber?: string;
  revisionCount: number; // 1 = original, 2 = REVISI KE-2, etc.
  revisionPreviousTotal?: number;
  revisionAdditionalDue?: number;
  revisionAdditionalPaid?: number;
  status: 'lunas' | 'tempo' | 'retur_sebagian' | 'void';
  returns?: ReturnRecord[];
  debtPayments?: DebtPaymentRecord[];
}

export interface CashierPinAccount {
  pin: string;
  name: string;
  roleLabel: string;
  branchId: BranchId | null;
}

export type StockMovementType =
  | 'penjualan'
  | 'penerimaan'
  | 'opname'
  | 'transfer_keluar'
  | 'transfer_masuk'
  | 'retur';

export interface StockMovement {
  id: string;
  createdAt: string;
  branchId: BranchId;
  productId: string;
  productName: string;
  type: StockMovementType;
  deltaBase: number; // positive or negative base units
  balanceAfterBase: number;
  reference: string;
  actorName: string;
  note?: string;
}

export type TransferStatus = 'IN_TRANSIT' | 'RECEIVED';

export interface StockTransfer {
  id: string;
  transferCode: string;
  createdAt: string;
  fromBranchId: BranchId;
  fromBranchName?: string;
  toBranchId: BranchId;
  toBranchName?: string;
  productId: string;
  productName: string;
  unitId?: string;
  unitLabel: string;
  unitConversion?: number;
  qty: number;
  totalBaseUnits: number;
  receivedQty?: number;
  receivedBaseUnits?: number;
  receivedBy?: string;
  loggedInReceiverName?: string;
  receivedAt?: string;
  status: TransferStatus;
  requestedBy: string;
  loggedInSenderName?: string;
  note?: string;
}

export interface Supplier {
  id: string;
  companyName: string;
  salesName: string;
  whatsapp: string;
  visitDays: string;
  categories: ProductCategory[];
  notes?: string;
}

export interface MokaRawRow {
  id: string;
  rawName: string;
  category: ProductCategory;
  rawVariant: string;
  rawStock: number;
  retailPrice: number;
  wholesalePrice: number;
  unitConversion: number;
  wholesaleUnitLabel: string;
}

export type ReceiptPaperSize = '58mm' | '80mm';

export interface BranchSettings {
  receiptPaperSize: ReceiptPaperSize;
  printerConnected: boolean;
  scannerConnected: boolean;
}

export type ToastType = 'success' | 'error';

export interface ToastNotification {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
}

export interface ConfirmDialogConfig {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
}

export interface DiscountPreset {
  id: string;
  label: string;
  type: 'amount' | 'percent';
  value: number;
  isActive: boolean;
}

export type AdminReviewCategory =
  | 'offline_custom_limit'
  | 'offline_stock_shortage'
  | 'offline_tempo_limit'
  | 'transfer_shortage';

export interface AdminReviewFlag {
  id: string;
  createdAt: string;
  branchId: BranchId;
  category: AdminReviewCategory;
  title: string;
  detail: string;
  actorName: string;
  reference?: string;
  resolved?: boolean;
}
