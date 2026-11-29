import { memo, useMemo } from 'react';
import { Printer } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import { StoreTransactionDetailCard } from '@/src/components/store-management/transactions/StoreTransactionDetailCard';
import { getBranchById } from '@/src/data/accounts';
import type { Transaction } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface StoreTransactionTableProps {
  transactions: Transaction[];
  selectedTransactionId: string | null;
  selectedTransaction: Transaction | null;
  getStatusBadge: (trx: Transaction) => { label: string; cls: string };
  onSelectTransaction: (transactionId: string | null) => void;
  onReprintReceipt: (trx: Transaction) => void;
}

export const StoreTransactionTable = memo(function StoreTransactionTable({
  transactions,
  selectedTransactionId,
  selectedTransaction,
  getStatusBadge,
  onSelectTransaction,
  onReprintReceipt,
}: StoreTransactionTableProps) {
  const columns = useMemo<DataTableColumn<Transaction>[]>(
    () => [
      {
        id: 'branch',
        header: 'Cabang',
        cellClassName: 'whitespace-nowrap',
        renderCell: (trx) => (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold">
            {trx.branchId}
          </span>
        ),
      },
      {
        id: 'receipt',
        header: 'Nota & Waktu',
        renderCell: (trx) => (
          <>
            <p className="font-bold text-[#1C342C] tabular-nums">
              {trx.receiptNumber}
            </p>
            <p className="text-xs text-[#6F866C]">{trx.createdAt}</p>
          </>
        ),
      },
      {
        id: 'customer',
        header: 'Kasir & Pelanggan',
        renderCell: (trx) => {
          const hasNego = trx.items.some((i) => i.isNegotiated);
          return (
            <>
              <p className="font-semibold text-[#1C342C]">
                {trx.customer ? trx.customer.name : 'Pelanggan Umum'}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                <span className="text-xs text-[#526B65]">
                  Kasir: {trx.cashierName}
                  {trx.loggedInCashierName &&
                  trx.loggedInCashierName !== trx.cashierName
                    ? ` (Login: ${trx.loggedInCashierName})`
                    : ''}
                </span>
                {hasNego && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                    Harga Nego
                  </span>
                )}
              </div>
            </>
          );
        },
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
    [getStatusBadge]
  );

  return (
    <DataTable
      tableType="with-detail"
      data={transactions}
      columns={columns}
      getRowKey={(trx) => trx.id}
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
                {getBranchById(trx.branchId).name}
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
        getHeaderActions: (trx) => (
          <button
            type="button"
            onClick={() => onReprintReceipt(trx)}
            className="min-h-[36px] px-3 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Salinan</span>
          </button>
        ),
        renderBody: (trx) => <StoreTransactionDetailCard transaction={trx} />,
      }}
    />
  );
});
