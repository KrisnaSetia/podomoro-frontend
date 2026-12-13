import { useSettings } from '@/src/context/SettingsContext';
import type { Product, StockMovement } from '@/src/types/pos';
import {
  formatMultiUnitStock,
  formatSignedDeltaWithUnits,
  formatStockBaseWithUnits,
} from '@/src/utils/posHelpers';

interface StockMovementHistoryCardProps {
  selectedProduct: Product;
  movements: StockMovement[];
}

function getMovementBadge(type: string) {
  if (type === 'saldo_awal') return 'bg-sky-50 text-sky-800 border-sky-200';
  if (type === 'penjualan') return 'bg-red-50 text-red-700 border-red-200';
  if (type === 'penerimaan')
    return 'bg-[#EAF3E7] text-[#1C342C] border-[#A9CD9E]';
  if (type === 'opname') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (type === 'retur') return 'bg-[#E5EDF0] text-[#435B4D] border-[#C8D5D9]';
  return 'bg-[#EFEFE8] text-[#435B4D] border-[#DFE5DC]';
}

export function StockMovementHistoryCard({
  selectedProduct,
  movements,
}: StockMovementHistoryCardProps) {
  const { activeBranches } = useSettings();
  const gridCols =
    activeBranches.length <= 1
      ? 'grid-cols-1'
      : activeBranches.length === 2
      ? 'grid-cols-2'
      : 'grid-cols-3';

  return (
    <div className="space-y-4">
      <div className={`grid ${gridCols} gap-2`}>
        {activeBranches.map((branch) => {
          const baseQty = selectedProduct.stockByBranch[branch.id] ?? 0;
          const isLow = baseQty <= selectedProduct.minStockBase;
          return (
            <div
              key={branch.id}
              className={`rounded-xl border p-2.5 ${
                isLow
                  ? 'bg-amber-50/70 border-amber-200'
                  : 'bg-[#F6F5F0] border-[#DFE5DC]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-[#435B4D]">
                  {branch.shortCode}
                </span>
                {isLow && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[9px] font-bold">
                    Menipis
                  </span>
                )}
              </div>
              <p className="text-xs font-extrabold text-[#1C342C] mt-1 tabular-nums">
                {formatMultiUnitStock(selectedProduct, branch.id)}
              </p>
            </div>
          );
        })}
      </div>

      {movements.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#6F866C]">
          Belum ada riwayat mutasi tercatat untuk filter ini.
        </p>
      ) : (
        <div className="space-y-2.5">
          {movements.map((mov) => {
            const isPositive = mov.deltaBase >= 0;
            const friendlyDelta = formatSignedDeltaWithUnits(
              mov.deltaBase,
              selectedProduct
            );
            const friendlyBalance = formatStockBaseWithUnits(
              mov.balanceAfterBase,
              selectedProduct
            );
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
