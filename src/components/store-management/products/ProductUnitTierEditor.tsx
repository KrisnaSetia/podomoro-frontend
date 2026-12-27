import { memo, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Calculator,
  CheckCircle2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import {
  extractShortUnitName,
  type ChildUnitRowDraft,
  type Section2Draft,
} from '@/src/components/store-management/products/productFormHelpers';
import { PACKAGING_PRESETS } from '@/src/data/uiConstants';
import type { PackagingPreset } from '@/src/types/pos';
import {
  formatCostRupiah,
  generateEan13Barcode,
} from '@/src/utils/posHelpers';

interface ProductUnitTierEditorProps {
  section2: Section2Draft;
  hasGeneratedUnits: boolean;
  childRows: ChildUnitRowDraft[];
  onChangeSection2: (patch: Partial<Section2Draft>) => void;
  onApplyPreset: (preset: PackagingPreset) => void;
  onSubmitSection2: () => void;
  onUpdateChildRow: (
    rowId: string,
    patch: Partial<ChildUnitRowDraft>
  ) => void;
  onAddCustomChildRow: (
    name: string,
    qtyPerRef: number,
    refRowId: string
  ) => void;
  onRemoveChildRow: (rowId: string) => void;
}

const PARENT_UNIT_SUGGESTIONS = ['Bal', 'Dus', 'Karung', 'Slop', 'Pak', 'Karton'];
const CONTAINED_UNIT_SUGGESTIONS = ['kg', 'gram', 'liter', 'ml', 'pcs', 'bks', 'pouch', 'ktk'];
const CHILD_UNIT_SUGGESTIONS = ['gram', 'kg', 'ml', 'liter', 'pcs', 'bks', 'pouch', 'ktk', 'botol'];

export const ProductUnitTierEditor = memo(function ProductUnitTierEditor({
  section2,
  hasGeneratedUnits,
  childRows,
  onChangeSection2,
  onApplyPreset,
  onSubmitSection2,
  onUpdateChildRow,
  onAddCustomChildRow,
  onRemoveChildRow,
}: ProductUnitTierEditorProps) {
  const [showCustomAdder, setShowCustomAdder] = useState(false);
  const [customName, setCustomName] = useState('Pack');
  const [customMultiplier, setCustomMultiplier] = useState('5');
  const [customRefRowId, setCustomRefRowId] = useState('');

  const isPendingCost = (Number(section2.referenceCost) || 0) <= 0;
  const mandatoryRows = childRows.filter((r) => r.isMandatoryTemplate);
  const optionalRows = childRows.filter((r) => !r.isMandatoryTemplate);
  const selectableRefRows = childRows.filter(
    (r) => !r.isParentUnitRow && r.conversion >= 1
  );

  const handleConfirmAddCustom = () => {
    const cleaned = customName.trim();
    const mult = Math.max(0.01, Number(customMultiplier) || 0);
    const refId =
      customRefRowId ||
      selectableRefRows[selectableRefRows.length - 1]?.rowId ||
      childRows[0]?.rowId ||
      '';
    if (!cleaned || mult <= 0 || !refId) return;
    onAddCustomChildRow(cleaned, mult, refId);
    setCustomName('');
    setCustomMultiplier('10');
    setShowCustomAdder(false);
  };

  const renderChildRow = (row: ChildUnitRowDraft) => {
    const showBarcodeCol = !section2.hasVariants;
    const isOptional = !row.isMandatoryTemplate;
    return (
      <div
        key={row.rowId}
        className={`flex flex-col md:flex-row md:items-center gap-2.5 rounded-xl border p-3 ${
          row.isLockedBase
            ? 'bg-[#EAF3E7]/55 border-[#A9CD9E]'
            : 'bg-[#FCFBF8] border-[#DFE5DC]'
        }`}
      >
        <div
          className={`flex-1 min-w-0 grid grid-cols-1 ${
            showBarcodeCol ? 'md:grid-cols-12' : 'md:grid-cols-10'
          } gap-2.5 items-center`}
        >
          {/* Satuan */}
          <div
            className={
              isOptional && !showBarcodeCol ? 'md:col-span-3' : 'md:col-span-2'
            }
          >
            <label className="block md:hidden text-[11px] font-semibold text-[#526B65] mb-1">
              Satuan
            </label>
            {row.isLockedBase || row.isMandatoryTemplate ? (
              <div className="min-h-[40px] px-3 rounded-lg border border-[#D4DDD1] bg-[#EFEFE8] text-xs font-bold text-[#1C342C] flex items-center justify-between gap-1.5">
                <span className="truncate">{row.name}</span>
                {row.isLockedBase && (
                  <Lock className="w-3 h-3 text-[#506F57] shrink-0" />
                )}
              </div>
            ) : (
              <input
                type="text"
                value={row.name}
                onChange={(e) =>
                  onUpdateChildRow(row.rowId, {
                    name: e.target.value,
                    shortLabel: extractShortUnitName(e.target.value),
                  })
                }
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C]"
              />
            )}
          </div>

          {/* Dasar Satuan */}
          <div className="md:col-span-2">
            <label className="block md:hidden text-[11px] font-semibold text-[#526B65] mb-1">
              Dasar Satuan
            </label>
            <div className="min-h-[40px] px-3 rounded-lg border border-[#DFE5DC] bg-[#F6F5F0] text-xs font-semibold text-[#435B4D] flex items-center tabular-nums truncate">
              {row.baseReferenceLabel}
            </div>
          </div>

          {/* Harga Modal: col-span-3 untuk Wajib, col-span-2 untuk Opsional agar muat tombol hapus */}
          <div className={isOptional ? 'md:col-span-2' : 'md:col-span-3'}>
            <label className="block md:hidden text-[11px] font-semibold text-[#526B65] mb-1">
              Harga Modal
            </label>
            <div
              className={`min-h-[40px] ${
                isOptional ? 'px-2.5' : 'px-3'
              } rounded-lg border text-xs font-extrabold flex items-center tabular-nums truncate ${
                isPendingCost
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-amber-200 bg-amber-50/75 text-amber-900'
              }`}
            >
              <span className="truncate">
                {isPendingCost ? 'Belum diatur' : formatCostRupiah(row.costPrice)}
              </span>
            </div>
          </div>

          {/* Harga Jual */}
          <div className="md:col-span-3">
            <label className="block md:hidden text-[11px] font-semibold text-[#526B65] mb-1">
              Harga Jual (Rp)
            </label>
            <input
              type="number"
              min={0}
              value={row.sellPrice}
              onChange={(e) =>
                onUpdateChildRow(row.rowId, { sellPrice: e.target.value })
              }
              placeholder="Harga Jual"
              className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C] tabular-nums"
            />
          </div>

          {/* Barcode Opsional (hanya jika Varian = Tidak) */}
          {showBarcodeCol && (
            <div
              className={`${
                isOptional ? 'md:col-span-3' : 'md:col-span-2'
              } flex items-center gap-1`}
            >
              <input
                type="text"
                value={row.barcode}
                onChange={(e) =>
                  onUpdateChildRow(row.rowId, { barcode: e.target.value })
                }
                placeholder="Barcode"
                className="flex-1 min-w-0 min-h-[40px] px-2 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] font-mono text-[11px] text-[#1C342C]"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateChildRow(row.rowId, { barcode: generateEan13Barcode() })
                }
                title="Generate EAN-13"
                className="w-9 h-9 rounded-lg border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Barcode className="w-3.5 h-3.5 text-[#506F57]" />
              </button>
            </div>
          )}
        </div>

        {/* Tombol Hapus di paling kanan (hanya untuk satuan opsional) */}
        {isOptional && (
          <div className="flex justify-end md:w-9 shrink-0">
            <button
              type="button"
              onClick={() => onRemoveChildRow(row.rowId)}
              title="Hapus satuan ini (tidak dijual utuh di Kasir)"
              aria-label={`Hapus satuan ${row.name}`}
              className="w-9 h-9 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* SECTION 2: PENGATURAN SATUAN & HARGA MODAL */}
      <section className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block px-2 py-0.5 rounded-md bg-[#1C342C] text-[#FCFBF8] text-[10px] font-extrabold uppercase tracking-wider mb-1">
              Section 2
            </span>
            <h3 className="text-sm font-bold text-[#1C342C]">
              Pengaturan Satuan &amp; Harga Modal
            </h3>
            <p className="text-xs text-[#526B65]">
              Pilih preset cepat atau isi kemasan kulakan (Parent Unit), modal, dan satuan terkecil, lalu klik Submit
            </p>
          </div>
        </div>

        {/* Preset Cepat */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#506F57] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Preset Kemasan Cepat</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PACKAGING_PRESETS.map((preset) => {
              const active = section2.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                      : 'bg-[#FCFBF8] border-[#D4DDD1] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#84AF78]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Fields Section 2 */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Qty Acuan + Parent Unit */}
          <div className="md:col-span-4 space-y-1">
            <label className="block text-xs font-bold text-[#435B4D]">
              Parent Unit (Satuan Kulakan)
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={1}
                value={section2.referenceParentQty}
                onChange={(e) =>
                  onChangeSection2({
                    referenceParentQty: e.target.value,
                    presetId: '',
                  })
                }
                title="Jumlah parent unit pada nota kulakan (mis. 1 Bal atau 2 Dus)"
                className="w-20 min-h-[42px] px-2.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums"
              />
              <input
                type="text"
                list="parent-unit-list"
                value={section2.parentUnitName}
                onChange={(e) =>
                  onChangeSection2({
                    parentUnitName: e.target.value,
                    presetId: '',
                  })
                }
                placeholder="Bal / Dus / Karung"
                className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C]"
              />
              <datalist id="parent-unit-list">
                {PARENT_UNIT_SUGGESTIONS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Isi per 1 Parent Unit */}
          <div className="md:col-span-4 space-y-1">
            <label className="block text-xs font-bold text-[#435B4D]">
              Isi per 1 {section2.parentUnitName || 'Parent'}
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={0.01}
                step="any"
                value={section2.containedQtyPerParent}
                onChange={(e) =>
                  onChangeSection2({
                    containedQtyPerParent: e.target.value,
                    presetId: '',
                  })
                }
                placeholder="25"
                className="w-24 min-h-[42px] px-2.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums"
              />
              <input
                type="text"
                list="contained-unit-list"
                value={section2.containedUnitLabel}
                onChange={(e) =>
                  onChangeSection2({
                    containedUnitLabel: e.target.value,
                    presetId: '',
                  })
                }
                placeholder="kg / pcs / liter"
                className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C]"
              />
              <datalist id="contained-unit-list">
                {CONTAINED_UNIT_SUGGESTIONS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Harga Modal (Opsional) */}
          <div className="md:col-span-4 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <label className="block text-xs font-bold text-[#435B4D]">
                Harga Modal (Opsional)
              </label>
              <button
                type="button"
                onClick={() =>
                  onChangeSection2({
                    costReferenceMode:
                      section2.costReferenceMode === 'parent' ? 'base' : 'parent',
                  })
                }
                className="text-[10px] font-bold text-[#506F57] hover:underline cursor-pointer"
              >
                {section2.costReferenceMode === 'parent'
                  ? `Per ${section2.referenceParentQty || 1} ${section2.parentUnitName || 'Parent'}`
                  : `Per ${section2.smallestChildValue || 1} ${section2.smallestChildUnit || 'Unit'}`}
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#526B65]">
                Rp
              </span>
              <input
                type="number"
                min={0}
                value={section2.referenceCost}
                onChange={(e) =>
                  onChangeSection2({ referenceCost: e.target.value })
                }
                placeholder="Kosongkan jika belum ada"
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums"
              />
            </div>
          </div>

          {/* Child Unit Terkecil */}
          <div className="md:col-span-5 space-y-1">
            <label className="block text-xs font-bold text-[#435B4D]">
              Child Unit Terkecil (Satuan Dasar)
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={0.001}
                step="any"
                value={section2.smallestChildValue}
                onChange={(e) =>
                  onChangeSection2({
                    smallestChildValue: e.target.value,
                    presetId: '',
                  })
                }
                placeholder="0.1 atau 1"
                className="w-24 min-h-[42px] px-2.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums"
              />
              <input
                type="text"
                list="child-unit-list"
                value={section2.smallestChildUnit}
                onChange={(e) =>
                  onChangeSection2({
                    smallestChildUnit: e.target.value,
                    presetId: '',
                  })
                }
                placeholder="gram / pcs / ml"
                className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C]"
              />
              <datalist id="child-unit-list">
                {CHILD_UNIT_SUGGESTIONS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Apakah ada varian? */}
          <div className="md:col-span-4 space-y-1">
            <label className="block text-xs font-bold text-[#435B4D]">
              Apakah ada varian? (Rasa/Warna/Ukuran)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeSection2({ hasVariants: false })}
                className={`min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  !section2.hasVariants
                    ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                    : 'bg-[#FCFBF8] border-[#D4DDD1] text-[#435B4D] hover:bg-[#EAF3E7]'
                }`}
              >
                Tidak
              </button>
              <button
                type="button"
                onClick={() => onChangeSection2({ hasVariants: true })}
                className={`min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  section2.hasVariants
                    ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                    : 'bg-[#FCFBF8] border-[#D4DDD1] text-[#435B4D] hover:bg-[#EAF3E7]'
                }`}
              >
                Ya (Ada Varian)
              </button>
            </div>
          </div>

          {/* Submit Section 2 */}
          <div className="md:col-span-3 flex items-end">
            <button
              type="button"
              onClick={onSubmitSection2}
              className="w-full min-h-[42px] px-4 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Calculator className="w-4 h-4" />
              <span>
                {hasGeneratedUnits ? 'Hitung Ulang Turunan' : 'Submit & Hitung Turunan'}
              </span>
            </button>
          </div>
        </div>

        {isPendingCost && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Harga modal masih kosong — barang akan disimpan dengan status{' '}
              <strong>Modal Belum Diatur</strong> dan otomatis terisi saat Penerimaan Barang pertama.
            </span>
          </div>
        )}
      </section>

      {/* SECTION 3: PENGATURAN CHILD UNIT */}
      {hasGeneratedUnits && (
        <section className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block px-2 py-0.5 rounded-md bg-[#506F57] text-[#FCFBF8] text-[10px] font-extrabold uppercase tracking-wider mb-1">
                Section 3
              </span>
              <h3 className="text-sm font-bold text-[#1C342C]">
                Pengaturan Child Unit &amp; Harga Jual
              </h3>
              <p className="text-xs text-[#526B65]">
                Isi Harga Jual pada satuan yang ingin dijual di Kasir. Satuan yang Harga Jualnya dikosongkan tetap tersimpan untuk konversi stok &amp; kulakan.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#506F57]">
              <CheckCircle2 className="w-4 h-4" />
              <span>{childRows.length} tingkat satuan</span>
            </span>
          </div>

          {/* Table Column Header (Desktop) */}
          <div
            className={`hidden md:grid ${
              section2.hasVariants ? 'md:grid-cols-10' : 'md:grid-cols-12'
            } gap-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[#526B65]`}
          >
            <span className="md:col-span-2">Satuan</span>
            <span className="md:col-span-2">Dasar Satuan</span>
            <span className="md:col-span-3">Harga Modal</span>
            <span className="md:col-span-3">Harga Jual (Rp)</span>
            {!section2.hasVariants && (
              <span className="md:col-span-2">Barcode (Opsional)</span>
            )}
          </div>

          {/* KOTAK WAJIB */}
          <div className="rounded-2xl border-2 border-[#506F57] bg-[#FCFBF8] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[11px] font-extrabold uppercase tracking-wider">
                Wajib (Template Otomatis)
              </span>
              <span className="text-[11px] text-[#6F866C]">
                Satuan dasar terkunci mengikuti Section 2
              </span>
            </div>
            <div className="space-y-2">
              {mandatoryRows.map((row) => renderChildRow(row))}
            </div>
          </div>

          {/* SATUAN TAMBAHAN / CUSTOM & PARENT UNIT */}
          <div className="space-y-2.5">
            {optionalRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
                  Satuan Tambahan / Kemasan Grosir (Opsional — Bisa Dihapus)
                </p>
                {optionalRows.map((row) => renderChildRow(row))}
              </div>
            )}

            {showCustomAdder ? (
              <div className="rounded-xl border border-[#A9CD9E] bg-[#FCFBF8] p-3.5 space-y-3">
                <p className="text-xs font-bold text-[#1C342C]">
                  Tambah Satuan Custom (Dasar Satuan Mengikuti Baris di Atasnya)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                      Nama Satuan Baru
                    </label>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Contoh: Pack / Renceng"
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                      Jumlah Isi
                    </label>
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      value={customMultiplier}
                      onChange={(e) => setCustomMultiplier(e.target.value)}
                      placeholder="5"
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                      Mengacu ke Satuan
                    </label>
                    <SelectDropdown<string>
                      value={
                        customRefRowId ||
                        selectableRefRows[selectableRefRows.length - 1]?.rowId ||
                        ''
                      }
                      onChange={setCustomRefRowId}
                      ariaLabel="Pilih satuan acuan"
                      variant="surface"
                      size="md"
                      options={selectableRefRows.map((ref) => ({
                        value: ref.rowId,
                        label: ref.name,
                      }))}
                      className="w-full"
                    />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <button
                      type="button"
                      onClick={handleConfirmAddCustom}
                      className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold cursor-pointer"
                    >
                      Tambahkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCustomAdder(false)}
                      className="min-h-[40px] px-3 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] text-[#526B65] text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCustomRefRowId(
                    selectableRefRows[selectableRefRows.length - 1]?.rowId ||
                      childRows[0]?.rowId ||
                      ''
                  );
                  setShowCustomAdder(true);
                }}
                className="w-full min-h-[42px] rounded-xl border border-dashed border-[#84AF78] bg-[#EAF3E7]/65 hover:bg-[#EAF3E7] text-[#1C342C] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4 text-[#506F57]" />
                <span>Tambah Satuan Custom</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
});
