import { useEffect, useState } from 'react';
import {
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  type LucideIcon,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NavLink, useLocation } from 'react-router-dom';

export type StoreManagementMenuId =
  | 'dashboard'
  | 'transactions'
  | 'products'
  | 'stock'
  | 'transfers'
  | 'suppliers'
  | 'customers'
  | 'settings';

export interface StoreManagementSubNavItem {
  id: string;
  to: string;
  label: string;
  icon?: LucideIcon;
}

export interface StoreManagementNavItem {
  id: StoreManagementMenuId;
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  children?: StoreManagementSubNavItem[];
}

interface StoreManagementSidebarProps {
  navItems: StoreManagementNavItem[];
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function StoreManagementSidebar({
  navItems,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}: StoreManagementSidebarProps) {
  const location = useLocation();
  const [openParentIds, setOpenParentIds] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {};
      for (const item of navItems) {
        if (
          item.children &&
          (location.pathname.startsWith(item.to) ||
            item.children.some((c) => location.pathname.startsWith(c.to)))
        ) {
          initial[item.id] = true;
        }
      }
      return initial;
    }
  );

  // Otomatis buka menu induk saat user berada di salah satu rute sub-menunya
  useEffect(() => {
    for (const item of navItems) {
      if (
        item.children &&
        (location.pathname.startsWith(item.to) ||
          item.children.some((c) => location.pathname.startsWith(c.to)))
      ) {
        setOpenParentIds((prev) =>
          prev[item.id] ? prev : { ...prev, [item.id]: true }
        );
      }
    }
  }, [location.pathname, navItems]);

  // Tutup drawer mobile saat pindah halaman atau tekan Escape
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const toggleParent = (id: string, expandDesktopIfCollapsed = false) => {
    if (expandDesktopIfCollapsed && isCollapsed) {
      onToggleCollapse();
      setOpenParentIds((prev) => ({ ...prev, [id]: true }));
      return;
    }
    setOpenParentIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderNavList = (compact: boolean, closeMobileOnClick: boolean) => (
    <div className="space-y-1.5">
      {navItems.map((item) => {
        const Icon = item.icon;

        if (item.children && item.children.length > 0) {
          const isChildActive =
            location.pathname.startsWith(item.to) ||
            item.children.some((c) => location.pathname.startsWith(c.to));
          const isOpen = !compact && Boolean(openParentIds[item.id]);

          return (
            <div key={item.id} className="space-y-1">
              <button
                type="button"
                aria-expanded={isOpen}
                title={compact ? item.label : undefined}
                onClick={() => toggleParent(item.id, compact)}
                className={`w-full min-h-[46px] rounded-xl text-sm font-semibold flex items-center transition-colors cursor-pointer ${
                  compact
                    ? 'justify-center px-2'
                    : 'justify-between gap-2 px-3.5 text-left'
                } ${
                  isChildActive
                    ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
                    : 'text-[#435B4D] hover:bg-[#EAF3E7] hover:text-[#1C342C]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isChildActive ? 'text-[#1C342C]' : 'text-[#506F57]'
                    }`}
                  />
                  {!compact && <span className="truncate">{item.label}</span>}
                </span>

                {!compact && (
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#506F57] transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                )}
              </button>

              {isOpen && (
                <div className="ml-5 pl-3 border-l border-[#DFE5DC] space-y-1">
                  {item.children.map((sub) => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.id}
                        to={sub.to}
                        onClick={
                          closeMobileOnClick ? onCloseMobile : undefined
                        }
                        className={({ isActive }) =>
                          `w-full min-h-[40px] px-3 rounded-xl text-left text-[13px] font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                              : 'text-[#435B4D] hover:bg-[#EAF3E7] hover:text-[#1C342C]'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {SubIcon && (
                              <SubIcon
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isActive ? 'text-[#A9CD9E]' : 'text-[#506F57]'
                                }`}
                              />
                            )}
                            <span className="truncate">{sub.label}</span>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        return (
          <NavLink
            key={item.id}
            to={item.to}
            title={compact ? item.label : undefined}
            onClick={closeMobileOnClick ? onCloseMobile : undefined}
            className={({ isActive }) =>
              `relative w-full min-h-[46px] rounded-xl text-sm font-semibold flex items-center transition-colors cursor-pointer ${
                compact
                  ? 'justify-center px-2'
                  : 'justify-between gap-2 px-3.5 text-left'
              } ${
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
                  {!compact && <span className="truncate">{item.label}</span>}
                </span>

                {item.badge !== undefined &&
                  (compact ? (
                    <span
                      className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-[#FCFBF8] text-[9px] font-extrabold tabular-nums flex items-center justify-center"
                      aria-label={`${item.badge} notifikasi`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums shrink-0 ${
                        isActive
                          ? 'bg-[#506F57] text-[#FCFBF8]'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ))}
              </>
            )}
          </NavLink>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar (lg+) */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 border-r border-[#DFE5DC] bg-[#FCFBF8] overflow-y-auto transition-[width] duration-150 ease-out p-3 ${
          isCollapsed ? 'lg:w-[76px]' : 'lg:w-[260px]'
        }`}
      >
        <div
          className={`flex items-center mb-2.5 ${
            isCollapsed ? 'justify-center' : 'justify-between px-1.5'
          }`}
        >
          {!isCollapsed && (
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C] truncate">
              Pengelolaan &amp; Laporan
            </p>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
            aria-label={isCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
            className="w-8 h-8 rounded-lg border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#435B4D] hover:text-[#1C342C] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav aria-label="Menu Pengelolaan & Laporan" className="flex-1">
          {renderNavList(isCollapsed, false)}
        </nav>
      </aside>

      {/* Mobile Collapsible Drawer Sidebar (< lg) */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            onClick={onCloseMobile}
            className="lg:hidden fixed inset-0 z-50 bg-[#1C342C]/45 flex"
            role="dialog"
            aria-modal="true"
            aria-label="Navigasi Pengelolaan & Laporan"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-[276px] max-w-[85vw] h-full bg-[#FCFBF8] border-r border-[#DFE5DC] shadow-[0_24px_48px_-12px_rgba(28,52,44,0.35)] flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3.5 border-b border-[#DFE5DC] flex items-center justify-between gap-2 shrink-0">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#1C342C]">
                  Pengelolaan &amp; Laporan
                </p>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Tutup menu navigasi"
                  className="w-9 h-9 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#435B4D] hover:text-[#1C342C] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <nav
                aria-label="Menu Mobile Pengelolaan & Laporan"
                className="flex-1 overflow-y-auto p-3"
              >
                {renderNavList(false, true)}
              </nav>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
