import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { DatePresetId } from '@/src/components/DateRangeFilterBar';
import { ReceiptModal } from '@/src/components/modal/pos/ReceiptModal';
import {
  StoreTransactionFilterBar,
  type TransactionsBranchFilter,
} from '@/src/components/store-management/transactions/StoreTransactionFilterBar';
import { StoreTransactionTable } from '@/src/components/store-management/transactions/StoreTransactionTable';
import { usePartners } from '@/src/context/PartnerContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { listTransactionsApi, normalizeTransaction } from '@/src/services/posService';
import type { TransactionDto } from '@/src/types/apiDto';
import type { Transaction } from '@/src/types/pos';
import { getMonthStartIsoDate, getTodayIsoDate } from '@/src/utils/posHelpers';

export function StoreTransactionsPage() {
  const { getBranchInfo, activeBranches } = useSettings();
  const { customers } = usePartners();
  const { showToast } = useUiFeedback();

  const [branchFilter, setBranchFilter] =
    useState<TransactionsBranchFilter>('ALL');
  const [dateRange, setDateRange] = useState<{
    preset: DatePresetId;
    startDate: string;
    endDate: string;
  }>(() => ({
    preset: 'month',
    startDate: getMonthStartIsoDate(),
    endDate: getTodayIsoDate(),
  }));
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [rawRows, setRawRows] = useState<TransactionDto[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reprintTarget, setReprintTarget] = useState<Transaction | null>(null);

  const effectiveBranchFilter: TransactionsBranchFilter =
    branchFilter !== 'ALL' && !activeBranches.some((b) => b.id === branchFilter)
      ? 'ALL'
      : branchFilter;

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);

    void listTransactionsApi(
      {
        page,
        pageSize,
        branchId:
          effectiveBranchFilter === 'ALL' ? undefined : effectiveBranchFilter,
        from: dateRange.startDate
          ? new Date(dateRange.startDate + 'T00:00:00').toISOString()
          : undefined,
        to: dateRange.endDate
          ? new Date(dateRange.endDate + 'T23:59:59.999').toISOString()
          : undefined,
        search: deferredSearch.trim() || undefined,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setRawRows(res.transactions);
        setTotalItems(res.total ?? res.transactions.length);
        setHasMore(Boolean(res.hasMore));
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Gagal memuat riwayat transaksi.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [
    page,
    pageSize,
    effectiveBranchFilter,
    dateRange.startDate,
    dateRange.endDate,
    deferredSearch,
    showToast,
  ]);

  const rows = useMemo(
    () =>
      rawRows.map((t) => ({
        ...normalizeTransaction(t, customers),
        branchName: getBranchInfo(t.branchId).name,
      })),
    [rawRows, customers, getBranchInfo]
  );

  const selectedTrx = useMemo(
    () =>
      selectedId ? rows.find((t) => t.id === selectedId) ?? null : null,
    [rows, selectedId]
  );

  const getStatusBadge = useCallback((trx: Transaction) => {
    if (trx.status === 'void' || trx.status === 'retur_sebagian') {
      return {
        label: 'Retur',
        cls: 'bg-red-50 text-red-700 border-red-200',
      };
    }
    return {
      label: 'Lunas',
      cls: 'bg-[#EAF3E7] text-[#1C342C] border-[#A9CD9E]',
    };
  }, []);

  const handleBranchFilterChange = useCallback(
    (next: TransactionsBranchFilter) => {
      setBranchFilter(next);
      setPage(1);
      setSelectedId(null);
    },
    []
  );

  const handleSearchQueryChange = useCallback((next: string) => {
    setSearchQuery(next);
    setPage(1);
    setSelectedId(null);
  }, []);

  const handleDateRangeChange = useCallback(
    (next: { preset: DatePresetId; startDate: string; endDate: string }) => {
      setDateRange(next);
      setPage(1);
      setSelectedId(null);
    },
    []
  );

  const handlePageChange = useCallback((nextPage: number) => {
    setPage(nextPage);
    setSelectedId(null);
  }, []);

  const handlePageSizeChange = useCallback((nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPage(1);
    setSelectedId(null);
  }, []);

  return (
    <div className="space-y-5">
      <StoreTransactionFilterBar
        branchFilter={effectiveBranchFilter}
        searchQuery={searchQuery}
        dateRange={dateRange}
        onBranchFilterChange={handleBranchFilterChange}
        onSearchQueryChange={handleSearchQueryChange}
        onDateRangeChange={handleDateRangeChange}
      />

      <StoreTransactionTable
        transactions={rows}
        selectedTransactionId={selectedId}
        selectedTransaction={selectedTrx}
        getStatusBadge={getStatusBadge}
        onSelectTransaction={setSelectedId}
        onReprintReceipt={setReprintTarget}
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

      {reprintTarget && (
        <ReceiptModal
          transaction={reprintTarget}
          bannerLabel="SALINAN CETAK ULANG"
          onClose={() => setReprintTarget(null)}
        />
      )}
    </div>
  );
}
