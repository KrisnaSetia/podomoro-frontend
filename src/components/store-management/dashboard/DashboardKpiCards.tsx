import { Receipt, TrendingUp, Wallet } from 'lucide-react';
import { formatRupiah } from '@/src/utils/posHelpers';

interface DashboardKpiCardsProps {
  totalOmzet: number;
  regularOmzet: number;
  customSalesTotal: number;
  netProductProfit: number;
  trxCount: number;
  avgBasket: number;
}

export function DashboardKpiCards({
  totalOmzet,
  regularOmzet,
  customSalesTotal,
  netProductProfit,
  trxCount,
  avgBasket,
}: DashboardKpiCardsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <article className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.12)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#526B65]">Total Omzet</span>
          <div className="w-9 h-9 rounded-xl bg-[#EAF3E7] text-[#506F57] flex items-center justify-center">
            <Wallet className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-extrabold text-[#1C342C] tabular-nums tracking-tight">
          {formatRupiah(totalOmzet)}
        </p>
        <p className="mt-2 text-xs text-[#526B65] tabular-nums">
          Barang reguler:{' '}
          <span className="font-semibold text-[#1C342C]">
            {formatRupiah(regularOmzet)}
          </span>
        </p>
      </article>

      <article className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.12)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#526B65]">
            Laba Bersih (Produk)
          </span>
          <div className="w-9 h-9 rounded-xl bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-extrabold text-[#506F57] tabular-nums tracking-tight">
          {formatRupiah(netProductProfit)}
        </p>
        <div className="mt-2 flex items-center justify-between text-xs text-[#526B65] tabular-nums">
          <span>Penjualan Custom (terpisah):</span>
          <span className="font-bold text-[#1C342C]">
            {formatRupiah(customSalesTotal)}
          </span>
        </div>
      </article>

      <article className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.12)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#526B65]">
            Jumlah Transaksi &amp; Rata-rata
          </span>
          <div className="w-9 h-9 rounded-xl bg-[#E5EDF0] text-[#435B4D] flex items-center justify-center">
            <Receipt className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-extrabold text-[#1C342C] tabular-nums tracking-tight">
          {trxCount} Transaksi
        </p>
        <p className="mt-2 text-xs text-[#526B65] tabular-nums">
          Rata-rata belanja:{' '}
          <span className="font-bold text-[#1C342C]">
            {formatRupiah(avgBasket)}
          </span>
        </p>
      </article>
    </div>
  );
}
