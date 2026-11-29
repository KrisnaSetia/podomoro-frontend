import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Award, Clock, Search, UserPlus, Users, X } from 'lucide-react';
import { AddCustomerModal } from '@/src/components/modal/store-management/AddCustomerModal';
import { RecordInstallmentModal } from '@/src/components/modal/store-management/RecordInstallmentModal';
import { CustomerDebtList } from '@/src/components/store-management/customers/CustomerDebtList';
import { CustomerDirectoryTable } from '@/src/components/store-management/customers/CustomerDirectoryTable';
import { TopSpenderList } from '@/src/components/store-management/customers/TopSpenderList';
import { useStore } from '@/src/context/StoreContext';
import { getBranchById } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type { Transaction } from '@/src/types/pos';

type SubTab = 'directory' | 'debt' | 'top_spender';

export function CustomersDebtPage() {
  const {
    customers,
    transactions,
    toggleCustomerActive,
    openConfirmDialog,
    showToast,
  } = useStore();
  const [subTab, setSubTab] = useState<SubTab>('directory');
  const [branchFilter, setBranchFilter] = useState<'ALL' | BranchId>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);

  const [showAddModal, setShowAddModal] = useState(false);
  const [installmentTarget, setInstallmentTarget] = useState<Transaction | null>(
    null
  );

  // Enrich customers with live POS total spend and active debt
  const enrichedCustomers = useMemo(() => {
    return customers.map((cust) => {
      const custTrx = transactions.filter(
        (t) => t.status !== 'void' && t.customer?.id === cust.id
      );
      const posSpend = custTrx.reduce((sum, t) => sum + t.total, 0);
      const activeDebt = custTrx.reduce((sum, t) => sum + t.remainingDebt, 0);
      const totalSpend = cust.initialMonthlySpend + posSpend;

      return {
        ...cust,
        trxCount: custTrx.length,
        totalSpend,
        activeDebt,
      };
    });
  }, [customers, transactions]);

  const filteredDirectory = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const digitsQuery = q.replace(/\D/g, '');
    return enrichedCustomers.filter((c) => {
      if (branchFilter !== 'ALL' && c.originBranchId !== branchFilter) {
        return false;
      }
      if (!q) return true;
      const branchName = getBranchById(c.originBranchId).name.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (digitsQuery.length > 0 &&
          c.phone.replace(/\D/g, '').includes(digitsQuery)) ||
        c.type.toLowerCase().includes(q) ||
        c.segment.toLowerCase().includes(q) ||
        branchName.includes(q)
      );
    });
  }, [enrichedCustomers, branchFilter, deferredSearch]);

  const activeDebtTransactions = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const digitsQuery = q.replace(/\D/g, '');
    return transactions.filter((t) => {
      if (t.remainingDebt <= 0) return false;
      if (branchFilter !== 'ALL' && t.branchId !== branchFilter) return false;
      if (!q) return true;
      return (
        t.receiptNumber.toLowerCase().includes(q) ||
        t.cashierName.toLowerCase().includes(q) ||
        (t.customer?.name.toLowerCase().includes(q) ?? false) ||
        (t.customer?.phone.toLowerCase().includes(q) ?? false) ||
        (digitsQuery.length > 0 &&
          (t.customer?.phone.replace(/\D/g, '').includes(digitsQuery) ?? false))
      );
    });
  }, [transactions, branchFilter, deferredSearch]);

  const totalOutstandingDebt = useMemo(
    () => activeDebtTransactions.reduce((sum, t) => sum + t.remainingDebt, 0),
    [activeDebtTransactions]
  );

  const topSpenders = useMemo(() => {
    const sorted = [...filteredDirectory].sort(
      (a, b) => b.totalSpend - a.totalSpend
    );
    const maxSpend = Math.max(sorted[0]?.totalSpend ?? 1, 1);
    return { list: sorted, maxSpend };
  }, [filteredDirectory]);

  const handleRequestToggleCustomer = useCallback(
    (custId: string, custName: string, currentlyActive: boolean) => {
      openConfirmDialog({
        title: currentlyActive
          ? 'Nonaktifkan Data Pelanggan?'
          : 'Aktifkan Kembali Pelanggan?',
        message: currentlyActive
          ? `Pelanggan "${custName}" akan disembunyikan dari daftar pilihan kasir POS, namun riwayat belanja dan piutangnya tetap tersimpan.`
          : `Pelanggan "${custName}" akan diaktifkan kembali dan dapat dipilih saat transaksi di Kasir / POS.`,
        confirmLabel: currentlyActive ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan',
        cancelLabel: 'Batal',
        tone: currentlyActive ? 'danger' : 'primary',
        onConfirm: () => {
          toggleCustomerActive(custId);
          showToast(
            'success',
            currentlyActive
              ? `Pelanggan "${custName}" telah dinonaktifkan.`
              : `Pelanggan "${custName}" berhasil diaktifkan kembali.`,
            currentlyActive ? 'Pelanggan Dinonaktifkan' : 'Pelanggan Diaktifkan'
          );
        },
      });
    },
    [openConfirmDialog, toggleCustomerActive, showToast]
  );

  const getSegmentClass = useCallback((seg: string) => {
    if (seg === 'VIP') return 'bg-[#1C342C] text-[#FCFBF8]';
    if (seg === 'Langganan')
      return 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]';
    return 'bg-[#EFEFE8] text-[#435B4D]';
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Pelanggan, Piutang &amp; Top Spender
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Direktori pelanggan 3 cabang dengan total belanja otomatis dari POS, pencatatan cicilan tempo, dan peringkat pelanggan
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC]">
          {(
            [
              { id: 'ALL', label: 'Semua Cabang' },
              { id: 'C1', label: 'Cabang 1' },
              { id: 'C2', label: 'Cabang 2' },
              { id: 'C3', label: 'Cabang 3' },
            ] as { id: 'ALL' | BranchId; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setBranchFilter(opt.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                branchFilter === opt.id
                  ? 'bg-[#1C342C] text-[#FCFBF8]'
                  : 'text-[#435B4D] hover:text-[#1C342C]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-tabs & Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC]">
          <button
            type="button"
            onClick={() => setSubTab('directory')}
            className={`min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'directory'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Daftar Pelanggan</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('debt')}
            className={`min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'debt'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Piutang / Tempo ({activeDebtTransactions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('top_spender')}
            className={`min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'top_spender'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Top Spender Bulanan</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pelanggan</span>
        </button>
      </div>

      {/* Instant Live Search Bar */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-[#6F866C] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama pelanggan, nomor HP, tipe/segmen, atau nomor nota piutang..."
          className="w-full min-h-[46px] pl-11 pr-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] placeholder:text-[#6F866C]/80 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Hapus pencarian pelanggan"
            className="w-9 h-9 rounded-lg text-[#526B65] hover:bg-[#EFEFE8] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {subTab === 'directory' && (
        <CustomerDirectoryTable
          customers={filteredDirectory}
          getSegmentClass={getSegmentClass}
          onToggleCustomer={handleRequestToggleCustomer}
        />
      )}

      {subTab === 'debt' && (
        <CustomerDebtList
          debtTransactions={activeDebtTransactions}
          totalOutstandingDebt={totalOutstandingDebt}
          onOpenInstallmentModal={setInstallmentTarget}
        />
      )}

      {subTab === 'top_spender' && (
        <TopSpenderList
          customers={topSpenders.list}
          maxSpend={topSpenders.maxSpend}
        />
      )}

      {installmentTarget && (
        <RecordInstallmentModal
          transaction={installmentTarget}
          onClose={() => setInstallmentTarget(null)}
        />
      )}

      {showAddModal && (
        <AddCustomerModal onClose={() => setShowAddModal(false)} />
      )}
    </div>
  );
}
