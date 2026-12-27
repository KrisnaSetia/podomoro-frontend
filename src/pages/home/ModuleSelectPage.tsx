import { ShoppingCart, Warehouse } from 'lucide-react';
import { PurnaKasLogo } from '@/src/components/auth/PurnaKasLogo';
import { ModuleCard } from '@/src/components/home/ModuleCard';
import { useSession } from '@/src/context/SessionContext';
import { useSettings } from '@/src/context/SettingsContext';
import { PLATFORM_INFO } from '@/src/data/uiConstants';
import {
  canAccessManagement,
  canSwitchPosBranch,
  getRoleLabel,
} from '@/src/domain/rbac';
import type { ActiveModule, UserAccount } from '@/src/types/auth';

interface ModuleSelectPageProps {
  user: UserAccount;
  isOnline: boolean;
  onSelectModule: (module: Exclude<ActiveModule, 'menu'>) => void;
}

export function ModuleSelectPage({
  user,
  isOnline,
  onSelectModule,
}: ModuleSelectPageProps) {
  const { deviceBinding, getBranchPosLock, isBranchPosLockedByOther } =
    useSession();
  const { getBranchInfo, activeBranches } = useSettings();

  const canManage = canAccessManagement(user.role);
  const canPickAnyBranch = canSwitchPosBranch(user.role);

  const boundBranch = deviceBinding
    ? getBranchInfo(deviceBinding.branchId)
    : null;
  const boundBranchLock = deviceBinding
    ? getBranchPosLock(deviceBinding.branchId)
    : null;
  const isBoundBranchLocked = deviceBinding
    ? isBranchPosLockedByOther(deviceBinding.branchId)
    : false;

  const allBranchesLocked =
    canPickAnyBranch &&
    activeBranches.length > 0 &&
    activeBranches.every((b) => isBranchPosLockedByOther(b.id));

  const posDisabled = canPickAnyBranch
    ? allBranchesLocked
    : isBoundBranchLocked;

  let posStatusBadge: string | undefined;
  let posStatusTone: 'neutral' | 'warning' = 'neutral';

  if (!canPickAnyBranch && boundBranch) {
    if (isBoundBranchLocked && boundBranchLock) {
      posStatusBadge = `Aktif di POS: ${boundBranchLock.userName} (${getRoleLabel(boundBranchLock.userRole)})`;
      posStatusTone = 'warning';
    } else {
      posStatusBadge = `Cabang Terkunci: ${boundBranch.name}`;
    }
  } else if (canPickAnyBranch) {
    const busyCount = activeBranches.filter((b) =>
      isBranchPosLockedByOther(b.id)
    ).length;
    if (busyCount > 0) {
      posStatusBadge = `${busyCount} dari ${activeBranches.length} cabang sedang aktif di POS`;
      posStatusTone = allBranchesLocked ? 'warning' : 'neutral';
    }
  }

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto flex flex-col items-center justify-between p-4 sm:p-8 gap-6">
      <div className="flex-1 flex flex-wrap items-center justify-center gap-4 sm:gap-8 w-full">
        <ModuleCard
          title="Kasir / POS"
          description={
            canPickAnyBranch
              ? 'Transaksi penjualan, pilih cabang, dan cetak struk'
              : `Transaksi penjualan khusus ${boundBranch?.name ?? 'cabang perangkat'}`
          }
          buttonLabel="Buka Kasir"
          icon={<ShoppingCart className="w-7 h-7" aria-hidden="true" />}
          accent="sage"
          disabled={posDisabled}
          disabledLabel={
            allBranchesLocked
              ? 'Semua Cabang Sedang Aktif'
              : 'POS Cabang Sedang Digunakan'
          }
          statusBadge={posStatusBadge}
          statusTone={posStatusTone}
          onSelect={() => onSelectModule('pos')}
        />

        {canManage && (
          <ModuleCard
            title="Pengelolaan & Laporan"
            description={
              user.role === 'owner'
                ? 'Kelola barang, stok, cabang, perangkat, dan laporan'
                : 'Kelola barang, stok, transaksi, dan laporan toko'
            }
            buttonLabel="Buka Pengelolaan"
            icon={<Warehouse className="w-7 h-7" aria-hidden="true" />}
            accent="forest"
            disabled={!isOnline}
            onSelect={() => onSelectModule('management')}
          />
        )}
      </div>

      <footer className="inline-flex items-center gap-2 text-xs text-[#6F866C]">
        <PurnaKasLogo className="w-5 h-5 rounded-md shadow-none" />
        <span>
          <strong className="font-bold text-[#435B4D]">
            {PLATFORM_INFO.name}
          </strong>{' '}
          — {PLATFORM_INFO.tagline}
        </span>
      </footer>
    </main>
  );
}
