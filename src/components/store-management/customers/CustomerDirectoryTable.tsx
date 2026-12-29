import { memo, useMemo } from 'react';
import { useSettings } from '@/src/context/SettingsContext';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import type { Customer } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

export interface EnrichedCustomer extends Customer {
  trxCount: number;
  totalSpend: number;
}

interface CustomerDirectoryTableProps {
  customers: EnrichedCustomer[];
  onToggleCustomer: (custId: string, custName: string, isActive: boolean) => void;
}

export const CustomerDirectoryTable = memo(function CustomerDirectoryTable({
  customers,
  onToggleCustomer,
}: CustomerDirectoryTableProps) {
  const { getBranchInfo } = useSettings();
  const columns = useMemo<DataTableColumn<EnrichedCustomer>[]>(
    () => [
      {
        id: 'branch',
        header: 'Cabang Asal',
        cellClassName: 'whitespace-nowrap',
        renderCell: (cust) => (
          <span className="px-2.5 py-1 rounded-lg bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold">
            {getBranchInfo(cust.originBranchId).shortCode || '—'}
          </span>
        ),
      },
      {
        id: 'customer',
        header: 'Pelanggan',
        renderCell: (cust) => {
          const isActive = cust.isActive !== false;
          return (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-[#1C342C]">{cust.name}</p>
                {!isActive && (
                  <span className="px-2 py-0.5 rounded-full bg-[#EFEFE8] border border-[#D4DDD1] text-[#526B65] text-[10px] font-bold">
                    Nonaktif
                  </span>
                )}
              </div>
              <p className="text-xs text-[#526B65] tabular-nums">
                {cust.phone}
              </p>
            </>
          );
        },
      },
      {
        id: 'segment',
        header: 'Tipe',
        cellClassName: 'whitespace-nowrap',
        renderCell: (cust) => (
          <span className="text-xs font-semibold text-[#435B4D]">
            {cust.type}
          </span>
        ),
      },
      {
        id: 'trxCount',
        header: 'Jumlah Transaksi',
        align: 'right',
        cellClassName:
          'text-right font-semibold text-[#435B4D] tabular-nums whitespace-nowrap',
        renderCell: (cust) => `${cust.trxCount} nota`,
      },
      {
        id: 'spend',
        header: 'Total Belanja',
        align: 'right',
        cellClassName:
          'text-right font-extrabold text-[#1C342C] tabular-nums whitespace-nowrap',
        renderCell: (cust) => formatRupiah(cust.totalSpend),
      },
      {
        id: 'action',
        header: 'Aksi',
        align: 'right',
        cellClassName: 'text-right whitespace-nowrap',
        renderCell: (cust) => {
          const isActive = cust.isActive !== false;
          return (
            <button
              type="button"
              onClick={() => onToggleCustomer(cust.id, cust.name, isActive)}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#FCFBF8] border-red-200 text-red-700 hover:bg-red-50'
                  : 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C] hover:bg-[#DCECD7]'
              }`}
            >
              {isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          );
        },
      },
    ],
    [onToggleCustomer, getBranchInfo]
  );

  return (
    <DataTable
      tableType="table-only"
      data={customers}
      columns={columns}
      getRowKey={(cust) => cust.id}
      getRowClassName={(cust) => (cust.isActive === false ? 'opacity-60' : '')}
      emptyState="Tidak ada pelanggan yang cocok dengan pencarian Anda."
    />
  );
});
