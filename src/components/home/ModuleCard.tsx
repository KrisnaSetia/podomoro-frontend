import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';

interface ModuleCardProps {
  title: string;
  description: string;
  buttonLabel: string;
  icon: ReactNode;
  accent: 'sage' | 'forest';
  disabled?: boolean;
  disabledLabel?: string;
  statusBadge?: string;
  statusTone?: 'neutral' | 'warning';
  onSelect: () => void;
}

export function ModuleCard({
  title,
  description,
  buttonLabel,
  icon,
  accent,
  disabled = false,
  disabledLabel = 'Butuh koneksi internet',
  statusBadge,
  statusTone = 'neutral',
  onSelect,
}: ModuleCardProps) {
  const isSage = accent === 'sage';

  return (
    <article
      className={`group w-[320px] h-[320px] rounded-2xl border p-7 flex flex-col justify-between transition-all duration-200 ease-out ${
        disabled
          ? 'bg-[#ECEEE9] border-[#D6DDD7] shadow-none'
          : isSage
            ? 'bg-[#FCFBF8] border-[#DFE5DC] shadow-[0_12px_32px_-12px_rgba(28,52,44,0.12),0_4px_10px_-4px_rgba(28,52,44,0.05)] hover:-translate-y-1.5 hover:shadow-[0_24px_48px_-14px_rgba(28,52,44,0.20),0_8px_18px_-6px_rgba(80,111,87,0.12)] hover:border-[#84AF78]'
            : 'bg-[#FCFBF8] border-[#DFE5DC] shadow-[0_12px_32px_-12px_rgba(28,52,44,0.12),0_4px_10px_-4px_rgba(28,52,44,0.05)] hover:-translate-y-1.5 hover:shadow-[0_24px_48px_-14px_rgba(28,52,44,0.22),0_8px_18px_-6px_rgba(28,52,44,0.12)] hover:border-[#6F866C]'
      }`}
    >
      <div>
        <div
          className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-6 transition-colors duration-200 ${
            disabled
              ? 'bg-[#E0E5E2] border-[#CFD7D2] text-[#6F866C]'
              : isSage
                ? 'bg-[#EAF3E7] border-[#A9CD9E]/70 text-[#506F57] group-hover:bg-[#506F57] group-hover:text-[#FCFBF8] group-hover:border-[#506F57] shadow-[0_4px_12px_-4px_rgba(80,111,87,0.22)]'
                : 'bg-[#E5EDF0]/70 border-[#84A3A6]/45 text-[#1C342C] group-hover:bg-[#1C342C] group-hover:text-[#FCFBF8] group-hover:border-[#1C342C] shadow-[0_4px_12px_-4px_rgba(28,52,44,0.18)]'
          }`}
        >
          {disabled ? <Lock className="w-7 h-7" aria-hidden="true" /> : icon}
        </div>
        <h2
          className={`text-xl font-bold tracking-tight ${
            disabled ? 'text-[#526B65]' : 'text-[#1C342C]'
          }`}
        >
          {title}
        </h2>
        <p
          className={`mt-2 text-sm leading-relaxed ${
            disabled ? 'text-[#6F866C]' : 'text-[#526B65]'
          }`}
        >
          {description}
        </p>
        {statusBadge && (
          <span
            className={`mt-2.5 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              statusTone === 'warning'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C]'
            }`}
          >
            {statusBadge}
          </span>
        )}
      </div>

      {disabled ? (
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="w-full min-h-[48px] px-4 rounded-xl bg-[#DCE2DE] text-[#526B65] font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-not-allowed"
        >
          <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{disabledLabel}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          className={`w-full min-h-[48px] px-5 rounded-xl text-[#FCFBF8] font-semibold text-base transition-colors flex items-center justify-center whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FCFBF8] ${
            isSage
              ? 'bg-[#506F57] hover:bg-[#435B4D] active:bg-[#1C342C] shadow-[0_8px_18px_-6px_rgba(28,52,44,0.34)] focus-visible:ring-[#506F57]'
              : 'bg-[#1C342C] hover:bg-[#27443A] active:bg-[#142720] shadow-[0_8px_18px_-6px_rgba(28,52,44,0.38)] focus-visible:ring-[#1C342C]'
          }`}
        >
          {buttonLabel}
        </button>
      )}
    </article>
  );
}
