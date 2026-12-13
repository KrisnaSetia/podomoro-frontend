import { memo, useMemo } from 'react';
import { Eye, EyeOff, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import { useSettings } from '@/src/context/SettingsContext';
import type { UserAccount } from '@/src/types/auth';

interface UsersTableProps {
  users: UserAccount[];
  currentUserId?: string;
  activeAdminCount: number;
  revealedPinIds: Record<string, boolean>;
  selectedUserId?: string | null;
  onToggleRevealPin: (userId: string) => void;
  onToggleUser: (userId: string) => void;
  onEditUser: (user: UserAccount) => void;
  onDeleteUser: (user: UserAccount) => void;
}

export const UsersTable = memo(function UsersTable({
  users,
  currentUserId,
  activeAdminCount,
  revealedPinIds,
  selectedUserId,
  onToggleRevealPin,
  onToggleUser,
  onEditUser,
  onDeleteUser,
}: UsersTableProps) {
  const { getBranchInfo } = useSettings();

  const columns = useMemo<DataTableColumn<UserAccount>[]>(
    () => [
      {
        id: 'name',
        header: 'Nama & Akun',
        renderCell: (u) => (
          <>
            <p className="font-bold text-[#1C342C]">{u.fullName}</p>
            <p className="text-xs text-[#6F866C] font-mono">
              @{u.username}
              {u.email ? ` • ${u.email}` : ''}
            </p>
          </>
        ),
      },
      {
        id: 'role',
        header: 'Peran',
        cellClassName: 'whitespace-nowrap',
        renderCell: (u) => (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
              u.role === 'admin'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
            }`}
          >
            {u.role === 'admin' && (
              <ShieldCheck className="w-3.5 h-3.5 text-[#A9CD9E]" />
            )}
            <span>{u.role === 'admin' ? 'Admin' : 'Kasir'}</span>
          </span>
        ),
      },
      {
        id: 'branch',
        header: 'Cabang',
        cellClassName: 'text-xs font-semibold text-[#435B4D] whitespace-nowrap',
        renderCell: (u) =>
          u.branchId ? getBranchInfo(u.branchId).name : 'Pusat / Semua Cabang',
      },
      {
        id: 'pin',
        header: 'PIN',
        cellClassName: 'whitespace-nowrap',
        renderCell: (u) => {
          const pinVisible = Boolean(revealedPinIds[u.id]);
          return (
            <div className="inline-flex items-center gap-1.5">
              <span className="font-mono text-xs font-bold text-[#1C342C] tracking-widest">
                {pinVisible ? u.pin : '••••••'.slice(0, u.pin.length)}
              </span>
              <button
                type="button"
                onClick={() => onToggleRevealPin(u.id)}
                aria-label={pinVisible ? 'Sembunyikan PIN' : 'Lihat PIN'}
                className="p-1.5 rounded-lg text-[#526B65] hover:bg-[#EFEFE8] cursor-pointer"
              >
                {pinVisible ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          );
        },
      },
      {
        id: 'status',
        header: 'Status',
        cellClassName: 'whitespace-nowrap',
        renderCell: (u) => (
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              u.isActive
                ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
                : 'bg-[#ECEEE9] text-[#526B65] border border-[#D6DDD7]'
            }`}
          >
            {u.isActive ? 'Aktif' : 'Nonaktif'}
          </span>
        ),
      },
      {
        id: 'action',
        header: 'Aksi',
        align: 'right',
        cellClassName: 'text-right whitespace-nowrap',
        renderCell: (u) => {
          const isLastActiveAdmin =
            u.role === 'admin' && u.isActive && activeAdminCount <= 1;
          const isSelf = u.id === currentUserId;
          const cannotDelete = isLastActiveAdmin || isSelf;

          return (
            <div className="inline-flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => onEditUser(u)}
                title="Edit pengguna"
                aria-label={`Edit ${u.fullName}`}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                disabled={isLastActiveAdmin}
                onClick={() => onToggleUser(u.id)}
                title={
                  isLastActiveAdmin
                    ? 'Admin aktif terakhir tidak dapat dinonaktifkan'
                    : undefined
                }
                className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-bold transition-colors ${
                  isLastActiveAdmin
                    ? 'bg-[#ECEEE9] border-[#D6DDD7] text-[#6F866C] cursor-not-allowed'
                    : u.isActive
                    ? 'bg-[#FCFBF8] border-amber-200 text-amber-800 hover:bg-amber-50 cursor-pointer'
                    : 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C] hover:bg-[#DCECD7] cursor-pointer'
                }`}
              >
                {isLastActiveAdmin
                  ? 'Admin Terakhir'
                  : u.isActive
                  ? 'Nonaktifkan'
                  : 'Aktifkan'}
              </button>

              <button
                type="button"
                disabled={cannotDelete}
                onClick={() => onDeleteUser(u)}
                title={
                  isSelf
                    ? 'Tidak dapat menghapus akun yang sedang login'
                    : isLastActiveAdmin
                    ? 'Admin aktif terakhir tidak dapat dihapus'
                    : 'Hapus akun pengguna'
                }
                aria-label={`Hapus ${u.fullName}`}
                className="w-9 h-9 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [
      activeAdminCount,
      currentUserId,
      getBranchInfo,
      revealedPinIds,
      onToggleRevealPin,
      onToggleUser,
      onEditUser,
      onDeleteUser,
    ]
  );

  return (
    <DataTable
      tableType="table-only"
      data={users}
      columns={columns}
      getRowKey={(u) => u.id}
      getRowClassName={(u) =>
        `${!u.isActive ? 'opacity-65' : ''} ${
          selectedUserId === u.id ? 'bg-[#EAF3E7]/60' : ''
        }`.trim()
      }
    />
  );
});
