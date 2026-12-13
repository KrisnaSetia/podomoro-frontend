import { memo, useState } from 'react';
import { Barcode, Plus, RotateCcw, Tags, Trash2 } from 'lucide-react';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import type {
  ChildUnitRowDraft,
  VariantRowDraft,
} from '@/src/components/store-management/products/productFormHelpers';
import { formatRupiah, generateEan13Barcode } from '@/src/utils/posHelpers';

interface ProductVariantEditorProps {
  childRows: ChildUnitRowDraft[];
  variantRows: VariantRowDraft[];
  onAddVariantRows: (rows: VariantRowDraft[]) => void;
  onUpdateVariantRow: (
    rowId: string,
    patch: Partial<VariantRowDraft>
  ) => void;
  onRemoveVariantRow: (rowId: string) => void;
}

export const ProductVariantEditor = memo(function ProductVariantEditor({
  childRows,
  variantRows,
  onAddVariantRows,
  onUpdateVariantRow,
  onRemoveVariantRow,
}: ProductVariantEditorProps) {
  const [newVariantName, setNewVariantName] = useState('');

  const eligibleUnits = childRows.filter((r) => r.conversion >= 1);
  const sellablePreferred = eligibleUnits.filter(
    (r) => Number(r.sellPrice) > 0 && !r.isParentUnitRow
  );
  const unitsForQuickAdd =
    sellablePreferred.length > 0
      ? sellablePreferred
      : eligibleUnits.filter((r) => !r.isParentUnitRow).slice(0, 2);

  const handleQuickAddVariant = () => {
    const cleaned = newVariantName.trim();
    if (!cleaned) return;
    const targetUnits =
      unitsForQuickAdd.length > 0 ? unitsForQuickAdd : eligibleUnits.slice(0, 1);

    const newRows: VariantRowDraft[] = targetUnits.map((u, idx) => ({
      rowId: `var-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      variantName: cleaned,
      unitRowId: u.rowId,
      barcode: idx === 0 ? generateEan13Barcode() : '',
      sellPrice: '',
      isPriceOverridden: false,
    }));

    onAddVariantRows(newRows);
    setNewVariantName('');
  };

  const handleAddSingleBlankRow = () => {
    const defaultUnit = eligibleUnits[0] ?? childRows[0];
    if (!defaultUnit) return;
    onAddVariantRows([
      {
        rowId: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        variantName: '',
        unitRowId: defaultUnit.rowId,
        barcode: generateEan13Barcode(),
        sellPrice: '',
        isPriceOverridden: false,
      },
    ]);
  };

  return (
    <section className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block px-2 py-0.5 rounded-md bg-[#1C342C] text-[#FCFBF8] text-[10px] font-extrabold uppercase tracking-wider mb-1">
            Section 4
          </span>
          <h3 className="text-sm font-bold text-[#1C342C] flex items-center gap-1.5">
            <Tags className="w-4 h-4 text-[#506F57]" />
            <span>Pengaturan Varian (Stok &amp; HPP Induk Gabungan)</span>
          </h3>
          <p className="text-xs text-[#526B65]">
            Atur barcode &amp; harga jual per varian. Kosongkan Harga Jual jika mengikuti harga default dari Section 3.
          </p>
        </div>
      </div>

      {/* Quick Add Variant */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newVariantName}
          onChange={(e) => setNewVariantName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleQuickAddVariant();
            }
          }}
          placeholder="Ketik nama varian (mis. Vanila / Coklat) lalu Enter..."
          className="flex-1 min-w-[220px] min-h-[42px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
        />
        <button
          type="button"
          onClick={handleQuickAddVariant}
          disabled={!newVariantName.trim()}
          className="min-h-[42px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] disabled:bg-[#DCE2DE] disabled:text-[#6F866C] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Varian</span>
        </button>
      </div>

      {/* Variant Rows */}
      {variantRows.length > 0 && (
        <div className="space-y-2">
          <div className="hidden md:grid md:grid-cols-12 gap-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
            <span className="md:col-span-3">Nama Varian</span>
            <span className="md:col-span-3">Satuan</span>
            <span className="md:col-span-3">Barcode</span>
            <span className="md:col-span-3">Harga Jual (Rp)</span>
          </div>

          {variantRows.map((row) => {
            const parentUnit =
              childRows.find((u) => u.rowId === row.unitRowId) ?? childRows[0];
            const inheritedPrice = Number(parentUnit?.sellPrice) || 0;

            return (
              <div
                key={row.rowId}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] p-3"
              >
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={row.variantName}
                    onChange={(e) =>
                      onUpdateVariantRow(row.rowId, {
                        variantName: e.target.value,
                      })
                    }
                    placeholder="Vanila / Coklat"
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C]"
                  />
                </div>

                <div className="md:col-span-3">
                  <SelectDropdown<string>
                    value={row.unitRowId}
                    onChange={(nextUnitRowId) =>
                      onUpdateVariantRow(row.rowId, {
                        unitRowId: nextUnitRowId,
                      })
                    }
                    ariaLabel="Pilih satuan varian"
                    variant="surface"
                    size="md"
                    options={eligibleUnits.map((u) => ({
                      value: u.rowId,
                      label: u.name,
                    }))}
                    className="w-full"
                  />
                </div>

                <div className="md:col-span-3 flex items-center gap-1">
                  <input
                    type="text"
                    value={row.barcode}
                    onChange={(e) =>
                      onUpdateVariantRow(row.rowId, {
                        barcode: e.target.value,
                      })
                    }
                    placeholder="Barcode varian"
                    className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] font-mono text-xs text-[#1C342C]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVariantRow(row.rowId, {
                        barcode: generateEan13Barcode(),
                      })
                    }
                    title="Generate EAN-13"
                    className="w-9 h-9 rounded-lg border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Barcode className="w-3.5 h-3.5 text-[#506F57]" />
                  </button>
                </div>

                <div className="md:col-span-3 flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <input
                      type="number"
                      min={0}
                      value={row.sellPrice}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateVariantRow(row.rowId, {
                          sellPrice: val,
                          isPriceOverridden: val.trim() !== '',
                        });
                      }}
                      placeholder={
                        inheritedPrice > 0
                          ? `Ikut ${formatRupiah(inheritedPrice)}`
                          : 'Harga jual'
                      }
                      className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C] tabular-nums"
                    />
                  </div>
                  {row.isPriceOverridden && inheritedPrice > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVariantRow(row.rowId, {
                          sellPrice: '',
                          isPriceOverridden: false,
                        })
                      }
                      title={`Reset ke harga Section 3 (${formatRupiah(inheritedPrice)})`}
                      className="w-9 h-9 rounded-lg border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#506F57] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveVariantRow(row.rowId)}
                    aria-label="Hapus baris varian"
                    className="w-9 h-9 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={handleAddSingleBlankRow}
        className="w-full min-h-[40px] rounded-xl border border-dashed border-[#84AF78] bg-[#EAF3E7]/65 hover:bg-[#EAF3E7] text-[#1C342C] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
      >
        <Plus className="w-4 h-4 text-[#506F57]" />
        <span>+ Tambah Baris Varian Manual</span>
      </button>
    </section>
  );
});
