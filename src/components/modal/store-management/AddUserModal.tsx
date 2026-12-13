import { useState, type FormEvent } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { BRANCHES } from '@/src/data/accounts';
import type { BranchId, UserRole } from '@/src/types/auth';

interface AddUserModalProps {
  onClose: () => void;
}

export function AddUserModal({ onClose }: AddUserModalProps) {
  const { addUser } = useSettings();
  const { showToast } = useUiFeedback();
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [newRole, setNewRole] = useState<UserRole>('kasir');
  const [newBranchId, setNewBranchId] = useState<BranchId>('C1');
  const [newPin, setNewPin] = useState('');
  const [userFormError, setUserFormError] = useState('');

  const handleCreateUser = (e: FormEvent) => {
    e.preventDefault();
    const res = addUser({
      fullName: newFullName,
      username: newUsername,
      password: newPassword,
      role: newRole,
      branchId: newRole === 'admin' ? null : newBranchId,
      pin: newPin,
    });

    if (!res.ok) {
      const msg = res.error ?? 'Gagal menambahkan pengguna.';
      setUserFormError(msg);
      showToast('error', msg);
      return;
    }

    showToast(
      'success',
      `Pengguna "${res.user?.fullName}" berhasil ditambahkan dan langsung dapat digunakan untuk login & PIN kasir.`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[480px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1C342C]">
              Tambah User &amp; PIN Baru
            </h2>
            <p className="text-xs text-[#526B65]">
              Akun baru langsung aktif untuk login dan verifikasi PIN transaksi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCreateUser} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Nama Lengkap
            </label>
            <input
              type="text"
              value={newFullName}
              onChange={(e) => {
                setNewFullName(e.target.value);
                setUserFormError('');
              }}
              placeholder="Contoh: Rina Marlina"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Username Login
              </label>
              <input
                type="text"
                value={newUsername}
                onChange={(e) => {
                  setNewUsername(e.target.value.replace(/\s+/g, '').toLowerCase());
                  setUserFormError('');
                }}
                placeholder="Contoh: rina"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Password Login
              </label>
              <input
                type="text"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setUserFormError('');
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Peran (Role)
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C]"
              >
                <option value="kasir">Kasir Cabang</option>
                <option value="admin">Admin Pusat</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Cabang Penugasan
              </label>
              {newRole === 'admin' ? (
                <div className="min-h-[44px] px-3 rounded-xl border border-[#DFE5DC] bg-[#EFEFE8] text-xs font-semibold text-[#526B65] flex items-center">
                  Pusat / Semua Cabang
                </div>
              ) : (
                <select
                  value={newBranchId}
                  onChange={(e) => setNewBranchId(e.target.value as BranchId)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C]"
                >
                  {BRANCHES.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              PIN Kasir / Admin (4–6 Digit Unik per Cabang)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => {
                setNewPin(e.target.value.replace(/\D/g, ''));
                setUserFormError('');
              }}
              placeholder="Contoh: 4545"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold tracking-[0.2em] text-[#1C342C] placeholder:tracking-normal placeholder:font-normal placeholder:text-sm"
            />
          </div>

          {userFormError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{userFormError}</span>
            </div>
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
              Simpan Pengguna
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
