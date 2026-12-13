import { useState } from 'react';
import { Package, Tags } from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId } from '@/src/types/auth';
import type { Product } from '@/src/types/pos';
import { formatMultiUnitStock, formatRupiah, getPrimaryDisplayUnit } from '@/src/utils/posHelpers';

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
  const { activeBranches } = useSettings();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const primaryUnit = getPrimaryDisplayUnit(product);
  const branchStock = product.stockByBranch[activeBranchId] ?? 0;
  const isOutOfStock = branchStock <= 0;
  const hasOtherBranchStock = activeBranches.some(
    (b) => b.id !== activeBranchId && (product.stockByBranch[b.id] ?? 0) > 0
  );
  const isDisabled = isOutOfStock && isOnline && !hasOtherBranchStock;
  const stockText = formatMultiUnitStock(product, activeBranchId);

  const trimmedUrl = product.imageUrl?.trim() ?? '';
  const hasValidImage = Boolean(trimmedUrl.length > 0 && failedUrl !== trimmedUrl);
  const variantCount = product.hasVariants
    ? new Set((product.variants ?? []).map((variant) => variant.variantName).filter(Boolean)).size
    : 0;

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => onSelect(product)}
      className={`text-left rounded-2xl border p-2.5 flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
        isDisabled
          ? 'bg-[#ECEEE9] border-[#D6DDD7] opacity-65 cursor-not-allowed'
          : isOutOfStock && !isOnline
          ? 'bg-amber-50/45 border-amber-300 shadow-[0_4px_14px_-8px_rgba(28,52,44,0.12)] cursor-pointer'
          : 'bg-[#FCFBF8] border-[#DFE5DC] shadow-[0_4px_14px_-8px_rgba(28,52,44,0.1)] cursor-pointer'
      }`}
    >
      {/* Top Product Visual Stage (matching mockup's clean top-image card) */}
      <div>
        <div className="relative w-full h-20 sm:h-22 rounded-xl bg-[#F6F5F0] border border-[#ECEFE9] flex items-center justify-center overflow-hidden">
          {hasValidImage ? (
            <img
              src={trimmedUrl}
              alt={product.name}
              onError={() => setFailedUrl(trimmedUrl)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-[#EAECE6] text-[#6F866C] flex items-center justify-center">
              <Package className="w-5 h-5" aria-hidden="true" />
            </div>
          )}

          {isOutOfStock && !isOnline && (
            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold">
              Offline
            </span>
          )}
          {isOutOfStock && isOnline && hasOtherBranchStock && (
            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[10px] font-bold">
              Cabang Lain
            </span>
          )}
        </div>

        <h3 className="mt-2.5 text-[13.5px] font-bold text-[#1C342C] leading-snug line-clamp-2">
          {product.name}
        </h3>

        {(variantCount > 0 || product.costStatus === 'pending') && (
          <div className="mt-1 flex flex-wrap gap-1">
            {variantCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#EAF3E7] px-1.5 py-0.5 text-[10px] font-bold text-[#435B4D]">
                <Tags className="h-2.5 w-2.5" aria-hidden="true" />
                {variantCount} Varian
              </span>
            )}
            {product.costStatus === 'pending' && (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                Harga Pas
              </span>
            )}
          </div>
        )}

        <p className="mt-0.5 text-[11px] font-medium text-[#526B65] truncate">
          Stok:{' '}
          <span
            className={
              isOutOfStock
                ? 'text-red-700 font-bold'
                : 'text-[#435B4D] font-semibold'
            }
          >
            {stockText}
          </span>
        </p>
      </div>

      {/* Bottom Category Tag + Price Row */}
      <div className="mt-2.5 pt-2 border-t border-[#ECEFE9] flex items-center justify-between gap-1.5">
        <span className="px-2 py-0.5 rounded-md bg-[#EAF3E7] text-[#435B4D] text-[10px] font-semibold truncate max-w-[95px]">
          {product.category}
        </span>

        <div className="text-right shrink-0 flex items-baseline gap-0.5">
          <span className="text-[13.5px] font-extrabold text-[#1C342C] tabular-nums">
            {formatRupiah(primaryUnit.price)}
          </span>
          <span className="text-[10px] text-[#6F866C]">
            /{primaryUnit.shortLabel}
          </span>
        </div>
      </div>
    </button>
  );
}
