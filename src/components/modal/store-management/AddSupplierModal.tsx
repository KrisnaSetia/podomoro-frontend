import { useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { usePartners } from '@/src/context/PartnerContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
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
  } = usePartners();
  const { showToast } = useUiFeedback();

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

  const handleQuickAddCompany = async () => {
    const result = await addSupplierCompany(quickCompanyName);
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

  const handleSubmit = async () => {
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
      if (!await updateSupplier(editingSupplier.id, payload)) return;
      showToast(
        'success',
        `Data sales "${cleanedSales}" (${selectedCompany.name}) berhasil diperbarui.`,
        'Supplier Diperbarui'
      );
    } else {
      if (!await addSupplier(payload)) return;
      showToast(
        'success',
        `Sales "${cleanedSales}" (${selectedCompany.name}) berhasil ditambahkan.`,
        'Supplier Ditambahkan'
      );
    }
    onClose();
  };

  return (
    <ModalShell
      title={editingSupplier ? 'Edit Supplier & Sales' : 'Tambah Supplier & Sales Baru'}
      subtitle="Kelola kontak tim sales dan perusahaan distributor"
      icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
      size="lg"
      bodyClassName="space-y-4"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-full border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="min-h-[46px] px-4 sm:px-6 rounded-full bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-xs sm:text-sm cursor-pointer"
          >
            {editingSupplier ? 'Simpan Perubahan' : 'Simpan Supplier'}
          </button>
        </div>
      }
    >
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
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
        />
      </div>

      {/* 2. Nama Perusahaan Dropdown + Inline Add (Wajib) */}
      <div>
        <label className="block text-xs font-bold text-[#435B4D] mb-1">
          Nama Perusahaan (PT / CV) <span className="text-red-600">*</span>
        </label>
        <div className="flex items-center gap-2">
          <SelectDropdown<string>
            value={companyId}
            onChange={(nextCompanyId) => {
              setCompanyId(nextCompanyId);
              if (formError) setFormError('');
            }}
            ariaLabel="Pilih nama perusahaan supplier"
            variant="surface"
            size="md"
            searchable
            searchPlaceholder="Cari nama perusahaan..."
            options={supplierCompanies.map((comp) => ({
              value: comp.id,
              label: comp.name,
            }))}
            className="flex-1 min-w-0"
            menuClassName="w-full max-w-[360px]"
          />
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
                className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-semibold text-[#1C342C]"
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
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] tabular-nums"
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
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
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
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
        />
      </div>

      {formError && (
        <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {formError}
        </p>
      )}
    </ModalShell>
  );
}
