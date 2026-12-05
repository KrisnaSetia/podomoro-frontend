import { useMemo, useState } from 'react';
import { ReturnVoidModal } from '@/src/components/modal/pos/ReturnVoidModal';
import { TransactionDetailPanel } from '@/src/components/pos/TransactionDetailPanel';
import {
  TransactionHistoryList,
  type HistoryDateFilterMode,
} from '@/src/components/pos/TransactionHistoryList';
import { getBranchById } from '@/src/data/accounts';
import type { BranchId, UserAccount } from '@/src/types/auth';
import type { Transaction } from '@/src/types/pos';
import {
  getTodayIsoDate,
  matchesDateRange,
  shiftIsoDate,
} from '@/src/utils/posHelpers';

interface TransactionHistoryPageProps {
  activeBranchId: BranchId;
  currentUser: UserAccount;
  transactions: Transaction[];
  onReprintReceipt: (trx: Transaction) => void;
  onEditAddItems: (trx: Transaction) => void;
  onConfirmReturnVoid: (payload: {
    transactionId: string;
    selectedItemIds: string[];
    reason: string;
    cashierName: string;
    loggedInCashierName?: string;
    isResellable: boolean;
  }) => void;
}

export function TransactionHistoryPage({
  activeBranchId,
  currentUser,
  transactions,
  onReprintReceipt,
  onEditAddItems,
  onConfirmReturnVoid,
}: TransactionHistoryPageProps) {
  const activeBranch = getBranchById(activeBranchId);

  const [dateFilterMode, setDateFilterMode] =
    useState<HistoryDateFilterMode>('today');
  const [specificDate, setSpecificDate] = useState<string>(() =>
    getTodayIsoDate()
  );

  const dateBounds = useMemo(() => {
    const today = getTodayIsoDate();
    if (dateFilterMode === 'today') return { start: today, end: today };
    if (dateFilterMode === 'yesterday') {
      const yst = shiftIsoDate(-1);
      return { start: yst, end: yst };
    }
    if (dateFilterMode === '7days') {
      return { start: shiftIsoDate(-6), end: today };
    }
    return { start: specificDate, end: specificDate };
  }, [dateFilterMode, specificDate]);

  const branchTransactions = useMemo(
    () =>
      transactions.filter(
        (trx) =>
          trx.branchId === activeBranchId &&
          matchesDateRange(trx, dateBounds.start, dateBounds.end)
      ),
    [transactions, activeBranchId, dateBounds]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    branchTransactions[0]?.id ?? ''
  );
  const [showReturnModal, setShowReturnModal] = useState(false);

  const filteredTransactions = branchTransactions.filter((trx) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      trx.receiptNumber.toLowerCase().includes(q) ||
      trx.cashierName.toLowerCase().includes(q) ||
      (trx.customer?.name.toLowerCase().includes(q) ?? false) ||
      trx.items.some((item) => item.name.toLowerCase().includes(q))
    );
  });

  const selectedTrx =
    filteredTransactions.find((t) => t.id === selectedId) ??
    filteredTransactions[0] ??
    null;

  const getStatusLabel = (trx: Transaction) => {
    if (trx.status === 'void') return 'Void / Dibatalkan';
    if (trx.status === 'retur_sebagian') return 'Sebagian Retur';
    if (trx.status === 'tempo') return 'Tempo / DP';
    return 'Lunas';
  };

  const getStatusClass = (trx: Transaction) => {
    if (trx.status === 'void')
      return 'bg-red-50 text-red-700 border-red-200';
    if (trx.status === 'retur_sebagian')
      return 'bg-amber-50 text-amber-800 border-amber-200';
    if (trx.status === 'tempo')
      return 'bg-[#E5EDF0] text-[#435B4D] border-[#C8D5D9]';
    return 'bg-[#EAF3E7] text-[#1C342C] border-[#A9CD9E]';
  };

  return (
    <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden bg-[#F6F5F0]">
      <TransactionHistoryList
        branchName={activeBranch.name}
        transactions={filteredTransactions}
        selectedTransactionId={selectedTrx?.id}
        dateFilterMode={dateFilterMode}
        specificDate={specificDate}
        searchQuery={searchQuery}
        getStatusLabel={getStatusLabel}
        getStatusClass={getStatusClass}
        onChangeDateFilterMode={setDateFilterMode}
        onChangeSpecificDate={setSpecificDate}
        onChangeSearchQuery={setSearchQuery}
        onSelectTransaction={setSelectedId}
      />

      <TransactionDetailPanel
        transaction={selectedTrx}
        getStatusLabel={getStatusLabel}
        getStatusClass={getStatusClass}
        onReprintReceipt={onReprintReceipt}
        onEditAddItems={onEditAddItems}
        onOpenReturnModal={() => setShowReturnModal(true)}
      />

      {showReturnModal && selectedTrx && (
        <ReturnVoidModal
          activeBranchId={activeBranchId}
          currentUser={currentUser}
          transaction={selectedTrx}
          onClose={() => setShowReturnModal(false)}
          onConfirmReturnVoid={onConfirmReturnVoid}
        />
      )}
    </main>
  );
}
