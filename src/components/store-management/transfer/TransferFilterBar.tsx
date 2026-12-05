export type TransferFilter = 'ALL' | 'IN_TRANSIT' | 'RECEIVED' | 'SHORTAGE';

export interface TransferFilterTab {
  id: TransferFilter;
  label: string;
  count: number;
  tone?: 'danger';
}

interface TransferFilterBarProps {
  tabs: TransferFilterTab[];
  statusFilter: TransferFilter;
  onSelectFilter: (filter: TransferFilter) => void;
}

export function TransferFilterBar({
  tabs,
  statusFilter,
  onSelectFilter,
}: TransferFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {tabs.map((tab) => {
        const isActive = statusFilter === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectFilter(tab.id)}
            className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              isActive
                ? tab.tone === 'danger'
                  ? 'bg-red-700 border-red-700 text-[#FCFBF8] shadow-sm'
                  : 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8] shadow-sm'
                : tab.tone === 'danger' && tab.count > 0
                ? 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
                : 'bg-[#FCFBF8] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums ${
                isActive
                  ? 'bg-[#FCFBF8]/20 text-[#FCFBF8]'
                  : tab.tone === 'danger' && tab.count > 0
                  ? 'bg-red-600 text-[#FCFBF8]'
                  : 'bg-[#EFEFE8] text-[#1C342C]'
              }`}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
