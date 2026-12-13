import { useState, type FormEvent } from 'react';
import { Percent, Plus, Trash2 } from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { formatRupiah } from '@/src/utils/posHelpers';

export function DiscountPresetsSection() {
  const {
    discountPresets,
    addDiscountPreset,
    toggleDiscountPreset,
    deleteDiscountPreset,
  } = useSettings();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [presetLabel, setPresetLabel] = useState('');
  const [presetType, setPresetType] = useState<'amount' | 'percent'>('amount');
  const [presetValue, setPresetValue] = useState('');
  const [presetError, setPresetError] = useState('');

  const handleAddPreset = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(presetValue.replace(/[^\d.]/g, '')) || 0;
    if (!presetLabel.trim()) {
      const msg = 'Nama preset diskon wajib diisi.';
      setPresetError(msg);
      showToast('error', msg);
      return;
    }
    if (numeric <= 0) {
      const msg = 'Nilai diskon harus lebih dari 0.';
      setPresetError(msg);
      showToast('error', msg);
      return;
    }
    if (presetType === 'percent' && numeric > 100) {
      const msg = 'Persentase diskon tidak boleh melebihi 100%.';
      setPresetError(msg);
      showToast('error', msg);
      return;
    }

    addDiscountPreset({
      label: presetLabel.trim(),
      type: presetType,
      value: Math.round(numeric),
    });
    showToast('success', `Preset diskon "${presetLabel.trim()}" ditambahkan ke layar POS.`);
    setPresetLabel('');
    setPresetValue('');
    setPresetError('');
  };

  return (
    <section className="max-w-[780px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] text-[#506F57] flex items-center justify-center shrink-0">
          <Percent className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#1C342C]">
            Daftar Preset Diskon Cepat POS
          </h2>
          <p className="text-xs text-[#526B65]">
            Preset yang aktif langsung muncul sebagai tombol pilihan cepat di layar Diskon Kasir. Pengaturan printer thermal &amp; barcode scanner kini berada di ikon roda gigi pada masing-masing layar POS cabang.
          </p>
        </div>
      </div>

      {/* Add Preset Form */}
      <form
        onSubmit={handleAddPreset}
        className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-3"
      >
        <p className="text-xs font-bold text-[#1C342C]">
          Tambah Preset Diskon Baru
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-5">
            <input
              type="text"
              value={presetLabel}
              onChange={(e) => {
                setPresetLabel(e.target.value);
                setPresetError('');
              }}
              placeholder="Contoh: Promo Jumat Rp 3.000"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-semibold text-[#1C342C]"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={presetType}
              onChange={(e) =>
                setPresetType(e.target.value as 'amount' | 'percent')
              }
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-semibold text-[#1C342C]"
            >
              <option value="amount">Nominal (Rp)</option>
              <option value="percent">Persen (%)</option>
            </select>
          </div>
          <div className="sm:col-span-4 flex gap-2">
            <input
              type="number"
              min={1}
              value={presetValue}
              onChange={(e) => {
                setPresetValue(e.target.value);
                setPresetError('');
              }}
              placeholder={presetType === 'amount' ? '3000' : '5'}
              className="w-full min-w-0 min-h-[44px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C] tabular-nums"
            />
            <button
              type="submit"
              className="min-h-[44px] px-3.5 rounded-lg bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>
          </div>
        </div>
        {presetError && (
          <p className="text-xs font-semibold text-red-700">{presetError}</p>
        )}
      </form>

      {/* Preset List */}
      <div className="space-y-2.5">
        {discountPresets.length === 0 ? (
          <p className="text-xs text-[#6F866C] py-6 text-center">
            Belum ada preset diskon. Tambahkan preset di atas agar tampil di POS.
          </p>
        ) : (
          discountPresets.map((preset) => (
            <div
              key={preset.id}
              className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
                preset.isActive
                  ? 'bg-[#FCFBF8] border-[#DFE5DC]'
                  : 'bg-[#F6F5F0] border-[#E5EAE2] opacity-70'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1C342C] truncate">
                  {preset.label}
                </p>
                <p className="text-xs text-[#526B65] tabular-nums">
                  {preset.type === 'amount'
                    ? `Potongan ${formatRupiah(preset.value)}`
                    : `Potongan ${preset.value}%`}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    toggleDiscountPreset(preset.id);
                    showToast(
                      'success',
                      preset.isActive
                        ? `Preset "${preset.label}" dinonaktifkan.`
                        : `Preset "${preset.label}" diaktifkan.`
                    );
                  }}
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                    preset.isActive
                      ? 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C]'
                      : 'bg-[#FCFBF8] border-[#DFE5DC] text-[#526B65]'
                  }`}
                >
                  {preset.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openConfirmDialog({
                      title: 'Hapus Preset Diskon?',
                      message: `Hapus preset "${preset.label}" secara permanen dari daftar diskon cepat POS?`,
                      confirmLabel: 'Ya, Hapus Preset',
                      cancelLabel: 'Batal',
                      tone: 'danger',
                      onConfirm: () => {
                        deleteDiscountPreset(preset.id);
                        showToast(
                          'success',
                          `Preset "${preset.label}" berhasil dihapus.`,
                          'Preset Dihapus'
                        );
                      },
                    });
                  }}
                  aria-label={`Hapus preset ${preset.label}`}
                  className="w-10 h-10 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
