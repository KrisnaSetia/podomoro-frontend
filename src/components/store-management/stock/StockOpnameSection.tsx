import { Search, X } from 'lucide-react';
import { BRANCHES } from '@/src/data/accounts';
import { OPNAME_REASONS } from '@/src/data/posData';
import type { BranchId } from '@/src/types/auth';
import type { Product } from '@/src/types/pos';
import { formatMultiUnitStock } from '@/src/utils/posHelpers';

interface StockOpnameSectionProps {
  opnameBranchId: BranchId;
  opnameSearch: string;
  products: Product[];
  opnameValues: Record<string, string>;
  opnameReasons: Record<string, string>;
  onBranchChange: (branchId: BranchId) => void;
  onSearchChange: (query: string) => void;
  onValueChange: (productId: string, value: string) => void;
  onReasonChange: (productId: string, reason: string) => void;
  onSubmitOpname: () => void;
}

export function StockOpnameSection({
  opnameBranchId,
  opnameSearch,
  products,
  opnameValues,
  opnameReasons,
  onBranchChange,
  onSearchChange,
  onValueChange,
  onReasonChange,
  onSubmitOpname,
}: StockOpnameSectionProps) {
  return (
    <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="p-4 border-b border-[#DFE5DC] bg-[#F6F5F0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-[#435B4D] whitespace-nowrap">
              Cabang Opname:
            </span>
            <select
              value={opnameBranchId}
              onChange={(e) => onBranchChange(e.target.value as BranchId)}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C]"
            >
              {BRANCHES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={opnameSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari barang opname (nama, merek, barcode)..."
              className="w-full min-h-[42px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
            />
            {opnameSearch && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian opname"
                className="w-8 h-8 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onSubmitOpname}
          className="min-h-[44px] px-5 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-sm font-bold cursor-pointer shrink-0"
        >
          Simpan Hasil Opname
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#FCFBF8] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
              <th className="py-3 px-4">Produk</th>
              <th className="py-3 px-4">Stok Sistem</th>
              <th className="py-3 px-4">Input Stok Fisik</th>
              <th className="py-3 px-4 text-right">Selisih</th>
              <th className="py-3 px-4">Alasan Selisih</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9]">
            {products.map((prod) => {
              const sysBase = prod.stockByBranch[opnameBranchId] ?? 0;
              const sysDisplayNum = prod.isBulk
                ? Number((sysBase / 1000).toFixed(2))
                : sysBase;
              const unitShort = prod.isBulk
                ? 'kg'
                : prod.units[0]?.shortLabel ?? 'pcs';
              const rawInput = opnameValues[prod.id] ?? '';
              const hasInput = rawInput.trim() !== '';
              const actualNum = hasInput ? Number(rawInput) : sysDisplayNum;
              const diff = Number((actualNum - sysDisplayNum).toFixed(2));

              return (
                <tr key={prod.id} className="hover:bg-[#F6F5F0]/50">
                  <td className="py-3 px-4">
                    <p className="font-bold text-[#1C342C]">{prod.name}</p>
                    <p className="text-xs text-[#6F866C]">
                      {formatMultiUnitStock(prod, opnameBranchId)}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#435B4D] tabular-nums whitespace-nowrap">
                    {sysDisplayNum.toLocaleString('id-ID')} {unitShort}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step={prod.isBulk ? '0.5' : '1'}
                        value={rawInput}
                        onChange={(e) => onValueChange(prod.id, e.target.value)}
                        placeholder={String(sysDisplayNum)}
                        className="w-28 min-h-[40px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C] tabular-nums"
                      />
                      <span className="text-xs text-[#6F866C]">{unitShort}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-extrabold tabular-nums whitespace-nowrap">
                    {!hasInput || diff === 0 ? (
                      <span className="text-[#6F866C]">0</span>
                    ) : diff > 0 ? (
                      <span className="text-emerald-700">
                        +{diff} {unitShort}
                      </span>
                    ) : (
                      <span className="text-red-700">
                        {diff} {unitShort}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={opnameReasons[prod.id] ?? OPNAME_REASONS[0]}
                      onChange={(e) => onReasonChange(prod.id, e.target.value)}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-xs font-medium text-[#1C342C]"
                    >
                      {OPNAME_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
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
                  Tidak ada barang opname yang cocok dengan &ldquo;{opnameSearch.trim()}&rdquo;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
