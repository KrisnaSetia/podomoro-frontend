import { fetchAnalytics, type AnalyticsSummary } from '@/src/services/analyticsService';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { OperationalSettings } from '@/src/components/store-management/dashboard/OperationalSettings';
import { useEffect, useMemo, useState } from 'react';
import type { DatePresetId } from '@/src/components/DateRangeFilterBar';
import {
  BranchComparisonCard,
  type BranchComparisonRow,
  type BranchTimeSeriesPoint,
} from '@/src/components/store-management/dashboard/BranchComparisonCard';
import {
  DashboardFilterBar,
  type DashboardBranchFilter,
} from '@/src/components/store-management/dashboard/DashboardFilterBar';
import { DashboardKpiCards } from '@/src/components/store-management/dashboard/DashboardKpiCards';
import { DashboardSkeleton } from '@/src/components/store-management/dashboard/DashboardSkeleton';
import { TopProductsCard } from '@/src/components/store-management/dashboard/TopProductsCard';
import { useCatalog } from '@/src/context/CatalogContext';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId } from '@/src/types/auth';
import {
  formatStockBaseWithUnits,
  getMonthStartIsoDate,
  getTodayIsoDate,
} from '@/src/utils/posHelpers';

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function parseLocalIsoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatShortDateLabel(iso: string): string {
  const d = parseLocalIsoDate(iso);
  if (!d) return iso;
  return `${String(d.getDate()).padStart(2, '0')} ${SHORT_MONTHS_ID[d.getMonth()]}`;
}

