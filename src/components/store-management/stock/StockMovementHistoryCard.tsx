import { History } from 'lucide-react';
import type { BranchId } from '@/src/types/auth';
import type { Product, StockMovement } from '@/src/types/pos';
import {
  formatSignedDeltaWithUnits,
  formatStockBaseWithUnits,
} from '@/src/utils/posHelpers';

interface StockMovementHistoryCardProps {
  selectedProduct: Product | null;
  movements: StockMovement[];
  ledgerBranchFilter: 'ALL' | BranchId;
  onChangeBranchFilter: (branch: 'ALL' | BranchId) => void;
}

function getMovementBadge(type: string) {
  if (type === 'saldo_awal') return 'bg-sky-50 text-sky-800 border-sky-200';
  if (type === 'penjualan') return 'bg-red-50 text-red-700 border-red-200';
  if (type === 'penerimaan') return 'bg-[#EAF3E7] text-[#1C342C] border-[#A9CD9E]';
  if (type === 'opname') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (type === 'retur') return 'bg-[#E5EDF0] text-[#435B4D] border-[#C8D5D9]';
  return 'bg-[#EFEFE8] text-[#435B4D] border-[#DFE5DC]';
}

export function StockMovementHistoryCard({
  selectedProduct,
  movements,
  ledgerBranchFilter,
  onChangeBranchFilter,
}: StockMovementHistoryCardProps) {
  return (
    <div className="xl:col-span-5 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] space-y-4">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8ECE5]">
        <div>
          <h2 className="text-base font-bold text-[#1C342C] inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[#506F57]" />
            <span>Kartu Stok</span>
          </h2>
          <p className="text-xs font-semibold text-[#506F57] mt-0.5">
            {selectedProduct?.name ?? '-'}
          </p>
        </div>
        <select
          value={ledgerBranchFilter}
          onChange={(e) =>
            onChangeBranchFilter(e.target.value as 'ALL' | BranchId)
          }
          className="min-h-[38px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-xs font-bold text-[#1C342C]"
        >
          <option value="ALL">Semua Cabang</option>
          <option value="C1">Cabang 1</option>
          <option value="C2">Cabang 2</option>
          <option value="C3">Cabang 3</option>
        </select>
      </div>

      {movements.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#6F866C]">
          Belum ada riwayat mutasi tercatat untuk filter ini.
        </p>
      ) : (
        <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
          {movements.map((mov) => {
            const isPositive = mov.deltaBase >= 0;
            const friendlyDelta = selectedProduct
              ? formatSignedDeltaWithUnits(mov.deltaBase, selectedProduct)
              : `${isPositive ? '+' : ''}${mov.deltaBase}`;
            const friendlyBalance = selectedProduct
              ? formatStockBaseWithUnits(mov.balanceAfterBase, selectedProduct)
              : `${mov.balanceAfterBase}`;
            return (
              <div
                key={mov.id}
                className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#1C342C] text-[#FCFBF8] text-[10px] font-bold">
                      {mov.branchId}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${getMovementBadge(
                        mov.type
                      )}`}
                    >
                      {mov.type.replace('_', ' ')}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-extrabold tabular-nums ${
                      isPositive ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {friendlyDelta}
                  </span>
                </div>
                <p className="text-xs text-[#1C342C] font-medium">
                  {mov.note ?? mov.reference}
                </p>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#6F866C]">
                  <span className="truncate">
                    {mov.createdAt} · {mov.actorName}
                  </span>
                  <span className="font-semibold text-[#435B4D] whitespace-nowrap">
                    Saldo: {friendlyBalance}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
