import Dexie, { type Table } from 'dexie';
import { apiRequest } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { OfflineSaleDto, SyncResult } from '@/src/types/apiDto';

interface Pending {
  id: string;
  scope: string;
  payload: OfflineSaleDto;
  lastError?: string;
}

class DexieOfflineQueue extends Dexie {
  pending!: Table<Pending, string>;

  constructor() {
    super('purnakas_offline_db');
    this.version(1).stores({ pending: 'id,scope' });
  }

  async enqueue(scope: string, payload: OfflineSaleDto) {
    await this.pending.add({ id: payload.id, scope, payload });
  }

  async list(scope: string) {
    return this.pending.where('scope').equals(scope).sortBy('payload.offlineCreatedAt');
  }

  async flush(scope: string, signal: AbortSignal) {
    const pending = await this.list(scope);
    for (let i = 0; i < pending.length; i += 100) {
      signal.throwIfAborted();
      const batch = pending.slice(i, i + 100);
      const result = await apiRequest<SyncResult>(API_ENDPOINTS.pos.syncBatch, {
        method: 'POST',
        body: { transactions: batch.map((row) => row.payload) },
        signal,
        timeoutMs: 60000,
      });
      const successes = new Set(result.syncedIds);
      const failures = new Map(result.failedIds.map((f) => [f.id, f.reason]));
      await this.transaction('rw', this.pending, async () => {
        for (const row of batch) {
          if (successes.has(row.id)) await this.pending.delete(row.id);
          else
            await this.pending.update(row.id, {
              lastError: failures.get(row.id) ?? 'Server belum mengonfirmasi transaksi.',
            });
        }
      });
      if (batch.some((row) => !successes.has(row.id))) break;
    }
  }
}

export const offlineQueue = new DexieOfflineQueue();
