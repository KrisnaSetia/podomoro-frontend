import { ArrowUp, Barcode, Plus, Trash2 } from 'lucide-react';
import type {
  ComputedTier,
  UnitTierDraft,
} from '@/src/components/store-management/products/productFormHelpers';
import { formatRupiah, generateEan13Barcode } from '@/src/utils/posHelpers';

interface ProductUnitTierEditorProps {
  editingIsBulk: boolean;
  useMultiTier: boolean;
  ladderTopToBottom: ComputedTier[];
  onToggleMultiTier: (enabled: boolean) => void;
  onAddLadderRungUpward: () => void;
  onUpdateTier: (
    rowId: string,
    field: keyof Omit<UnitTierDraft, 'rowId' | 'manualPrice'>,
    value: string
  ) => void;
  onApplyRecommendedPrice: (rowId: string, recommended: number) => void;
  onRemoveTier: (rowId: string) => void;
}

export function ProductUnitTierEditor({
  editingIsBulk,
  useMultiTier,
  ladderTopToBottom,
  onToggleMultiTier,
  onAddLadderRungUpward,
  onUpdateTier,
  onApplyRecommendedPrice,
  onRemoveTier,
}: ProductUnitTierEditorProps) {
  return (
    <div className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#1C342C]">
            Pengaturan Satuan, Barcode &amp; Harga
          </p>
          <p className="text-xs text-[#526B65]">
            {editingIsBulk
              ? 'Produk curah timbang menggunakan satuan KG (1 KG = 1.000 gram).'
              : useMultiTier
              ? 'Tangga Konversi Tarik ke Atas: isi satuan terkecil di bawah, lalu tarik anak tangga ke atas.'
              : 'Mode Satuan Tunggal — aktifkan tangga kemasan jika barang dijual eceran & grosir.'}
          </p>
        </div>

        {!editingIsBulk && (
          <label className="min-h-[44px] px-3.5 rounded-xl border border-[#A9CD9E] bg-[#FCFBF8] hover:bg-[#EAF3E7]/60 inline-flex items-center gap-2.5 cursor-pointer select-none transition-colors">
            <input
              type="checkbox"
              checked={useMultiTier}
              onChange={(e) => onToggleMultiTier(e.target.checked)}
              className="w-4 h-4 accent-[#1C342C] rounded cursor-pointer"
            />
            <span className="text-xs font-bold text-[#1C342C]">
              Aktifkan Satuan Bertingkat (Tangga Kemasan)
            </span>
          </label>
        )}
      </div>

      {useMultiTier && !editingIsBulk && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#506F57] inline-flex items-center gap-1.5">
            <ArrowUp className="w-3.5 h-3.5" />
            <span>Urutan Tangga: Terbesar di Atas → Terkecil di Bawah</span>
          </span>
          <button
            type="button"
            onClick={onAddLadderRungUpward}
            className="min-h-[42px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Anak Tangga ke Atas</span>
          </button>
        </div>
      )}

      {/* Visual Ladder: Highest Tier (Tangga N) at TOP down to Tangga 1 (Base) at BOTTOM */}
      <div className="space-y-0">
        {ladderTopToBottom.map((ct) => {
          const isBase = ct.index === 0;
          const rungNumber = ct.index + 1;
          const priceInputValue = isBase
            ? ct.tier.sellPrice
            : ct.tier.manualPrice
            ? ct.tier.sellPrice
            : ct.recommendedSellPrice > 0
            ? String(ct.recommendedSellPrice)
            : '';
          const isOverridden =
            !isBase &&
            ct.tier.manualPrice &&
            ct.recommendedSellPrice > 0 &&
            Number(ct.tier.sellPrice) !== ct.recommendedSellPrice;

          return (
            <div key={ct.tier.rowId}>
              <div
                className={`rounded-xl border p-4 space-y-3 ${
                  isBase
                    ? 'bg-[#FCFBF8] border-[#506F57] shadow-sm'
                    : 'bg-[#FCFBF8] border-[#DFE5DC]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg ${
                        isBase
                          ? 'bg-[#1C342C] text-[#FCFBF8]'
                          : 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
                      }`}
                    >
                      {editingIsBulk
                        ? 'Satuan Curah Timbang (KG)'
                        : !useMultiTier
                        ? 'Satuan Tunggal'
                        : isBase
                        ? 'Tangga 1 · Satuan Dasar (Paling Bawah / Terkecil)'
                        : `Tangga ${rungNumber} · Kemasan Lebih Besar`}
                    </span>
                    {!isBase && (
                      <span className="text-xs font-bold text-[#506F57] tabular-nums">
                        Total = {ct.totalConversion.toLocaleString('id-ID')}{' '}
                        {ct.baseDisplayUpper}
                      </span>
                    )}
                  </div>

                  {!isBase && !editingIsBulk && (
                    <button
                      type="button"
                      onClick={() => onRemoveTier(ct.tier.rowId)}
                      className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Tangga</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                      Nama Satuan
                    </label>
                    <input
                      type="text"
                      value={ct.tier.name}
                      disabled={editingIsBulk}
                      onChange={(e) =>
                        onUpdateTier(ct.tier.rowId, 'name', e.target.value)
                      }
                      placeholder={
                        isBase ? 'Contoh: 1/4 kg atau PCS' : 'Contoh: 1 kg / BALL'
                      }
                      className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] disabled:bg-[#EFEFE8] text-sm font-semibold text-[#1C342C]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                      {isBase ? 'Dasar' : `Kelipatan (× T${rungNumber - 1})`}
                    </label>
                    {isBase ? (
                      <div className="min-h-[42px] px-3 rounded-lg border border-[#DFE5DC] bg-[#EFEFE8] text-xs font-bold text-[#526B65] flex items-center">
                        {editingIsBulk ? '1.000 g' : '1 (Dasar)'}
                      </div>
                    ) : (
                      <input
                        type="number"
                        min={2}
                        value={ct.tier.qtyPerPrev}
                        onChange={(e) =>
                          onUpdateTier(
                            ct.tier.rowId,
                            'qtyPerPrev',
                            e.target.value
                          )
                        }
                        className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C] tabular-nums"
                      />
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                      Barcode SKU ({ct.displayUpper})
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={ct.tier.barcode}
                        onChange={(e) =>
                          onUpdateTier(ct.tier.rowId, 'barcode', e.target.value)
                        }
                        placeholder="Barcode"
                        className="flex-1 min-w-0 min-h-[42px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] font-mono text-xs text-[#1C342C]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTier(
                            ct.tier.rowId,
                            'barcode',
                            generateEan13Barcode()
                          )
                        }
                        title="Generate EAN-13"
                        className="min-h-[42px] px-2 rounded-lg border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Barcode className="w-3.5 h-3.5 text-[#506F57]" />
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-4 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                        {isBase ? 'Modal HPP (Rp)' : 'Modal Otomatis'}
                      </label>
                      {isBase ? (
                        <input
                          type="number"
                          value={ct.tier.costPrice}
                          onChange={(e) =>
                            onUpdateTier(
                              ct.tier.rowId,
                              'costPrice',
                              e.target.value
                            )
                          }
                          placeholder="3500"
                          className="w-full min-h-[42px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C] tabular-nums"
                        />
                      ) : (
                        <div className="min-h-[42px] px-2.5 rounded-lg border border-amber-200 bg-amber-50/75 text-xs font-extrabold text-amber-900 flex items-center tabular-nums">
                          {ct.autoCostPrice > 0
                            ? formatRupiah(ct.autoCostPrice)
                            : '-'}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#526B65] mb-1">
                        Harga Jual (Rp)
                      </label>
                      <input
                        type="number"
                        value={priceInputValue}
                        onChange={(e) =>
                          onUpdateTier(
                            ct.tier.rowId,
                            'sellPrice',
                            e.target.value
                          )
                        }
                        placeholder="4500"
                        className="w-full min-h-[42px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C] tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {!isBase && ct.recommendedSellPrice > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="text-[#526B65]">
                      Rekomendasi harga jual hasil perkalian:{' '}
                      <strong className="text-[#1C342C] tabular-nums">
                        {formatRupiah(ct.recommendedSellPrice)}
                      </strong>{' '}
                      (dapat dibulatkan / diubah manual di kolom Harga Jual)
                    </span>
                    {isOverridden && (
                      <button
                        type="button"
                        onClick={() =>
                          onApplyRecommendedPrice(
                            ct.tier.rowId,
                            ct.recommendedSellPrice
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] font-bold hover:bg-[#DCECD7] cursor-pointer"
                      >
                        Reset ke {formatRupiah(ct.recommendedSellPrice)}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!isBase && (
                <div className="flex justify-center py-1.5">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[11px] font-bold text-[#1C342C] tabular-nums">
                    <ArrowUp className="w-3.5 h-3.5 text-[#506F57]" />
                    <span>
                      1 {ct.displayUpper} ={' '}
                      {ct.qtyPerPrevNum.toLocaleString('id-ID')} ×{' '}
                      {ct.prevDisplayUpper}
                      {ct.index > 1
                        ? ` (= ${ct.totalConversion.toLocaleString('id-ID')} ${ct.baseDisplayUpper})`
                        : ''}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
