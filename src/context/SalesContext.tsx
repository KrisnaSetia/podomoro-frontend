import {
  createContext,
  useContext,
  useCallback,
  useState,
  useRef,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { useWorkspace, errorMessage } from '@/src/context/StoreHydrationBridge';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { useSession } from '@/src/context/SessionContext';
import { offlineQueue } from '@/src/services/offlineQueue';
import {
  listTransactionsApi,
  normalizeTransaction,
  returnSaleApi,
  submitSaleApi,
  toSaleDto,
} from '@/src/services/posService';
import type { HeldCart, Transaction, Product, Customer } from '@/src/types/pos';
import type { CheckoutPayload, OfflineSaleDto, ReturnVoidPayload } from '@/src/types/apiDto';
import { calculateCartTotals } from '@/src/domain/pricingGuard';
import {
  formatCurrentTimestamp,
  generateOfflineReceiptNumber,
  generateUuidV4,
  getTodayIsoDate,
} from '@/src/utils/posHelpers';

function preview(sale: OfflineSaleDto, products: Product[], customers: Customer[]): Transaction {
  const when = new Date(sale.offlineCreatedAt);
  const items = sale.items.map((item, index) => {
    const product = products.find((p) => p.id === item.productId);
    const unit = product?.units.find((u) => u.id === item.unitId);
    const variant = product?.variants?.find((v) => v.id === item.variantId);
    const bundle = product?.bundles?.find((b) => b.id === item.bundleId);
    const standardPrice = bundle?.price ?? variant?.price ?? unit?.price ?? item.unitPrice;
    return {
      ...item,
      id: sale.id + '-' + index,
      name: item.itemName,
      unitLabel: item.weighed ? 'KG' : (bundle?.label ?? unit?.label ?? 'Custom'),
      isBulk: item.weighed,
      nominalAmount:
        item.weighed && !item.isNegotiated && item.nominalAmount
          ? item.nominalAmount
          : undefined,
      variantName: variant?.variantName,
      standardUnitPrice:
        item.weighed && !item.isNegotiated && item.nominalAmount
          ? item.unitPrice
          : item.weighed && unit?.conversion
          ? Math.round((standardPrice * 1000) / unit.conversion)
          : standardPrice,
      internalUnitCost: 0,
      baseUnitsPerQty: item.weighed ? 1000 : (bundle?.baseUnitsDeducted ?? unit?.conversion ?? 0),
      transferRequest: undefined,
    };
  });
  const { subtotal, discountAmount, totalSavings, total } = calculateCartTotals(
    items,
    sale.discount
  );
  return {
    ...sale,
    items,
    subtotal,
    discountAmount,
    totalSavings,
    total,
    changeAmount: sale.amountPaid - total,
    customer: customers.find((c) => c.id === sale.customerId) ?? null,
    createdAt: formatCurrentTimestamp(when),
    dateIso: getTodayIsoDate(when),
    dateBucket: getTodayIsoDate(when) === getTodayIsoDate() ? 'today' : 'month',
    revisionCount: 1,
    status: 'lunas',
    syncedAt: null,
    discountLabel: sale.discount?.label,
  };
}

function useSalesState() {
  const { scope, data, refresh, mutate } = useWorkspace();
  const { currentUser, isOnline } = useSession();
  const { showToast } = useUiFeedback();
  const [pending, setPending] = useState<OfflineSaleDto[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const holdingKey = 'purnakas_held:' + scope;
  const [heldCarts, setHeld] = useState<HeldCart[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(holdingKey) ?? '[]');
    } catch {
      return [];
    }
  });
  useEffect(() => {
    if (scope) sessionStorage.setItem(holdingKey, JSON.stringify(heldCarts));
  }, [scope, holdingKey, heldCarts]);

  const sync = useCallback(async () => {
    if (!scope || controller.current) return;
    const job = new AbortController();
    controller.current = job;
    try {
      let rows = await offlineQueue.list(scope);
      if (job.signal.aborted) return;
      setPending(rows.map((r) => r.payload));
      if (!isOnline || !rows.length) return;
      setSyncing(true);
      await offlineQueue.flush(scope, job.signal);
      rows = await offlineQueue.list(scope);
      if (job.signal.aborted) return;
      await refresh();
      setPending(rows.map((r) => r.payload));
      const failed = rows.find((r) => r.lastError);
      setSyncError(failed?.lastError ?? '');
      if (failed) showToast('warning', failed.lastError ?? 'Transaksi belum tersinkron.');
      else showToast('success', 'Transaksi offline berhasil disinkronkan.');
    } catch (e) {
      if (!job.signal.aborted) {
        setSyncError(errorMessage(e));
        showToast('error', errorMessage(e), 'Antrean offline perlu diperiksa');
        const rows = await offlineQueue.list(scope).catch(() => null);
        if (rows) setPending(rows.map((r) => r.payload));
      }
    } finally {
      if (controller.current === job) {
        controller.current = null;
        setSyncing(false);
      }
    }
  }, [scope, isOnline, refresh, showToast]);
  useEffect(() => {
    void sync();
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [sync]);

  const pendingOffline = useMemo(
    () =>
      pending
        .filter((p) => !data.transactions.some((t) => t.id === p.id))
        .map((p) => preview(p, data.products, data.customers)),
    [pending, data]
  );

  async function completeSale(input: CheckoutPayload) {
    if (!currentUser) throw new Error('Sesi telah berakhir.');
    const previous = input.editingTransaction;
    const sale = toSaleDto(input, input.id);
    if (!isOnline) {
      if (previous || sale.items.some((i) => i.transferRequest))
        throw new Error('Revisi dan transfer stok memerlukan koneksi online.');
      const branch = data.branches.find((b) => b.id === sale.branchId);
      const branchShortCode = branch?.shortCode || branch?.code || 'CB';
      const offlineCreatedAt = new Date();
      const payload = {
        ...sale,
        cashierName: currentUser.fullName,
        receiptNumber: generateOfflineReceiptNumber(branchShortCode, offlineCreatedAt),
        offlineCreatedAt: offlineCreatedAt.toISOString(),
      };
      await offlineQueue.enqueue(scope, payload);
      setPending((rows) => [...rows, payload]);
      return {
        transaction: preview(payload, data.products, data.customers),
        bannerLabel: undefined,
      };
    }
    if (previous?.offlineCreatedAt && !previous.syncedAt)
      throw new Error('Sinkronkan nota sebelum merevisi.');
    const raw = await mutate(() => submitSaleApi(sale, previous), true);
    const transaction = normalizeTransaction(raw, data.customers);
    if (previous) {
      transaction.revisionPreviousTotal = previous.total;
      transaction.revisionAdditionalDue = transaction.total - previous.total;
      transaction.revisionAdditionalPaid = input.amountPaid;
    }
    return {
      transaction,
      bannerLabel: previous ? 'REVISI KE-' + transaction.revisionCount : undefined,
    };
  }

  async function processReturnVoid(input: ReturnVoidPayload, trx: Transaction) {
    if (trx.id !== input.transactionId || (trx.offlineCreatedAt && !trx.syncedAt)) {
      throw new Error('Sinkronkan nota sebelum melakukan retur.');
    }
    const result = await mutate(() => returnSaleApi(trx, input), true);
    return {
      isFullVoid: result.returnRecord.isFullVoid,
      receiptNumber: trx.receiptNumber,
      restoredStock: input.isResellable,
      returnedCount: input.selectedItemIds.length,
    };
  }

  return {
    transactions: useMemo(
      () => [...pendingOffline].reverse().concat(data.transactions),
      [pendingOffline, data.transactions]
    ),
    heldCarts,
    pendingOffline,
    pendingOfflineCount: pending.length,
    sync,
    syncError,
    syncing,
    completeSale,
    processReturnVoid,
    holdCart(input: Omit<HeldCart, 'id' | 'heldAt'>) {
      const cart = { ...input, id: generateUuidV4(), heldAt: formatCurrentTimestamp() };
      setHeld((rows) => [cart, ...rows]);
      return cart;
    },
    removeHeldCart(id: string) {
      setHeld((rows) => rows.filter((row) => row.id !== id));
    },
  };
}

