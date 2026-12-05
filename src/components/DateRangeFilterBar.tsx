import { Calendar } from 'lucide-react';
import {
  getMonthStartIsoDate,
  getTodayIsoDate,
  shiftIsoDate,
} from '@/src/utils/posHelpers';

export type DatePresetId = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

interface DateRangeFilterBarProps {
  preset: DatePresetId;
  startDate: string;
  endDate: string;
  onChange: (next: {
    preset: DatePresetId;
    startDate: string;
    endDate: string;
  }) => void;
  compact?: boolean;
}

export function DateRangeFilterBar({
  preset,
  startDate,
  endDate,
  onChange,
  compact = false,
}: DateRangeFilterBarProps) {
  const applyPreset = (id: Exclude<DatePresetId, 'custom'>) => {
    const today = getTodayIsoDate();
    if (id === 'today') {
      onChange({ preset: 'today', startDate: today, endDate: today });
      return;
    }
    if (id === 'yesterday') {
      const yst = shiftIsoDate(-1);
      onChange({ preset: 'yesterday', startDate: yst, endDate: yst });
      return;
    }
    if (id === 'week') {
      onChange({ preset: 'week', startDate: shiftIsoDate(-6), endDate: today });
      return;
    }
    onChange({
      preset: 'month',
      startDate: getMonthStartIsoDate(),
      endDate: today,
    });
  };

  const presets: { id: Exclude<DatePresetId, 'custom'>; label: string }[] = [
    { id: 'today', label: 'Hari Ini' },
    { id: 'yesterday', label: 'Kemarin' },
    { id: 'week', label: 'Minggu Ini' },
    { id: 'month', label: 'Bulan Ini' },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Quick Presets ala Moka */}
      <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC]">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className={`${
              compact ? 'min-h-[36px] px-2.5 text-[11px]' : 'min-h-[38px] px-3 text-xs'
            } rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
              preset === p.id
                ? 'bg-[#506F57] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Calendar Date Range Picker */}
      <div className="inline-flex max-w-full items-center gap-1 px-1.5 py-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] min-[360px]:gap-1.5 min-[360px]:px-2.5">
        <Calendar className="hidden w-4 h-4 text-[#506F57] shrink-0 min-[360px]:block" aria-hidden="true" />
        <input
          type="date"
          aria-label="Tanggal mulai"
          value={startDate}
          onChange={(e) => {
            const nextStart = e.target.value;
            onChange({
              preset: 'custom',
              startDate: nextStart,
              endDate: endDate && nextStart > endDate ? nextStart : endDate,
            });
          }}
          className="min-w-0 min-h-[34px] px-1.5 rounded-lg bg-transparent text-xs font-semibold text-[#1C342C] tabular-nums focus:outline-none focus:bg-[#F6F5F0] cursor-pointer"
        />
        <span className="text-xs font-semibold text-[#6F866C]">–</span>
        <input
          type="date"
          aria-label="Tanggal selesai"
          value={endDate}
          min={startDate || undefined}
          onChange={(e) => {
            const nextEnd = e.target.value;
            onChange({
              preset: 'custom',
              startDate: startDate && nextEnd < startDate ? nextEnd : startDate,
              endDate: nextEnd,
            });
          }}
          className="min-w-0 min-h-[34px] px-1.5 rounded-lg bg-transparent text-xs font-semibold text-[#1C342C] tabular-nums focus:outline-none focus:bg-[#F6F5F0] cursor-pointer"
        />
      </div>
    </div>
  );
}
