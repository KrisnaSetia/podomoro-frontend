import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  TransferFilterBar,
  type TransferFilter,
  type TransferFilterTab,
} from '@/src/components/store-management/transfer/TransferFilterBar';
import { TransferTable } from '@/src/components/store-management/transfer/TransferTable';
import { useInventory } from '@/src/context/InventoryContext';
import { useSettings } from '@/src/context/SettingsContext';

export function TransferStockPage() {
  const { stockTransfers } = useInventory();
  const { getBranchInfo } = useSettings();
  const [statusFilter, setStatusFilter] = useState<TransferFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(
    null
  );

  const selectedTransfer = useMemo(
    () =>
      selectedTransferId
        ? stockTransfers.find((t) => t.id === selectedTransferId) ?? null
        : null,
    [stockTransfers, selectedTransferId]
  );

  const searchFilteredTransfers = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return stockTransfers;

    return stockTransfers.filter((trf) => {
      const fromName = getBranchInfo(trf.fromBranchId).name.toLowerCase();
      const toName = getBranchInfo(trf.toBranchId).name.toLowerCase();
      return (
        trf.transferCode.toLowerCase().includes(q) ||
        trf.productName.toLowerCase().includes(q) ||
        (trf.variantName?.toLowerCase().includes(q) ?? false) ||
        trf.receiptNumber.toLowerCase().includes(q) ||
        trf.requestedBy.toLowerCase().includes(q) ||
        (trf.loggedInSenderName?.toLowerCase().includes(q) ?? false) ||
        trf.fromBranchId.toLowerCase().includes(q) ||
        trf.toBranchId.toLowerCase().includes(q) ||
        fromName.includes(q) ||
        toName.includes(q)
      );
    });
  }, [stockTransfers, deferredSearch, getBranchInfo]);

  const counts = useMemo(() => {
    let berhasil = 0;
    let refund = 0;
    for (const trf of searchFilteredTransfers) {
      if (trf.status === 'BERHASIL') berhasil += 1;
      if (trf.status === 'REFUND') refund += 1;
    }
    return {
      all: searchFilteredTransfers.length,
      berhasil,
      refund,
    };
  }, [searchFilteredTransfers]);

  const filteredTransfers = useMemo(() => {
    return searchFilteredTransfers.filter((trf) => {
      if (statusFilter === 'BERHASIL') return trf.status === 'BERHASIL';
      if (statusFilter === 'REFUND') return trf.status === 'REFUND';
      return true;
    });
  }, [searchFilteredTransfers, statusFilter]);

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
    setSelectedTransferId(null);
  }, []);

  const handleSelectFilter = useCallback((next: TransferFilter) => {
    setStatusFilter(next);
    setSelectedTransferId(null);
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
          Transfer Stok Antar-Cabang
        </h1>
        <p className="text-sm text-[#526B65] mt-0.5">
          Monitoring perpindahan stok otomatis antar-cabang yang dipicu dari
          permintaan barang di Kasir / POS — klik baris untuk melihat rincian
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
            placeholder="Cari kode transfer (TRF-...), nama barang, nomor nota (TRX-...), kasir, atau cabang..."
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
        transfers={filteredTransfers}
        selectedTransferId={selectedTransferId}
        selectedTransfer={selectedTransfer}
        searchQuery={searchQuery}
        onSelectTransfer={setSelectedTransferId}
      />
    </div>
  );
}
