import { SkeletonBlock } from '@/src/components/LoadingState';

export function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Memuat laporan penjualan...</span>

      {/* 3 Kartu KPI */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.08)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-3.5 w-28" />
              <SkeletonBlock className="w-9 h-9 rounded-xl shrink-0" />
            </div>
            <SkeletonBlock className="h-7 w-40" />
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <SkeletonBlock className="h-3 w-32" />
              <SkeletonBlock className="h-3 w-20" />
            </div>
          </div>
        ))}
      </div>

      {/* Grafik Perbandingan Cabang (8 kol) + Top 5 Barang Terlaris (4 kol) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.08)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <SkeletonBlock className="h-5 w-48" />
              <SkeletonBlock className="h-3 w-64 max-w-full" />
            </div>
            <SkeletonBlock className="h-9 w-36 rounded-xl" />
          </div>

          <div className="h-[240px] rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] p-4 flex items-end justify-between gap-2.5">
            {[42, 68, 54, 82, 61, 90, 48, 74, 58, 86].map((pct, i) => (
              <div
                key={i}
                style={{ height: `${pct}%` }}
                aria-hidden="true"
                className="flex-1 animate-pulse rounded-t-lg bg-[#E4EAE1]"
              />
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] p-3 space-y-2"
              >
                <SkeletonBlock className="h-3 w-24" />
                <SkeletonBlock className="h-4 w-28" />
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.08)] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-2">
              <SkeletonBlock className="h-5 w-40" />
              <SkeletonBlock className="h-3 w-32" />
            </div>
            <SkeletonBlock className="h-8 w-24 rounded-lg" />
          </div>

          <div className="space-y-2.5">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <SkeletonBlock className="w-7 h-7 rounded-lg shrink-0" />
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <SkeletonBlock className="h-3.5 w-3/4" />
                    <SkeletonBlock className="h-2.5 w-1/2" />
                  </div>
                </div>
                <SkeletonBlock className="h-4 w-16 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
