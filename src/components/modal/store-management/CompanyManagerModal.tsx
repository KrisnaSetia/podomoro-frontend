import { useMemo, useState } from 'react';
import { Building2, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { usePartners } from '@/src/context/PartnerContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { SupplierCompany } from '@/src/types/pos';

interface CompanyManagerModalProps {
  onClose: () => void;
}

export function CompanyManagerModal({ onClose }: CompanyManagerModalProps) {
  const {
    supplierCompanies,
    suppliers,
    addSupplierCompany,
    renameSupplierCompany,
    deleteSupplierCompany,
  } = usePartners();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [newCompanyName, setNewCompanyName] = useState('');
  const [addError, setAddError] = useState('');

  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameError, setRenameError] = useState('');

  const salesCountByCompanyId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const comp of supplierCompanies) {
      map[comp.id] = suppliers.filter(
        (sup) =>
          sup.companyId === comp.id ||
          sup.companyName.toLowerCase() === comp.name.toLowerCase()
      ).length;
    }
    return map;
  }, [supplierCompanies, suppliers]);

  const trimmedNew = newCompanyName.trim().replace(/\s+/g, ' ');
  const isDuplicateNew =
    trimmedNew.length > 0 &&
    supplierCompanies.some(
      (c) => c.name.toLowerCase() === trimmedNew.toLowerCase()
    );

  const handleAddCompany = async () => {
    const res = await addSupplierCompany(newCompanyName);
    if (!res.ok || !res.company) {
      const msg = res.error ?? 'Gagal menambahkan perusahaan.';
      setAddError(msg);
      showToast('error', msg, 'Perusahaan Ditolak');
      return;
    }
    setNewCompanyName('');
    setAddError('');
    showToast(
      'success',
      `Perusahaan "${res.company.name}" berhasil ditambahkan dan langsung tersedia di form Supplier & Master Barang.`,
      'Perusahaan Ditambahkan'
    );
  };

  const handleStartRename = (company: SupplierCompany) => {
    setEditingCompanyId(company.id);
    setRenameDraft(company.name);
    setRenameError('');
  };

  const handleSaveRename = async (company: SupplierCompany) => {
    const res = await renameSupplierCompany(company.id, renameDraft);
    if (!res.ok || !res.company) {
      const msg = res.error ?? 'Gagal mengubah nama perusahaan.';
      setRenameError(msg);
      showToast('error', msg, 'Perubahan Ditolak');
      return;
    }
    if (res.company.name !== company.name) {
      showToast(
        'success',
        `Nama perusahaan diubah menjadi "${res.company.name}". Seluruh kontak sales terkait ikut diperbarui.`,
        'Perusahaan Diperbarui'
      );
    }
    setEditingCompanyId(null);
    setRenameDraft('');
    setRenameError('');
  };

  const handleRequestDelete = (company: SupplierCompany) => {
    const count = salesCountByCompanyId[company.id] ?? 0;
    if (count > 0) {
      showToast(
        'error',
        `Perusahaan "${company.name}" masih memiliki ${count} kontak sales. Hapus atau pindahkan sales terkait terlebih dahulu.`
      );
      return;
    }

    openConfirmDialog({
      title: 'Hapus Perusahaan Supplier?',
      message: `Hapus "${company.name}" dari daftar perusahaan supplier?`,
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: async () => {
        const res = await deleteSupplierCompany(company.id);
        if (!res.ok) {
          showToast('error', res.error ?? 'Gagal menghapus perusahaan.');
          return;
        }
        showToast(
          'success',
          `Perusahaan "${company.name}" berhasil dihapus.`,
          'Perusahaan Dihapus'
        );
      },
    });
  };

  return (
    <ModalShell
      title="Kelola Perusahaan Supplier"
      subtitle="Tambah, ubah nama, atau hapus master perusahaan distributor yang digunakan pada data sales & barang"
      icon={<Building2 className="w-5 h-5" aria-hidden="true" />}
      maxWidthClassName="max-w-2xl"
      bodyClassName="space-y-4"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-full bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs sm:text-sm font-bold cursor-pointer"
          >
            Selesai
          </button>
        </div>
      }
    >
      {/* Form Tambah Perusahaan */}
      <div className="rounded-2xl border border-[#DFE5DC] bg-[#F6F5F0] p-4 space-y-2.5">
        <label
          htmlFor="new-company-name"
          className="block text-xs font-bold text-[#1C342C]"
        >
          Tambah Perusahaan Baru
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="new-company-name"
            type="text"
            value={newCompanyName}
            onChange={(e) => {
              setNewCompanyName(e.target.value);
              if (addError) setAddError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCompany();
              }
            }}
            placeholder="Contoh: PT. Indomarco Adi Prima"
            className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
          />
          <button
            type="button"
            onClick={handleAddCompany}
            disabled={!trimmedNew || isDuplicateNew}
            className="min-h-[42px] px-4 rounded-xl bg-[#506F57] hover:bg-[#435B4D] disabled:opacity-45 text-[#FCFBF8] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Perusahaan</span>
          </button>
        </div>
        {isDuplicateNew && (
          <p className="text-xs font-semibold text-amber-800">
            Perusahaan dengan nama tersebut sudah terdaftar.
          </p>
        )}
        {addError && (
          <p className="text-xs font-semibold text-red-700">{addError}</p>
        )}
      </div>

      {/* Daftar Perusahaan */}
      <div className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#ECEFE9] bg-[#F6F5F0] flex items-center justify-between">
          <p className="text-xs font-bold text-[#1C342C]">
            Daftar Perusahaan ({supplierCompanies.length})
          </p>
          <p className="text-[11px] text-[#6F866C]">
            Perusahaan kosong (0 sales) dapat dihapus
          </p>
        </div>

        {supplierCompanies.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#6F866C]">
            Belum ada perusahaan supplier terdaftar. Tambahkan perusahaan baru di atas.
          </p>
        ) : (
          <div className="divide-y divide-[#ECEFE9] max-h-[340px] overflow-y-auto">
            {supplierCompanies.map((company) => {
              const salesCount = salesCountByCompanyId[company.id] ?? 0;
              const isEditing = editingCompanyId === company.id;
              const canDelete = salesCount === 0;

              return (
                <div
                  key={company.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  {isEditing ? (
                    <div className="flex-1 min-w-[200px] space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => {
                            setRenameDraft(e.target.value);
                            if (renameError) setRenameError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveRename(company);
                            } else if (e.key === 'Escape') {
                              setEditingCompanyId(null);
                              setRenameError('');
                            }
                          }}
                          className="flex-1 min-h-[36px] px-3 rounded-lg border border-[#506F57] bg-[#FCFBF8] text-xs font-semibold text-[#1C342C]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(company)}
                          aria-label="Simpan nama perusahaan"
                          className="w-9 h-9 rounded-lg bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] flex items-center justify-center cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCompanyId(null);
                            setRenameError('');
                          }}
                          aria-label="Batal ubah nama"
                          className="w-9 h-9 rounded-lg border border-[#DFE5DC] bg-[#F6F5F0] text-[#526B65] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {renameError && (
                        <p className="text-[11px] font-semibold text-red-700">
                          {renameError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C342C] truncate">
                          {company.name}
                        </p>
                        <p className="text-[11px] text-[#6F866C] tabular-nums">
                          {salesCount} kontak sales terhubung
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartRename(company)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#1C342C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          disabled={!canDelete}
                          onClick={() => handleRequestDelete(company)}
                          title={
                            canDelete
                              ? 'Hapus perusahaan'
                              : 'Hapus atau pindahkan sales terkait terlebih dahulu'
                          }
                          className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 ${
                            canDelete
                              ? 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer'
                              : 'border-[#E6EAE4] bg-[#F4F5F3] text-[#9AA89D] cursor-not-allowed'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
