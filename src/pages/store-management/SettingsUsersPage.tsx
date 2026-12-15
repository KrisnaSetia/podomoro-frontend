import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { AddUserModal } from '@/src/components/modal/store-management/AddUserModal';
import { UsersTable } from '@/src/components/store-management/settings/UsersTable';
import { useSession } from '@/src/context/SessionContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { UserAccount } from '@/src/types/auth';

export function SettingsUsersPage() {
  const { currentUser } = useSession();
  const { users, toggleUserActive, deleteUser } = useSettings();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>(
    {}
  );
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);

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
          setShowUserModal(false);
          setEditingUser(null);
        }
        showToast('success', `Akun ${target.fullName} berhasil dihapus.`);
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1C342C]">
            Pengguna &amp; Akun ({users.length})
          </h1>
          <p className="text-xs sm:text-sm text-[#526B65] mt-0.5">
            Kelola akun Admin &amp; Kasir, cabang penugasan, serta PIN verifikasi transaksi
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setShowUserModal(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah User Baru</span>
        </button>
      </div>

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
          setShowUserModal(true);
        }}
        onDeleteUser={handleDeleteUser}
      />

      {showUserModal && (
        <AddUserModal
          editingUser={editingUser}
          onClose={() => {
            setShowUserModal(false);
            setEditingUser(null);
          }}
        />
      )}
    </div>
  );
}
