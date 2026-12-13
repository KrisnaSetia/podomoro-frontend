import { useMemo } from 'react';
import { Search, X } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { useSettings } from '@/src/context/SettingsContext';
import { OPNAME_REASONS } from '@/src/data/posData';
import type { BranchId } from '@/src/types/auth';
import type { Product, ProductUnit } from '@/src/types/pos';
import {
  formatMultiUnitStock,
  formatSignedDeltaWithUnits,
  formatStockBaseWithUnits,
  getReceiveUnitsForProduct,
  roundCostPrecision,
} from '@/src/utils/posHelpers';

export function getOpnameUnitsForProduct(product: Product): ProductUnit[] {
  return getReceiveUnitsForProduct(product)
    .filter((u) => u.conversion >= 1)
    .sort((a, b) => b.conversion - a.conversion);
}

interface StockOpnameSectionProps {
  opnameMode: 'opname' | 'saldo_awal';
  opnameBranchId: BranchId;
  opnameSearch: string;
  products: Product[];
  opnameMultiValues: Record<string, Record<string, string>>;
  opnameReasons: Record<string, string>;
  onModeChange: (mode: 'opname' | 'saldo_awal') => void;
  onBranchChange: (branchId: BranchId) => void;
  onSearchChange: (query: string) => void;
  onMultiValueChange: (productId: string, unitId: string, value: string) => void;
  onReasonChange: (productId: string, reason: string) => void;
  onSubmitOpname: () => void;
}

