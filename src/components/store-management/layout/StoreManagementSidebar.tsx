import type { LucideIcon } from 'lucide-react';

export type StoreManagementMenuId =
  | 'dashboard'
  | 'transactions'
  | 'products'
  | 'stock'
  | 'transfers'
  | 'suppliers'
  | 'customers'
  | 'settings';

export interface StoreManagementNavItem {
  id: StoreManagementMenuId;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface StoreManagementSidebarProps {
  navItems: StoreManagementNavItem[];
  activeMenu: StoreManagementMenuId;
  onSelectMenu: (menuId: StoreManagementMenuId) => void;
}

export function StoreManagementSidebar({
  navItems,
  activeMenu,
  onSelectMenu,
}: StoreManagementSidebarProps) {
  return (
    <aside className="w-[260px] shrink-0 bg-[#FCFBF8] border-r border-[#DFE5DC] p-3.5 flex flex-col justify-between overflow-y-auto">
      <nav aria-label="Menu Pengelolaan & Laporan" className="space-y-1.5">
        <p className="px-3 pt-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#6F866C]">
          Pengelolaan &amp; Laporan
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeMenu === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMenu(item.id)}
              className={`w-full min-h-[46px] px-3.5 rounded-xl text-left text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                  : 'text-[#435B4D] hover:bg-[#EAF3E7] hover:text-[#1C342C]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#A9CD9E]' : 'text-[#506F57]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {item.badge !== undefined && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-[#506F57] text-[#FCFBF8]'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
