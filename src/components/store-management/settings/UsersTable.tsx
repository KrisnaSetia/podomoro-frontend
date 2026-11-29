import { memo, useMemo } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import { getBranchById } from '@/src/data/accounts';
import type { UserAccount } from '@/src/types/auth';

interface UsersTableProps {
  users: UserAccount[];
  activeAdminCount: number;
  revealedPinIds: Record<string, boolean>;
  onToggleRevealPin: (userId: string) => void;
  onToggleUser: (userId: string) => void;
}

export const UsersTable = memo(function UsersTable({
  users,
  activeAdminCount,
  revealedPinIds,
  onToggleRevealPin,
  onToggleUser,
}: UsersTableProps) {
  const columns = useMemo<DataTableColumn<UserAccount>[]>(
    () => [
      {
        id: 'name',
        header: 'Nama & Username',
        renderCell: (u) => (
          <>
            <p className="font-bold text-[#1C342C]">{u.fullName}</p>
            <p className="text-xs text-[#6F866C] font-mono">@{u.username}</p>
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
          u.branchId ? getBranchById(u.branchId).name : 'Pusat / Semua Cabang',
      },
      {
        id: 'pin',
        header: 'PIN Verifikasi',
        cellClassName: 'whitespace-nowrap',
        renderCell: (u) => {
          const pinVisible = Boolean(revealedPinIds[u.id]);
          return (
            <div className="inline-flex items-center gap-2">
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
          return (
            <button
              type="button"
              disabled={isLastActiveAdmin}
              onClick={() => onToggleUser(u.id)}
              title={
                isLastActiveAdmin
                  ? 'Admin aktif terakhir tidak dapat dinonaktifkan'
                  : undefined
              }
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold transition-colors ${
                isLastActiveAdmin
                  ? 'bg-[#ECEEE9] border-[#D6DDD7] text-[#6F866C] cursor-not-allowed'
                  : u.isActive
                  ? 'bg-[#FCFBF8] border-red-200 text-red-700 hover:bg-red-50 cursor-pointer'
                  : 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C] hover:bg-[#DCECD7] cursor-pointer'
              }`}
            >
              {isLastActiveAdmin
                ? 'Admin Terakhir'
                : u.isActive
                ? 'Nonaktifkan'
                : 'Aktifkan'}
            </button>
          );
        },
      },
    ],
    [activeAdminCount, revealedPinIds, onToggleRevealPin, onToggleUser]
  );

  return (
    <DataTable
      tableType="table-only"
      data={users}
      columns={columns}
      getRowKey={(u) => u.id}
      getRowClassName={(u) => (!u.isActive ? 'opacity-65' : '')}
    />
  );
});
