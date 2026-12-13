import { useSettings } from '@/src/context/SettingsContext';
import type { UserAccount } from '@/src/types/auth';

interface QuickFillAccountListProps {
  accounts: UserAccount[];
  selectedUsername: string;
  onSelectAccount: (account: UserAccount) => void;
}

export function QuickFillAccountList({
  accounts,
  selectedUsername,
  onSelectAccount,
}: QuickFillAccountListProps) {
  const { getStoreProfileById, getStoreBranchInfo } = useSettings();

  return (
    <div className="mt-6 pt-5 border-t border-[#E8ECE5]">
      <p className="text-xs font-medium text-[#6F866C] mb-2.5">
        Isi Cepat Akun Demo &amp; Terdaftar:
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        {accounts.map((account) => {
          const storeName =
            getStoreProfileById(account.storeId)?.storeName ?? 'Toko';
          const branch = account.branchId
            ? getStoreBranchInfo(account.storeId, account.branchId)
            : null;
          const locationLabel = branch
            ? branch.city || branch.name
            : 'Semua Cabang';
          const subtitle = `${storeName} • ${locationLabel}`;
          const isSelected = selectedUsername.trim().toLowerCase() === account.username;

          return (
            <button
              key={account.id}
              type="button"
              onClick={() => onSelectAccount(account)}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] cursor-pointer ${
                isSelected
                  ? 'bg-[#EAF3E7] border-[#506F57]'
                  : 'border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
              }`}
            >
              <span className="block text-xs font-bold text-[#1C342C] truncate">
                {account.demoLabel} ({account.username})
              </span>
              <span className="block text-[11px] text-[#526B65] truncate">
                {subtitle}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
