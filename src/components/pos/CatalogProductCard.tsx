import { Tags } from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import type { BranchId } from '@/src/types/auth';
import type { Product } from '@/src/types/pos';
import {
  formatMultiUnitStock,
  formatRupiah,
  getPrimaryDisplayUnit,
} from '@/src/utils/posHelpers';

interface CatalogProductCardProps {
  product: Product;
  activeBranchId: BranchId;
  isOnline: boolean;
  onSelect: (product: Product) => void;
}

export function CatalogProductCard({
  product,
  activeBranchId,
  isOnline,
  onSelect,
}: CatalogProductCardProps) {
  const primaryUnit = getPrimaryDisplayUnit(product);
  const branchStock = product.stockByBranch[activeBranchId] ?? 0;
  const isOutOfStock = branchStock <= 0;
  const isDisabled = isOutOfStock && isOnline;
  const stockText = formatMultiUnitStock(product, activeBranchId);
  const variantCount = product.hasVariants
    ? new Set((product.variants ?? []).map((v) => v.variantName).filter(Boolean))
        .size
    : 0;
  const isPendingCost = product.costStatus === 'pending';

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => onSelect(product)}
      className={`text-left rounded-2xl border p-4 flex flex-col justify-between min-h-[148px] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
        isDisabled
          ? 'bg-[#ECEEE9] border-[#D6DDD7] opacity-65 cursor-not-allowed'
          : isOutOfStock && !isOnline
          ? 'bg-amber-50/45 border-amber-300 shadow-[0_6px_18px_-10px_rgba(28,52,44,0.12)] hover:-translate-y-0.5 hover:border-amber-400 cursor-pointer'
          : 'bg-[#FCFBF8] border-[#DFE5DC] shadow-[0_6px_18px_-10px_rgba(28,52,44,0.12)] hover:-translate-y-0.5 hover:border-[#84AF78] hover:shadow-[0_12px_24px_-12px_rgba(28,52,44,0.18)] cursor-pointer'
      }`}
    >
      <div className="flex items-start gap-3">
        <ProductThumbnail
          imageUrl={product.imageUrl}
          name={product.name}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-[#6F866C] mb-1">
            <span className="truncate">{product.category}</span>
            <div className="flex items-center gap-1 shrink-0">
              {variantCount > 0 && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EAF3E7] text-[#1C342C] text-[10px] font-bold">
                  <Tags className="w-2.5 h-2.5 text-[#506F57]" aria-hidden="true" />
                  {variantCount} Varian
                </span>
              )}
              {isPendingCost && (
                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                  Harga Pas
                </span>
              )}
            </div>
          </div>

          <h3 className="text-[14.5px] font-bold text-[#1C342C] leading-snug line-clamp-2">
            {product.name}
          </h3>
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-[#ECEFE9] space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#526B65]">
            Stok:{' '}
            <span
              className={
                isOutOfStock
                  ? 'text-red-700 font-bold'
                  : 'text-[#1C342C] font-semibold'
              }
            >
              {stockText}
            </span>
          </p>
          {isOutOfStock && !isOnline && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
              Offline
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-extrabold text-[#506F57] tabular-nums">
            {formatRupiah(primaryUnit.price)}
          </span>
          <span className="text-[11px] text-[#6F866C] whitespace-nowrap">
            / {primaryUnit.shortLabel}
          </span>
        </div>
      </div>
    </button>
  );
}
