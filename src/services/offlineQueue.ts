import { apiRequest, DATA_SOURCE_MODE } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type {
  PosSyncBatchRequestDto,
  PosSyncBatchResponseDto,
  TransactionDto,
} from '@/src/types/apiDto';
import type { Transaction } from '@/src/types/pos';

export interface OfflineTransactionQueueItem {
  id: string; // UUID v4 primary key transaksi (idempotency key)
  offlineCreatedAt: string; // ISO-8601 untuk urutan FIFO
  payload: Transaction;
  retryCount: number;
  lastError?: string;
}

export interface OfflineSyncBatchResult {
  syncedIds: string[];
  failedIds: string[];
  remainingCount: number;
}

export interface IOfflineQueue {
  enqueue: (transaction: Transaction) => OfflineTransactionQueueItem;
  listPendingFifo: () => OfflineTransactionQueueItem[];
  markSynced: (transactionIds: string[]) => void;
  markFailed: (transactionId: string, errorMessage: string) => void;
  clear: () => void;
  count: () => number;
  flushFifo: (
    toDto: (trx: Transaction) => TransactionDto
  ) => Promise<OfflineSyncBatchResult>;
}

/**
 * Implementasi antrean offline in-memory FIFO.
 * Kontrak IOfflineQueue dirancang agar pada tahap PWA dapat langsung diganti
 * ke Dexie.js / IndexedDB tanpa mengubah kode pemanggil di POS atau context.
 */
class InMemoryOfflineQueue implements IOfflineQueue {
  private queue: OfflineTransactionQueueItem[] = [];

  enqueue(transaction: Transaction): OfflineTransactionQueueItem {
    const item: OfflineTransactionQueueItem = {
      id: transaction.id,
      offlineCreatedAt: transaction.offlineCreatedAt ?? new Date().toISOString(),
      payload: transaction,
      retryCount: 0,
    };
    this.queue = [...this.queue.filter((q) => q.id !== item.id), item];
    return item;
  }

  listPendingFifo(): OfflineTransactionQueueItem[] {
    return [...this.queue].sort((a, b) =>
      a.offlineCreatedAt.localeCompare(b.offlineCreatedAt)
    );
  }

  markSynced(transactionIds: string[]): void {
    const idSet = new Set(transactionIds);
    this.queue = this.queue.filter((item) => !idSet.has(item.id));
  }

  markFailed(transactionId: string, errorMessage: string): void {
    this.queue = this.queue.map((item) =>
      item.id === transactionId
        ? {
            ...item,
            retryCount: item.retryCount + 1,
            lastError: errorMessage,
          }
        : item
    );
  }

  clear(): void {
    this.queue = [];
  }

  count(): number {
    return this.queue.length;
  }

  async flushFifo(
    toDto: (trx: Transaction) => TransactionDto
  ): Promise<OfflineSyncBatchResult> {
    const pending = this.listPendingFifo();
    if (pending.length === 0) {
      return { syncedIds: [], failedIds: [], remainingCount: 0 };
    }

    if (DATA_SOURCE_MODE === 'mock') {
      const syncedIds = pending.map((item) => item.id);
      this.markSynced(syncedIds);
      return { syncedIds, failedIds: [], remainingCount: 0 };
    }

    try {
      const requestBody: PosSyncBatchRequestDto = {
        transactions: pending.map((item) => toDto(item.payload)),
      };
      const response = await apiRequest<PosSyncBatchResponseDto>(
        API_ENDPOINTS.pos.syncBatch,
        {
          method: 'POST',
          body: requestBody,
        }
      );
      this.markSynced(response.syncedIds);
      const failedIds = response.failedIds ?? [];
      for (const failedId of failedIds) {
        this.markFailed(failedId, 'Gagal sinkronisasi batch ke server.');
      }
      return {
        syncedIds: response.syncedIds,
        failedIds,
        remainingCount: this.count(),
      };
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Gagal mengirim batch offline.';
      for (const item of pending) {
        this.markFailed(item.id, msg);
      }
      return {
        syncedIds: [],
        failedIds: pending.map((i) => i.id),
        remainingCount: this.count(),
      };
    }
  }
}

export const offlineTransactionQueue: IOfflineQueue =
  new InMemoryOfflineQueue();
