import type { CartDiscount, CartItem, Customer, PaymentMethod, Transaction } from '@/src/types/pos';

export interface CheckoutPayload {
  id: string;
  branchId: string;
  cartItems: CartItem[];
  selectedCustomer: Customer | null;
  discount: CartDiscount | null;
  editingTransaction: Transaction | null;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeAmount: number;
  pin: string;
}

export interface ReturnVoidPayload {
  transactionId: string;
  selectedItemIds: string[];
  reason: string;
  pin: string;
  isResellable: boolean;
}

export interface CheckoutItemDto {
  productId: string | null;
  unitId: string;
  variantId?: string;
  bundleId?: string;
  itemName: string;
  qty: number;
  unitPrice: number;
  weighed?: boolean;
  isCustom?: boolean;
  isBundle?: boolean;
  isNegotiated?: boolean;
  negotiatedPackQty?: number;
  negotiatedPackPrice?: number;
  transferRequest?: { fromBranchId: string; requestedBaseUnits: number };
}

export interface SaleDto {
  id: string;
  branchId: string;
  customerId?: string;
  discount: CartDiscount | null;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  items: CheckoutItemDto[];
}

export interface OfflineSaleDto extends SaleDto {
  receiptNumber: string;
  offlineCreatedAt: string;
  cashierName: string;
}

export interface SyncResult {
  syncedIds: string[];
  failedIds: { id: string; reason: string }[];
}

type DecimalFields<T, K extends keyof T> = Omit<T, K> & { [P in K]: string | number };
export type TransactionDto = DecimalFields<
  Omit<Transaction, 'customer' | 'dateBucket' | 'items'>,
  'subtotal' | 'total' | 'totalSavings' | 'discountAmount' | 'amountPaid' | 'changeAmount'
> & {
  customerId?: string;
  items: (DecimalFields<
    Omit<CartItem, 'name' | 'internalUnitCost'>,
    'unitPrice' | 'qty' | 'baseUnitsPerQty' | 'standardUnitPrice'
  > & {
    internalUnitCost?: string | number;
    itemName: string;
    transferFromBranchId?: string;
    transferRequestedBaseUnits?: string;
  })[];
};
