import { Building2, Layers, Pencil, Power, Tags, X } from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { BRANCHES } from '@/src/data/accounts';
import type { Product, Supplier } from '@/src/types/pos';
import {
  formatCostRupiah,
  formatMultiUnitStock,
  formatRupiah,
  formatStockBaseWithUnits,
  getTotalStockAllBranches,
} from '@/src/utils/posHelpers';

interface ProductDetailModalProps {
  product: Product;
  suppliers: Supplier[];
  onClose: () => void;
  onToggleActive: (product: Product) => void;
  onEdit: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  suppliers,
  onClose,
  onToggleActive,
  onEdit,
}: ProductDetailModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
    >
      <div className="w-full max-w-[760px] max-h-[90vh] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_56px_-16px_rgba(28,52,44,0.32)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <ProductThumbnail
              imageUrl={product.imageUrl}
              name={product.name}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="product-detail-title"
                  className="text-lg font-extrabold text-[#1C342C] truncate"
                >
                  {product.name}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    product.isActive === false
                      ? 'bg-[#EFEFE8] text-[#526B65] border border-[#D4DDD1]'
                      : 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
                  }`}
                >
                  {product.isActive === false ? 'Nonaktif' : 'Aktif di Kasir'}
                </span>
                {product.costStatus === 'pending' && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                    Modal Belum Diatur
                  </span>
                )}
              </div>
              <p className="text-xs text-[#526B65] mt-0.5">
                Kategori{' '}
                <strong className="text-[#1C342C]">{product.category}</strong> • Supplier{' '}
                <strong className="text-[#1C342C]">
                  {suppliers.find((s) => s.id === product.supplierId)
                    ?.companyName ?? 'Supplier Utama'}
                </strong>
                {product.parentUnitConfig && (
                  <>
                    {' '}
                    • Kulakan{' '}
                    <strong className="text-[#1C342C]">
                      {product.parentUnitConfig.parentUnitName} (
                      {product.parentUnitConfig.containedQtyPerParent}{' '}
                      {product.parentUnitConfig.containedUnitLabel})
                    </strong>
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail produk"
            className="w-10 h-10 rounded-xl border border-[#DFE5DC] text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Rincian Tangga Satuan, Barcode & HPP Rahasia */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#506F57]" />
                <span>Rincian Satuan, Barcode &amp; HPP Rahasia</span>
              </h3>
              <span className="text-[11px] text-[#6F866C]">
                HPP hanya tampil di halaman Admin
              </span>
            </div>

            <div className="rounded-xl border border-[#DFE5DC] overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
                    <th className="py-2.5 px-3.5">Satuan &amp; Isi</th>
                    <th className="py-2.5 px-3.5">Barcode SKU</th>
                    <th className="py-2.5 px-3.5 text-right">HPP Rahasia</th>
                    <th className="py-2.5 px-3.5 text-right">Harga Jual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFE9] bg-[#FCFBF8]">
                  {product.units.map((u) => {
                    const hasPrice = u.price > 0;
                    return (
                      <tr key={u.id}>
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-[#1C342C]">{u.label}</p>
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
                          <p className="text-[11px] text-[#6F866C] tabular-nums">
                            Dasar: {u.baseReferenceLabel ?? u.conversion}
                          </p>
                        </td>
                        <td className="py-3 px-3.5">
                          {u.barcode ? (
                            <span className="font-mono text-xs px-2 py-1 rounded-md bg-[#EFEFE8] text-[#1C342C]">
                              {u.barcode}
                            </span>
                          ) : (
                            <span className="text-[#6F866C]">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-right tabular-nums">
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                            {product.costStatus === 'pending' || u.costPrice <= 0
                              ? 'Belum diatur'
                              : formatCostRupiah(u.costPrice)}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-extrabold text-[#1C342C] tabular-nums">
                          {hasPrice ? formatRupiah(u.price) : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Daftar Varian & Barcode (jika ada varian) */}
          {product.hasVariants && product.variants && product.variants.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
                <Tags className="w-4 h-4 text-[#506F57]" />
                <span>Daftar Varian &amp; Barcode</span>
              </h3>
              <div className="rounded-xl border border-[#DFE5DC] overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
                      <th className="py-2.5 px-3.5">Varian</th>
                      <th className="py-2.5 px-3.5">Satuan</th>
                      <th className="py-2.5 px-3.5">Barcode</th>
                      <th className="py-2.5 px-3.5 text-right">Harga Jual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFE9] bg-[#FCFBF8]">
                    {product.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2.5 px-3.5 font-bold text-[#1C342C]">
                          {v.variantName}
                        </td>
                        <td className="py-2.5 px-3.5 text-[#435B4D] font-semibold">
                          {v.unitLabel}
                        </td>
                        <td className="py-2.5 px-3.5">
                          {v.barcode ? (
                            <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#EFEFE8] text-[#1C342C]">
                              {v.barcode}
                            </span>
                          ) : (
                            <span className="text-[#6F866C]">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-extrabold text-[#1C342C] tabular-nums">
                          {v.price > 0 ? formatRupiah(v.price) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Stok Per Cabang */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D] inline-flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#506F57]" />
                <span>Sebaran Stok per Cabang</span>
              </h3>
              <span className="text-xs font-extrabold text-[#506F57] tabular-nums">
                Total Gabungan:{' '}
                {formatStockBaseWithUnits(
                  getTotalStockAllBranches(product),
                  product
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {BRANCHES.map((branch) => {
                const baseQty = product.stockByBranch[branch.id] ?? 0;
                const isLow = baseQty <= product.minStockBase;
                return (
                  <div
                    key={branch.id}
                    className={`rounded-xl border p-3.5 ${
                      isLow
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-[#F6F5F0] border-[#DFE5DC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#435B4D]">
                        {branch.shortCode}
                      </span>
                      {isLow && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold">
                          Menipis
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6F866C] mt-0.5 truncate">
                      {branch.name}
                    </p>
                    <p className="text-sm font-extrabold text-[#1C342C] mt-2 tabular-nums">
                      {formatMultiUnitStock(product, branch.id)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onToggleActive(product)}
            className={`min-h-[46px] px-4 rounded-xl border text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              product.isActive === false
                ? 'border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C]'
                : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>
              {product.isActive === false
                ? 'Aktifkan Kembali'
                : 'Nonaktifkan Barang'}
            </span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EFEFE8] text-[#435B4D] text-sm font-semibold cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="min-h-[46px] px-6 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit Barang</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
