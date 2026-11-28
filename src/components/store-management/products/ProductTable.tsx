import { memo } from 'react';
import { Eye } from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import type { Product } from '@/src/types/pos';
import {
  formatRupiah,
  formatStockBaseWithUnits,
  getPrimaryDisplayUnit,
  getTotalStockAllBranches,
} from '@/src/utils/posHelpers';

interface ProductTableProps {
  products: Product[];
  onSelectDetail: (productId: string) => void;
}

export const ProductTable = memo(function ProductTable({ products, onSelectDetail }: ProductTableProps) {
  return (
    <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
              <th className="py-3.5 px-5">Produk</th>
              <th className="py-3.5 px-4">Kategori</th>
              <th className="py-3.5 px-4 text-right">Harga Jual Utama</th>
              <th className="py-3.5 px-4">Total Stok Gabungan</th>
              <th className="py-3.5 px-5 text-right">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9] text-sm">
            {products.map((prod) => {
              const primaryUnit = getPrimaryDisplayUnit(prod);
              const totalBase = getTotalStockAllBranches(prod);
              const isInactive = prod.isActive === false;
              const isPendingCost = prod.costStatus === 'pending';
              const variantNames = Array.from(
                new Set((prod.variants ?? []).map((v) => v.variantName).filter(Boolean))
              );

              return (
                <tr
                  key={prod.id}
                  onClick={() => onSelectDetail(prod.id)}
                  className={`hover:bg-[#EAF3E7]/45 transition-colors cursor-pointer ${
                    isInactive ? 'opacity-60' : ''
                  }`}
                >
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3.5 min-w-[230px]">
                      <ProductThumbnail
                        imageUrl={prod.imageUrl}
                        name={prod.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-[#1C342C] leading-snug">
                            {prod.name}
                          </p>
                          {isPendingCost && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold">
                              Modal Belum Diatur
                            </span>
                          )}
                          {prod.hasVariants && variantNames.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[10px] font-bold">
                              {variantNames.length} Varian
                            </span>
                          )}
                          {isInactive && (
                            <span className="px-2 py-0.5 rounded-full bg-[#EFEFE8] border border-[#D4DDD1] text-[#526B65] text-[10px] font-bold">
                              Nonaktif
                            </span>
                          )}
                        </div>
                        {prod.parentUnitConfig && (
                          <p className="text-xs text-[#6F866C] mt-0.5">
                            Kulakan: {prod.parentUnitConfig.parentUnitName} (
                            {prod.parentUnitConfig.containedQtyPerParent}{' '}
                            {prod.parentUnitConfig.containedUnitLabel})
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="px-2.5 py-1 rounded-lg bg-[#EFEFE8] text-[#435B4D] text-xs font-semibold">
                      {prod.category}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                    <p className="font-extrabold text-[#1C342C]">
                      {formatRupiah(primaryUnit.price)}
                      <span className="text-xs font-medium text-[#6F866C]">
                        {' '}
                        / {primaryUnit.shortLabel}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#506F57] font-semibold mt-0.5">
                      {prod.isBulk
                        ? `Curah (${prod.units.length} Satuan)`
                        : prod.units.length > 1
                        ? `${prod.units.length} Tingkat Satuan`
                        : 'Satuan Tunggal'}
                    </p>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <p className="text-sm font-bold text-[#1C342C] tabular-nums">
                      {formatStockBaseWithUnits(totalBase, prod)}
                    </p>
                    <p className="text-[11px] text-[#6F866C] mt-0.5">
                      Gabungan 3 cabang
                    </p>
                  </td>

                  <td
                    className="py-3.5 px-5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDetail(prod.id)}
                      className="min-h-[40px] px-4 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#506F57]" />
                      <span>Detail</span>
                    </button>
                  </td>
                </tr>
              );
            })}

            {products.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="py-10 px-4 text-center text-sm text-[#6F866C]"
                >
                  Tidak ada barang yang cocok dengan pencarian Anda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
});
