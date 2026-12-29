import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import type { DatePresetId } from '@/src/components/DateRangeFilterBar';
import { ReceiptModal } from '@/src/components/modal/pos/ReceiptModal';
import {
  StoreTransactionFilterBar,
  type TransactionsBranchFilter,
} from '@/src/components/store-management/transactions/StoreTransactionFilterBar';
import { StoreTransactionTable } from '@/src/components/store-management/transactions/StoreTransactionTable';
import { useTransactionHistory } from '@/src/context/SalesContext';
import { useSettings } from '@/src/context/SettingsContext';
import type { Transaction } from '@/src/types/pos';
import {
  getMonthStartIsoDate,
  getTodayIsoDate,
  matchesDateRange,
} from '@/src/utils/posHelpers';

export function StoreTransactionsPage() {
  const { getBranchInfo, activeBranches } = useSettings();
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reprintTarget, setReprintTarget] = useState<Transaction | null>(null);

  const effectiveBranchFilter: TransactionsBranchFilter =
    branchFilter !== 'ALL' && !activeBranches.some((b) => b.id === branchFilter)
      ? 'ALL'
      : branchFilter;

  const transactions = useTransactionHistory(
    dateRange.startDate,
    dateRange.endDate,
    effectiveBranchFilter === 'ALL' ? undefined : effectiveBranchFilter
  );
  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return transactions.filter((trx) => {
      if (effectiveBranchFilter !== 'ALL' && trx.branchId !== effectiveBranchFilter)
        return false;
      if (!matchesDateRange(trx, dateRange.startDate, dateRange.endDate)) {
        return false;
      }
      if (!q) return true;
      const branchName = getBranchInfo(trx.branchId).name.toLowerCase();
      return (
        trx.receiptNumber.toLowerCase().includes(q) ||
        trx.cashierName.toLowerCase().includes(q) ||
        (trx.loggedInCashierName?.toLowerCase().includes(q) ?? false) ||
        branchName.includes(q) ||
        (trx.customer?.name.toLowerCase().includes(q) ?? false) ||
        trx.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [transactions, effectiveBranchFilter, dateRange, deferredSearch, getBranchInfo]);

  const selectedTrx = useMemo(
    () =>
      selectedId
        ? transactions.find((t) => t.id === selectedId) ?? null
        : null,
    [transactions, selectedId]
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
      setSelectedId(null);
    },
    []
  );

  const handleSearchQueryChange = useCallback((next: string) => {
    setSearchQuery(next);
    setSelectedId(null);
  }, []);

  const handleDateRangeChange = useCallback(
    (next: { preset: DatePresetId; startDate: string; endDate: string }) => {
      setDateRange(next);
      setSelectedId(null);
    },
    []
  );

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
        transactions={filtered}
        selectedTransactionId={selectedId}
        selectedTransaction={selectedTrx}
        getStatusBadge={getStatusBadge}
        onSelectTransaction={setSelectedId}
        onReprintReceipt={setReprintTarget}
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
