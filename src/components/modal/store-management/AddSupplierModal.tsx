import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import type { Supplier } from '@/src/types/pos';

interface AddSupplierModalProps {
  editingSupplier?: Supplier | null;
  onClose: () => void;
}

export function AddSupplierModal({
  editingSupplier = null,
  onClose,
}: AddSupplierModalProps) {
  const {
    supplierCompanies,
    addSupplierCompany,
    addSupplier,
    updateSupplier,
    showToast,
  } = useStore();

  const initialCompanyId =
    editingSupplier?.companyId ??
    supplierCompanies.find(
      (c) =>
        editingSupplier &&
        c.name.toLowerCase() === editingSupplier.companyName.toLowerCase()
    )?.id ??
    supplierCompanies[0]?.id ??
    '';

  const [salesName, setSalesName] = useState(editingSupplier?.salesName ?? '');
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [whatsapp, setWhatsapp] = useState(editingSupplier?.whatsapp ?? '');
  const [visitDays, setVisitDays] = useState(editingSupplier?.visitDays ?? '');
  const [notes, setNotes] = useState(editingSupplier?.notes ?? '');
  const [formError, setFormError] = useState('');

  const [showQuickCompany, setShowQuickCompany] = useState(false);
  const [quickCompanyName, setQuickCompanyName] = useState('');
  const [quickCompanyError, setQuickCompanyError] = useState('');

  const handleQuickAddCompany = () => {
    const result = addSupplierCompany(quickCompanyName);
    if (!result.ok || !result.company) {
      const msg = result.error ?? 'Gagal menambahkan nama perusahaan.';
      setQuickCompanyError(msg);
      showToast('error', msg, 'Perusahaan Ditolak');
      return;
    }

    setCompanyId(result.company.id);
    setQuickCompanyName('');
    setQuickCompanyError('');
    setShowQuickCompany(false);
    showToast(
      'success',
      `Perusahaan "${result.company.name}" ditambahkan dan langsung dipilih.`,
      'Perusahaan Baru Ditambahkan'
    );
  };

  const handleSubmit = () => {
    const cleanedSales = salesName.trim();
    const selectedCompany = supplierCompanies.find((c) => c.id === companyId);

    if (!cleanedSales || !selectedCompany) {
      const msg = 'Nama Sales dan Nama Perusahaan wajib diisi.';
      setFormError(msg);
      showToast('error', msg, 'Input Tidak Lengkap');
      return;
    }

    const payload = {
      companyId: selectedCompany.id,
      companyName: selectedCompany.name,
      salesName: cleanedSales,
      whatsapp: whatsapp.trim(),
      visitDays: visitDays.trim(),
      categories: editingSupplier?.categories ?? [],
      notes: notes.trim() || undefined,
    };

    if (editingSupplier) {
      updateSupplier(editingSupplier.id, payload);
      showToast(
        'success',
        `Data sales "${cleanedSales}" (${selectedCompany.name}) berhasil diperbarui.`,
        'Supplier Diperbarui'
      );
    } else {
      addSupplier(payload);
      showToast(
        'success',
        `Sales "${cleanedSales}" (${selectedCompany.name}) berhasil ditambahkan.`,
        'Supplier Ditambahkan'
      );
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-form-title"
    >
      <div className="w-full max-w-[480px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <h2
            id="supplier-form-title"
            className="text-lg font-bold text-[#1C342C]"
          >
            {editingSupplier ? 'Edit Supplier & Sales' : 'Tambah Supplier & Sales Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal supplier"
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* 1. Nama Sales (Wajib) */}
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Nama Sales <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={salesName}
              onChange={(e) => {
                setSalesName(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Contoh: Agus Pratama"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
            />
          </div>

          {/* 2. Nama Perusahaan Dropdown + Inline Add (Wajib) */}
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Nama Perusahaan (PT / CV) <span className="text-red-600">*</span>
            </label>
            <div className="flex items-center gap-2">
              <select
                value={companyId}
                onChange={(e) => {
                  setCompanyId(e.target.value);
                  if (formError) setFormError('');
                }}
                className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
              >
                {supplierCompanies.map((comp) => (
                  <option key={comp.id} value={comp.id}>
                    {comp.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setShowQuickCompany((prev) => !prev);
                  setQuickCompanyError('');
                }}
                title="Tambah perusahaan baru langsung"
                className="min-h-[44px] px-3 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Baru</span>
              </button>
            </div>

            {showQuickCompany && (
              <div className="mt-2 p-2.5 rounded-xl bg-[#FCFBF8] border border-[#A9CD9E] space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={quickCompanyName}
                    onChange={(e) => {
                      setQuickCompanyName(e.target.value);
                      if (quickCompanyError) setQuickCompanyError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickAddCompany();
                      }
                    }}
                    placeholder="Nama perusahaan baru (PT/CV)..."
                    className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-xs font-semibold text-[#1C342C]"
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddCompany}
                    className="min-h-[36px] px-3 rounded-lg bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-bold cursor-pointer shrink-0"
                  >
                    Simpan
                  </button>
                </div>
                {quickCompanyError && (
                  <p className="text-[11px] font-semibold text-red-700">
                    {quickCompanyError}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 3. No. WhatsApp & Hari Kunjungan (Opsional) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                No. WhatsApp (Opsional)
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+62 812-3456-7890"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Hari Kunjungan (Opsional)
              </label>
              <input
                type="text"
                value={visitDays}
                onChange={(e) => setVisitDays(e.target.value)}
                placeholder="Contoh: Senin & Kamis"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
              />
            </div>
          </div>

          {/* 4. Catatan (Opsional) */}
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Minimal order 5 dus gratis ongkir"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
            />
          </div>

          {formError && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {formError}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="min-h-[46px] px-6 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-sm cursor-pointer"
          >
            {editingSupplier ? 'Simpan Perubahan' : 'Simpan Supplier'}
          </button>
        </div>
      </div>
    </div>
  );
}
