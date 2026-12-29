import { useSettings } from '@/src/context/SettingsContext';

const action =
  'rounded-full bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors';

export function OperationalSettings() {
  const { reviewFlags, resolveReviewFlag, getBranchInfo } = useSettings();
  const flags = reviewFlags.filter((f) => !f.resolved);

  if (flags.length === 0) return null;

  return (
    <section className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-5">
      <h2 className="font-bold text-[#1C342C]">
        Perlu ditinjau ({flags.length})
      </h2>
      {flags.map((flag) => (
        <div
          key={flag.id}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE5DC] py-3 text-sm last:border-0"
        >
          <div className="min-w-0 break-words">
            <strong className="text-[#1C342C]">{flag.title}</strong>
            <p className="text-[#526B65]">
              {getBranchInfo(flag.branchId).name} · {flag.detail}
            </p>
          </div>
          <button
            type="button"
            className={action}
            onClick={() => void resolveReviewFlag(flag.id)}
          >
            Tandai selesai
          </button>
        </div>
      ))}
    </section>
  );
}
