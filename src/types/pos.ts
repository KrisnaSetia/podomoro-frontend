import type { BranchId } from './auth';

export type ProductCategory = string;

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
  parentUnitName: string;
  referenceParentQty: number;
  containedQtyPerParent: number;
  containedUnitLabel: string;
  conversionToBase: number;
  totalReferenceCost: number;
  smallestChildValue: number;
  smallestChildUnit: string;
  unitFamily: UnitFamily;
}

export interface ProductUnit {
  id: string;
  label: string;
  shortLabel: string;
  baseReferenceLabel?: string;
  conversion: number; // conversion to standard base unit (supports decimals e.g. 0.1 for 0.1 gram)
  barcode: string; // unit-specific SKU / EAN-13 barcode (optional)
  price: number; // 0 if not sold directly in POS
  costPrice: number; // INTERNAL ONLY on Kasir UI; supports decimals; 0 if costStatus === 'pending'
  isMandatoryTemplate?: boolean;
  isParentUnitRow?: boolean;
}

export interface ProductVariantRow {
  id: string;
  variantName: string;
  unitId: string;
  unitLabel: string;
  barcode: string;
  price: number;
  isPriceOverridden?: boolean;
}

export interface MarginWarningItem {
  unitId: string;
  unitLabel: string;
  currentSellPrice: number;
  newCostPrice: number;
  marginPercent: number;
  isLoss: boolean;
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
  brand?: string;
  category: ProductCategory;
  supplierId: string;
  isBulk: boolean;
  hasVariants?: boolean;
  costStatus?: ProductCostStatus;
  parentUnitConfig?: ParentPurchaseUnitConfig;
  stockByBranch: Record<BranchId, number>; // base unit per branch (pcs, ml, or grams)
  variantStockByBranch?: Record<string, Record<BranchId, number>>; // base unit per variantName per branch
  variantBaseCost?: Record<string, number>; // per-variant base unit HPP (inherits Section 2 initially, diverges on receive)
  minStockBase: number; // threshold for Alarm Stok Menipis
  units: ProductUnit[];
  variants?: ProductVariantRow[];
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
  initialMonthlySpend: number; // historical spend before today's transactions
  trxCount?: number;
  netSpend?: number;
  frequentProductIds: string[];
  isActive?: boolean;
}

export interface CartItemTransferRequest {
  fromBranchId: BranchId;
  requestedQty: number;
  requestedBaseUnits: number;
  unitLabel: string;
}

export interface CartItem {
  id: string;
  productId: string | null; // null for Custom nominal item
  name: string;
  unitId: string;
  unitLabel: string;
  variantId?: string;
  variantName?: string;
  qty: number; // for bulk items, qty in kg (e.g. 0.25, 0.5, 1)
  unitPrice: number;
  standardUnitPrice: number;
  internalUnitCost: number; // HPP snapshot at sale time
  baseUnitsPerQty: number; // conversion factor to stockBase (1000 for bulk kg, 0 for custom)
  isPendingCost?: boolean;
  isCustom?: boolean;
  isBulk?: boolean;
  nominalAmount?: number; // exact Rupiah nominal for bulk purchase by nominal (Rp)
  isBundle?: boolean;
  bundleLabel?: string;
  bundleId?: string;
  isNegotiated?: boolean;
  negotiatedPackQty?: number; // base qty agreed in SEADANYA (e.g. 2 for 2 renceng, 0.5 for 0.5 kg)
  negotiatedPackPrice?: number; // exact total price agreed for negotiatedPackQty
  locked?: boolean; // true for existing items during Revisi Nota
  returnedQty?: number;
  offlineStockExceeded?: boolean;
  offlineCustomOverLimit?: boolean;
  transferRequest?: CartItemTransferRequest;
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

export type PaymentMethod = 'tunai' | 'transfer_qris';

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
  referenceNumber?: string;
  revisionCount: number; // 1 = original, 2 = REVISI KE-2, etc.
  revisionPreviousTotal?: number;
  revisionAdditionalDue?: number;
  revisionAdditionalPaid?: number;
  status: 'lunas' | 'retur_sebagian' | 'void';
  returns?: ReturnRecord[];
  offlineCreatedAt?: string;
  syncedAt?: string | null;
}

export interface CashierPinAccount {
  pin: string;
  name: string;
  roleLabel: string;
  branchId: BranchId | null;
}

export type StockMovementType =
  | 'saldo_awal'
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
  variantName?: string;
  type: StockMovementType;
  deltaBase: number; // positive or negative base units
  balanceAfterBase: number;
  reference: string;
  actorName: string;
  note?: string;
}

export type TransferStatus = 'BERHASIL' | 'REFUND';

export interface StockTransfer {
  id: string;
  transferCode: string;
  transactionId: string;
  receiptNumber: string;
  createdAt: string;
  fromBranchId: BranchId;
  fromBranchName?: string;
  toBranchId: BranchId;
  toBranchName?: string;
  productId: string;
  productName: string;
  variantName?: string;
  unitId?: string;
  unitLabel: string;
  unitConversion?: number;
  qty: number;
  totalBaseUnits: number;
  status: TransferStatus;
  requestedBy: string;
  loggedInSenderName?: string;
  note?: string;
}

export interface SupplierCompany {
  id: string;
  name: string;
}

export interface Supplier {
  id: string;
  companyId?: string;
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

export interface StoreProfile {
  storeId: string;
  storeName: string;
  logoUrl?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string;
}

export interface BranchSettings {
  receiptPaperSize: ReceiptPaperSize;
  printerConnected: boolean;
  scannerConnected: boolean;
  receiptHeaderNote?: string;
  receiptFooterNote?: string;
}

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastNotification {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  durationMs?: number;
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
