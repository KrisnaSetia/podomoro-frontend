import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId, BranchInfo } from '@/src/types/auth';
import { formatRupiah } from '@/src/utils/posHelpers';

export interface BranchComparisonRow {
  branch: BranchInfo;
  trxCount: number;
  omzet: number;
  profit: number;
  custom: number;
}

export interface BranchTimeSeriesPoint {
  key: string;
  label: string;
  fullLabel: string;
  [branchId: string]: string | number;
}

interface BranchComparisonCardProps {
  rows: BranchComparisonRow[];
  seriesData: BranchTimeSeriesPoint[];
  visibleBranchIds: BranchId[];
  metric: 'omzet' | 'profit';
  onMetricChange: (metric: 'omzet' | 'profit') => void;
  granularity: 'hour' | 'day' | 'month';
}

const BRANCH_COLOR_PALETTE = [
  '#3848dc',
  '#12c63c',
  '#de15c3',
  '#e07a1f',
  '#0d9488',
  '#7c3aed',
];

const GRANULARITY_LABEL: Record<'hour' | 'day' | 'month', string> = {
  hour: 'per jam',
  day: 'harian',
  month: 'bulanan',
};

function formatCompactRupiah(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toLocaleString('id-ID', {
      maximumFractionDigits: 1,
    })}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString('id-ID', {
      maximumFractionDigits: 1,
    })}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000).toLocaleString('id-ID')}rb`;
  }
  return `${sign}${abs}`;
}

interface CustomTooltipPayloadItem {
  dataKey?: string;
  value?: number;
  payload?: BranchTimeSeriesPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  visibleBranchIds: BranchId[];
  metricLabel: string;
  getBranchInfo: (branchId: BranchId) => BranchInfo;
  getColor: (branchId: BranchId) => string;
}

function ChartTooltip({
  active,
  payload,
  visibleBranchIds,
  metricLabel,
  getBranchInfo,
  getColor,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-[#FCFBF8] border border-[#DFE5DC] rounded-xl px-3.5 py-2.5 shadow-[0_12px_28px_-10px_rgba(28,52,44,0.22)] min-w-[200px]">
      <p className="text-xs font-bold text-[#1C342C] mb-1.5 border-b border-[#EFEFE8] pb-1">
        {point.fullLabel} · {metricLabel}
      </p>
      <div className="space-y-1">
        {visibleBranchIds.map((branchId) => {
          const val = Number(point[branchId] ?? 0);
          const branchInfo = getBranchInfo(branchId);
          return (
            <div
              key={branchId}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <span className="inline-flex items-center gap-1.5 text-[#435B4D] font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getColor(branchId) }}
                />
                {branchInfo.shortCode} ·{' '}
                {branchInfo.name.replace(/^Cabang \d+ - /, '')}
              </span>
              <span className="font-bold text-[#1C342C] tabular-nums">
                {formatRupiah(val)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BranchComparisonCard({
  rows,
  seriesData,
  visibleBranchIds,
  metric,
  onMetricChange,
  granularity,
}: BranchComparisonCardProps) {
  const { activeBranches, getBranchInfo } = useSettings();

  const colorMap = useMemo(() => {
    const map: Record<string, string> = {};
    activeBranches.forEach((b, idx) => {
      map[b.id] = BRANCH_COLOR_PALETTE[idx % BRANCH_COLOR_PALETTE.length];
    });
    return map;
  }, [activeBranches]);

  const getColor = (branchId: BranchId) => colorMap[branchId] ?? '#506F57';

  const isSingleBranch = visibleBranchIds.length === 1 && rows.length === 1;
  const metricLabel = metric === 'omzet' ? 'Omzet' : 'Laba Bersih';
  const titleText = isSingleBranch
    ? `Tren Performa ${rows[0].branch.name}`
    : `Perbandingan Performa ${rows.length} Cabang`;

  const summaryGridClass =
    rows.length <= 1
      ? 'grid-cols-1'
      : rows.length === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-3';

  return (
    <section className="xl:col-span-8 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-[#1C342C] inline-flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#506F57]" />
            <span>{titleText}</span>
          </h2>
          <p className="text-xs text-[#6F866C] mt-0.5">
            Tren {metricLabel.toLowerCase()} {GRANULARITY_LABEL[granularity]}{' '}
            {isSingleBranch ? 'cabang terpilih' : 'antar cabang'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-[#526B65]">
            {visibleBranchIds.map((branchId) => (
              <span key={branchId} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: getColor(branchId) }}
                />
                {getBranchInfo(branchId).shortCode}
              </span>
            ))}
          </div>

          <div className="inline-flex p-0.5 rounded-lg bg-[#EFEFE8] border border-[#DFE5DC]">
            <button
              type="button"
              onClick={() => onMetricChange('omzet')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                metric === 'omzet'
                  ? 'bg-[#1C342C] text-[#FCFBF8]'
                  : 'text-[#435B4D] hover:text-[#1C342C]'
              }`}
            >
              Omzet
            </button>
            <button
              type="button"
              onClick={() => onMetricChange('profit')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                metric === 'profit'
                  ? 'bg-[#1C342C] text-[#FCFBF8]'
                  : 'text-[#435B4D] hover:text-[#1C342C]'
              }`}
            >
              Laba Bersih
            </button>
          </div>
        </div>
      </div>

      <div className="h-[280px] w-full">
        {seriesData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-[#6F866C]">
            Belum ada data transaksi pada rentang tanggal ini.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={seriesData}
              margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                {visibleBranchIds.map((branchId) => (
                  <linearGradient
                    key={branchId}
                    id={`grad-${branchId}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={getColor(branchId)}
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="95%"
                      stopColor={getColor(branchId)}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E8ECE5"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#6F866C' }}
                axisLine={{ stroke: '#DFE5DC' }}
                tickLine={false}
                minTickGap={16}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#6F866C' }}
                axisLine={false}
                tickLine={false}
                width={58}
                tickFormatter={formatCompactRupiah}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    visibleBranchIds={visibleBranchIds}
                    metricLabel={metricLabel}
                    getBranchInfo={getBranchInfo}
                    getColor={getColor}
                  />
                }
              />
              {visibleBranchIds.map((branchId) => (
                <Area
                  key={branchId}
                  type="monotone"
                  dataKey={branchId}
                  name={getBranchInfo(branchId).name}
                  stroke={getColor(branchId)}
                  strokeWidth={2.25}
                  fill={`url(#grad-${branchId})`}
                  activeDot={{
                    r: 5,
                    strokeWidth: 2,
                    stroke: '#FCFBF8',
                  }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className={`mt-4 grid gap-2.5 ${summaryGridClass}`}>
        {rows.map((row) => (
          <div
            key={row.branch.id}
            className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] flex flex-col gap-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getColor(row.branch.id) }}
                />
                <span className="text-xs font-bold text-[#1C342C] truncate">
                  {row.branch.shortCode} ·{' '}
                  {row.branch.name.replace(/^Cabang \d+ - /, '')}
                </span>
              </span>
              <span className="text-[11px] font-semibold text-[#6F866C] shrink-0">
                {row.trxCount} nota
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2 pt-0.5 tabular-nums">
              <span className="text-sm font-extrabold text-[#1C342C]">
                {formatRupiah(row.omzet)}
              </span>
              <span className="text-[11px] font-semibold text-[#506F57]">
                Laba {formatRupiah(row.profit)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
