import { getRoleLabel } from "@/src/domain/rbac";
import type { UserRole } from "@/src/types/auth";

export interface QuickFillAccountItem {
  id: string;
  username: string;
  role: UserRole;
}

interface QuickFillAccountListProps {
  accounts: QuickFillAccountItem[];
  selectedUsername: string;
  onSelectAccount: (account: QuickFillAccountItem) => void;
}

export function QuickFillAccountList({
  accounts,
  selectedUsername,
  onSelectAccount,
}: QuickFillAccountListProps) {
  if (accounts.length === 0) return null;

  return (
    <div className="mt-6 pt-5 border-t border-[#E8ECE5]">
      <p className="text-xs font-medium text-[#6F866C] mb-2.5">
        Isi Cepat Username Akun Cabang:
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        {accounts.map((account) => {
          const isSelected =
            selectedUsername.trim().toLowerCase() ===
            account.username.toLowerCase();

          return (
            <button
              key={account.id}
              type="button"
              onClick={() => onSelectAccount(account)}
              className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] cursor-pointer flex items-center justify-between gap-2 ${
                isSelected
                  ? "bg-[#EAF3E7] border-[#506F57]"
                  : "border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]"
              }`}
            >
              <span className="text-xs font-bold font-mono text-[#1C342C] truncate">
                @{account.username}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  account.role === "owner"
                    ? "bg-[#1C342C] text-[#FCFBF8]"
                    : account.role === "admin"
                      ? "bg-[#506F57] text-[#FCFBF8]"
                      : "bg-[#FCFBF8] text-[#1C342C] border border-[#A9CD9E]"
                }`}
              >
                {getRoleLabel(account.role)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
