import { Building2, Calendar, MessageCircle, UserRound } from 'lucide-react';
import type { Product, Supplier } from '@/src/types/pos';

interface SupplierCardProps {
  supplier: Supplier;
  suppliedProducts: Product[];
  onChatWhatsApp: (supplier: Supplier) => void;
}

export function SupplierCard({
  supplier,
  suppliedProducts,
  onChatWhatsApp,
}: SupplierCardProps) {
  return (
    <article className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#1C342C] leading-snug">
                {supplier.companyName}
              </h2>
              <p className="text-xs text-[#526B65] mt-0.5 inline-flex items-center gap-1.5">
                <UserRound className="w-3.5 h-3.5 text-[#506F57]" />
                <span className="font-semibold text-[#1C342C]">
                  {supplier.salesName}
                </span>
                <span>· {supplier.whatsapp}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6F5F0] border border-[#DFE5DC] text-[#435B4D] font-semibold">
            <Calendar className="w-3.5 h-3.5 text-[#506F57]" />
            Kunjungan: {supplier.visitDays}
          </span>
          {supplier.categories.map((cat) => (
            <span
              key={cat}
              className="px-2.5 py-1 rounded-lg bg-[#EFEFE8] text-[#435B4D] font-medium"
            >
              {cat}
            </span>
          ))}
        </div>

        <div>
          <p className="text-[11px] font-bold text-[#6F866C] mb-1.5">
            Barang yang Dipasok ({suppliedProducts.length})
          </p>
          {suppliedProducts.length === 0 ? (
            <p className="text-xs text-[#6F866C]">
              Belum ada produk tertaut.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {suppliedProducts.map((p) => (
                <span
                  key={p.id}
                  className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#DFE5DC] text-xs font-medium text-[#1C342C]"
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

      <div className="pt-3 border-t border-[#E8ECE5] flex justify-end">
        <button
          type="button"
          onClick={() => onChatWhatsApp(supplier)}
          className="min-h-[44px] px-4 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Chat WhatsApp Sales</span>
        </button>
      </div>
    </article>
  );
}
