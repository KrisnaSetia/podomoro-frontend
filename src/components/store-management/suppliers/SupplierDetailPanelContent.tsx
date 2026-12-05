import { Calendar } from 'lucide-react';
import type { Product, Supplier } from '@/src/types/pos';

interface SupplierDetailPanelContentProps {
  supplier: Supplier;
  suppliedProducts: Product[];
}

export function SupplierDetailPanelContent({
  supplier,
  suppliedProducts,
}: SupplierDetailPanelContentProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6F5F0] border border-[#DFE5DC] text-[#435B4D] font-semibold">
          <Calendar className="w-3.5 h-3.5 text-[#506F57]" />
          Kunjungan: {supplier.visitDays || 'Belum diatur'}
        </span>
      </div>

      <div>
        <p className="text-[11px] font-bold text-[#6F866C] mb-1.5">
          Barang yang Dipasok ({suppliedProducts.length})
        </p>
        {suppliedProducts.length === 0 ? (
          <p className="text-xs text-[#6F866C]">Belum ada produk tertaut.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {suppliedProducts.map((p) => (
              <span
                key={p.id}
                className="px-2.5 py-1 rounded-lg bg-[#FCFBF8] border border-[#DFE5DC] text-xs font-medium text-[#1C342C]"
              >
                {p.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {supplier.notes && (
        <p className="text-xs text-[#526B65] italic">
          Catatan: {supplier.notes}
        </p>
      )}
    </div>
  );
}
