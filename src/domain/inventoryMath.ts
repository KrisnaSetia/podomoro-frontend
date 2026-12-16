import {
  getBaseCostPerStandardUnit,
  getEffectiveVariantPrice,
  roundCostPrecision,
} from '@/src/domain/unitConversion';
import type { BranchId } from '@/src/types/auth';
import type { MarginWarningItem, Product, ProductUnit } from '@/src/types/pos';

export function getUniqueVariantNames(product: Product): string[] {
  if (!product.hasVariants || !product.variants || product.variants.length === 0) {
    return [];
  }
  return Array.from(
    new Set(
      product.variants.map((v) => v.variantName.trim()).filter(Boolean)
    )
  );
}

export function getVariantStockAtBranch(
  product: Product,
  variantName: string,
  branchId: BranchId
): number {
  if (product.variantStockByBranch) {
    const exact = product.variantStockByBranch[variantName];
    if (exact) return exact[branchId] ?? 0;
    const lower = variantName.toLowerCase();
    const matchedKey = Object.keys(product.variantStockByBranch).find(
      (k) => k.toLowerCase() === lower
    );
    return matchedKey ? product.variantStockByBranch[matchedKey]?.[branchId] ?? 0 : 0;
  }
  const names = getUniqueVariantNames(product);
  if (names.length > 0 && names[0].toLowerCase() === variantName.toLowerCase()) {
    return product.stockByBranch[branchId] ?? 0;
  }
  return 0;
}

export function buildNormalizedVariantStockMap(
  product: Product,
  branchIds: BranchId[]
): Record<string, Record<BranchId, number>> {
  const names = getUniqueVariantNames(product);
  const allBranchIds = Array.from(
    new Set([
      ...branchIds,
      ...Object.keys(product.stockByBranch),
      ...Object.values(product.variantStockByBranch ?? {}).flatMap((b) =>
        Object.keys(b)
      ),
    ])
  );
  const map: Record<string, Record<BranchId, number>> = {};
  for (const vName of names) {
    const branchEntry: Record<BranchId, number> = {};
    for (const bId of allBranchIds) {
      branchEntry[bId] = getVariantStockAtBranch(product, vName, bId);
    }
    map[vName] = branchEntry;
  }
  return map;
}

export function recomputeTotalStockByBranch(
  variantStockByBranch: Record<string, Record<BranchId, number>>,
  branchIds: BranchId[]
): Record<BranchId, number> {
  const allBranchIds = Array.from(
    new Set([
      ...branchIds,
      ...Object.values(variantStockByBranch).flatMap((b) => Object.keys(b)),
    ])
  );
  const totals: Record<BranchId, number> = {};
  for (const bId of allBranchIds) {
    let sum = 0;
    for (const vMap of Object.values(variantStockByBranch)) {
      const val = vMap[bId] ?? 0;
      if (Number.isFinite(val)) sum += val;
    }
    totals[bId] = roundCostPrecision(sum, 4);
  }
  return totals;
}

export function getTotalStockAllBranchesForVariant(
  product: Product,
  variantName: string
): number {
  const branchIds = Array.from(
    new Set([
      ...Object.keys(product.stockByBranch),
      ...Object.keys(product.variantStockByBranch?.[variantName] ?? {}),
    ])
  );
  return branchIds.reduce(
    (sum, bId) => sum + getVariantStockAtBranch(product, variantName, bId),
    0
  );
}

export function getEffectiveBaseCostForVariant(
  product: Product,
  variantName?: string
): number {
  if (variantName && product.variantBaseCost) {
    const exact = product.variantBaseCost[variantName];
    if (typeof exact === 'number' && Number.isFinite(exact)) {
      return exact;
    }
    const lower = variantName.toLowerCase();
    const matchedKey = Object.keys(product.variantBaseCost).find(
      (k) => k.toLowerCase() === lower
    );
    if (matchedKey) {
      const val = product.variantBaseCost[matchedKey];
      if (typeof val === 'number' && Number.isFinite(val)) return val;
    }
  }
  return getBaseCostPerStandardUnit(product);
}

export function getEffectiveUnitCostForVariant(
  product: Product,
  unit: ProductUnit,
  variantName?: string
): number {
  return roundCostPrecision(
    getEffectiveBaseCostForVariant(product, variantName) * unit.conversion,
    4
  );
}

export function isVariantPendingCost(
  product: Product,
  variantName?: string
): boolean {
  return getEffectiveBaseCostForVariant(product, variantName) <= 0;
}

export function evaluateVariantMarginWarnings(
  product: Product,
  variantName: string,
  nextBaseCost: number,
  minMarginPercent = 5
): MarginWarningItem[] {
  const warnings: MarginWarningItem[] = [];
  for (const unit of product.units) {
    const effectivePrice = getEffectiveVariantPrice(product, unit.id, variantName);
    if (effectivePrice <= 0) continue;
    const newCostPrice = roundCostPrecision(nextBaseCost * unit.conversion, 4);
    const marginPercent = roundCostPrecision(
      ((effectivePrice - newCostPrice) / effectivePrice) * 100,
      2
    );
    const isLoss = newCostPrice >= effectivePrice;
    if (isLoss || marginPercent < minMarginPercent) {
      warnings.push({
        unitId: unit.id,
        unitLabel: unit.label,
        currentSellPrice: effectivePrice,
        newCostPrice,
        marginPercent,
        isLoss,
      });
    }
  }
  return warnings;
}

export function getTotalStockAllBranches(product: Product): number {
  return Object.values(product.stockByBranch).reduce(
    (sum, qty) => sum + (Number.isFinite(qty) ? qty : 0),
    0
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
