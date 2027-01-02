import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  TransferFilterBar,
  type TransferFilter,
  type TransferFilterTab,
} from '@/src/components/store-management/transfer/TransferFilterBar';
import { TransferTable } from '@/src/components/store-management/transfer/TransferTable';
import { useCatalog } from '@/src/context/CatalogContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { listStockTransfersPagedApi } from '@/src/services/inventoryService';
import type { StockTransfer } from '@/src/types/pos';
import { formatCurrentTimestamp } from '@/src/utils/posHelpers';

export function TransferStockPage() {
  const { products } = useCatalog();
  const { getBranchInfo } = useSettings();
  const { showToast } = useUiFeedback();

  const [statusFilter, setStatusFilter] = useState<TransferFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [rawTransfers, setRawTransfers] = useState<StockTransfer[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [counts, setCounts] = useState({ all: 0, berhasil: 0, refund: 0 });
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(
    null
  );

  const productNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      map.set(p.id, p.name);
    }
    return map;
  }, [products]);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);

    void listStockTransfersPagedApi(
      {
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        search: deferredSearch.trim() || undefined,
        page,
        pageSize,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setRawTransfers(res.transfers);
        setTotalItems(res.total);
        if (res.counts) {
          setCounts(res.counts);
        } else {
          setCounts((prev) => ({
            ...prev,
            ...(statusFilter === 'ALL' ? { all: res.total } : {}),
            ...(statusFilter === 'BERHASIL' ? { berhasil: res.total } : {}),
            ...(statusFilter === 'REFUND' ? { refund: res.total } : {}),
          }));
        }
        setHasMore(res.hasMore);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Gagal memuat riwayat transfer stok.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [statusFilter, deferredSearch, page, pageSize, showToast]);

  const rows = useMemo(
    () =>
      rawTransfers.map((t) => ({
        ...t,
        createdAt: formatCurrentTimestamp(new Date(t.createdAt)),
        qty: Number(t.qty),
        totalBaseUnits: Number(t.totalBaseUnits),
        unitConversion: Number(t.unitConversion),
        productName: productNameMap.get(t.productId) ?? t.productName ?? 'Barang',
        fromBranchName: getBranchInfo(t.fromBranchId).name,
        toBranchName: getBranchInfo(t.toBranchId).name,
      })),
    [rawTransfers, productNameMap, getBranchInfo]
  );

  const selectedTransfer = useMemo(
    () =>
      selectedTransferId
        ? rows.find((t) => t.id === selectedTransferId) ?? null
        : null,
    [rows, selectedTransferId]
  );

  const filterTabs: TransferFilterTab[] = [
    { id: 'ALL', label: 'Semua', count: counts.all },
    { id: 'BERHASIL', label: 'Berhasil', count: counts.berhasil },
    {
      id: 'REFUND',
      label: 'Refund',
      count: counts.refund,
      tone: 'danger',
    },
  ];

  const handleSearchChange = useCallback((next: string) => {
    setSearchQuery(next);
    setPage(1);
    setSelectedTransferId(null);
  }, []);

  const handleSelectFilter = useCallback((next: TransferFilter) => {
    setStatusFilter(next);
    setPage(1);
    setSelectedTransferId(null);
  }, []);

  const handlePageChange = useCallback((nextPage: number) => {
    setPage(nextPage);
    setSelectedTransferId(null);
  }, []);

  const handlePageSizeChange = useCallback((nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPage(1);
    setSelectedTransferId(null);
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
          Transfer Stok Antar Cabang
        </h1>
        <p className="text-sm text-[#526B65] mt-0.5">
          Monitoring Perpindahan Stok Antar Cabang
        </p>
      </div>

      {/* Search Bar & Status Filter Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-[#6F866C] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Cari kode transfer atau nomor nota..."
            className="w-full min-h-[46px] pl-11 pr-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] placeholder:text-[#6F866C]/80 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => handleSearchChange('')}
              aria-label="Hapus pencarian transfer"
              className="w-9 h-9 rounded-lg text-[#526B65] hover:bg-[#EFEFE8] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <TransferFilterBar
          tabs={filterTabs}
          statusFilter={statusFilter}
          onSelectFilter={handleSelectFilter}
        />
      </div>

      <TransferTable
        transfers={rows}
        selectedTransferId={selectedTransferId}
        selectedTransfer={selectedTransfer}
        searchQuery={searchQuery}
        onSelectTransfer={setSelectedTransferId}
        isLoading={isLoading}
        pagination={{
          page,
          pageSize,
          totalItems,
          hasNextPage: hasMore,
          onPageChange: handlePageChange,
          onPageSizeChange: handlePageSizeChange,
          isLoading,
        }}
      />
    </div>
  );
}
