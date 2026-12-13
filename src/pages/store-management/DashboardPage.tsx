import { useMemo, useState } from 'react';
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
import { TopProductsCard } from '@/src/components/store-management/dashboard/TopProductsCard';
import { useCatalog } from '@/src/context/CatalogContext';
import { useSales } from '@/src/context/SalesContext';
import { BRANCHES } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type { Transaction } from '@/src/types/pos';
import {
  getMonthStartIsoDate,
  getTodayIsoDate,
  matchesDateRange,
  parseTransactionDateIso,
} from '@/src/utils/posHelpers';

const SHORT_MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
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

function extractTransactionHour(createdAt: string): number {
  const match = createdAt.match(/,\s*(\d{1,2}):\d{2}/);
  if (!match) return 12;
  const hour = Number(match[1]);
  return Number.isFinite(hour) && hour >= 0 && hour <= 23 ? hour : 12;
}

// Strictly separates Penjualan Custom from product Laba Bersih,
// with proportional transaction discount allocation & exact return/HPP deduction per FR-DSH-02.
function computeTransactionBreakdown(trx: Transaction) {
  let trxRegularRev = 0;
  let trxRegularCost = 0;
  let trxCustomRev = 0;

  for (const item of trx.items) {
    if (item.returnedQty) continue;
    const lineRevenue = Math.round(item.qty * item.unitPrice);
    if (item.isCustom) {
      trxCustomRev += lineRevenue;
    } else {
      trxRegularRev += lineRevenue;
      trxRegularCost += Math.round(item.qty * item.internalUnitCost);
    }
  }

  const trxActiveSubtotal = trxRegularRev + trxCustomRev;
  const regularDiscountShare =
    trxActiveSubtotal > 0
      ? Math.round((trxRegularRev / trxActiveSubtotal) * trx.discountAmount)
      : 0;

  return {
    regularOmzet: Math.max(0, trxRegularRev - regularDiscountShare),
    customSalesTotal: trxCustomRev,
    netProductProfit: Math.max(
      0,
      trxRegularRev - regularDiscountShare - trxRegularCost
    ),
  };
}

