import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId } from '@/src/types/auth';
import type {
  MarginWarningItem,
  Product,
  ProductUnit,
  Supplier,
} from '@/src/types/pos';
import {
  formatCostRupiah,
  formatRupiah,
  getUniqueVariantNames,
} from '@/src/utils/posHelpers';

interface MovingAveragePreview {
  wasPending: boolean;
  oldDisplayCost: number;
  incomingDisplayCost: number;
  newDisplayCost: number;
  incomingBase: number;
  unitShort: string;
  marginWarnings: MarginWarningItem[];
}

interface StockReceiveFormProps {
  products: Product[];
  availableSuppliers: Supplier[];
  receiveUnits: ProductUnit[];
  rcvBranchId: BranchId;
  rcvSupplierId: string;
  rcvSelectionKey: string;
  rcvUnitId: string;
  rcvProduct: Product | null;
  rcvVariantName?: string;
  rcvUnit: ProductUnit | null;
  rcvQty: string;
  rcvPrice: string;
  rcvNote: string;
  movingAvgPreview: MovingAveragePreview | null;
  postReceivePriceEditor: {
    product: Product;
    variantName?: string;
    warnings: MarginWarningItem[];
  } | null;
  priceEditDrafts: Record<string, string>;
  onBranchChange: (branchId: BranchId) => void;
  onSupplierChange: (supplierId: string) => void;
  onSelectionChange: (selectionKey: string) => void;
  onUnitChange: (unitId: string) => void;
  onQtyChange: (qty: string) => void;
  onPriceChange: (price: string) => void;
  onNoteChange: (note: string) => void;
  onSubmit: () => void;
  onPriceEditDraftChange: (unitId: string, value: string) => void;
  onSaveAdjustedPrices: () => void;
  onDismissPriceEditor: () => void;
}

