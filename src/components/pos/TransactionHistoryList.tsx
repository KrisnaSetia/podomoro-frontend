import { Calendar, FileText, Search, X } from 'lucide-react';
import type { Transaction } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

export type HistoryDateFilterMode = 'today' | 'yesterday' | '7days' | 'specific';

interface TransactionHistoryListProps {
  branchName: string;
  transactions: Transaction[];
  selectedTransactionId: string | undefined;
  dateFilterMode: HistoryDateFilterMode;
  specificDate: string;
  searchQuery: string;
  getStatusLabel: (trx: Transaction) => string;
  getStatusClass: (trx: Transaction) => string;
  onChangeDateFilterMode: (mode: HistoryDateFilterMode) => void;
  onChangeSpecificDate: (date: string) => void;
  onChangeSearchQuery: (query: string) => void;
  onSelectTransaction: (transactionId: string) => void;
}

export function TransactionHistoryList({
  branchName,
  transactions,
  selectedTransactionId,
  dateFilterMode,
  specificDate,
  searchQuery,
  getStatusLabel,
  getStatusClass,
  onChangeDateFilterMode,
  onChangeSpecificDate,
  onChangeSearchQuery,
  onSelectTransaction,
}: TransactionHistoryListProps) {
  return (
    <aside className="w-full lg:w-[380px] xl:w-[440px] lg:h-full max-h-[52vh] lg:max-h-none bg-[#FCFBF8] border-b lg:border-b-0 lg:border-r border-[#DFE5DC] flex flex-col shrink-0">
      <div className="p-4 border-b border-[#DFE5DC] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-[#1C342C]">
              Riwayat Transaksi
            </h1>
            <p className="text-xs font-medium text-[#526B65]">
              {branchName}
            </p>
          </div>
          <span className="text-xs font-semibold text-[#526B65] tabular-nums bg-[#F6F5F0] border border-[#DFE5DC] px-2.5 py-1 rounded-lg">
            {transactions.length} Nota
          </span>
        </div>

        {/* Date Filter Controls */}
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F6F5F0] border border-[#DFE5DC]">
            {(
              [
                { id: 'today', label: 'Hari Ini' },
                { id: 'yesterday', label: 'Kemarin' },
                { id: '7days', label: '7 Hari Terakhir' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeDateFilterMode(opt.id)}
                className={`min-h-[36px] px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  dateFilterMode === opt.id
                    ? 'bg-[#1C342C] text-[#FCFBF8]'
                    : 'text-[#435B4D] hover:text-[#1C342C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-colors ${
              dateFilterMode === 'specific'
                ? 'bg-[#EAF3E7] border-[#506F57]'
                : 'bg-[#FCFBF8] border-[#D4DDD1]'
            }`}
          >
            <Calendar className="w-4 h-4 text-[#506F57] shrink-0" />
            <span className="text-xs font-semibold text-[#435B4D] whitespace-nowrap">
              Tanggal spesifik:
            </span>
            <input
              type="date"
              aria-label="Pilih tanggal spesifik riwayat"
              value={specificDate}
              onChange={(e) => {
                onChangeSpecificDate(e.target.value);
                onChangeDateFilterMode('specific');
              }}
              className="flex-1 min-h-[32px] bg-transparent text-xs font-bold text-[#1C342C] tabular-nums focus:outline-none cursor-pointer"
            />
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            name="trx-history-search"
            autoComplete="off"
            spellCheck={false}
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="Cari nomor nota, pelanggan, kasir, atau barang..."
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] [&::-webkit-search-cancel-button]:hidden focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearchQuery('')}
              aria-label="Hapus pencarian transaksi"
              className="w-8 h-8 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F6F5F0]/50">
        {transactions.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12">
            <FileText className="w-10 h-10 text-[#6F866C] mb-2" />
            <p className="text-sm font-bold text-[#1C342C]">
              Belum ada transaksi pada tanggal ini
            </p>
            <p className="text-xs text-[#6F866C] mt-1">
              Ubah filter tanggal atau cari nota lain di {branchName}.
            </p>
          </div>
        ) : (
          transactions.map((trx) => {
            const isSelected = selectedTransactionId === trx.id;
            const hasNegotiated = trx.items.some((i) => i.isNegotiated);

            return (
              <button
                key={trx.id}
                type="button"
                onClick={() => onSelectTransaction(trx.id)}
                className={`w-full text-left rounded-xl border p-4 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#EAF3E7]/85 border-[#506F57] shadow-sm'
                    : 'bg-[#FCFBF8] border-[#DFE5DC] hover:border-[#A9CD9E]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#1C342C] tabular-nums">
                      {trx.receiptNumber}
                    </p>
                    <p className="text-xs text-[#526B65] mt-0.5">
                      {trx.createdAt} · Kasir: {trx.cashierName}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap ${getStatusClass(
                      trx
                    )}`}
                  >
                    {getStatusLabel(trx)}
                  </span>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#E8ECE5] flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#435B4D] truncate">
                    {trx.customer ? trx.customer.name : 'Pelanggan Umum'}
                    {trx.revisionCount > 1 && (
                      <span className="ml-1.5 font-bold text-[#506F57]">
                        · Revisi ke-{trx.revisionCount}
                      </span>
                    )}
                    {hasNegotiated && (
                      <span className="ml-1.5 font-semibold text-amber-800">
                        · Harga Nego
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-extrabold text-[#1C342C] tabular-nums shrink-0">
                    {formatRupiah(trx.total)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
