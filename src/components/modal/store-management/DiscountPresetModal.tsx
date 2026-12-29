import { useState, type FormEvent } from 'react';
import { Percent } from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { DiscountPreset } from '@/src/types/pos';

interface DiscountPresetModalProps {
  editingPreset: DiscountPreset | null;
  onClose: () => void;
}

export function DiscountPresetModal({
  editingPreset,
  onClose,
}: DiscountPresetModalProps) {
  const { addDiscountPreset, updateDiscountPreset } = useSettings();
  const { showToast } = useUiFeedback();

  const [label, setLabel] = useState(editingPreset?.label ?? '');
  const [type, setType] = useState<DiscountPreset['type']>(
    editingPreset?.type ?? 'percent'
  );
  const [valueInput, setValueInput] = useState(
    editingPreset ? String(editingPreset.value) : ''
  );
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const cleanedLabel = label.trim();
    if (!cleanedLabel) {
      setFormError('Nama preset diskon wajib diisi.');
      return;
    }

    const numericValue = Number(valueInput);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      setFormError('Nilai diskon harus lebih besar dari 0.');
      return;
    }

    if (type === 'percent' && numericValue > 100) {
      setFormError('Nilai diskon persen maksimal 100%.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const payload = {
        label: cleanedLabel,
        type,
        value: numericValue,
      };
      const saved = editingPreset
        ? await updateDiscountPreset(editingPreset.id, payload)
        : await addDiscountPreset(payload);
      if (!saved) return;

      showToast(
        'success',
        editingPreset
          ? `Preset diskon "${cleanedLabel}" berhasil diperbarui.`
          : `Preset diskon "${cleanedLabel}" berhasil ditambahkan.`,
        editingPreset ? 'Preset Diperbarui' : 'Preset Ditambahkan'
      );
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={editingPreset ? 'Edit Preset Diskon' : 'Tambah Preset Diskon'}
      subtitle="Preset diskon akan langsung muncul sebagai pilihan cepat pada modal Diskon di POS"
      icon={<Percent className="w-5 h-5" aria-hidden="true" />}
      size="md"
      onClose={() => {
        if (!submitting) onClose();
      }}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-full border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#F6F5F0] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="discount-preset-form"
            disabled={submitting}
            className="min-h-[44px] px-5 rounded-full bg-[#1C342C] hover:bg-[#27443A] disabled:opacity-60 disabled:cursor-not-allowed text-[#FCFBF8] font-bold text-xs sm:text-sm cursor-pointer"
          >
            {submitting
              ? 'Menyimpan…'
              : editingPreset
                ? 'Simpan Perubahan'
                : 'Simpan Preset'}
          </button>
        </div>
      }
    >
      <form
        id="discount-preset-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label
            htmlFor="discount-preset-label"
            className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
          >
            Nama Preset Diskon
          </label>
          <input
            id="discount-preset-label"
            type="text"
            maxLength={100}
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              if (formError) setFormError('');
            }}
            placeholder="Contoh: Diskon Member 5% / Potongan Rp 5.000"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5">
              Jenis Diskon
            </label>
            <SelectDropdown<DiscountPreset['type']>
              value={type}
              onChange={(nextType) => {
                setType(nextType);
                if (formError) setFormError('');
              }}
              ariaLabel="Pilih jenis diskon"
              variant="surface"
              size="md"
              options={[
                { value: 'percent', label: 'Persen (%)' },
                { value: 'amount', label: 'Nominal Rupiah (Rp)' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label
              htmlFor="discount-preset-value"
              className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
            >
              {type === 'percent' ? 'Nilai Persen (%)' : 'Nilai Potongan (Rp)'}
            </label>
            <div className="relative">
              {type === 'amount' && (
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#526B65]">
                  Rp
                </span>
              )}
              <input
                id="discount-preset-value"
                type="number"
                min={1}
                max={type === 'percent' ? 100 : undefined}
                value={valueInput}
                onChange={(e) => {
                  setValueInput(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder={type === 'percent' ? '1 - 100' : '5000'}
                className={`w-full min-h-[44px] rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57] ${
                  type === 'amount' ? 'pl-10 pr-3.5' : 'px-3.5 pr-9'
                }`}
              />
              {type === 'percent' && (
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#526B65]">
                  %
                </span>
              )}
            </div>
          </div>
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700"
          >
            {formError}
          </p>
        )}
      </form>
    </ModalShell>
  );
}
