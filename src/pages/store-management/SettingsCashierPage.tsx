import { useState, type FormEvent } from 'react';
import {
  Banknote,
  Pencil,
  Percent,
  Plus,
  Power,
  Save,
  Trash2,
} from 'lucide-react';
import { DataTable, type DataTableColumn } from '@/src/components/DataTable';
import { DiscountPresetModal } from '@/src/components/modal/store-management/DiscountPresetModal';
import { useSession } from '@/src/context/SessionContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { DiscountPreset } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

export function SettingsCashierPage() {
  const { currentUser } = useSession();
  const {
    maxCustomAmount,
    updateMaxCustomAmount,
    discountPresets,
    updateDiscountPreset,
    deleteDiscountPreset,
  } = useSettings();
  const { showToast, openConfirmDialog } = useUiFeedback();

  const isOwner = currentUser?.role === 'owner';

  const [customAmountInput, setCustomAmountInput] = useState('');
  const [savingCustomAmount, setSavingCustomAmount] = useState(false);

  const [isPresetModalOpen, setIsPresetModalOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<DiscountPreset | null>(
    null
  );

  const handleSaveMaxCustomAmount = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (savingCustomAmount) return;

    const cleaned = customAmountInput.trim();
    if (!cleaned) {
      showToast('error', 'Masukkan batas harga item custom terlebih dahulu.');
      return;
    }

    const numeric = Number(cleaned);
    if (!Number.isFinite(numeric) || numeric < 0) {
      showToast('error', 'Batas harga item custom tidak boleh kurang dari 0.');
      return;
    }

    setSavingCustomAmount(true);
    try {
      const result = await updateMaxCustomAmount(numeric);
      if (result === false) return;
      setCustomAmountInput('');
      showToast(
        'success',
        `Batas harga item custom berhasil diperbarui menjadi ${formatRupiah(numeric)}.`,
        'Batas Disimpan'
      );
    } finally {
      setSavingCustomAmount(false);
    }
  };

  const handleOpenAddPreset = () => {
    setEditingPreset(null);
    setIsPresetModalOpen(true);
  };

  const handleOpenEditPreset = (preset: DiscountPreset) => {
    setEditingPreset(preset);
    setIsPresetModalOpen(true);
  };

  const handleTogglePresetActive = async (preset: DiscountPreset) => {
    const nextActive = !preset.isActive;
    const updated = await updateDiscountPreset(preset.id, {
      isActive: nextActive,
    });
    if (!updated) return;
    showToast(
      'success',
      nextActive
        ? `Preset "${preset.label}" diaktifkan di kasir.`
        : `Preset "${preset.label}" dinonaktifkan dari kasir.`
    );
  };

  const handleRequestDeletePreset = (preset: DiscountPreset) => {
    openConfirmDialog({
      title: 'Hapus Preset Diskon?',
      message: `Preset diskon "${preset.label}" akan dihapus permanen dan tidak lagi muncul di layar POS.`,
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: async () => {
        if (!(await deleteDiscountPreset(preset.id))) return;
        showToast('success', `Preset diskon "${preset.label}" berhasil dihapus.`);
      },
    });
  };

  const presetColumns: DataTableColumn<DiscountPreset>[] = [
    {
      id: 'label',
      header: 'Nama Preset',
      renderCell: (preset) => (
        <span className="font-bold text-[#1C342C]">{preset.label}</span>
      ),
    },
    {
      id: 'type',
      header: 'Jenis',
      cellClassName: 'whitespace-nowrap',
      renderCell: (preset) => (
        <span className="px-2.5 py-1 rounded-lg bg-[#EFEFE8] text-[#435B4D] text-xs font-semibold">
          {preset.type === 'percent' ? 'Persen' : 'Rupiah'}
        </span>
      ),
    },
    {
      id: 'value',
      header: 'Nilai',
      align: 'right',
      cellClassName: 'whitespace-nowrap tabular-nums',
      renderCell: (preset) => (
        <span className="font-extrabold text-[#1C342C]">
          {preset.type === 'percent'
            ? `${preset.value}%`
            : formatRupiah(preset.value)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      align: 'center',
      cellClassName: 'whitespace-nowrap',
      renderCell: (preset) =>
        preset.isActive ? (
          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[11px] font-bold">
            Aktif
          </span>
        ) : (
          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#EFEFE8] border border-[#DFE5DC] text-[#526B65] text-[11px] font-bold">
            Nonaktif
          </span>
        ),
    },
    {
      id: 'actions',
      header: 'Aksi',
      align: 'right',
      cellClassName: 'w-[240px] text-right whitespace-nowrap',
      renderCell: (preset) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => void handleTogglePresetActive(preset)}
            className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              preset.isActive
                ? 'border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EFEFE8] text-[#435B4D]'
                : 'border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C]'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{preset.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenEditPreset(preset)}
            className="min-h-[34px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => handleRequestDeletePreset(preset)}
            aria-label={`Hapus ${preset.label}`}
            title="Hapus preset"
            className="w-8 h-8 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#1C342C] tracking-tight">
          Pengaturan Kasir
        </h1>
        <p className="text-xs sm:text-sm text-[#526B65] mt-0.5">
          {isOwner
            ? 'Atur batas nominal item custom serta kelola daftar preset diskon cepat yang digunakan pada layar POS.'
            : 'Kelola daftar preset diskon cepat yang tersedia untuk kasir pada layar POS.'}
        </p>
      </div>

      {/* Section 1: Batas Harga Item Custom (Khusus Owner) */}
      {isOwner && (
        <section className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-5 sm:p-6 shadow-[0_6px_18px_-10px_rgba(28,52,44,0.1)] space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-[#E8ECE5]">
            <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C342C]">
                Batas Harga Item Custom
              </h2>
              <p className="text-xs text-[#526B65]">
                Nominal maksimal per item custom yang boleh diinput kasir saat mode online.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_minmax(220px,280px)] gap-5 items-stretch">
            <form
              onSubmit={handleSaveMaxCustomAmount}
              className="flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="max-custom-amount-input"
                  className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
                >
                  Ubah Batas Maksimal (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#526B65]">
                    Rp
                  </span>
                  <input
                    id="max-custom-amount-input"
                    type="text"
                    inputMode="numeric"
                    value={customAmountInput}
                    onChange={(e) =>
                      setCustomAmountInput(e.target.value.replace(/[^\d]/g, ''))
                    }
                    placeholder="Masukkan nominal baru"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingCustomAmount || !customAmountInput.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-[#1C342C] hover:bg-[#27443A] disabled:opacity-50 disabled:cursor-not-allowed text-[#FCFBF8] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>{savingCustomAmount ? 'Menyimpan…' : 'Simpan Batas'}</span>
              </button>
            </form>

            <div className="rounded-xl border border-[#A9CD9E] bg-[#EAF3E7]/75 px-4 py-3.5 flex flex-col justify-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#506F57]">
                Batas Aktif Saat Ini
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#1C342C] tabular-nums">
                {formatRupiah(maxCustomAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#526B65]">
                Terakhir disimpan &amp; berlaku di seluruh cabang
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Preset Diskon */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
              <Percent className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C342C]">
                Preset Diskon
              </h2>
              <p className="text-xs text-[#526B65]">
                Pilihan diskon cepat yang dapat dipilih kasir pada layar pembayaran POS.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenAddPreset}
            className="min-h-[42px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Preset</span>
          </button>
        </div>

        <DataTable<DiscountPreset>
          tableType="table-only"
          columns={presetColumns}
          data={discountPresets}
          getRowKey={(preset) => preset.id}
          getRowClassName={(preset) => (!preset.isActive ? 'opacity-65' : '')}
          emptyState="Belum ada preset diskon. Klik Tambah Preset untuk membuat pilihan diskon cepat."
        />

        {isPresetModalOpen && (
          <DiscountPresetModal
            editingPreset={editingPreset}
            onClose={() => {
              setIsPresetModalOpen(false);
              setEditingPreset(null);
            }}
          />
        )}
      </section>
    </div>
  );
}