export function DashboardPage() {
  const { products } = useCatalog();
  const { transactions } = useSales();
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
  const [branchChartMetric, setBranchChartMetric] = useState<'omzet' | 'profit'>(
    'omzet'
  );
  const [topMetric, setTopMetric] = useState<'qty' | 'omzet'>('omzet');

  const filteredTransactions = useMemo(() => {
    return transactions.filter((trx) => {
      const branchOk = branchFilter === 'ALL' || trx.branchId === branchFilter;
      const dateOk = matchesDateRange(
        trx,
        dateRange.startDate,
        dateRange.endDate
      );
      return branchOk && dateOk;
    });
  }, [transactions, branchFilter, dateRange]);

  const activeTransactions = useMemo(
    () => filteredTransactions.filter((t) => t.status !== 'void'),
    [filteredTransactions]
  );

  const kpi = useMemo(() => {
    let totalOmzet = 0;
    let regularOmzet = 0;
    let customSalesTotal = 0;
    let netProductProfit = 0;

    for (const trx of activeTransactions) {
      totalOmzet += trx.total;
      const breakdown = computeTransactionBreakdown(trx);
      regularOmzet += breakdown.regularOmzet;
      customSalesTotal += breakdown.customSalesTotal;
      netProductProfit += breakdown.netProductProfit;
    }

    const trxCount = activeTransactions.length;
    const avgBasket = trxCount > 0 ? Math.round(totalOmzet / trxCount) : 0;

    return {
      totalOmzet,
      regularOmzet,
      customSalesTotal,
      netProductProfit,
      trxCount,
      avgBasket,
    };
  }, [activeTransactions]);

  const branchAnalytics = useMemo(() => {
    const visibleBranchIds: BranchId[] =
      branchFilter === 'ALL' ? ['C1', 'C2', 'C3'] : [branchFilter];

    const startObj = parseLocalIsoDate(dateRange.startDate);
    const endObj = parseLocalIsoDate(dateRange.endDate);

    let granularity: 'hour' | 'day' | 'month' = 'day';
    const seriesData: BranchTimeSeriesPoint[] = [];

    if (
      dateRange.startDate &&
      dateRange.endDate &&
      dateRange.startDate === dateRange.endDate
    ) {
      granularity = 'hour';
      const hoursInData = activeTransactions.map((t) =>
        extractTransactionHour(t.createdAt)
      );
      const minHour = Math.min(8, ...hoursInData);
      const maxHour = Math.max(21, ...hoursInData);
      const dayLabel = formatFullDateLabel(dateRange.startDate);

      for (let h = minHour; h <= maxHour; h++) {
        const hh = String(h).padStart(2, '0');
        seriesData.push({
          key: hh,
          label: `${hh}:00`,
          fullLabel: `${dayLabel} · ${hh}:00`,
          C1: 0,
          C2: 0,
          C3: 0,
        });
      }
    } else if (startObj && endObj && startObj <= endObj) {
      const diffDays =
        Math.floor((endObj.getTime() - startObj.getTime()) / 86_400_000) + 1;

      if (diffDays <= 31) {
        granularity = 'day';
        const cursor = new Date(startObj.getTime());
        while (cursor <= endObj) {
          const iso = toIsoDate(cursor);
          seriesData.push({
            key: iso,
            label: formatShortDateLabel(iso),
            fullLabel: formatFullDateLabel(iso),
            C1: 0,
            C2: 0,
            C3: 0,
          });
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
          seriesData.push({
            key,
            label: `${SHORT_MONTHS_ID[month]} ${shortYear}`,
            fullLabel: `${SHORT_MONTHS_ID[month]} ${year}`,
            C1: 0,
            C2: 0,
            C3: 0,
          });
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
        new Set(activeTransactions.map((t) => parseTransactionDateIso(t)))
      ).sort();
      for (const iso of uniqueDates) {
        seriesData.push({
          key: iso,
          label: formatShortDateLabel(iso),
          fullLabel: formatFullDateLabel(iso),
          C1: 0,
          C2: 0,
          C3: 0,
        });
      }
    }

    const bucketMap = new Map<string, BranchTimeSeriesPoint>();
    for (const point of seriesData) {
      bucketMap.set(point.key, point);
    }

    const summaryMap = new Map<BranchId, BranchComparisonRow>();
    for (const branch of BRANCHES) {
      if (!visibleBranchIds.includes(branch.id)) continue;
      summaryMap.set(branch.id, {
        branch,
        trxCount: 0,
        omzet: 0,
        profit: 0,
        custom: 0,
      });
    }

    for (const trx of activeTransactions) {
      const breakdown = computeTransactionBreakdown(trx);
      const summary = summaryMap.get(trx.branchId);
      if (summary) {
        summary.trxCount += 1;
        summary.omzet += trx.total;
        summary.profit += breakdown.netProductProfit;
        summary.custom += breakdown.customSalesTotal;
      }

      let bucketKey = '';
      if (granularity === 'hour') {
        bucketKey = String(extractTransactionHour(trx.createdAt)).padStart(2, '0');
      } else if (granularity === 'day') {
        bucketKey = parseTransactionDateIso(trx);
      } else {
        bucketKey = parseTransactionDateIso(trx).slice(0, 7);
      }

      const bucket = bucketMap.get(bucketKey);
      if (bucket) {
        bucket[trx.branchId] +=
          branchChartMetric === 'omzet'
            ? trx.total
            : breakdown.netProductProfit;
      }
    }

    return {
      visibleBranchIds,
      granularity,
      seriesData,
      rows: Array.from(summaryMap.values()),
    };
  }, [activeTransactions, branchFilter, dateRange, branchChartMetric]);

  // Top 5 Best-Selling Products
  const topProducts = useMemo(() => {
    const agg = new Map<
      string,
      { name: string; category: string; qtyBase: number; qtyLabel: string; omzet: number }
    >();

    for (const trx of activeTransactions) {
      for (const item of trx.items) {
        if (item.isCustom || !item.productId || item.returnedQty) continue;
        const prod = products.find((p) => p.id === item.productId);
        const existing = agg.get(item.productId) ?? {
          name: prod?.name ?? item.name,
          category: prod?.category ?? '-',
          qtyBase: 0,
          qtyLabel: prod?.isBulk ? 'kg' : prod?.units[0]?.shortLabel ?? 'pcs',
          omzet: 0,
        };
        const unitsSold = item.isBulk
          ? item.qty
          : Math.round(item.qty * item.baseUnitsPerQty);
        existing.qtyBase += unitsSold;
        existing.omzet += Math.round(item.qty * item.unitPrice);
        agg.set(item.productId, existing);
      }
    }

    const sorted = Array.from(agg.values()).sort((a, b) =>
      topMetric === 'qty' ? b.qtyBase - a.qtyBase : b.omzet - a.omzet
    );
    return sorted.slice(0, 5);
  }, [activeTransactions, products, topMetric]);

  return (
    <div className="space-y-6">
      <DashboardFilterBar
        branchFilter={branchFilter}
        dateRange={dateRange}
        onBranchFilterChange={setBranchFilter}
        onDateRangeChange={setDateRange}
      />

      <DashboardKpiCards
        totalOmzet={kpi.totalOmzet}
        regularOmzet={kpi.regularOmzet}
        customSalesTotal={kpi.customSalesTotal}
        netProductProfit={kpi.netProductProfit}
        trxCount={kpi.trxCount}
        avgBasket={kpi.avgBasket}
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
    </div>
  );
}
