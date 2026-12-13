import { useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AddUserModal } from '@/src/components/modal/store-management/AddUserModal';
import { UsersTable } from '@/src/components/store-management/settings/UsersTable';
import { useSession } from '@/src/context/SessionContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { UserAccount } from '@/src/types/auth';

export function SettingsUsersPage() {
  const { currentUser } = useSession();
  const {
    users,
    toggleUserActive,
    deleteUser,
    changeUserPassword,
  } = useSettings();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>(
    {}
  );
  const [showUserDrawer, setShowUserDrawer] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);

  // Keamanan Akun Saya state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const activeAdminCount = users.filter(
    (u) => u.role === 'admin' && u.isActive
  ).length;

  const handleToggleUser = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;

    const currentlyActive = target.isActive;
    openConfirmDialog({
      title: currentlyActive
        ? 'Nonaktifkan Akun Pengguna?'
        : 'Aktifkan Kembali Pengguna?',
      message: currentlyActive
        ? `Akun ${target.fullName} (@${target.username}) tidak akan bisa login atau menggunakan PIN kasir selama dinonaktifkan.`
        : `Akun ${target.fullName} (@${target.username}) akan diaktifkan kembali untuk login dan PIN kasir.`,
      confirmLabel: currentlyActive ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan',
      cancelLabel: 'Batal',
      tone: currentlyActive ? 'danger' : 'primary',
      onConfirm: () => {
        const res = toggleUserActive(userId);
        if (!res.ok && res.error) {
          showToast('error', res.error, 'Aksi Ditolak');
          return;
        }
        showToast(
          'success',
          currentlyActive
            ? `Akun ${target.fullName} telah dinonaktifkan.`
            : `Akun ${target.fullName} telah diaktifkan kembali.`,
          currentlyActive ? 'Akun Dinonaktifkan' : 'Akun Diaktifkan'
        );
      },
    });
  };

  const handleDeleteUser = (target: UserAccount) => {
    openConfirmDialog({
      title: 'Hapus Akun Pengguna?',
      message: `Hapus permanen akun ${target.fullName} (@${target.username})? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, Hapus Akun',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: () => {
        const res = deleteUser(target.id, currentUser?.id);
        if (!res.ok) {
          showToast('error', res.error ?? 'Gagal menghapus pengguna.');
          return;
        }
        if (editingUser?.id === target.id) {
          setShowUserDrawer(false);
          setEditingUser(null);
        }
        showToast('success', `Akun ${target.fullName} berhasil dihapus.`);
      },
    });
  };

  const handleChangeMyPassword = (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!currentPassword) {
      showToast('error', 'Masukkan password saat ini.');
      return;
    }
    if (newPassword.trim().length < 6) {
      showToast('error', 'Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast('error', 'Konfirmasi password baru tidak cocok.');
      return;
    }

    const res = changeUserPassword(
      currentUser.id,
      currentPassword,
      newPassword
    );
    if (!res.ok) {
      showToast('error', res.error ?? 'Gagal mengubah password.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    showToast('success', 'Password akun Anda berhasil diperbarui.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1C342C]">
            Pengguna &amp; Akun ({users.length})
          </h1>
          <p className="text-xs sm:text-sm text-[#526B65] mt-0.5">
            Kelola akun Admin &amp; Kasir, cabang penugasan, PIN verifikasi transaksi, serta keamanan password akun Anda
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setShowUserDrawer(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah User Baru</span>
        </button>
      </div>

      {/* Daftar Pengguna + Inline Split-Pane Drawer */}
      <div className="flex items-start gap-5">
        <div className="min-w-0 flex-1">
          <UsersTable
            users={users}
            currentUserId={currentUser?.id}
            activeAdminCount={activeAdminCount}
            revealedPinIds={revealedPinIds}
            selectedUserId={editingUser?.id ?? null}
            onToggleRevealPin={(userId) =>
              setRevealedPinIds((prev) => ({
                ...prev,
                [userId]: !prev[userId],
              }))
            }
            onToggleUser={handleToggleUser}
            onEditUser={(user) => {
              setEditingUser(user);
              setShowUserDrawer(true);
            }}
            onDeleteUser={handleDeleteUser}
          />
        </div>

        {showUserDrawer && (
          <AddUserModal
            editingUser={editingUser}
            onClose={() => {
              setShowUserDrawer(false);
              setEditingUser(null);
            }}
          />
        )}
      </div>

      {/* Keamanan Akun Saya */}
      {currentUser && (
        <form
          onSubmit={handleChangeMyPassword}
          className="max-w-[780px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] space-y-4"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E8ECE5]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] text-[#506F57] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1C342C]">
                  Keamanan Akun Saya
                </h2>
                <p className="text-xs text-[#526B65]">
                  Ubah password akun yang sedang aktif:{' '}
                  <strong>{currentUser.fullName}</strong> (@
                  {currentUser.username})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="min-h-[34px] px-3 rounded-lg border border-[#DFE5DC] bg-[#F6F5F0] text-xs font-semibold text-[#435B4D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Sembunyikan</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Lihat</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="my-current-password"
                className="block text-xs font-bold text-[#435B4D] mb-1"
              >
                Password Saat Ini
              </label>
              <input
                id="my-current-password"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Password lama"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
              />
            </div>

            <div>
              <label
                htmlFor="my-new-password"
                className="block text-xs font-bold text-[#435B4D] mb-1"
              >
                Password Baru (Min. 6)
              </label>
              <input
                id="my-new-password"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
              />
            </div>

            <div>
              <label
                htmlFor="my-confirm-password"
                className="block text-xs font-bold text-[#435B4D] mb-1"
              >
                Konfirmasi Password Baru
              </label>
              <input
                id="my-confirm-password"
                type={showPasswords ? 'text' : 'password'}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Perbarui Password Saya</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