export function StockOpnameSection({
  opnameMode,
  opnameBranchId,
  opnameSearch,
  products,
  opnameMultiValues,
  opnameReasons,
  onModeChange,
  onBranchChange,
  onSearchChange,
  onMultiValueChange,
  onReasonChange,
  onSubmitOpname,
}: StockOpnameSectionProps) {
  const { activeBranches } = useSettings();
  const isSaldoAwal = opnameMode === 'saldo_awal';
  const defaultReason = isSaldoAwal
    ? OPNAME_REASONS[0]
    : OPNAME_REASONS[1] ?? OPNAME_REASONS[0];

  const columns = useMemo<DataTableColumn<Product>[]>(
    () => [
      {
        id: 'product',
        header: 'Produk',
        cellClassName: 'py-3 px-4',
        renderCell: (prod) => (
          <>
            <p className="font-bold text-[#1C342C]">{prod.name}</p>
            <p className="text-xs text-[#6F866C]">{prod.category}</p>
          </>
        ),
      },
      {
        id: 'sysStock',
        header: 'Stok Sistem',
        cellClassName:
          'py-3 px-4 font-semibold text-[#435B4D] tabular-nums whitespace-nowrap',
        renderCell: (prod) => formatMultiUnitStock(prod, opnameBranchId),
      },
      {
        id: 'physicalInput',
        header: 'Input Stok Fisik (Multi-Satuan)',
        cellClassName: 'py-3 px-4',
        renderCell: (prod) => {
          const sysBase = prod.stockByBranch[opnameBranchId] ?? 0;
          const opnameUnits = getOpnameUnitsForProduct(prod);
          const entry = opnameMultiValues[prod.id] ?? {};
          const hasInput = opnameUnits.some(
            (u) => entry[u.id] !== undefined && entry[u.id].trim() !== ''
          );
          const actualBase = hasInput
            ? roundCostPrecision(
                opnameUnits.reduce(
                  (sum, u) =>
                    sum + Math.max(0, Number(entry[u.id]) || 0) * u.conversion,
                  0
                ),
                4
              )
            : sysBase;

          return (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {opnameUnits.slice(0, 4).map((u) => (
                  <div key={u.id} className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      step={prod.isBulk ? 'any' : '1'}
                      value={entry[u.id] ?? ''}
                      onChange={(e) =>
                        onMultiValueChange(prod.id, u.id, e.target.value)
                      }
                      placeholder="0"
                      className="w-18 min-h-[36px] px-2 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C] tabular-nums"
                    />
                    <span className="text-[11px] font-semibold text-[#526B65]">
                      {u.shortLabel}
                    </span>
                  </div>
                ))}
              </div>
              {hasInput && (
                <p className="text-[11px] font-semibold text-[#506F57] mt-1">
                  Total terhitung: {formatStockBaseWithUnits(actualBase, prod)}
                </p>
              )}
            </>
          );
        },
      },
      {
        id: 'diff',
        header: 'Selisih',
        align: 'right',
        cellClassName:
          'py-3 px-4 text-right font-extrabold tabular-nums whitespace-nowrap',
        renderCell: (prod) => {
          const sysBase = prod.stockByBranch[opnameBranchId] ?? 0;
          const opnameUnits = getOpnameUnitsForProduct(prod);
          const entry = opnameMultiValues[prod.id] ?? {};
          const hasInput = opnameUnits.some(
            (u) => entry[u.id] !== undefined && entry[u.id].trim() !== ''
          );
          const actualBase = hasInput
            ? roundCostPrecision(
                opnameUnits.reduce(
                  (sum, u) =>
                    sum + Math.max(0, Number(entry[u.id]) || 0) * u.conversion,
                  0
                ),
                4
              )
            : sysBase;
          const diffBase = roundCostPrecision(actualBase - sysBase, 4);

          if (!hasInput || diffBase === 0) {
            return <span className="text-[#6F866C]">0</span>;
          }
          if (diffBase > 0) {
            return (
              <span className="text-emerald-700">
                {formatSignedDeltaWithUnits(diffBase, prod)}
              </span>
            );
          }
          return (
            <span className="text-red-700">
              {formatSignedDeltaWithUnits(diffBase, prod)}
            </span>
          );
        },
      },
      {
        id: 'reason',
        header: 'Alasan / Keterangan',
        cellClassName: 'py-3 px-4',
        renderCell: (prod) => (
          <SelectDropdown<string>
            value={opnameReasons[prod.id] ?? defaultReason}
            onChange={(nextReason) => onReasonChange(prod.id, nextReason)}
            ariaLabel={`Alasan opname ${prod.name}`}
            variant="surface"
            size="sm"
            align="right"
            options={OPNAME_REASONS.map((r) => ({ value: r, label: r }))}
            className="w-[180px]"
          />
        ),
      },
    ],
    [
      opnameBranchId,
      opnameMultiValues,
      opnameReasons,
      defaultReason,
      onMultiValueChange,
      onReasonChange,
    ]
  );

  const toolbar = (
    <div className="p-4 border-b border-[#DFE5DC] bg-[#F6F5F0] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC]">
          <button
            type="button"
            onClick={() => onModeChange('opname')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              !isSaldoAwal
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            Opname Fisik Rutin
          </button>
          <button
            type="button"
            onClick={() => onModeChange('saldo_awal')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              isSaldoAwal
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            Saldo Awal Migrasi Gudang
          </button>
        </div>

        <p className="text-xs text-[#526B65]">
          {isSaldoAwal
            ? 'Gunakan mode ini untuk mencatat stok gudang eksisting saat sistem mulai dipakai (mutasi SALDO AWAL).'
            : 'Cocokkan stok fisik gudang dengan stok sistem per cabang (mutasi OPNAME).'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-[#435B4D] whitespace-nowrap">
              Cabang:
            </span>
            <SelectDropdown<BranchId>
              value={opnameBranchId}
              onChange={(nextBranch) => onBranchChange(nextBranch)}
              ariaLabel="Pilih cabang opname"
              variant="surface"
              size="md"
              options={activeBranches.map((b) => ({ value: b.id, label: b.name }))}
              className="w-[210px]"
            />
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={opnameSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari barang (nama, varian, barcode)..."
              className="w-full min-h-[42px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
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
          {isSaldoAwal ? 'Simpan Saldo Awal' : 'Simpan Hasil Opname'}
        </button>
      </div>
    </div>
  );

  return (
    <DataTable
      tableType="table-only"
      data={products}
      columns={columns}
      getRowKey={(prod) => prod.id}
      getRowClassName={() => 'hover:bg-[#F6F5F0]/50 align-top'}
      toolbar={toolbar}
      headerRowClassName="bg-[#FCFBF8] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]"
      emptyState={
        <>
          Tidak ada barang yang cocok dengan &ldquo;{opnameSearch.trim()}&rdquo;.
        </>
      }
    />
  );
}
