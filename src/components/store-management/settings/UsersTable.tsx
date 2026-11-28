import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { getBranchById } from '@/src/data/accounts';
import type { UserAccount } from '@/src/types/auth';

interface UsersTableProps {
  users: UserAccount[];
  activeAdminCount: number;
  revealedPinIds: Record<string, boolean>;
  onToggleRevealPin: (userId: string) => void;
  onToggleUser: (userId: string) => void;
}

export function UsersTable({
  users,
  activeAdminCount,
  revealedPinIds,
  onToggleRevealPin,
  onToggleUser,
}: UsersTableProps) {
  return (
    <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
              <th className="py-3 px-4">Nama &amp; Username</th>
              <th className="py-3 px-4">Peran</th>
              <th className="py-3 px-4">Cabang</th>
              <th className="py-3 px-4">PIN Verifikasi</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9]">
            {users.map((u) => {
              const isLastActiveAdmin =
                u.role === 'admin' && u.isActive && activeAdminCount <= 1;
              const pinVisible = Boolean(revealedPinIds[u.id]);

              return (
                <tr
                  key={u.id}
                  className={`hover:bg-[#F6F5F0]/60 ${
                    !u.isActive ? 'opacity-65' : ''
                  }`}
                >
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-[#1C342C]">{u.fullName}</p>
                    <p className="text-xs text-[#6F866C] font-mono">
                      @{u.username}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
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
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold text-[#435B4D] whitespace-nowrap">
                    {u.branchId
                      ? getBranchById(u.branchId).name
                      : 'Pusat / Semua Cabang'}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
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
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        u.isActive
                          ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
                          : 'bg-[#ECEEE9] text-[#526B65] border border-[#D6DDD7]'
                      }`}
                    >
                      {u.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
