import { Calculator, Delete } from 'lucide-react';
import { formatRupiah } from '@/src/utils/posHelpers';

interface CustomNominalNumpadProps {
  parsedAmount: number;
  customNote: string;
  customError: string;
  onNoteChange: (value: string) => void;
  onNumpadPress: (key: string) => void;
  onSubmit: () => void;
}

export function CustomNominalNumpad({
  parsedAmount,
  customNote,
  customError,
  onNoteChange,
  onNumpadPress,
  onSubmit,
}: CustomNominalNumpadProps) {
  return (
    <div className="w-full max-w-[660px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_10px_28px_-12px_rgba(28,52,44,0.1)] p-4 sm:p-5">
      {/* Compact Header */}
      <div className="flex items-center gap-3 pb-3.5 mb-4 border-b border-[#ECEFE9]">
        <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E]/60 text-[#506F57] flex items-center justify-center shrink-0">
          <Calculator className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#1C342C] leading-tight">
            Input Nominal Custom
          </h2>
          <p className="text-xs text-[#526B65] mt-0.5">
            Transaksi nominal bebas tanpa mengurangi stok gudang
          </p>
        </div>
      </div>

      {/* 2-Column Landscape Layout on Tablet+, Stacked on Mobile (320px+) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        {/* Left Column: Nominal Display & Mandatory Note */}
        <div className="md:col-span-6 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] px-4 py-3 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6F866C] mb-0.5">
                Nominal Harga
              </p>
              <p className="text-2xl xl:text-3xl font-extrabold text-[#1C342C] tabular-nums tracking-tight truncate">
                {formatRupiah(parsedAmount)}
              </p>
            </div>

            <div>
              <label
                htmlFor="custom-item-note"
                className="block text-xs font-bold text-[#435B4D] mb-1.5"
              >
                Keterangan (Wajib)
              </label>
              <textarea
                id="custom-item-note"
                rows={3}
                value={customNote}
                onChange={(e) => onNoteChange(e.target.value)}
                placeholder="Contoh: Ongkir antar, karung bekas, jasa timbang..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/70 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
              />
            </div>
          </div>

          {customError ? (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {customError}
            </p>
          ) : (
            <p className="text-[11px] text-[#6F866C] bg-[#F6F5F0] border border-[#ECEFE9] rounded-xl px-3 py-2 leading-relaxed">
              Ketik nominal menggunakan tombol angka di kanan lalu isi keterangan item.
            </p>
          )}
        </div>

        {/* Right Column: Numpad + Hapus & Tambah ke Keranjang */}
        <div className="md:col-span-6 flex flex-col justify-between gap-2.5">
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'C'].map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onNumpadPress(key)}
                  className={`min-h-[48px] rounded-xl font-bold text-lg tabular-nums transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
                    key === 'C'
                      ? 'bg-red-50 border border-red-200 text-red-700 hover:bg-red-100'
                      : 'bg-[#F6F5F0] border border-[#DFE5DC] text-[#1C342C] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
                  }`}
                >
                  {key}
                </button>
              )
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onNumpadPress('BACK')}
              className="min-h-[46px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#435B4D] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Delete className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hapus</span>
            </button>
            <button
              type="button"
              onClick={onSubmit}
              className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#506F57] hover:bg-[#435B4D] active:bg-[#1C342C] text-[#FCFBF8] font-bold text-xs xl:text-sm whitespace-nowrap transition-colors cursor-pointer"
            >
              Tambah ke Keranjang
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
