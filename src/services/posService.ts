import { apiRequest } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type {
  CheckoutPayload,
  CheckoutItemDto,
  ReturnVoidPayload,
  SaleDto,
  TransactionDto,
} from '@/src/types/apiDto';
import type { CartItem, Customer, Transaction } from '@/src/types/pos';
import { formatCurrentTimestamp, getTodayIsoDate } from '@/src/utils/posHelpers';

function mapItem(i: CartItem): CheckoutItemDto {
  return {
    productId: i.productId,
    unitId: i.unitId,
    variantId: i.variantId,
    bundleId: i.bundleId,
    weighed: Boolean(i.isBulk && i.unitLabel === 'KG'),
    nominalAmount: !i.isNegotiated && i.nominalAmount ? i.nominalAmount : undefined,
    itemName: i.name,
    qty: i.qty,
    unitPrice: i.unitPrice,
    isCustom: i.isCustom,
    isBundle: i.isBundle,
    isNegotiated: i.isNegotiated,
    negotiatedPackQty: i.negotiatedPackQty,
    negotiatedPackPrice: i.negotiatedPackPrice,
    transferRequest: i.transferRequest && {
      fromBranchId: i.transferRequest.fromBranchId,
      requestedBaseUnits: i.transferRequest.requestedBaseUnits,
    },
  };
}

// Explicit allowlist. PINs and internal prices must never reach IndexedDB.
export function toSaleDto(input: CheckoutPayload, id: string): SaleDto {
  if (input.paymentMethod !== 'tunai') throw new Error('Transfer / QRIS belum tersedia.');
  return {
    id,
    branchId: input.branchId,
    customerId: input.selectedCustomer?.id,
    paymentMethod: input.paymentMethod,
    amountPaid: input.amountPaid,
    discount: input.discount,
    items: input.cartItems.filter((i) => !i.locked).map(mapItem),
  };
}

export function normalizeTransaction(raw: TransactionDto, customers: Customer[]): Transaction {
  const date = new Date(raw.offlineCreatedAt || raw.createdAt);
  const dateIso = getTodayIsoDate(date);
  return {
    ...raw,
    dateIso,
    dateBucket: dateIso === getTodayIsoDate() ? 'today' : 'month',
    createdAt: formatCurrentTimestamp(date),
    customer: customers.find((c) => c.id === raw.customerId) ?? null,
    subtotal: Number(raw.subtotal),
    discountAmount: Number(raw.discountAmount),
    totalSavings: Number(raw.totalSavings),
    total: Number(raw.total),
    amountPaid: Number(raw.amountPaid),
    changeAmount: Number(raw.changeAmount),
    items: raw.items.map((i) => {
      const isWeighedBulk = Boolean(
        i.isBulk &&
          i.unitLabel?.toUpperCase() === 'KG' &&
          Number(i.baseUnitsPerQty) === 1000
      );
      const packPrice = Number(i.negotiatedPackPrice) || undefined;
      return {
        ...i,
        name: i.itemName,
        qty: Number(i.qty),
        baseUnitsPerQty: Number(i.baseUnitsPerQty),
        isBulk: isWeighedBulk,
        nominalAmount:
          isWeighedBulk && !i.isNegotiated && packPrice ? packPrice : undefined,
        unitPrice: Number(i.unitPrice),
        standardUnitPrice: Number(i.standardUnitPrice),
        internalUnitCost: Number(i.internalUnitCost ?? 0),
        returnedQty: Number(i.returnedQty ?? 0),
        negotiatedPackQty: Number(i.negotiatedPackQty) || undefined,
        negotiatedPackPrice: i.isNegotiated ? packPrice : undefined,
        transferRequest: i.transferFromBranchId
          ? {
              fromBranchId: i.transferFromBranchId,
              requestedQty: Number(i.qty),
              requestedBaseUnits: Number(i.transferRequestedBaseUnits),
              unitLabel: i.unitLabel,
            }
          : undefined,
      };
    }),
    returns: raw.returns?.map((r) => ({
      ...r,
      refundAmount: Number(r.refundAmount),
      createdAt: formatCurrentTimestamp(new Date(r.createdAt)),
    })),
  };
}

export type ListTransactionsQuery = {
  beforeId?: string;
  page?: number;
  pageSize?: number;
  from?: string;
  to?: string;
  branchId?: string;
  search?: string;
};

export interface ListTransactionsResponse {
  transactions: TransactionDto[];
  nextCursor: string | null;
  page?: number;
  pageSize?: number;
  total?: number;
  hasMore?: boolean;
}

export function listTransactionsApi(
  query?: ListTransactionsQuery,
  signal?: AbortSignal
) {
  return apiRequest<ListTransactionsResponse>(API_ENDPOINTS.pos.history, {
    query,
    signal,
  });
}

export async function submitSaleApi(sale: SaleDto, previous: Transaction | null) {
  const path = previous ? API_ENDPOINTS.pos.revise(previous.id) : API_ENDPOINTS.pos.transactions;
  const body = previous
    ? {
        addedItems: sale.items,
        additionalPaymentMethod: sale.paymentMethod,
        additionalPaid: sale.amountPaid,
      }
    : sale;
  return (await apiRequest<{ transaction: TransactionDto }>(path, { method: 'POST', body }))
    .transaction;
}

export async function returnSaleApi(trx: Transaction, input: ReturnVoidPayload) {
  const active = trx.items.filter((i) => i.qty > (i.returnedQty ?? 0));
  const items = active
    .filter((i) => input.selectedItemIds.includes(i.id))
    .map((i) => ({
      transactionItemId: i.id,
      returnQty: i.qty - (i.returnedQty ?? 0),
    }));
  if (!items.length) throw new Error('Pilih minimal satu barang untuk diretur.');
  return apiRequest<{ transaction: TransactionDto; returnRecord: { isFullVoid: boolean } }>(
    API_ENDPOINTS.pos.returnVoid(trx.id),
    {
      method: 'POST',
      body: {
        reason: input.reason,
        isResellable: input.isResellable,
        isFullVoid: items.length === active.length,
        items,
      },
    }
  );
}