function formatFullDateLabel(iso: string): string {
  const d = parseLocalIsoDate(iso);
  if (!d) return iso;
  return `${String(d.getDate()).padStart(2, '0')} ${SHORT_MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function DashboardPage() {
  const { products } = useCatalog();
  const { activeBranches } = useSettings();
  const [branchFilter, setBranchFilter] = useState<DashboardBranchFilter>('ALL');
  const [dateRange, setDateRange] = useState<{
    preset: DatePresetId;
    startDate: string;
    endDate: string;
  }>(() => ({
    preset: 'month',
    startDate: getMonthStartIsoDate(),
    endDate: getTodayIsoDate(),
  }));
  const [branchChartMetric, setBranchChartMetric] = useState<'omzet' | 'profit'>('omzet');
  const [topMetric, setTopMetric] = useState<'qty' | 'omzet'>('omzet');

  const effectiveBranchFilter: DashboardBranchFilter = useMemo(() => {
    if (branchFilter === 'ALL') return 'ALL';
    return activeBranches.some((b) => b.id === branchFilter) ? branchFilter : 'ALL';
  }, [branchFilter, activeBranches]);

  const { showToast } = useUiFeedback();
  const [report, setReport] = useState<AnalyticsSummary | null>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setReport(null);
    void fetchAnalytics(
      dateRange.startDate,
      dateRange.endDate,
      effectiveBranchFilter,
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) setReport(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setFailed(true);
          showToast('error', e.message);
        }
      });
    return () => controller.abort();
  }, [
    dateRange.startDate,
    dateRange.endDate,
    effectiveBranchFilter,
    retry,
    showToast,
  ]);
  const kpi = report?.kpi;
  const branchAnalytics = useMemo(() => {
    const visibleBranchIds: BranchId[] =
      effectiveBranchFilter === 'ALL' ? activeBranches.map((b) => b.id) : [effectiveBranchFilter];

    const createEmptyPoint = (
      key: string,
      label: string,
      fullLabel: string
    ): BranchTimeSeriesPoint => {
      const point: BranchTimeSeriesPoint = { key, label, fullLabel };
      for (const b of activeBranches) {
        point[b.id] = 0;
      }
      return point;
    };

    const startObj = parseLocalIsoDate(dateRange.startDate);
    const endObj = parseLocalIsoDate(dateRange.endDate);

    let granularity: 'hour' | 'day' | 'month' = 'day';
    const seriesData: BranchTimeSeriesPoint[] = [];

    if (dateRange.startDate && dateRange.endDate && dateRange.startDate === dateRange.endDate) {
      granularity = 'hour';
      const hoursInData = report?.series.map((t) => new Date(t.at).getHours()) ?? [];
      const minHour = Math.min(8, ...hoursInData);
      const maxHour = Math.max(21, ...hoursInData);
      const dayLabel = formatFullDateLabel(dateRange.startDate);

      for (let h = minHour; h <= maxHour; h++) {
        const hh = String(h).padStart(2, '0');
        seriesData.push(createEmptyPoint(hh, `${hh}:00`, `${dayLabel} · ${hh}:00`));
      }
    } else if (startObj && endObj && startObj <= endObj) {
      const diffDays = Math.floor((endObj.getTime() - startObj.getTime()) / 86_400_000) + 1;

      if (diffDays <= 31) {
        granularity = 'day';
        const cursor = new Date(startObj.getTime());
        while (cursor <= endObj) {
          const iso = toIsoDate(cursor);
          seriesData.push(
            createEmptyPoint(iso, formatShortDateLabel(iso), formatFullDateLabel(iso))
          );
          cursor.setDate(cursor.getDate() + 1);
        }
      } else {
        granularity = 'month';
        let year = startObj.getFullYear();
        let month = startObj.getMonth();
        const endYear = endObj.getFullYear();
        const endMonth = endObj.getMonth();

        while (year < endYear || (year === endYear && month <= endMonth)) {
          const mm = String(month + 1).padStart(2, '0');
          const key = `${year}-${mm}`;
          const shortYear = String(year).slice(-2);
          seriesData.push(
            createEmptyPoint(
              key,
              `${SHORT_MONTHS_ID[month]} ${shortYear}`,
              `${SHORT_MONTHS_ID[month]} ${year}`
            )
          );
          month += 1;
          if (month > 11) {
            month = 0;
            year += 1;
          }
        }
      }
    } else {
      granularity = 'day';
      const uniqueDates = Array.from(
        new Set(report?.series.map((t) => toIsoDate(new Date(t.at))))
      ).sort();
      for (const iso of uniqueDates) {
        seriesData.push(createEmptyPoint(iso, formatShortDateLabel(iso), formatFullDateLabel(iso)));
      }
    }

    const bucketMap = new Map<string, BranchTimeSeriesPoint>();
    for (const point of seriesData) {
      bucketMap.set(point.key, point);
    }

    const summaryMap = new Map<BranchId, BranchComparisonRow>();
    for (const branch of activeBranches) {
      if (!visibleBranchIds.includes(branch.id)) continue;
      summaryMap.set(branch.id, {
        branch,
        trxCount: 0,
        omzet: 0,
        profit: 0,
        custom: 0,
      });
    }

    for (const row of report?.branchComparison ?? []) {
      const target = summaryMap.get(row.branchId);
      if (target)
        Object.assign(target, {
          trxCount: row.transactionCount,
          omzet: row.totalRevenue,
          profit: row.netProfit,
          custom: row.customRevenue,
        });
    }
    for (const sale of report?.series ?? []) {
      const date = new Date(sale.at);
      const bucketKey =
        granularity === 'hour'
          ? String(date.getHours()).padStart(2, '0')
          : toIsoDate(date).slice(0, granularity === 'day' ? 10 : 7);
      const bucket = bucketMap.get(bucketKey);
      if (bucket)
        bucket[sale.branchId] =
          Number(bucket[sale.branchId] ?? 0) +
          (branchChartMetric === 'omzet' ? sale.revenue : sale.profit);
    }
    return {
      visibleBranchIds,
      granularity,
      seriesData,
      rows: Array.from(summaryMap.values()),
    };
  }, [report, activeBranches, effectiveBranchFilter, dateRange, branchChartMetric]);

  const topProducts = useMemo(() => {
    const source =
      topMetric === 'qty'
        ? (report?.topProductsByQty ?? report?.topProducts ?? [])
        : (report?.topProductsByRevenue ?? report?.topProducts ?? []);
    return source.slice(0, 5).map((row) => {
      const product = products.find((p) => p.id === row.productId);
      const scale = product?.isBulk ? 1000 : product?.units[0]?.conversion || 1;
      const qtyScaled = row.qtyBase / scale;
      const qtyLabel = product?.isBulk ? 'kg' : (product?.units[0]?.shortLabel ?? 'pcs');
      const qtyDisplay = product?.isBulk
        ? row.qtyBase > 0
          ? formatStockBaseWithUnits(row.qtyBase, product)
          : '0 gram'
        : `${Number(qtyScaled.toFixed(2)).toLocaleString('id-ID')} ${qtyLabel}`;
      return {
        name: product?.name ?? row.itemName,
        category: product?.category ?? '-',
        qtyBase: qtyScaled,
        qtyLabel,
        qtyDisplay,
        omzet: row.totalRevenue,
      };
    });
  }, [report, topMetric, products]);

  return (
    <div className="space-y-6">
      <DashboardFilterBar
        branchFilter={effectiveBranchFilter}
        dateRange={dateRange}
        onBranchFilterChange={setBranchFilter}
        onDateRangeChange={setDateRange}
      />

      {kpi ? (
        <>
          <DashboardKpiCards
            totalOmzet={kpi.totalRevenue}
            regularOmzet={kpi.regularRevenue}
            customSalesTotal={kpi.customRevenue}
            netProductProfit={kpi.netProfit}
            trxCount={kpi.totalTransactions}
            avgBasket={
              kpi.totalTransactions ? Math.round(kpi.totalRevenue / kpi.totalTransactions) : 0
            }
          />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <BranchComparisonCard
              rows={branchAnalytics.rows}
              seriesData={branchAnalytics.seriesData}
              visibleBranchIds={branchAnalytics.visibleBranchIds}
              metric={branchChartMetric}
              onMetricChange={setBranchChartMetric}
              granularity={branchAnalytics.granularity}
            />

            <TopProductsCard
              topProducts={topProducts}
              topMetric={topMetric}
              onChangeTopMetric={setTopMetric}
            />
          </div>
        </>
      ) : failed ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-6 text-center space-y-3"
        >
          <p className="text-sm font-semibold text-[#1C342C]">
            Gagal memuat laporan penjualan.
          </p>
          <button
            type="button"
            onClick={() => setRetry((n) => n + 1)}
            className="min-h-[40px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-xs font-bold text-[#FCFBF8] cursor-pointer transition-colors"
          >
            Muat ulang laporan
          </button>
        </div>
      ) : (
        <DashboardSkeleton />
      )}
      <OperationalSettings />
    </div>
  );
}
