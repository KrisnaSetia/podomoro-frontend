import { INITIAL_TRANSACTIONS } from '@/src/data/posData';
import { roundCostPrecision } from '@/src/domain/unitConversion';
import { apiRequest, DATA_SOURCE_MODE } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import {
  offlineTransactionQueue,
  type OfflineSyncBatchResult,
} from '@/src/services/offlineQueue';
import type { TransactionDto } from '@/src/types/apiDto';
import type { Transaction } from '@/src/types/pos';
import { generateUuidV4 } from '@/src/utils/posHelpers';

export interface PosSubmitResult {
  transaction: Transaction;
  queuedOffline: boolean;
}

export function mapTransactionToDto(transaction: Transaction): TransactionDto {
  const paymentMethodDto =
    transaction.paymentMethod === 'tunai'
      ? 'cash'
      : transaction.referenceNumber?.toUpperCase().startsWith('QRIS')
      ? 'qris'
      : 'transfer';

  return {
    id: transaction.id,
    invoice_number: transaction.receiptNumber,
    branch_id: transaction.branchId,
    cashier_name: transaction.cashierName,
    logged_in_cashier_name: transaction.loggedInCashierName ?? null,
    customer_id: transaction.customer?.id ?? null,
    subtotal: Math.round(transaction.subtotal),
    discount_amount: Math.round(transaction.discountAmount),
    total_amount: Math.round(transaction.total),
    amount_paid: Math.round(transaction.amountPaid),
    change_amount: Math.round(transaction.changeAmount),
    payment_method: paymentMethodDto,
    reference_number: transaction.referenceNumber ?? null,
    status: transaction.status === 'lunas' ? 'completed' : 'returned',
    revision_count: transaction.revisionCount,
    offline_created_at: transaction.offlineCreatedAt ?? null,
    synced_at: transaction.syncedAt ?? null,
    items: transaction.items.map((item) => ({
      id: item.id,
      transaction_id: transaction.id,
      product_id: item.productId,
      unit_id: item.unitId,
      variant_id: item.variantId ?? null,
      item_name: item.name,
      qty_sold: roundCostPrecision(item.qty, 4),
      conversion_rate: roundCostPrecision(item.baseUnitsPerQty, 4),
      qty_base_deducted: item.isCustom
        ? 0
        : roundCostPrecision(item.qty * item.baseUnitsPerQty, 4),
      unit_price: Math.round(item.unitPrice),
      cost_price_snapshot: roundCostPrecision(item.internalUnitCost, 4),
      subtotal: Math.round(item.qty * item.unitPrice),
      is_custom: Boolean(item.isCustom),
      is_negotiated: Boolean(item.isNegotiated),
      transfer_from_branch_id: item.transferRequest?.fromBranchId ?? null,
      transfer_requested_base_units: item.transferRequest
        ? roundCostPrecision(item.transferRequest.requestedBaseUnits, 4)
        : 0,
    })),
  };
}

export interface IPosService {
  getInitialTransactions: () => Transaction[];
  createTransactionId: () => string;
  submitTransaction: (
    transaction: Transaction,
    isOnline: boolean
  ) => Promise<PosSubmitResult>;
  syncPendingOfflineTransactions: () => Promise<OfflineSyncBatchResult>;
  getPendingOfflineCount: () => number;
}

const mockPosService: IPosService = {
  getInitialTransactions: () => INITIAL_TRANSACTIONS,

  createTransactionId: () => generateUuidV4(),

  async submitTransaction(transaction, isOnline) {
    if (!isOnline) {
      const offlineTrx: Transaction = {
        ...transaction,
        offlineCreatedAt:
          transaction.offlineCreatedAt ?? new Date().toISOString(),
        syncedAt: null,
      };
      offlineTransactionQueue.enqueue(offlineTrx);
      return { transaction: offlineTrx, queuedOffline: true };
    }

    return {
      transaction: {
        ...transaction,
        syncedAt: transaction.syncedAt ?? new Date().toISOString(),
      },
      queuedOffline: false,
    };
  },

  async syncPendingOfflineTransactions() {
    return offlineTransactionQueue.flushFifo(mapTransactionToDto);
  },

  getPendingOfflineCount: () => offlineTransactionQueue.count(),
};

const apiPosService: IPosService = {
  ...mockPosService,

  async submitTransaction(transaction, isOnline) {
    if (!isOnline) {
      const offlineTrx: Transaction = {
        ...transaction,
        offlineCreatedAt:
          transaction.offlineCreatedAt ?? new Date().toISOString(),
        syncedAt: null,
      };
      offlineTransactionQueue.enqueue(offlineTrx);
      return { transaction: offlineTrx, queuedOffline: true };
    }

    await apiRequest<TransactionDto>(API_ENDPOINTS.pos.transactions, {
      method: 'POST',
      body: mapTransactionToDto(transaction),
    });

    return {
      transaction: {
        ...transaction,
        syncedAt: new Date().toISOString(),
      },
      queuedOffline: false,
    };
  },
};

export const posService: IPosService =
  DATA_SOURCE_MODE === 'api' ? apiPosService : mockPosService;
