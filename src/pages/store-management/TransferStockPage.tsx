import { useMemo, useState } from 'react';
import { Package } from 'lucide-react';
import {
  TransferFilterBar,
  type TransferFilter,
  type TransferFilterTab,
} from '@/src/components/store-management/transfer/TransferFilterBar';
import {
  hasTransferShortage,
  TransferMutationCard,
} from '@/src/components/store-management/transfer/TransferMutationCard';
import { useInventory } from '@/src/context/InventoryContext';

export function TransferStockPage() {
  const { stockTransfers } = useInventory();
  const [statusFilter, setStatusFilter] = useState<TransferFilter>('ALL');

  const counts = useMemo(() => {
    let inTransit = 0;
    let received = 0;
    let shortage = 0;
    for (const trf of stockTransfers) {
      if (trf.status === 'IN_TRANSIT') inTransit += 1;
      if (trf.status === 'RECEIVED') received += 1;
      if (hasTransferShortage(trf)) shortage += 1;
    }
    return {
      all: stockTransfers.length,
      inTransit,
      received,
      shortage,
    };
  }, [stockTransfers]);

  const filteredTransfers = useMemo(() => {
    return stockTransfers.filter((trf) => {
      if (statusFilter === 'IN_TRANSIT') return trf.status === 'IN_TRANSIT';
      if (statusFilter === 'RECEIVED') return trf.status === 'RECEIVED';
      if (statusFilter === 'SHORTAGE') return hasTransferShortage(trf);
      return true;
    });
  }, [stockTransfers, statusFilter]);

  const filterTabs: TransferFilterTab[] = [
    { id: 'ALL', label: 'Semua', count: counts.all },
    {
      id: 'IN_TRANSIT',
      label: 'Dalam Pengiriman (IN_TRANSIT)',
      count: counts.inTransit,
    },
    {
      id: 'RECEIVED',
      label: 'Selesai Diterima (RECEIVED)',
      count: counts.received,
    },
    {
      id: 'SHORTAGE',
      label: 'Ada Selisih',
      count: counts.shortage,
      tone: 'danger',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header — Read-Only Monitoring */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
          Transfer Stok Antar-Cabang
        </h1>
        <p className="text-sm text-[#526B65] mt-0.5">
          Pantau seluruh pergerakan pengiriman dan penerimaan stok antar-3 cabang secara real-time
        </p>
      </div>

      <TransferFilterBar
        tabs={filterTabs}
        statusFilter={statusFilter}
        onSelectFilter={setStatusFilter}
      />

      {/* Transfer Mutation Cards */}
      {filteredTransfers.length === 0 ? (
        <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-12 text-center">
          <Package className="w-10 h-10 text-[#84AF78] mx-auto mb-2.5" />
          <p className="text-sm font-bold text-[#1C342C]">
            Tidak ada data mutasi transfer pada filter ini
          </p>
          <p className="text-xs text-[#6F866C] mt-1">
            Pengiriman dan penerimaan stok yang dilakukan kasir dari layar POS cabang akan langsung muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredTransfers.map((trf) => (
            <TransferMutationCard key={trf.id} transfer={trf} />
          ))}
        </div>
      )}
    </div>
  );
}
