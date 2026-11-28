import { useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type { CustomerType } from '@/src/types/pos';
import { hasForbiddenCustomerNameKeyword } from '@/src/utils/posHelpers';

interface AddCustomerModalProps {
  onClose: () => void;
}

export function AddCustomerModal({ onClose }: AddCustomerModalProps) {
  const { addCustomer, showToast } = useStore();
  const [newName, setNewName] = useState('');
  const [newPhoneSuffix, setNewPhoneSuffix] = useState('');
  const [newType, setNewType] = useState<CustomerType>('Grosir');
  const [newOriginBranch, setNewOriginBranch] = useState<BranchId>('C1');
  const [newCreditLimit, setNewCreditLimit] = useState('2500000');
  const [addFormError, setAddFormError] = useState('');

  const handleCreateCustomer = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      const msg = 'Nama lengkap pelanggan wajib diisi.';
      setAddFormError(msg);
      showToast('error', msg);
      return;
    }
    const digits = newPhoneSuffix.replace(/\D/g, '');
    if (digits.length < 8) {
      const msg = 'Nomor HP minimal 8 digit setelah +62.';
      setAddFormError(msg);
      showToast('error', msg);
      return;
    }
    const parsedLimit = Number(newCreditLimit.replace(/\D/g, '')) || 0;

    const created = addCustomer({
      name: newName.trim(),
      phone: `+62 ${digits}`,
      type: newType,
      originBranchId: newOriginBranch,
      creditLimit: parsedLimit,
    });

    showToast(
      'success',
      `Pelanggan "${created.name}" (${created.originBranchId}) berhasil ditambahkan dan langsung tersedia di POS.`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-add-customer-title"
    >
      <div className="w-full max-w-[480px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <h2
            id="admin-add-customer-title"
            className="text-lg font-bold text-[#1C342C]"
          >
            Tambah Pelanggan Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCreateCustomer} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="admin-cust-name"
              className="block text-xs font-bold text-[#435B4D] mb-1.5"
            >
              Nama Lengkap / Nama Warung
            </label>
            <input
              id="admin-cust-name"
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setAddFormError('');
              }}
              placeholder="Contoh: Toko Sembako Ibu Ani"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
            />
            {hasForbiddenCustomerNameKeyword(newName) && (
              <div className="mt-2 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Peringatan: Nama pelanggan mengandung kata &ldquo;Podomoro&rdquo;
                  atau &ldquo;Cabang&rdquo;. Sebaiknya gunakan nama asli pelanggan
                  tanpa embel-embel cabang.
                </span>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="admin-cust-phone"
              className="block text-xs font-bold text-[#435B4D] mb-1.5"
            >
              Nomor HP
            </label>
            <div className="flex">
              <span className="min-h-[44px] px-3.5 rounded-l-xl border border-r-0 border-[#D4DDD1] bg-[#EFEFE8] text-[#1C342C] text-sm font-bold flex items-center">
                +62
              </span>
              <input
                id="admin-cust-phone"
                type="tel"
                value={newPhoneSuffix}
                onChange={(e) => {
                  setNewPhoneSuffix(e.target.value.replace(/[^\d-\s]/g, ''));
                  setAddFormError('');
                }}
                placeholder="812-3456-7890"
                className="flex-1 min-h-[44px] px-3.5 rounded-r-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
                Cabang Asal
              </label>
              <select
                value={newOriginBranch}
                onChange={(e) =>
                  setNewOriginBranch(e.target.value as BranchId)
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-semibold text-[#1C342C]"
              >
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
                Limit Piutang / Tempo (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={newCreditLimit}
                onChange={(e) =>
                  setNewCreditLimit(e.target.value.replace(/\D/g, ''))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C] tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#435B4D] mb-1.5">
              Tipe Pelanggan
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['Eceran', 'Grosir', 'Langganan'] as CustomerType[]).map(
                (type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setNewType(type)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                      newType === type
                        ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                        : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D]'
                    }`}
                  >
                    {type}
                  </button>
                )
              )}
            </div>
          </div>

          {addFormError && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {addFormError}
            </p>
          )}

          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] text-[#435B4D] font-semibold text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[46px] px-6 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-sm cursor-pointer"
            >
              Simpan Pelanggan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
