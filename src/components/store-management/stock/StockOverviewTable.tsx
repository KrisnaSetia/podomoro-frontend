import { Search, X } from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import type { BranchId } from '@/src/types/auth';
import type { Product } from '@/src/types/pos';
import {
  formatMultiUnitStock,
  formatStockBaseWithUnits,
  getTotalStockAllBranches,
} from '@/src/utils/posHelpers';

interface StockOverviewTableProps {
  products: Product[];
  selectedProductId: string | undefined;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectProduct: (productId: string) => void;
}

export function StockOverviewTable({
  products,
  selectedProductId,
  searchQuery,
  onSearchChange,
  onSelectProduct,
}: StockOverviewTableProps) {
  return (
    <div className="xl:col-span-7 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="p-3.5 border-b border-[#DFE5DC] bg-[#F6F5F0] flex flex-wrap items-center justify-between gap-2.5">
        <p className="text-xs font-bold text-[#1C342C]">
          Klik baris barang untuk memeriksa Kartu Stok mutasi
        </p>
        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search className="w-4 h-4 text-[#6F866C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama barang, merek, kategori..."
            className="w-full min-h-[40px] pl-9 pr-9 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-xs font-medium text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian stok"
              className="w-7 h-7 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFBF8] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
              <th className="py-3 px-4">Produk</th>
              <th className="py-3 px-3">Cabang 1</th>
              <th className="py-3 px-3">Cabang 2</th>
              <th className="py-3 px-3">Cabang 3</th>
              <th className="py-3 px-4 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9] text-xs">
            {products.map((prod) => {
              const isSelected = selectedProductId === prod.id;
              const totalBase = getTotalStockAllBranches(prod);
              return (
                <tr
                  key={prod.id}
                  onClick={() => onSelectProduct(prod.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#EAF3E7]/85'
                      : 'hover:bg-[#F6F5F0]/75'
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <ProductThumbnail
                        imageUrl={prod.imageUrl}
                        name={prod.name}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C342C]">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-[#6F866C]">
                          {prod.category}
                        </p>
                      </div>
                    </div>
                  </td>
                  {(['C1', 'C2', 'C3'] as BranchId[]).map((bid) => {
                    const low = (prod.stockByBranch[bid] ?? 0) <= prod.minStockBase;
                    return (
                      <td key={bid} className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            low ? 'text-amber-800 font-bold' : 'text-[#1C342C]'
                          }`}
                        >
                          {formatMultiUnitStock(prod, bid)}
                        </span>
                      </td>
                    );
                  })}
                  <td className="py-3 px-4 text-right font-extrabold text-[#506F57] whitespace-nowrap">
                    {formatStockBaseWithUnits(totalBase, prod)}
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
                  Tidak ada barang yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
