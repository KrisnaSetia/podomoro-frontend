import type { LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router-dom';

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
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface StoreManagementSidebarProps {
  navItems: StoreManagementNavItem[];
}

export function StoreManagementSidebar({
  navItems,
}: StoreManagementSidebarProps) {
  return (
    <aside className="min-w-0 shrink-0 border-b border-[#DFE5DC] bg-[#FCFBF8] lg:w-[260px] lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-3.5">
      <nav
        aria-label="Menu Pengelolaan & Laporan"
        className="flex gap-2 overflow-x-auto px-3 pt-1.5 pb-3 sm:px-4 lg:block lg:space-y-1.5 lg:overflow-visible lg:p-0"
      >
        <p className="hidden px-3 pt-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#6F866C] lg:block">
          Pengelolaan &amp; Laporan
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.id}
              to={item.to}
              className={({ isActive }) =>
                `min-h-10 shrink-0 whitespace-nowrap px-3.5 rounded-full text-left text-xs lg:w-full lg:min-h-[46px] lg:rounded-xl lg:text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                    : 'text-[#435B4D] hover:bg-[#EAF3E7] hover:text-[#1C342C]'
                }`
              }
            >
              {({ isActive }) => (
                <>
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
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
