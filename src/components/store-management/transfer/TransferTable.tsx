import { memo, useMemo } from 'react';
import { useSettings } from '@/src/context/SettingsContext';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
  type DataTablePaginationConfig,
} from '@/src/components/DataTable';
import { TransferDetailPanelContent } from '@/src/components/store-management/transfer/TransferDetailPanelContent';
import type { StockTransfer } from '@/src/types/pos';

interface TransferTableProps {
  transfers: StockTransfer[];
  selectedTransferId: string | null;
  selectedTransfer: StockTransfer | null;
  searchQuery: string;
  onSelectTransfer: (transferId: string | null) => void;
  isLoading?: boolean;
  pagination?: DataTablePaginationConfig;
}

export const TransferTable = memo(function TransferTable({
  transfers,
  selectedTransferId,
  selectedTransfer,
  searchQuery,
  onSelectTransfer,
  isLoading = false,
  pagination,
}: TransferTableProps) {
  const { getBranchInfo } = useSettings();
  const columns = useMemo<DataTableColumn<StockTransfer>[]>(
    () => [
      {
        id: 'codeTime',
        header: 'Kode & Waktu',
        headerClassName: 'py-3.5 px-5 whitespace-nowrap',
        cellClassName: 'py-3.5 px-5 whitespace-nowrap',
        renderCell: (trf) => (
          <div>
            <p className="font-bold text-[#1C342C] text-sm">
              {trf.transferCode}
            </p>
            <p className="text-[11px] text-[#526B65] tabular-nums mt-0.5">
              {trf.createdAt}
            </p>
          </div>
        ),
      },
      {
        id: 'itemQty',
        header: 'Barang & Jumlah',
        headerClassName: 'py-3.5 px-4',
        cellClassName: 'py-3.5 px-4',
        renderCell: (trf) => (
          <div className="min-w-0">
            <p className="font-bold text-[#1C342C] text-sm truncate">
              {trf.variantName && !trf.productName.includes(trf.variantName)
                ? `${trf.productName} - ${trf.variantName}`
                : trf.productName}
            </p>
            <p className="text-xs font-semibold text-[#506F57] tabular-nums mt-0.5">
              {trf.qty} {trf.unitLabel}
            </p>
          </div>
        ),
      },
      {
        id: 'route',
        header: 'Rute Cabang',
        headerClassName: 'py-3.5 px-4 whitespace-nowrap',
        cellClassName: 'py-3.5 px-4 whitespace-nowrap',
        renderCell: (trf) => (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1C342C]">
            <span className="px-2 py-0.5 rounded-md bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D]">
              {getBranchInfo(trf.fromBranchId).shortCode || '—'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#506F57]" />
            <span className="px-2 py-0.5 rounded-md bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C]">
              {getBranchInfo(trf.toBranchId).shortCode || '—'}
            </span>
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        align: 'right',
        headerClassName: 'py-3.5 px-5 whitespace-nowrap',
        cellClassName: 'py-3.5 px-5 whitespace-nowrap text-right',
        renderCell: (trf) =>
          trf.status === 'REFUND' ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-bold">
              <RotateCcw className="w-3 h-3 text-amber-700" />
              <span>REFUND</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#A9CD9E] bg-[#EAF3E7] text-[#1C342C] text-[11px] font-bold">
              <CheckCircle2 className="w-3 h-3 text-[#506F57]" />
              <span>BERHASIL</span>
            </span>
          ),
      },
    ],
    [getBranchInfo]
  );

  return (
    <DataTable
      tableType="with-detail"
      data={transfers}
      columns={columns}
      getRowKey={(trf) => trf.id}
      isLoading={isLoading}
      pagination={pagination}
      emptyState={
        searchQuery.trim()
          ? `Tidak ada data transfer yang cocok dengan "${searchQuery.trim()}".`
          : 'Belum ada riwayat transfer stok antar-cabang.'
      }
      detail={{
        selectedRowKey: selectedTransferId,
        selectedItem: selectedTransfer,
        onSelectRowKey: onSelectTransfer,
        panelWidth: 460,
        panelAriaLabel: 'Detail Transfer Stok',
        getHeaderLeading: () => (
          <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
        ),
        getTitle: (trf) => trf.transferCode,
        getHeaderBadges: (trf) =>
          trf.status === 'REFUND' ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-bold">
              <RotateCcw className="w-3 h-3 text-amber-700" />
              <span>REFUND</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#A9CD9E] bg-[#EAF3E7] text-[#1C342C] text-[11px] font-bold">
              <CheckCircle2 className="w-3 h-3 text-[#506F57]" />
              <span>BERHASIL</span>
            </span>
          ),
        getSubtitle: (trf) => (
          <>
            Nota <strong className="text-[#1C342C] font-mono">{trf.receiptNumber}</strong> ·{' '}
            {trf.createdAt}
          </>
        ),
        renderBody: (trf) => <TransferDetailPanelContent transfer={trf} />,
      }}
    />
  );
});
