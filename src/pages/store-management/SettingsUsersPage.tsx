import { useState } from 'react';
import { Percent, UserPlus, Users } from 'lucide-react';
import { AddUserModal } from '@/src/components/modal/store-management/AddUserModal';
import { DiscountPresetsSection } from '@/src/components/store-management/settings/DiscountPresetsSection';
import { UsersTable } from '@/src/components/store-management/settings/UsersTable';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';

type SettingsSubTab = 'users' | 'presets';

export function SettingsUsersPage() {
  const { users, discountPresets, toggleUserActive } = useSettings();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [subTab, setSubTab] = useState<SettingsSubTab>('users');
  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>({});
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  const activeAdminCount = users.filter((u) => u.role === 'admin' && u.isActive).length;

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Pengaturan &amp; Pengguna
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Kelola akun &amp; PIN kasir 3 cabang serta daftar preset diskon cepat di layar POS
          </p>
        </div>

        {subTab === 'users' && (
          <button
            type="button"
            onClick={() => setShowAddUserModal(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah User Baru</span>
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC]">
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`min-h-[44px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'users'
              ? 'bg-[#1C342C] text-[#FCFBF8]'
              : 'text-[#435B4D] hover:text-[#1C342C]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Kelola User &amp; PIN ({users.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('presets')}
          className={`min-h-[44px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'presets'
              ? 'bg-[#1C342C] text-[#FCFBF8]'
              : 'text-[#435B4D] hover:text-[#1C342C]'
          }`}
        >
          <Percent className="w-4 h-4" />
          <span>Preset Diskon POS ({discountPresets.length})</span>
        </button>
      </div>

      {subTab === 'users' && (
        <UsersTable
          users={users}
          activeAdminCount={activeAdminCount}
          revealedPinIds={revealedPinIds}
          onToggleRevealPin={(userId) =>
            setRevealedPinIds((prev) => ({
              ...prev,
              [userId]: !prev[userId],
            }))
          }
          onToggleUser={handleToggleUser}
        />
      )}

      {subTab === 'presets' && <DiscountPresetsSection />}

      {showAddUserModal && (
        <AddUserModal onClose={() => setShowAddUserModal(false)} />
      )}
    </div>
  );
}
