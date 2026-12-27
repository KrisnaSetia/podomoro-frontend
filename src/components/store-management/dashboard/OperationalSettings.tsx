import { useState } from 'react';
import { useSettings } from '@/src/context/SettingsContext';
import { useSession } from '@/src/context/SessionContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { formatRupiah } from '@/src/utils/posHelpers';
import type { DiscountPreset } from '@/src/types/pos';

const field = 'min-w-0 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] px-3 py-2 text-sm';
const action =
  'rounded-full bg-[#1C342C] text-[#FCFBF8] px-4 py-2 text-xs font-bold disabled:opacity-50';

export function OperationalSettings() {
  const { currentUser } = useSession();
  const { showToast, openConfirmDialog } = useUiFeedback();
  const {
    reviewFlags,
    resolveReviewFlag,
    discountPresets,
    addDiscountPreset,
    deleteDiscountPreset,
    updateDiscountPreset,
    maxCustomAmount,
    updateMaxCustomAmount,
    getBranchInfo,
  } = useSettings();
  const [amount, setAmount] = useState(String(maxCustomAmount));
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const [type, setType] = useState<DiscountPreset['type']>('percent');
  const [edit, setEdit] = useState('');
  const flags = reviewFlags.filter((f) => !f.resolved);
  function selectPreset(p?: DiscountPreset) {
    setLabel(p?.label ?? '');
    setValue(p ? String(p.value) : '');
    setType(p?.type ?? 'percent');
    setEdit(p?.id ?? '');
  }
  return (
    <>
      {flags.length > 0 && (
        <section className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-5">
          <h2 className="font-bold text-[#1C342C]">Perlu ditinjau ({flags.length})</h2>
          {flags.map((flag) => (
            <div
              key={flag.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE5DC] py-3 text-sm last:border-0"
            >
              <div className="min-w-0 break-words">
                <strong>{flag.title}</strong>
                <p>
                  {getBranchInfo(flag.branchId).name} · {flag.detail}
                </p>
              </div>
              <button className={action} onClick={() => void resolveReviewFlag(flag.id)}>
                Tandai selesai
              </button>
            </div>
          ))}
        </section>
      )}
      <details className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-5 text-[#1C342C]">
        <summary className="font-bold cursor-pointer">Pengaturan kasir</summary>
        {currentUser?.role === 'owner' && (
          <form
            className="mt-5 flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if ((await updateMaxCustomAmount(Number(amount))) !== false)
                showToast('success', 'Batas nominal disimpan.');
            }}
          >
            <label className="grid min-w-0 gap-1 text-sm">
              Batas nominal custom (Rp)
              <input
                required
                type="number"
                min={0}
                className={field}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <button className={action}>Simpan batas</button>
          </form>
        )}
        <h3 className="mt-6 font-bold">Preset diskon</h3>
        <form
          className="my-3 flex flex-wrap gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const payload = { label: label.trim(), type, value: Number(value) };
            const saved = edit
              ? await updateDiscountPreset(edit, payload)
              : await addDiscountPreset(payload);
            if (saved) {
              selectPreset();
              showToast('success', 'Preset diskon disimpan.');
            }
          }}
        >
          <input
            required
            maxLength={100}
            className={field + ' flex-1'}
            aria-label="Nama diskon"
            placeholder="Nama diskon"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <SelectDropdown<DiscountPreset['type']>
            value={type}
            onChange={setType}
            ariaLabel="Jenis diskon"
            options={[
              { value: 'percent', label: 'Persen' },
              { value: 'amount', label: 'Rupiah' },
            ]}
          />
          <input
            required
            type="number"
            min={1}
            max={type === 'percent' ? 100 : undefined}
            className={field + ' w-28'}
            aria-label="Nilai diskon"
            placeholder="Nilai"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <button className={action}>{edit ? 'Simpan' : 'Tambah'}</button>
          {edit && (
            <button type="button" onClick={() => selectPreset()}>
              Batal
            </button>
          )}
        </form>
        {discountPresets.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center gap-3 py-3 border-t border-[#DFE5DC] text-sm"
          >
            <span className="mr-auto break-all">
              {p.label} · {p.type === 'percent' ? p.value + '%' : formatRupiah(p.value)}
            </span>
            <button
              className="font-semibold"
              onClick={() => void updateDiscountPreset(p.id, { isActive: !p.isActive })}
            >
              {p.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
            <button onClick={() => selectPreset(p)}>Edit</button>
            <button
              className="text-red-700"
              onClick={() =>
                openConfirmDialog({
                  title: 'Hapus diskon?',
                  message: p.label,
                  tone: 'danger',
                  confirmLabel: 'Hapus',
                  onConfirm: async () => {
                    if ((await deleteDiscountPreset(p.id)) && edit === p.id) selectPreset();
                  },
                })
              }
            >
              Hapus
            </button>
          </div>
        ))}
      </details>
    </>
  );
}
