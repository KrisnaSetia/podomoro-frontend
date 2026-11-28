import { BRANCHES } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type { Product, ProductUnit, Supplier } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface MovingAveragePreview {
  oldBaseCost: number;
  incomingBaseCost: number;
  newBaseCost: number;
  incomingBase: number;
  unitShort: string;
}

interface StockReceiveFormProps {
  products: Product[];
  suppliers: Supplier[];
  rcvBranchId: BranchId;
  rcvSupplierId: string;
  rcvProduct: Product;
  rcvUnit: ProductUnit;
  rcvQty: string;
  rcvPrice: string;
  rcvNote: string;
  movingAvgPreview: MovingAveragePreview | null;
  onBranchChange: (branchId: BranchId) => void;
  onSupplierChange: (supplierId: string) => void;
  onProductChange: (productId: string) => void;
  onUnitChange: (unitId: string) => void;
  onQtyChange: (qty: string) => void;
  onPriceChange: (price: string) => void;
  onNoteChange: (note: string) => void;
  onSubmit: () => void;
}

export function StockReceiveForm({
  products,
  suppliers,
  rcvBranchId,
  rcvSupplierId,
  rcvProduct,
  rcvUnit,
  rcvQty,
  rcvPrice,
  rcvNote,
  movingAvgPreview,
  onBranchChange,
  onSupplierChange,
  onProductChange,
  onUnitChange,
  onQtyChange,
  onPriceChange,
  onNoteChange,
  onSubmit,
}: StockReceiveFormProps) {
  return (
    <div className="max-w-[740px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-6 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[#1C342C]">
          Catat Penerimaan Barang dari Supplier
        </h2>
        <p className="text-xs text-[#526B65]">
          Stok cabang bertambah otomatis dan HPP diperbarui memakai metode rata-rata bergerak (Moving Average)
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
            Cabang Penerima
          </label>
          <select
            value={rcvBranchId}
            onChange={(e) => onBranchChange(e.target.value as BranchId)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-semibold text-[#1C342C]"
          >
            {BRANCHES.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
            Supplier Pengirim
          </label>
          <select
            value={rcvSupplierId}
            onChange={(e) => onSupplierChange(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-semibold text-[#1C342C]"
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.companyName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
            Pilih Barang
          </label>
          <select
            value={rcvProduct.id}
            onChange={(e) => onProductChange(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-semibold text-[#1C342C]"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
            Satuan Terima
          </label>
          <select
            value={rcvUnit.id}
            onChange={(e) => onUnitChange(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-semibold text-[#1C342C]"
          >
            {rcvProduct.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
            Jumlah Diterima ({rcvUnit.label})
          </label>
          <input
            type="number"
            min="1"
            value={rcvQty}
            onChange={(e) => onQtyChange(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-base font-bold text-[#1C342C] tabular-nums"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
            Harga Beli / Faktur per {rcvUnit.shortLabel.toUpperCase()} (Rp)
          </label>
          <input
            type="number"
            min="1"
            value={rcvPrice || String(rcvUnit.costPrice)}
            onChange={(e) => onPriceChange(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-base font-bold text-[#1C342C] tabular-nums"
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
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
        />
      </div>

      {/* Moving Average HPP Live Calculation Box */}
      {movingAvgPreview && (
        <div className="rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] p-4 grid grid-cols-3 gap-3 text-center tabular-nums">
          <div>
            <p className="text-[11px] font-semibold text-[#526B65]">
              HPP Lama / {movingAvgPreview.unitShort}
            </p>
            <p className="text-base font-bold text-[#1C342C] mt-0.5">
              {formatRupiah(movingAvgPreview.oldBaseCost)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#526B65]">
              Harga Beli Baru / {movingAvgPreview.unitShort}
            </p>
            <p className="text-base font-bold text-[#435B4D] mt-0.5">
              {formatRupiah(movingAvgPreview.incomingBaseCost)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#1C342C]">
              HPP Moving Average Baru
            </p>
            <p className="text-base font-extrabold text-[#506F57] mt-0.5">
              {formatRupiah(movingAvgPreview.newBaseCost)}
            </p>
          </div>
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
  );
}
