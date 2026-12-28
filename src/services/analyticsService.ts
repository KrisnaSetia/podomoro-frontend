import { apiRequest } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';

interface SalesTotals {
  totalRevenue: number;
  netProfit: number;
  customRevenue: number;
}
export interface AnalyticsSummary {
  kpi: SalesTotals & { totalTransactions: number; regularRevenue: number };
  branchComparison: (SalesTotals & { branchId: string; transactionCount: number })[];
  topProducts: { itemName: string; productId: string; qtyBase: number; totalRevenue: number }[];
  series: { branchId: string; at: string; revenue: number; profit: number }[];
}

export function fetchAnalytics(
  start: string,
  end: string,
  branch: string,
  metric: string,
  signal: AbortSignal
) {
  return apiRequest<AnalyticsSummary>(API_ENDPOINTS.analytics.summary, {
    signal,
    query: {
      branchId: branch === 'ALL' ? undefined : branch,
      metric,
      from: start ? new Date(start + 'T00:00:00').toISOString() : undefined,
      to: end ? new Date(end + 'T23:59:59.999').toISOString() : undefined,
    },
  });
}
