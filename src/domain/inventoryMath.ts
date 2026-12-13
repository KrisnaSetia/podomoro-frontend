import { roundCostPrecision } from '@/src/domain/unitConversion';
import type { MarginWarningItem, Product, ProductUnit } from '@/src/types/pos';

export function getTotalStockAllBranches(product: Product): number {
  return (
    (product.stockByBranch.C1 ?? 0) +
    (product.stockByBranch.C2 ?? 0) +
    (product.stockByBranch.C3 ?? 0)
  );
}

/**
 * Menghitung Moving Average Cost (MAC) terpusat 3 cabang dengan presisi 4 desimal.
 * Bila stok lama <= 0 atau produk sebelumnya berstatus 'pending', 100% harga beli baru menjadi HPP aktif.
 */
export function calculateMovingAverageCost(
  currentStockBase: number,
  currentUnitCostBase: number,
  incomingBaseQty: number,
  incomingUnitCostBase: number
): number {
  const safeOldStock = Math.max(0, currentStockBase);
  const totalQty = safeOldStock + incomingBaseQty;
  if (totalQty <= 0) return currentUnitCostBase;
  const weighted =
    safeOldStock * currentUnitCostBase + incomingBaseQty * incomingUnitCostBase;
  return roundCostPrecision(weighted / totalQty, 4);
}

/**
 * Mengevaluasi apakah HPP baru menggerus margin (< minMarginPercent) atau melebihi harga jual satuan.
 */
export function evaluateUnitMarginWarnings(
  units: ProductUnit[],
  nextBaseCost: number,
  minMarginPercent = 5
): MarginWarningItem[] {
  const warnings: MarginWarningItem[] = [];
  for (const unit of units) {
    if (unit.price <= 0) continue;
    const newCostPrice = roundCostPrecision(nextBaseCost * unit.conversion, 4);
    const marginPercent =
      unit.price > 0
        ? roundCostPrecision(((unit.price - newCostPrice) / unit.price) * 100, 2)
        : 0;
    const isLoss = newCostPrice >= unit.price;
    if (isLoss || marginPercent < minMarginPercent) {
      warnings.push({
        unitId: unit.id,
        unitLabel: unit.label,
        currentSellPrice: unit.price,
        newCostPrice,
        marginPercent,
        isLoss,
      });
    }
  }
  return warnings;
}
