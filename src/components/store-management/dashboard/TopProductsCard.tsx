import { formatRupiah } from '@/src/utils/posHelpers';

export interface TopProductItem {
  name: string;
  category: string;
  qtyBase: number;
  qtyLabel: string;
  qtyDisplay?: string;
  omzet: number;
}

interface TopProductsCardProps {
  topProducts: TopProductItem[];
  topMetric: 'qty' | 'omzet';
  onChangeTopMetric: (metric: 'qty' | 'omzet') => void;
}

export function TopProductsCard({
  topProducts,
  topMetric,
  onChangeTopMetric,
}: TopProductsCardProps) {
  return (
    <section className="xl:col-span-4 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-[#1C342C]">
            Top 5 Barang Terlaris
          </h2>
          <p className="text-xs text-[#6F866C]">
            Berdasarkan transaksi aktual
          </p>
        </div>
        <div className="inline-flex p-0.5 rounded-lg bg-[#EFEFE8] border border-[#DFE5DC]">
          <button
            type="button"
            onClick={() => onChangeTopMetric('omzet')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
              topMetric === 'omzet'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D]'
            }`}
          >
            Omzet
          </button>
          <button
            type="button"
            onClick={() => onChangeTopMetric('qty')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
              topMetric === 'qty'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D]'
            }`}
          >
            Qty
          </button>
        </div>
      </div>

      {topProducts.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-[#6F866C] py-8">
          Belum ada data penjualan pada filter ini.
        </div>
      ) : (
        <div className="space-y-2.5 flex-1">
          {topProducts.map((item, idx) => (
            <div
              key={item.name}
              className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-xs font-extrabold flex items-center justify-center shrink-0">
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1C342C] truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-[#6F866C]">
                    {item.category} ·{' '}
                    {item.qtyDisplay ??
                      `${Number(item.qtyBase.toFixed(2)).toLocaleString('id-ID')} ${item.qtyLabel}`}
                  </p>
                </div>
              </div>
              <span className="text-sm font-extrabold text-[#506F57] tabular-nums shrink-0">
                {topMetric === 'omzet'
                  ? formatRupiah(item.omzet)
                  : (item.qtyDisplay ??
                    `${Number(item.qtyBase.toFixed(2)).toLocaleString('id-ID')} ${item.qtyLabel}`)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
