import { useMemo, useState } from 'react';
import type { DatePresetId } from '@/src/components/DateRangeFilterBar';
import { ReceiptModal } from '@/src/components/modal/pos/ReceiptModal';
import { StoreTransactionDetailCard } from '@/src/components/store-management/transactions/StoreTransactionDetailCard';
import {
  StoreTransactionFilterBar,
  type TransactionsBranchFilter,
} from '@/src/components/store-management/transactions/StoreTransactionFilterBar';
import { StoreTransactionTable } from '@/src/components/store-management/transactions/StoreTransactionTable';
import { useStore } from '@/src/context/StoreContext';
import { getBranchById } from '@/src/data/accounts';
import type { Transaction } from '@/src/types/pos';
import {
  getMonthStartIsoDate,
  getTodayIsoDate,
  matchesDateRange,
} from '@/src/utils/posHelpers';

export function StoreTransactionsPage() {
  const { transactions } = useStore();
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
  const [selectedId, setSelectedId] = useState<string>(transactions[0]?.id ?? '');
  const [reprintTarget, setReprintTarget] = useState<Transaction | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((trx) => {
      if (branchFilter !== 'ALL' && trx.branchId !== branchFilter) return false;
      if (!matchesDateRange(trx, dateRange.startDate, dateRange.endDate)) {
        return false;
      }
      if (!q) return true;
      const branchName = getBranchById(trx.branchId).name.toLowerCase();
      return (
        trx.receiptNumber.toLowerCase().includes(q) ||
        trx.cashierName.toLowerCase().includes(q) ||
        (trx.loggedInCashierName?.toLowerCase().includes(q) ?? false) ||
        branchName.includes(q) ||
        (trx.customer?.name.toLowerCase().includes(q) ?? false) ||
        trx.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [transactions, branchFilter, dateRange, searchQuery]);

  const selectedTrx =
    filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  const getStatusBadge = (trx: Transaction) => {
    if (trx.status === 'void')
      return { label: 'Void', cls: 'bg-red-50 text-red-700 border-red-200' };
    if (trx.status === 'retur_sebagian')
      return {
        label: 'Retur Sebagian',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    if (trx.status === 'tempo')
      return {
        label: 'Tempo / DP',
        cls: 'bg-[#E5EDF0] text-[#435B4D] border-[#C8D5D9]',
      };
    return {
      label: 'Lunas',
      cls: 'bg-[#EAF3E7] text-[#1C342C] border-[#A9CD9E]',
    };
  };

  return (
    <div className="space-y-5">
      <StoreTransactionFilterBar
        branchFilter={branchFilter}
        searchQuery={searchQuery}
        dateRange={dateRange}
        onBranchFilterChange={setBranchFilter}
        onSearchQueryChange={setSearchQuery}
        onDateRangeChange={setDateRange}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <StoreTransactionTable
          transactions={filtered}
          selectedTransactionId={selectedTrx?.id}
          getStatusBadge={getStatusBadge}
          onSelectTransaction={setSelectedId}
        />

        <StoreTransactionDetailCard
          transaction={selectedTrx}
          onReprintReceipt={setReprintTarget}
        />
      </div>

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
