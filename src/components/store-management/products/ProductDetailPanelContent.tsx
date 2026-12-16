import { useState } from 'react';
import { Building2, ChevronDown, Layers, Tags } from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import { sortUnitsByConversionAsc } from '@/src/domain/unitConversion';
import type { Product } from '@/src/types/pos';
import {
  formatCostRupiah,
  formatMultiUnitStock,
  formatRupiah,
  formatStockBaseWithUnits,
  getEffectiveBaseCostForVariant,
  getTotalStockAllBranches,
  getTotalStockAllBranchesForVariant,
  getUniqueVariantNames,
  getVariantStockAtBranch,
} from '@/src/utils/posHelpers';

interface ProductDetailPanelContentProps {
  product: Product;
}

export function ProductDetailPanelContent({
  product,
}: ProductDetailPanelContentProps) {
  const { activeBranches } = useSettings();
  const [openVariantName, setOpenVariantName] = useState<string | null>(null);
  const uniqueVariantNames = getUniqueVariantNames(product);
  const stockGridCols =
    activeBranches.length <= 1
      ? 'grid-cols-1'
      : activeBranches.length === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-3';

  return (
    <div className="space-y-5">
      {/* Rincian Tangga Satuan, Barcode & HPP Rahasia */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#506F57]" />
            <span>Satuan, Barcode &amp; HPP Rahasia</span>
          </h3>
          <span className="text-[11px] text-[#6F866C]">
            HPP khusus Admin
          </span>
        </div>

        <div className="divide-y divide-[#ECEFE9] rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] overflow-hidden">
          {sortUnitsByConversionAsc(product.units).map((u) => {
            const hasPrice = u.price > 0;
            return (
              <div key={u.id} className="p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-[#1C342C]">
                        {u.label}
                      </p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          hasPrice
                            ? 'bg-[#EAF3E7] text-[#1C342C]'
                            : 'bg-[#EFEFE8] text-[#526B65]'
                        }`}
                      >
                        {hasPrice ? 'Tampil di Kasir' : 'Konversi / Kulakan'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6F866C] tabular-nums mt-0.5">
                      Dasar: {u.baseReferenceLabel ?? u.conversion}
                    </p>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6F866C]">
                      Harga Jual
                    </p>
                    <p className="text-sm font-extrabold text-[#1C342C]">
                      {hasPrice ? formatRupiah(u.price) : '-'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F0F2EC] text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#6F866C]">Barcode:</span>
                    {u.barcode ? (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[#EFEFE8] text-[#1C342C]">
                        {u.barcode}
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#6F866C]">-</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 tabular-nums">
                    <span className="text-[11px] text-[#6F866C]">HPP:</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                      {product.costStatus === 'pending' || u.costPrice <= 0
                        ? 'Belum diatur'
                        : formatCostRupiah(u.costPrice)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daftar Varian & Barcode (jika ada varian) */}
      {product.hasVariants &&
        product.variants &&
        product.variants.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
              <Tags className="w-4 h-4 text-[#506F57]" />
              <span>Daftar Varian &amp; Barcode</span>
            </h3>
            <div className="rounded-xl border border-[#DFE5DC] overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
                    <th className="py-2 px-3">Varian</th>
                    <th className="py-2 px-3">Satuan</th>
                    <th className="py-2 px-3">Barcode</th>
                    <th className="py-2 px-3 text-right">HPP</th>
                    <th className="py-2 px-3 text-right">Harga Jual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFE9] bg-[#FCFBF8]">
                  {product.variants.map((v) => {
                    const unitConv =
                      product.units.find((u) => u.id === v.unitId)?.conversion ??
                      1;
                    const variantBaseCost = getEffectiveBaseCostForVariant(
                      product,
                      v.variantName
                    );
                    const variantUnitCost = variantBaseCost * unitConv;
                    return (
                      <tr key={v.id}>
                        <td className="py-2.5 px-3 font-bold text-[#1C342C]">
                          {v.variantName}
                        </td>
                        <td className="py-2.5 px-3 text-[#435B4D] font-semibold">
                          {v.unitLabel}
                        </td>
                        <td className="py-2.5 px-3">
                          {v.barcode ? (
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#EFEFE8] text-[#1C342C]">
                              {v.barcode}
                            </span>
                          ) : (
                            <span className="text-[#6F866C]">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-amber-900 tabular-nums">
                          {variantUnitCost > 0
                            ? formatCostRupiah(variantUnitCost)
                            : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-[#1C342C] tabular-nums">
                          {v.price > 0 ? formatRupiah(v.price) : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {/* Stok Per Cabang */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-[#506F57]" />
            <span>Sebaran Stok per Cabang</span>
          </h3>
          <span className="text-xs font-extrabold text-[#506F57] tabular-nums">
            Total:{' '}
            {formatStockBaseWithUnits(
              getTotalStockAllBranches(product),
              product
            )}
          </span>
        </div>

        <div className={`grid ${stockGridCols} gap-2.5`}>
          {activeBranches.map((branch) => {
            const baseQty = product.stockByBranch[branch.id] ?? 0;
            const isLow = baseQty <= product.minStockBase;
            return (
              <div
                key={branch.id}
                className={`rounded-xl border p-3 ${
                  isLow
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-[#F6F5F0] border-[#DFE5DC]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-[#435B4D]">
                    {branch.shortCode}
                  </span>
                  {isLow && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold">
                      Menipis
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#6F866C] mt-0.5 truncate">
                  {branch.name}
                </p>
                <p className="text-xs font-extrabold text-[#1C342C] mt-1.5 tabular-nums">
                  {formatMultiUnitStock(product, branch.id)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stok Varian (jika barang punya varian) */}
      {uniqueVariantNames.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
              <Tags className="w-4 h-4 text-[#506F57]" />
              <span>Stok Varian</span>
            </h3>
            <span className="text-[11px] text-[#6F866C]">
              Klik varian untuk rincian per cabang
            </span>
          </div>

          <div className="space-y-2">
            {uniqueVariantNames.map((vName) => {
              const isOpen = openVariantName === vName;
              const vTotal = getTotalStockAllBranchesForVariant(product, vName);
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
                    <span className="text-xs font-extrabold text-[#1C342C] truncate">
                      {vName}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-[#506F57] tabular-nums">
                        Total: {formatStockBaseWithUnits(vTotal, product)}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#506F57] transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="p-3 pt-2 border-t border-[#ECEFE9] bg-[#F6F5F0]/40">
                      <div className={`grid ${stockGridCols} gap-2.5`}>
                        {activeBranches.map((branch) => {
                          const baseQty = getVariantStockAtBranch(
                            product,
                            vName,
                            branch.id
                          );
                          const isLow = baseQty <= product.minStockBase;
                          return (
                            <div
                              key={`${vName}-${branch.id}`}
                              className={`rounded-xl border p-3 ${
                                isLow
                                  ? 'bg-amber-50/70 border-amber-200'
                                  : 'bg-[#F6F5F0] border-[#DFE5DC]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-bold text-[#435B4D]">
                                  {branch.shortCode}
                                </span>
                                {isLow && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold">
                                    Menipis
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#6F866C] mt-0.5 truncate">
                                {branch.name}
                              </p>
                              <p className="text-xs font-extrabold text-[#1C342C] mt-1.5 tabular-nums">
                                {formatStockBaseWithUnits(baseQty, product)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
