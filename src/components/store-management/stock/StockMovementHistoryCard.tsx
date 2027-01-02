import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Tags } from 'lucide-react';
import { SkeletonBlock } from '@/src/components/LoadingState';
import { useSettings } from '@/src/context/SettingsContext';
import type { Product, StockMovement } from '@/src/types/pos';
import {
  formatMultiUnitStock,
  formatSignedDeltaWithUnits,
  formatStockBaseWithUnits,
  getTotalStockAllBranchesForVariant,
  getUniqueVariantNames,
  getVariantStockAtBranch,
} from '@/src/utils/posHelpers';

export interface StockMovementPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  hasNextPage: boolean;
  onPageChange: (nextPage: number) => void;
}

interface StockMovementHistoryCardProps {
  selectedProduct: Product;
  movements: StockMovement[];
  isLoading?: boolean;
  pagination?: StockMovementPagination;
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

function MovementRow({
  mov,
  selectedProduct,
}: {
  mov: StockMovement;
  selectedProduct: Product;
}) {
  const { getBranchInfo } = useSettings();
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
    <div className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] space-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded bg-[#1C342C] text-[#FCFBF8] text-[10px] font-bold">
            {getBranchInfo(mov.branchId).shortCode || '—'}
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
}

export function StockMovementHistoryCard({
  selectedProduct,
  movements,
  isLoading = false,
  pagination,
}: StockMovementHistoryCardProps) {
  const { activeBranches } = useSettings();
  const [openVariantName, setOpenVariantName] = useState<string | null>(null);
  const uniqueVariantNames = getUniqueVariantNames(selectedProduct);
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

      {isLoading ? (
        <div role="status" aria-live="polite" className="space-y-2.5">
          <span className="sr-only">Memuat riwayat mutasi stok...</span>
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <SkeletonBlock className="h-4 w-10 rounded" />
                  <SkeletonBlock className="h-4 w-20 rounded-full" />
                </div>
                <SkeletonBlock className="h-4 w-16" />
              </div>
              <SkeletonBlock className="h-3.5 w-3/4" />
              <div className="flex items-center justify-between gap-2">
                <SkeletonBlock className="h-3 w-36" />
                <SkeletonBlock className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : uniqueVariantNames.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
            <Tags className="w-3.5 h-3.5 text-[#506F57]" />
            <span>Stok &amp; Mutasi per Varian</span>
          </p>

          <div className="space-y-2">
            {uniqueVariantNames.map((vName) => {
              const isOpen = openVariantName === vName;
              const vTotal = getTotalStockAllBranchesForVariant(
                selectedProduct,
                vName
              );
              const variantMovements = movements.filter(
                (m) =>
                  m.variantName &&
                  m.variantName.toLowerCase() === vName.toLowerCase()
              );

              return (
                <div
                  key={vName}
                  className="rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenVariantName((prev) =>
                        prev === vName ? null : vName
                      )
                    }
                    aria-expanded={isOpen}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#EAF3E7]/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-extrabold text-[#1C342C] truncate">
                        {vName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#EFEFE8] text-[#526B65] text-[10px] font-bold tabular-nums">
                        {variantMovements.length} mutasi
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-[#506F57] tabular-nums">
                        {formatStockBaseWithUnits(vTotal, selectedProduct)}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#506F57] transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="p-3 border-t border-[#ECEFE9] space-y-3 bg-[#FCFBF8]">
                      <div className={`grid ${gridCols} gap-2`}>
                        {activeBranches.map((branch) => {
                          const vQty = getVariantStockAtBranch(
                            selectedProduct,
                            vName,
                            branch.id
                          );
                          const isLow = vQty <= selectedProduct.minStockBase;
                          return (
                            <div
                              key={`${vName}-${branch.id}`}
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
                                {formatStockBaseWithUnits(
                                  vQty,
                                  selectedProduct
                                )}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {variantMovements.length === 0 ? (
                        <p className="py-5 text-center text-xs text-[#6F866C]">
                          Belum ada riwayat mutasi untuk varian {vName}.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {variantMovements.map((mov) => (
                            <MovementRow
                              key={mov.id}
                              mov={mov}
                              selectedProduct={selectedProduct}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {movements.some((m) => !m.variantName) && (
            <div className="space-y-2 pt-2 border-t border-[#ECEFE9]">
              <p className="text-[11px] font-bold text-[#6F866C]">
                Mutasi Umum (Sebelum Pencatatan per Varian)
              </p>
              <div className="space-y-2">
                {movements
                  .filter((m) => !m.variantName)
                  .map((mov) => (
                    <MovementRow
                      key={mov.id}
                      mov={mov}
                      selectedProduct={selectedProduct}
                    />
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : movements.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#6F866C]">
          Belum ada riwayat mutasi tercatat untuk filter ini.
        </p>
      ) : (
        <div className="space-y-2.5">
          {movements.map((mov) => (
            <MovementRow
              key={mov.id}
              mov={mov}
              selectedProduct={selectedProduct}
            />
          ))}
        </div>
      )}

      {pagination && (pagination.totalItems > pagination.pageSize || pagination.page > 1) && (() => {
        const totalPages = Math.max(
          1,
          Math.ceil(pagination.totalItems / pagination.pageSize)
        );
        const startItem =
          pagination.totalItems === 0 || movements.length === 0
            ? 0
            : (pagination.page - 1) * pagination.pageSize + 1;
        const endItem = Math.min(
          pagination.page * pagination.pageSize,
          pagination.totalItems
        );
        return (
          <div className="pt-3 border-t border-[#ECEFE9] flex flex-wrap items-center justify-between gap-2 text-xs text-[#526B65]">
            <span className="tabular-nums">
              {startItem}–{endItem} dari{' '}
              <strong className="text-[#1C342C]">{pagination.totalItems}</strong>{' '}
              mutasi
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1 || isLoading}
                onClick={() =>
                  pagination.onPageChange(Math.max(1, pagination.page - 1))
                }
                className="min-h-[32px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] font-semibold inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <span className="px-2 py-1 rounded-lg bg-[#F6F5F0] border border-[#DFE5DC] text-[#1C342C] font-bold tabular-nums">
                {pagination.page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={!pagination.hasNextPage || isLoading}
                onClick={() => pagination.onPageChange(pagination.page + 1)}
                className="min-h-[32px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] font-semibold inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