export function StockReceiveForm({
  products,
  availableSuppliers,
  receiveUnits,
  rcvBranchId,
  rcvSupplierId,
  rcvSelectionKey,
  rcvUnitId,
  rcvProduct,
  rcvVariantName,
  rcvUnit,
  rcvQty,
  rcvPrice,
  rcvNote,
  movingAvgPreview,
  postReceivePriceEditor,
  priceEditDrafts,
  onBranchChange,
  onSupplierChange,
  onSelectionChange,
  onUnitChange,
  onQtyChange,
  onPriceChange,
  onNoteChange,
  onSubmit,
  onPriceEditDraftChange,
  onSaveAdjustedPrices,
  onDismissPriceEditor,
}: StockReceiveFormProps) {
  const { activeBranches } = useSettings();
  const isPending = rcvProduct?.costStatus === 'pending';

  const productOptions = products.flatMap((p) => {
    const variantNames = getUniqueVariantNames(p);
    const pendingSuffix =
      p.costStatus === 'pending' ? ' (Modal Belum Diatur)' : '';
    if (variantNames.length > 0) {
      return variantNames.map((vName) => ({
        value: `${p.id}::${vName}`,
        label: `${p.name} - ${vName}${pendingSuffix}`,
      }));
    }
    return [
      {
        value: p.id,
        label: `${p.name}${pendingSuffix}`,
      },
    ];
  });

  const isSupplierDisabled =
    !rcvProduct || !rcvProduct.supplierId || availableSuppliers.length === 0;
  const supplierPlaceholder = !rcvProduct
    ? 'Pilih barang dulu'
    : !rcvProduct.supplierId
    ? 'Tanpa Supplier (Opsional)'
    : availableSuppliers.length === 0
    ? 'Tidak ada sales terdaftar'
    : 'Pilih Nama Supplier (Opsional)';

  return (
    <div className="space-y-5 w-full">
      <div className="w-full bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-6 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] space-y-5">
        <div>
          <h2 className="text-lg font-bold text-[#1C342C]">
            Catat Penerimaan Barang dari Supplier
          </h2>
          <p className="text-xs text-[#526B65]">
            Stok cabang bertambah otomatis dan HPP diperbarui memakai metode rata-rata bergerak (Moving Average)
          </p>
        </div>

        {isPending && (
          <div className="rounded-xl bg-[#EAF3E7] border border-[#84AF78] px-4 py-3 text-xs text-[#1C342C] flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#506F57] shrink-0 mt-0.5" />
            <span>
              Barang ini berstatus <strong>Modal Belum Diatur</strong>. Penerimaan pertama ini akan otomatis menetapkan HPP seluruh satuan dan mengaktifkan fitur Harga Nego &amp; Diskon di Kasir.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
              Cabang Penerima
            </label>
            <SelectDropdown<BranchId>
              value={rcvBranchId}
              onChange={(nextBranch) => onBranchChange(nextBranch)}
              ariaLabel="Pilih cabang penerima"
              placeholder="Pilih Cabang"
              variant="surface"
              size="md"
              options={activeBranches.map((b) => ({
                value: b.id,
                label: b.name,
              }))}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
              Pilih Barang
            </label>
            <SelectDropdown<string>
              value={rcvSelectionKey}
              onChange={(nextKey) => onSelectionChange(nextKey)}
              ariaLabel="Pilih barang diterima"
              placeholder="Pilih Barang"
              searchable
              searchPlaceholder="Cari nama barang atau varian..."
              variant="surface"
              size="md"
              options={productOptions}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
              Nama Supplier
            </label>
            <SelectDropdown<string>
              value={rcvSupplierId}
              onChange={(nextSupId) => onSupplierChange(nextSupId)}
              ariaLabel="Pilih nama supplier"
              placeholder={supplierPlaceholder}
              disabled={isSupplierDisabled}
              searchable
              searchPlaceholder="Cari nama supplier / sales..."
              variant="surface"
              size="md"
              align="right"
              options={
                availableSuppliers.length > 0
                  ? [
                      { value: '', label: 'Tidak Diisi (Opsional)' },
                      ...availableSuppliers.map((s) => ({
                        value: s.id,
                        label: s.salesName,
                        description: s.companyName,
                      })),
                    ]
                  : []
              }
              className="w-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
              Satuan Terima
            </label>
            <SelectDropdown<string>
              value={rcvUnitId}
              onChange={(nextUnitId) => onUnitChange(nextUnitId)}
              ariaLabel="Pilih satuan terima"
              placeholder="Satuan Terima"
              disabled={!rcvProduct}
              variant="surface"
              size="md"
              options={receiveUnits.map((u) => ({
                value: u.id,
                label: `${u.label}${u.baseReferenceLabel ? ` (${u.baseReferenceLabel})` : ''}`,
              }))}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
              {rcvUnit ? `Jumlah Diterima (${rcvUnit.label})` : 'Jumlah Diterima'}
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              value={rcvQty}
              onChange={(e) => onQtyChange(e.target.value)}
              placeholder="Masukkan jumlah diterima"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold text-[#1C342C] placeholder:text-sm placeholder:font-normal placeholder:text-[#6F866C] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
              {rcvUnit
                ? `Harga Beli / Faktur per ${rcvUnit.shortLabel.toUpperCase()} (Rp)`
                : 'Harga Beli / Faktur (Rp)'}
            </label>
            <input
              type="number"
              min="1"
              value={rcvPrice}
              onChange={(e) => onPriceChange(e.target.value)}
              placeholder={
                rcvUnit && rcvUnit.costPrice > 0
                  ? `Contoh: ${rcvUnit.costPrice}`
                  : 'Masukkan harga beli faktur'
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold text-[#1C342C] placeholder:text-sm placeholder:font-normal placeholder:text-[#6F866C] tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
            Nomor Faktur / Catatan (Opsional)
          </label>
          <input
            type="text"
            value={rcvNote}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="Contoh: Faktur INV-8821 kiriman pagi"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
          />
        </div>

        {/* Moving Average HPP Live Calculation Box */}
        {movingAvgPreview && (
          <div className="rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center tabular-nums">
            <div>
              <p className="text-[11px] font-semibold text-[#526B65]">
                HPP Lama / {movingAvgPreview.unitShort}
              </p>
              <p className="text-base font-bold text-[#1C342C] mt-0.5">
                {movingAvgPreview.wasPending || movingAvgPreview.oldDisplayCost <= 0
                  ? 'Belum diatur'
                  : formatCostRupiah(movingAvgPreview.oldDisplayCost)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#526B65]">
                Harga Beli Baru / {movingAvgPreview.unitShort}
              </p>
              <p className="text-base font-bold text-[#435B4D] mt-0.5">
                {formatCostRupiah(movingAvgPreview.incomingDisplayCost)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#1C342C]">
                {movingAvgPreview.wasPending ? 'HPP Aktif Baru' : 'HPP Moving Average Baru'}
              </p>
              <p className="text-base font-extrabold text-[#506F57] mt-0.5">
                {formatCostRupiah(movingAvgPreview.newDisplayCost)}
              </p>
            </div>
          </div>
        )}

        {/* Live Margin Warning before Submit */}
        {movingAvgPreview && movingAvgPreview.marginWarnings.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 space-y-2">
            <div className="flex items-start gap-2 text-xs font-bold text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Peringatan Fluktuasi Harga Modal: Harga beli baru membuat margin menipis atau lebih tinggi dari Harga Jual pada satuan berikut:
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {movingAvgPreview.marginWarnings.map((w) => (
                <div
                  key={w.unitId}
                  className={`rounded-lg px-3 py-2 border flex items-center justify-between gap-2 ${
                    w.isLoss
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-[#FCFBF8] border-amber-200 text-amber-950'
                  }`}
                >
                  <div>
                    <p className="font-bold">{w.unitLabel}</p>
                    <p className="text-[11px]">
                      Jual {formatRupiah(w.currentSellPrice)} vs Modal{' '}
                      {formatCostRupiah(w.newCostPrice)}
                    </p>
                  </div>
                  <span className="font-extrabold tabular-nums">
                    {w.isLoss ? 'RUGI' : `${w.marginPercent}%`}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-amber-900">
              Setelah posting penerimaan, Anda dapat langsung menyesuaikan Harga Jual dari panel cepat di bawah.
            </p>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSubmit}
            className="min-h-[48px] px-7 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm cursor-pointer"
          >
            Simpan Penerimaan &amp; Perbarui HPP
          </button>
        </div>
      </div>

      {/* Post-Receive Quick Price Adjustment Card */}
      {postReceivePriceEditor && (
        <div className="w-full bg-[#FCFBF8] rounded-2xl border-2 border-amber-400 p-5 shadow-[0_12px_28px_-14px_rgba(28,52,44,0.2)] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-extrabold text-[#1C342C]">
                  Sesuaikan Harga Jual —{' '}
                  {postReceivePriceEditor.variantName
                    ? `${postReceivePriceEditor.product.name} - ${postReceivePriceEditor.variantName}`
                    : postReceivePriceEditor.product.name}
                </h3>
                <p className="text-xs text-[#526B65]">
                  HPP Moving Average baru mendekati atau melebihi harga jual lama. Perbarui harga jual satuan di bawah agar margin toko tetap aman.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {postReceivePriceEditor.warnings.map((w) => (
              <div
                key={w.unitId}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] p-3 text-xs"
              >
                <div className="sm:col-span-4">
                  <p className="font-bold text-[#1C342C]">{w.unitLabel}</p>
                  <p className="text-[11px] text-amber-800 font-semibold">
                    Modal Baru: {formatCostRupiah(w.newCostPrice)}
                  </p>
                </div>
                <div className="sm:col-span-4 text-[#526B65]">
                  Harga Jual Lama:{' '}
                  <strong className="text-[#1C342C]">
                    {formatRupiah(w.currentSellPrice)}
                  </strong>
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold text-[#435B4D] mb-1">
                    Harga Jual Baru (Rp)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={priceEditDrafts[w.unitId] ?? ''}
                    onChange={(e) =>
                      onPriceEditDraftChange(w.unitId, e.target.value)
                    }
                    className="w-full min-h-[38px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onDismissPriceEditor}
              className="min-h-[42px] px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-xs font-semibold text-[#526B65] cursor-pointer"
            >
              Nanti Saja
            </button>
            <button
              type="button"
              onClick={onSaveAdjustedPrices}
              className="min-h-[42px] px-5 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Simpan Harga Jual Baru</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
