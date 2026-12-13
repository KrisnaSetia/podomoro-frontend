import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, UserCog, UserPlus } from 'lucide-react';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { SlideOverDrawer } from '@/src/components/SlideOverDrawer';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { BranchId, UserAccount, UserRole } from '@/src/types/auth';

interface AddUserModalProps {
  editingUser?: UserAccount | null;
  onClose: () => void;
}

export function AddUserModal({ editingUser, onClose }: AddUserModalProps) {
  const { addUser, updateUser, activeBranches } = useSettings();
  const { showToast } = useUiFeedback();

  const isEdit = Boolean(editingUser);
  const defaultBranchId = activeBranches[0]?.id ?? 'C1';

  const [fullName, setFullName] = useState(editingUser?.fullName ?? '');
  const [username, setUsername] = useState(editingUser?.username ?? '');
  const [email, setEmail] = useState(editingUser?.email ?? '');
  const [password, setPassword] = useState(editingUser ? '' : '123456');
  const [role, setRole] = useState<UserRole>(editingUser?.role ?? 'kasir');
  const [branchId, setBranchId] = useState<BranchId>(
    editingUser?.branchId ?? defaultBranchId
  );
  const [pin, setPin] = useState(editingUser?.pin ?? '');
  const [userFormError, setUserFormError] = useState('');

  useEffect(() => {
    if (editingUser) {
      setFullName(editingUser.fullName);
      setUsername(editingUser.username);
      setEmail(editingUser.email ?? '');
      setPassword('');
      setRole(editingUser.role);
      setBranchId(editingUser.branchId ?? defaultBranchId);
      setPin(editingUser.pin);
      setUserFormError('');
    } else {
      setFullName('');
      setUsername('');
      setEmail('');
      setPassword('123456');
      setRole('kasir');
      setBranchId(defaultBranchId);
      setPin('');
      setUserFormError('');
    }
  }, [editingUser, defaultBranchId]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (editingUser) {
      const res = updateUser(editingUser.id, {
        fullName,
        email: email.trim() || undefined,
        role,
        branchId: role === 'admin' ? null : branchId,
        pin,
        password: password.trim() || undefined,
      });

      if (!res.ok) {
        const msg = res.error ?? 'Gagal memperbarui data pengguna.';
        setUserFormError(msg);
        showToast('error', msg);
        return;
      }

      showToast('success', `Data pengguna "${fullName.trim()}" berhasil diperbarui.`);
      onClose();
      return;
    }

    const res = addUser({
      fullName,
      username,
      email: email.trim() || undefined,
      password,
      role,
      branchId: role === 'admin' ? null : branchId,
      pin,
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
    <SlideOverDrawer
      title={isEdit ? 'Edit Pengguna & PIN' : 'Tambah User & PIN Baru'}
      subtitle={
        isEdit
          ? 'Perbarui nama, email, peran, cabang penugasan, PIN, atau password akun'
          : 'Akun baru langsung aktif untuk login dan verifikasi PIN transaksi'
      }
      icon={
        isEdit ? (
          <UserCog className="w-5 h-5" aria-hidden="true" />
        ) : (
          <UserPlus className="w-5 h-5" aria-hidden="true" />
        )
      }
      size="md"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-full border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="add-user-drawer-form"
            className="min-h-[46px] px-6 rounded-full bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-xs sm:text-sm cursor-pointer"
          >
            {isEdit ? 'Simpan Perubahan' : 'Simpan Pengguna'}
          </button>
        </div>
      }
    >
      <form
        id="add-user-drawer-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1">
            Nama Lengkap
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setUserFormError('');
            }}
            placeholder="Contoh: Rina Marlina"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Username Login
            </label>
            <input
              type="text"
              value={username}
              disabled={isEdit}
              onChange={(e) => {
                setUsername(e.target.value.replace(/\s+/g, '').toLowerCase());
                setUserFormError('');
              }}
              placeholder="Contoh: rina"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] disabled:bg-[#EFEFE8] disabled:text-[#526B65] text-sm text-[#1C342C]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Email (Opsional)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setUserFormError('');
              }}
              placeholder="rina@toko.id"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#435B4D] mb-1">
            {isEdit ? 'Password Baru (Kosongkan jika tidak diubah)' : 'Password Login'}
          </label>
          <input
            type="text"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setUserFormError('');
            }}
            placeholder={isEdit ? 'Kosongkan jika tetap' : 'Minimal 6 karakter'}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Peran (Role)
            </label>
            <SelectDropdown<UserRole>
              value={role}
              onChange={(nextRole) => setRole(nextRole)}
              ariaLabel="Pilih peran pengguna"
              variant="surface"
              size="md"
              options={[
                { value: 'kasir', label: 'Kasir Cabang' },
                { value: 'admin', label: 'Admin Pusat' },
              ]}
              className="w-full"
              menuClassName="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Cabang Penugasan
            </label>
            {role === 'admin' ? (
              <div className="min-h-[40px] px-3 rounded-xl border border-[#DFE5DC] bg-[#EFEFE8] text-xs font-semibold text-[#526B65] flex items-center">
                Pusat / Semua Cabang
              </div>
            ) : (
              <SelectDropdown<BranchId>
                value={branchId}
                onChange={(nextBranch) => setBranchId(nextBranch)}
                ariaLabel="Pilih cabang penugasan"
                variant="surface"
                size="md"
                menuAlign="right"
                options={activeBranches.map((b) => ({
                  value: b.id,
                  label: b.name,
                }))}
                className="w-full"
                menuClassName="w-full min-w-[220px]"
              />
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
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ''));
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
      </form>
    </SlideOverDrawer>
  );
}