const SalesContext = createContext<ReturnType<typeof useSalesState> | null>(null);
export function SalesProvider({ children }: { children: ReactNode }) {
  return <SalesContext.Provider value={useSalesState()}>{children}</SalesContext.Provider>;
}
export function useSales() {
  const sales = useContext(SalesContext);
  if (!sales) throw new Error('SalesProvider tidak ditemukan.');
  return sales;
}

// Keep the latest receipts available offline. Fetch earlier pages only while viewing history.
export function useTransactionHistory(start: string, end: string, branchId?: string) {
  const { transactions } = useSales();
  const { isOnline } = useSession();
  const { data } = useWorkspace();
  const { showToast } = useUiFeedback();
  const [earlier, setEarlier] = useState<Transaction[]>([]);

  useEffect(() => {
    setEarlier([]);
    if (!isOnline || !data.historyCursor) return;
    const oldest = data.transactions.at(-1);
    if (start && oldest?.dateIso && oldest.dateIso < start) return;
    const request = new AbortController();
    const load = async () => {
      const rows: Transaction[] = [];
      const names = new Map(data.branches.map((b) => [b.id, b.name]));
      const from = start ? new Date(start + 'T00:00:00').toISOString() : undefined;
      const to = end ? new Date(end + 'T23:59:59.999').toISOString() : undefined;
      let cursor = data.historyCursor;
      while (cursor && !request.signal.aborted) {
        const page = await listTransactionsApi(
          { beforeId: cursor, from, to, branchId },
          request.signal
        );
        for (const t of page.transactions) {
          rows.push({
            ...normalizeTransaction(t, data.customers),
            branchName: names.get(t.branchId),
          });
        }
        cursor = page.nextCursor;
      }
      if (!request.signal.aborted) setEarlier(rows);
    };
    void load().catch((error) => {
      if (!request.signal.aborted)
        showToast('error', errorMessage(error), 'Riwayat lama belum dimuat');
    });
    return () => request.abort();
  }, [data, start, end, branchId, isOnline, showToast]);

  return useMemo(() => transactions.concat(earlier), [transactions, earlier]);
}
