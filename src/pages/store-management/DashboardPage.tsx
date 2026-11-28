import { useMemo, useState } from 'react';
import type { DatePresetId } from '@/src/components/DateRangeFilterBar';
import { AdminReviewSection } from '@/src/components/store-management/dashboard/AdminReviewSection';
import { BranchComparisonCard } from '@/src/components/store-management/dashboard/BranchComparisonCard';
import {
  DashboardFilterBar,
  type DashboardBranchFilter,
} from '@/src/components/store-management/dashboard/DashboardFilterBar';
import { DashboardKpiCards } from '@/src/components/store-management/dashboard/DashboardKpiCards';
import { TopProductsCard } from '@/src/components/store-management/dashboard/TopProductsCard';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import {
  formatMultiUnitStock,
  getMonthStartIsoDate,
  getTodayIsoDate,
  matchesDateRange,
} from '@/src/utils/posHelpers';

export function DashboardPage() {
  const { products, transactions, reviewFlags, resolveReviewFlag, showToast } =
    useStore();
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

  // KPI computations (strictly separating Penjualan Custom from product Laba Bersih,
  // with proportional transaction discount allocation & exact return/HPP deduction per FR-DSH-02)
  const kpi = useMemo(() => {
    let totalOmzet = 0;
    let regularOmzet = 0;
    let customSalesTotal = 0;
    let netProductProfit = 0;

    for (const trx of activeTransactions) {
      totalOmzet += trx.total;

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

      regularOmzet += Math.max(0, trxRegularRev - regularDiscountShare);
      customSalesTotal += trxCustomRev;
      netProductProfit += Math.max(
        0,
        trxRegularRev - regularDiscountShare - trxRegularCost
      );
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

  // 3-Branch Comparison (uses exact same proportional regular-discount profit formula)
  const branchComparison = useMemo(() => {
    const periodTrx = transactions.filter(
      (t) =>
        t.status !== 'void' &&
        matchesDateRange(t, dateRange.startDate, dateRange.endDate)
    );

    const rows = BRANCHES.map((branch) => {
      const bTrx = periodTrx.filter((t) => t.branchId === branch.id);
      let omzet = 0;
      let profit = 0;
      let custom = 0;

      for (const trx of bTrx) {
        omzet += trx.total;
        let trxRegularRev = 0;
        let trxRegularCost = 0;
        let trxCustomRev = 0;

        for (const item of trx.items) {
          if (item.returnedQty) continue;
          const rev = Math.round(item.qty * item.unitPrice);
          if (item.isCustom) {
            trxCustomRev += rev;
          } else {
            trxRegularRev += rev;
            trxRegularCost += Math.round(item.qty * item.internalUnitCost);
          }
        }

        const trxActiveSubtotal = trxRegularRev + trxCustomRev;
        const regularDiscountShare =
          trxActiveSubtotal > 0
            ? Math.round((trxRegularRev / trxActiveSubtotal) * trx.discountAmount)
            : 0;

        custom += trxCustomRev;
        profit += Math.max(
          0,
          trxRegularRev - regularDiscountShare - trxRegularCost
        );
      }

      return {
        branch,
        trxCount: bTrx.length,
        omzet,
        profit,
        custom,
      };
    });

    const maxOmzet = Math.max(...rows.map((r) => r.omzet), 1);
    return { rows, maxOmzet };
  }, [transactions, dateRange]);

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

  // Daftar Tinjauan Admin
  const reviewItems = useMemo(() => {
    const negoTrx = filteredTransactions.filter(
      (t) => t.status !== 'void' && t.items.some((i) => i.isNegotiated)
    );
    const returnVoidTrx = filteredTransactions.filter(
      (t) => t.status === 'void' || t.status === 'retur_sebagian'
    );
    const tempoTrx = filteredTransactions.filter((t) => t.remainingDebt > 0);

    const lowStocks: { productName: string; branchId: BranchId; stockText: string }[] = [];
    for (const prod of products) {
      for (const branch of BRANCHES) {
        if (branchFilter !== 'ALL' && branch.id !== branchFilter) continue;
        if ((prod.stockByBranch[branch.id] ?? 0) <= prod.minStockBase) {
          lowStocks.push({
            productName: prod.name,
            branchId: branch.id,
            stockText: formatMultiUnitStock(prod, branch.id),
          });
        }
      }
    }

    const offlineFlags = reviewFlags.filter(
      (f) => branchFilter === 'ALL' || f.branchId === branchFilter
    );

    return { negoTrx, returnVoidTrx, tempoTrx, lowStocks, offlineFlags };
  }, [filteredTransactions, products, branchFilter, reviewFlags]);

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
          rows={branchComparison.rows}
          maxOmzet={branchComparison.maxOmzet}
        />

        <TopProductsCard
          topProducts={topProducts}
          topMetric={topMetric}
          onChangeTopMetric={setTopMetric}
        />
      </div>

      <AdminReviewSection
        negoTrx={reviewItems.negoTrx}
        returnVoidTrx={reviewItems.returnVoidTrx}
        tempoTrx={reviewItems.tempoTrx}
        lowStocks={reviewItems.lowStocks}
        offlineFlags={reviewItems.offlineFlags}
        onToggleFlagResolved={(flag) => {
          resolveReviewFlag(flag.id);
          showToast(
            'success',
            flag.resolved
              ? 'Peringatan dikembalikan ke daftar belum ditinjau.'
              : 'Peringatan operasional ditandai sudah ditinjau.',
            flag.resolved ? 'Dikembalikan ke Daftar' : 'Sudah Ditinjau'
          );
        }}
      />
    </div>
  );
}
