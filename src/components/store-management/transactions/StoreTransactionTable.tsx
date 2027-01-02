import { memo, useMemo } from 'react';
import { Printer } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
  type DataTablePaginationConfig,
} from '@/src/components/DataTable';
import { StoreTransactionDetailCard } from '@/src/components/store-management/transactions/StoreTransactionDetailCard';
import { useSettings } from '@/src/context/SettingsContext';
import type { Transaction } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface StoreTransactionTableProps {
  transactions: Transaction[];
  selectedTransactionId: string | null;
  selectedTransaction: Transaction | null;
  getStatusBadge: (trx: Transaction) => { label: string; cls: string };
  onSelectTransaction: (transactionId: string | null) => void;
  onReprintReceipt: (trx: Transaction) => void;
  isLoading?: boolean;
  pagination?: DataTablePaginationConfig;
}

export const StoreTransactionTable = memo(function StoreTransactionTable({
  transactions,
  selectedTransactionId,
  selectedTransaction,
  getStatusBadge,
  onSelectTransaction,
  onReprintReceipt,
  isLoading = false,
  pagination,
}: StoreTransactionTableProps) {
  const { getBranchInfo } = useSettings();

  const columns = useMemo<DataTableColumn<Transaction>[]>(
    () => [
      {
        id: 'branch',
        header: 'Cabang',
        cellClassName: 'whitespace-nowrap',
        renderCell: (trx) => (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold">
            {getBranchInfo(trx.branchId).shortCode || '—'}
          </span>
        ),
      },
      {
        id: 'receipt',
        header: 'Nota',
        cellClassName: 'font-bold text-[#1C342C] tabular-nums whitespace-nowrap',
        renderCell: (trx) => trx.receiptNumber,
      },
      {
        id: 'time',
        header: 'Waktu',
        cellClassName: 'text-xs text-[#526B65] tabular-nums whitespace-nowrap',
        renderCell: (trx) => trx.createdAt,
      },
      {
        id: 'customer',
        header: 'Pelanggan',
        cellClassName: 'font-semibold text-[#1C342C]',
        renderCell: (trx) =>
          trx.customer ? trx.customer.name : 'Pelanggan Umum',
      },
      {
        id: 'cashier',
        header: 'Kasir',
        cellClassName: 'text-xs font-medium text-[#435B4D] whitespace-nowrap',
        renderCell: (trx) => trx.cashierName,
      },
      {
        id: 'total',
        header: 'Total',
        align: 'right',
        cellClassName:
          'font-extrabold text-[#1C342C] tabular-nums whitespace-nowrap',
        renderCell: (trx) => formatRupiah(trx.total),
      },
      {
        id: 'status',
        header: 'Status',
        align: 'right',
        cellClassName: 'whitespace-nowrap',
        renderCell: (trx) => {
          const badge = getStatusBadge(trx);
          return (
            <span
              className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}
            >
              {badge.label}
            </span>
          );
        },
      },
    ],
    [getStatusBadge, getBranchInfo]
  );

  return (
    <DataTable
      tableType="with-detail"
      data={transactions}
      columns={columns}
      getRowKey={(trx) => trx.id}
      isLoading={isLoading}
      pagination={pagination}
      emptyState="Tidak ada transaksi ditemukan."
      detail={{
        selectedRowKey: selectedTransactionId,
        selectedItem: selectedTransaction,
        onSelectRowKey: onSelectTransaction,
        panelWidth: 460,
        panelAriaLabel: 'Detail Transaksi',
        getTitle: (trx) => (
          <span className="tabular-nums">{trx.receiptNumber}</span>
        ),
        getHeaderBadges: (trx) => {
          const badge = getStatusBadge(trx);
          return (
            <>
              <span className="inline-flex px-2 py-0.5 rounded-md bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D] text-[11px] font-bold">
                {getBranchInfo(trx.branchId).name}
              </span>
              <span
                className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}
              >
                {badge.label}
              </span>
            </>
          );
        },
        getSubtitle: (trx) => (
          <>
            {trx.createdAt} · Kasir {trx.cashierName}
            {trx.loggedInCashierName &&
            trx.loggedInCashierName !== trx.cashierName
              ? ` (Akun Login: ${trx.loggedInCashierName})`
              : ''}
          </>
        ),
        getHeaderActions: (trx) => {
          if (trx.status === 'void' || trx.status === 'retur_sebagian') {
            return null;
          }
          return (
            <button
              type="button"
              onClick={() => onReprintReceipt(trx)}
              className="min-h-[36px] px-3 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Salinan</span>
            </button>
          );
        },
        renderBody: (trx) => <StoreTransactionDetailCard transaction={trx} />,
      }}
    />
  );
});
