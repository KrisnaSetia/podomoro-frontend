import type { BranchId, UserRole } from '../types/auth';
import type {
  CartDiscount,
  CartItem,
  ParentPurchaseUnitConfig,
  Product,
  ProductUnit,
  ProductVariantRow,
  UnitFamily,
} from '../types/pos';

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return `Rp ${rounded.toLocaleString('id-ID')}`;
}

export function roundCostPrecision(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatCostRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Rp 0';
  const rounded4 = roundCostPrecision(amount, 4);
  if (Math.abs(rounded4 - Math.round(rounded4)) < 1e-4) {
    return `Rp ${Math.round(rounded4).toLocaleString('id-ID')}`;
  }
  return `Rp ${rounded4.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function detectUnitFamily(unitLabel: string): UnitFamily {
  const norm = unitLabel.trim().toLowerCase();
  if (/^(g|gr|gram|kg|kilogram|ons)$/.test(norm)) return 'weight';
  if (/^(ml|mililiter|l|lt|liter)$/.test(norm)) return 'volume';
  return 'count';
}

export function getUnitConversionToStandardBase(
  qty: number,
  unitLabel: string
): number {
  const safeQty = Math.max(0, qty);
  const norm = unitLabel.trim().toLowerCase();
  if (norm === 'kg' || norm === 'kilogram') return roundCostPrecision(safeQty * 1000, 4);
  if (norm === 'ons') return roundCostPrecision(safeQty * 100, 4);
  if (norm === 'l' || norm === 'lt' || norm === 'liter') {
    return roundCostPrecision(safeQty * 1000, 4);
  }
  return roundCostPrecision(safeQty, 4);
}

export function getStandardBaseUnitLabel(
  unitFamily: UnitFamily,
  fallbackChildUnit: string
): string {
  if (unitFamily === 'weight') return 'gram';
  if (unitFamily === 'volume') return 'ml';
  return fallbackChildUnit.trim().toLowerCase() || 'pcs';
}

function capitalizeWord(word: string): string {
  const cleaned = word.trim();
  if (!cleaned) return 'Unit';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function generateSection3Units(
  config: ParentPurchaseUnitConfig,
  intermediateUnit?: { name: string; qtyPerChild: number }
): ProductUnit[] {
  const totalBaseInRef = config.referenceParentQty * config.conversionToBase;
  const baseCostPer1 =
    config.totalReferenceCost > 0 && totalBaseInRef > 0
      ? roundCostPrecision(config.totalReferenceCost / totalBaseInRef, 4)
      : 0;

  const childUnitNorm = getStandardBaseUnitLabel(
    config.unitFamily,
    config.smallestChildUnit
  );
  const childVal = Math.max(0.0001, config.smallestChildValue || 1);
  const childConversion = getUnitConversionToStandardBase(
    childVal,
    config.smallestChildUnit
  );

  const units: ProductUnit[] = [];

  if (config.unitFamily === 'weight') {
    const childDisplay = capitalizeWord(childUnitNorm);
    if (childConversion < 1) {
      units.push({
        id: 'base-frac',
        label: childDisplay,
        shortLabel: `${childVal}${childUnitNorm === 'gram' ? 'g' : childUnitNorm}`,
        baseReferenceLabel: String(childVal),
        conversion: childConversion,
        barcode: '',
        price: 0,
        costPrice: roundCostPrecision(baseCostPer1 * childConversion, 4),
        isMandatoryTemplate: true,
      });
      units.push({
        id: 'gram',
        label: childDisplay,
        shortLabel: 'gram',
        baseReferenceLabel: '1',
        conversion: 1,
        barcode: '',
        price: 0,
        costPrice: roundCostPrecision(baseCostPer1, 4),
        isMandatoryTemplate: true,
      });
    } else {
      units.push({
        id: 'gram',
        label: childDisplay,
        shortLabel: 'gram',
        baseReferenceLabel: String(childConversion),
        conversion: childConversion,
        barcode: '',
        price: 0,
        costPrice: roundCostPrecision(baseCostPer1 * childConversion, 4),
        isMandatoryTemplate: true,
      });
    }

    if (config.conversionToBase >= 1000) {
      units.push(
        {
          id: 'quarter-kg',
          label: '1/4 kg',
          shortLabel: '1/4kg',
          baseReferenceLabel: '250 gram',
          conversion: 250,
          barcode: '',
          price: 0,
          costPrice: roundCostPrecision(baseCostPer1 * 250, 4),
          isMandatoryTemplate: true,
        },
        {
          id: 'half-kg',
          label: '1/2 kg',
          shortLabel: '1/2kg',
          baseReferenceLabel: '500 gram',
          conversion: 500,
          barcode: '',
          price: 0,
          costPrice: roundCostPrecision(baseCostPer1 * 500, 4),
          isMandatoryTemplate: true,
        },
        {
          id: '1-kg',
          label: '1 kg',
          shortLabel: 'kg',
          baseReferenceLabel: '1000 gram',
          conversion: 1000,
          barcode: '',
          price: 0,
          costPrice: roundCostPrecision(baseCostPer1 * 1000, 4),
          isMandatoryTemplate: true,
        }
      );
    }

    units.push({
      id: config.parentUnitName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'parent',
      label: capitalizeWord(config.parentUnitName),
      shortLabel: config.parentUnitName.trim().toLowerCase() || 'bal',
      baseReferenceLabel: `${config.containedQtyPerParent} ${config.containedUnitLabel}`,
      conversion: config.conversionToBase,
      barcode: '',
      price: 0,
      costPrice: roundCostPrecision(baseCostPer1 * config.conversionToBase, 4),
      isMandatoryTemplate: false,
      isParentUnitRow: true,
    });
    return units;
  }

  if (config.unitFamily === 'volume') {
    if (childConversion < 1) {
      units.push({
        id: 'base-frac',
        label: 'ML',
        shortLabel: `${childVal}ml`,
        baseReferenceLabel: String(childVal),
        conversion: childConversion,
        barcode: '',
        price: 0,
        costPrice: roundCostPrecision(baseCostPer1 * childConversion, 4),
        isMandatoryTemplate: true,
      });
      units.push({
        id: 'ml',
        label: 'ML',
        shortLabel: 'ml',
        baseReferenceLabel: '1',
        conversion: 1,
        barcode: '',
        price: 0,
        costPrice: roundCostPrecision(baseCostPer1, 4),
        isMandatoryTemplate: true,
      });
    } else {
      units.push({
        id: 'ml',
        label: 'ML',
        shortLabel: 'ml',
        baseReferenceLabel: String(childConversion),
        conversion: childConversion,
        barcode: '',
        price: 0,
        costPrice: roundCostPrecision(baseCostPer1 * childConversion, 4),
        isMandatoryTemplate: true,
      });
    }

    if (config.conversionToBase >= 1000) {
      units.push(
        {
          id: '250-ml',
          label: '250 ml',
          shortLabel: '250ml',
          baseReferenceLabel: '250 ml',
          conversion: 250,
          barcode: '',
          price: 0,
          costPrice: roundCostPrecision(baseCostPer1 * 250, 4),
          isMandatoryTemplate: true,
        },
        {
          id: '500-ml',
          label: '500 ml',
          shortLabel: '500ml',
          baseReferenceLabel: '500 ml',
          conversion: 500,
          barcode: '',
          price: 0,
          costPrice: roundCostPrecision(baseCostPer1 * 500, 4),
          isMandatoryTemplate: true,
        },
        {
          id: '1-liter',
          label: '1 Liter',
          shortLabel: 'liter',
          baseReferenceLabel: '1000 ml',
          conversion: 1000,
          barcode: '',
          price: 0,
          costPrice: roundCostPrecision(baseCostPer1 * 1000, 4),
          isMandatoryTemplate: true,
        }
      );
    }

    units.push({
      id: config.parentUnitName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'parent',
      label: capitalizeWord(config.parentUnitName),
      shortLabel: config.parentUnitName.trim().toLowerCase() || 'dus',
      baseReferenceLabel: `${config.containedQtyPerParent} ${config.containedUnitLabel}`,
      conversion: config.conversionToBase,
      barcode: '',
      price: 0,
      costPrice: roundCostPrecision(baseCostPer1 * config.conversionToBase, 4),
      isMandatoryTemplate: false,
      isParentUnitRow: true,
    });
    return units;
  }

  // Count family (pcs, bks, pouch, botol, sachet, etc.)
  const childId = childUnitNorm.replace(/[^a-z0-9]+/g, '-') || 'pcs';
  const childDisplay = capitalizeWord(childUnitNorm);
  if (childConversion < 1) {
    units.push({
      id: `${childId}-frac`,
      label: childDisplay,
      shortLabel: `${childVal}${childUnitNorm}`,
      baseReferenceLabel: String(childVal),
      conversion: childConversion,
      barcode: '',
      price: 0,
      costPrice: roundCostPrecision(baseCostPer1 * childConversion, 4),
      isMandatoryTemplate: true,
    });
    units.push({
      id: childId,
      label: childDisplay,
      shortLabel: childUnitNorm,
      baseReferenceLabel: '1',
      conversion: 1,
      barcode: '',
      price: 0,
      costPrice: roundCostPrecision(baseCostPer1, 4),
      isMandatoryTemplate: true,
    });
  } else {
    units.push({
      id: childId,
      label: childDisplay,
      shortLabel: childUnitNorm,
      baseReferenceLabel: String(childConversion),
      conversion: childConversion,
      barcode: '',
      price: 0,
      costPrice: roundCostPrecision(baseCostPer1 * childConversion, 4),
      isMandatoryTemplate: true,
    });
  }

  let hasCleanIntermediate = false;
  if (
    intermediateUnit &&
    intermediateUnit.name.trim() &&
    intermediateUnit.qtyPerChild > 1 &&
    intermediateUnit.qtyPerChild < config.conversionToBase
  ) {
    const interId =
      intermediateUnit.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
      'pak';
    units.push({
      id: interId,
      label: capitalizeWord(intermediateUnit.name),
      shortLabel: intermediateUnit.name.trim().toLowerCase(),
      baseReferenceLabel: `${intermediateUnit.qtyPerChild} ${childUnitNorm}`,
      conversion: intermediateUnit.qtyPerChild,
      barcode: '',
      price: 0,
      costPrice: roundCostPrecision(baseCostPer1 * intermediateUnit.qtyPerChild, 4),
      isMandatoryTemplate: false,
    });
    hasCleanIntermediate =
      config.conversionToBase % intermediateUnit.qtyPerChild === 0;
  }

  if (config.conversionToBase > childConversion) {
    const parentRefLabel =
      hasCleanIntermediate && intermediateUnit
        ? `${config.conversionToBase / intermediateUnit.qtyPerChild} ${capitalizeWord(intermediateUnit.name)}`
        : `${config.containedQtyPerParent} ${childDisplay}`;
    units.push({
      id:
        config.parentUnitName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
        'parent',
      label: capitalizeWord(config.parentUnitName),
      shortLabel: config.parentUnitName.trim().toLowerCase() || 'dus',
      baseReferenceLabel: parentRefLabel,
      conversion: config.conversionToBase,
      barcode: '',
      price: 0,
      costPrice: roundCostPrecision(baseCostPer1 * config.conversionToBase, 4),
      isMandatoryTemplate: false,
      isParentUnitRow: true,
    });
  }

  return units;
}

export function getEffectiveVariantPrice(
  product: Product,
  unitId: string,
  variantName?: string
): number {
  if (product.hasVariants && product.variants && product.variants.length > 0 && variantName) {
    const matched = product.variants.find(
      (v) =>
        v.variantName.toLowerCase() === variantName.toLowerCase() &&
        v.unitId === unitId
    );
    if (matched && matched.price > 0) return matched.price;
  }
  return product.units.find((u) => u.id === unitId)?.price ?? 0;
}

export function getSellableUnits(product: Product): ProductUnit[] {
  const sellable = product.units.filter((u) => {
    if (u.price > 0) return true;
    if (product.hasVariants && product.variants && product.variants.length > 0) {
      return product.variants.some((v) => v.unitId === u.id && v.price > 0);
    }
    return false;
  });
  return sellable.length > 0 ? sellable : product.units.slice(0, 1);
}

export function getPrimaryDisplayUnit(product: Product): ProductUnit {
  const sellable = getSellableUnits(product);
  if (product.isBulk) {
    const oneKg = sellable.find((u) => Math.abs(u.conversion - 1000) < 1e-4);
    if (oneKg) return oneKg;
  }
  return sellable[0] ?? product.units[0];
}

export function getBaseCostPerStandardUnit(product: Product): number {
  if (product.costStatus === 'pending') return 0;
  const refUnit = product.units.find(
    (u) => u.conversion > 0 && u.costPrice > 0
  );
  if (refUnit) {
    return roundCostPrecision(refUnit.costPrice / refUnit.conversion, 4);
  }
  if (
    product.parentUnitConfig &&
    product.parentUnitConfig.totalReferenceCost > 0 &&
    product.parentUnitConfig.conversionToBase > 0
  ) {
    const denom =
      product.parentUnitConfig.referenceParentQty *
      product.parentUnitConfig.conversionToBase;
    return denom > 0
      ? roundCostPrecision(product.parentUnitConfig.totalReferenceCost / denom, 4)
      : 0;
  }
  return 0;
}

export function getBulkKgPricing(product: Product): {
  pricePerKg: number;
  costPerKg: number;
} {
  const sellable = getSellableUnits(product);
  const oneKgUnit = sellable.find((u) => Math.abs(u.conversion - 1000) < 1e-4);
  const fallbackUnit = oneKgUnit ?? sellable[0] ?? product.units[0];
  const pricePerKg = oneKgUnit
    ? oneKgUnit.price
    : fallbackUnit && fallbackUnit.conversion > 0
    ? Math.round((fallbackUnit.price / fallbackUnit.conversion) * 1000)
    : 0;
  const baseCost = getBaseCostPerStandardUnit(product);
  const costPerKg = roundCostPrecision(baseCost * 1000, 4);
  return { pricePerKg, costPerKg };
}

export function getReceiveUnitsForProduct(product: Product): ProductUnit[] {
  const list = [...product.units];
  const cfg = product.parentUnitConfig;
  if (cfg && cfg.conversionToBase > 0) {
    const hasParentUnit = list.some(
      (u) => Math.abs(u.conversion - cfg.conversionToBase) < 1e-4
    );
    if (!hasParentUnit) {
      const baseCost = getBaseCostPerStandardUnit(product);
      const parentUnit: ProductUnit = {
        id: `parent-${cfg.parentUnitName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        label: `${capitalizeWord(cfg.parentUnitName)} (${cfg.containedQtyPerParent} ${cfg.containedUnitLabel})`,
        shortLabel: cfg.parentUnitName.trim().toLowerCase() || 'parent',
        baseReferenceLabel: `${cfg.containedQtyPerParent} ${cfg.containedUnitLabel}`,
        conversion: cfg.conversionToBase,
        barcode: '',
        price: 0,
        costPrice: roundCostPrecision(baseCost * cfg.conversionToBase, 4),
        isParentUnitRow: true,
      };
      list.push(parentUnit);
    }
  }
  return list;
}

export function roundUpToNearest50(amount: number): number {
  if (amount <= 0) return 0;
  return Math.ceil(amount / 50) * 50;
}

export function calculateBulkWeightPrice(
  weightKg: number,
  pricePerKg: number
): number {
  if (weightKg <= 0 || pricePerKg <= 0) return 0;
  const raw = weightKg * pricePerKg;
  // FR-POS-04: 1/2 kg and 1/4 kg packages round UP to nearest Rp 50
  if (
    Math.abs(weightKg - 0.5) < 1e-6 ||
    Math.abs(weightKg - 0.25) < 1e-6
  ) {
    return roundUpToNearest50(raw);
  }
  return Math.round(raw);
}

export function formatWeightKg(kg: number): string {
  const fixed = Number(kg.toFixed(3));
  return `${fixed.toString().replace('.', ',')} kg`;
}

export function hasForbiddenCustomerNameKeyword(name: string): boolean {
  return /\b(podomoro|cabang)\b/i.test(name) || /podomoro|cabang/i.test(name);
}

export function formatStockBaseWithUnits(
  stockBase: number,
  product: Pick<Product, 'isBulk' | 'units' | 'parentUnitConfig'>
): string {
  if (product.isBulk) {
    const family = product.parentUnitConfig?.unitFamily ?? 'weight';
    const isVol = family === 'volume';
    const totalMajor = stockBase / 1000;
    if (stockBase <= 0) return 'Stok habis';

    const parentCfg = product.parentUnitConfig;
    if (parentCfg && parentCfg.conversionToBase >= 1000) {
      const parentKg = parentCfg.conversionToBase / 1000;
      if (totalMajor >= parentKg) {
        const parentCount = Math.floor(totalMajor / parentKg);
        const remMajor = Number((totalMajor - parentCount * parentKg).toFixed(2));
        const pLabel = parentCfg.parentUnitName.toLowerCase();
        const majUnit = isVol ? 'L' : 'kg';
        return remMajor > 0
          ? `${parentCount} ${pLabel} ${remMajor.toString().replace('.', ',')} ${majUnit}`
          : `${parentCount} ${pLabel}`;
      }
    }

    if (totalMajor >= 50 && !parentCfg) {
      const karung = Math.floor(totalMajor / 50);
      const remKg = Number((totalMajor - karung * 50).toFixed(2));
      return remKg > 0
        ? `${karung} karung ${remKg.toString().replace('.', ',')} kg`
        : `${karung} karung`;
    }

    if (stockBase < 1000) {
      return `${Number(stockBase.toFixed(1)).toString().replace('.', ',')} ${isVol ? 'ml' : 'gram'}`;
    }

    return `${Number(totalMajor.toFixed(2)).toString().replace('.', ',')} ${isVol ? 'L' : 'kg'}`;
  }

  if (stockBase <= 0) return 'Stok habis';

  const unitsForDisplay = [...product.units].filter((u) => u.conversion >= 1);
  if (
    product.parentUnitConfig &&
    product.parentUnitConfig.conversionToBase > 1 &&
    !unitsForDisplay.some(
      (u) => Math.abs(u.conversion - product.parentUnitConfig!.conversionToBase) < 1e-4
    )
  ) {
    unitsForDisplay.push({
      id: 'parent-display',
      label: product.parentUnitConfig.parentUnitName,
      shortLabel: product.parentUnitConfig.parentUnitName.toLowerCase(),
      conversion: product.parentUnitConfig.conversionToBase,
      barcode: '',
      price: 0,
      costPrice: 0,
    });
  }

  const sortedUnits = unitsForDisplay.sort(
    (a, b) => b.conversion - a.conversion
  );

  let remaining = Math.floor(stockBase);
  const parts: string[] = [];

  for (const unit of sortedUnits) {
    if (unit.conversion >= 1 && remaining >= unit.conversion) {
      const count = Math.floor(remaining / unit.conversion);
      remaining = remaining % unit.conversion;
      parts.push(`${count} ${unit.shortLabel}`);
    }
  }

  if (parts.length === 0) {
    const smallest = sortedUnits[sortedUnits.length - 1];
    return `0 ${smallest?.shortLabel ?? 'pcs'}`;
  }

  return parts.join(' ');
}

export function formatSignedDeltaWithUnits(
  deltaBase: number,
  product: Pick<Product, 'isBulk' | 'units' | 'parentUnitConfig'>
): string {
  if (deltaBase === 0) return '0';
  const sign = deltaBase > 0 ? '+' : '-';
  return `${sign}${formatStockBaseWithUnits(Math.abs(deltaBase), product)}`;
}

export function decomposeStockToUnits(
  stockBase: number,
  units: Pick<ProductUnit, 'id' | 'conversion'>[]
): Record<string, number> {
  const eligible = [...units]
    .filter((u) => u.conversion >= 1)
    .sort((a, b) => b.conversion - a.conversion);
  let remaining = Math.max(0, Math.floor(stockBase));
  const result: Record<string, number> = {};

  for (const unit of units) {
    if (unit.conversion < 1) {
      result[unit.id] = 0;
    }
  }

  for (const unit of eligible) {
    if (unit.conversion >= 1) {
      const count = Math.floor(remaining / unit.conversion);
      remaining = remaining % unit.conversion;
      result[unit.id] = count;
    } else {
      result[unit.id] = 0;
    }
  }
  return result;
}

export function findProductAndUnitByBarcode(
  products: Product[],
  rawBarcode: string
): { product: Product; unit: ProductUnit; variant?: ProductVariantRow } | null {
  const cleaned = rawBarcode.trim().toLowerCase();
  if (!cleaned) return null;

  // Priority 1: match variant barcode (Section 4)
  for (const product of products) {
    if (product.hasVariants && product.variants && product.variants.length > 0) {
      for (const variant of product.variants) {
        if (variant.barcode && variant.barcode.trim().toLowerCase() === cleaned) {
          const unit =
            product.units.find((u) => u.id === variant.unitId) ?? product.units[0];
          if (unit) {
            return { product, unit, variant };
          }
        }
      }
    }
  }

  // Priority 2: exact match on unit-level barcode (Section 3)
  for (const product of products) {
    for (const unit of product.units) {
      if (unit.barcode && unit.barcode.trim().toLowerCase() === cleaned) {
        return { product, unit };
      }
    }
  }

  // Fallback: product-level barcode maps to primary sellable unit
  for (const product of products) {
    if (product.barcode && product.barcode.trim().toLowerCase() === cleaned) {
      return { product, unit: getPrimaryDisplayUnit(product) };
    }
  }

  return null;
}

export function formatMultiUnitStock(
  product: Product,
  branchId: BranchId
): string {
  return formatStockBaseWithUnits(product.stockByBranch[branchId] ?? 0, product);
}

export function getTotalStockAllBranches(product: Product): number {
  return (
    (product.stockByBranch.C1 ?? 0) +
    (product.stockByBranch.C2 ?? 0) +
    (product.stockByBranch.C3 ?? 0)
  );
}

export function formatUnitConversionDetail(item: CartItem): string | null {
  if (item.isCustom) return null;
  if (item.isBulk) {
    const grams = Math.round(item.qty * 1000);
    return `${formatWeightKg(item.qty)} = ${grams.toLocaleString('id-ID')} gram`;
  }
  if (item.baseUnitsPerQty > 1) {
    const totalBase = Math.round(item.qty * item.baseUnitsPerQty);
    return `${item.qty} ${item.unitLabel} = ${totalBase.toLocaleString('id-ID')} pcs`;
  }
  return null;
}

export function formatCartItemRateLabel(
  item: Pick<
    CartItem,
    | 'unitPrice'
    | 'unitLabel'
    | 'isBulk'
    | 'isNegotiated'
    | 'negotiatedPackQty'
    | 'negotiatedPackPrice'
  >
): string {
  if (
    item.isNegotiated &&
    item.negotiatedPackQty &&
    item.negotiatedPackPrice &&
    (item.isBulk || item.negotiatedPackQty > 1)
  ) {
    const packLabel = item.isBulk
      ? formatWeightKg(item.negotiatedPackQty)
      : `${item.negotiatedPackQty} ${item.unitLabel}`;
    return `${formatRupiah(item.negotiatedPackPrice)} / ${packLabel}`;
  }
  return `${formatRupiah(item.unitPrice)} / ${item.unitLabel}`;
}

export type NegotiatedStatus = 'idle' | 'safe_high' | 'safe_warn' | 'blocked';

export function evaluateNegotiatedPrice(
  negotiatedPrice: number | null,
  standardPrice: number,
  internalCostPrice: number,
  isPendingCost = false
): { status: NegotiatedStatus; message: string } {
  if (
    negotiatedPrice === null ||
    Number.isNaN(negotiatedPrice) ||
    negotiatedPrice <= 0
  ) {
    return { status: 'idle', message: '' };
  }

  if (isPendingCost) {
    return {
      status: 'blocked',
      message:
        'Harga Nego dikunci karena Harga Modal barang belum diatur Admin.',
    };
  }

  if (negotiatedPrice <= internalCostPrice) {
    return {
      status: 'blocked',
      message: 'Harga terlalu rendah',
    };
  }

  if (negotiatedPrice >= standardPrice) {
    return {
      status: 'safe_high',
      message: 'Harga sesuai atau di atas patokan',
    };
  }

  return {
    status: 'safe_warn',
    message: 'Di bawah patokan, masih dalam batas aman',
  };
}

export function calculateCartTotals(
  items: CartItem[],
  discount: CartDiscount | null
) {
  let subtotal = 0;
  let internalTotalCost = 0;
  let itemLevelSavings = 0;

  for (const item of items) {
    const lineTotal = Math.round(item.qty * item.unitPrice);
    const lineStandard = Math.round(item.qty * item.standardUnitPrice);
    const lineCost = Math.round(item.qty * item.internalUnitCost);

    subtotal += lineTotal;
    internalTotalCost += lineCost;

    if (lineStandard > lineTotal) {
      itemLevelSavings += lineStandard - lineTotal;
    }
  }

  let discountAmount = 0;
  if (discount && subtotal > 0) {
    if (discount.type === 'amount') {
      discountAmount = Math.min(
        subtotal,
        Math.max(0, Math.round(discount.value))
      );
    } else {
      discountAmount = Math.min(
        subtotal,
        Math.max(0, Math.round((subtotal * discount.value) / 100))
      );
    }
  }

  const total = Math.max(0, subtotal - discountAmount);
  const totalSavings = itemLevelSavings + discountAmount;
  const maxSafeDiscount = Math.max(0, subtotal - internalTotalCost);

  return {
    subtotal,
    discountAmount,
    total,
    totalSavings,
    maxSafeDiscount,
    isLoss: total < internalTotalCost,
  };
}

export interface DiscountGuardResult {
  allowed: boolean;
  reason: string;
  discountAmount: number;
  effectivePercent: number;
  violatedItemNames: string[];
  exceedsKasirCap: boolean;
}

/**
 * FR-POS-05 & FR-POS-06:
 * - Allocates transaction discount proportionally across cart items based on subtotal share.
 * - Checks EACH regular item: (subtotal_setelah_nego_dan_diskon) / qty_base >= min_price_per_base.
 * - Enforces max 10% manual discount cap for Kasir role (Admin unlimited as long as margin guard passes).
 */
export function evaluateCartDiscountGuard(
  items: CartItem[],
  discount: CartDiscount | null,
  userRole: UserRole
): DiscountGuardResult {
  const totals = calculateCartTotals(items, discount);
  const subtotal = totals.subtotal;
  const discountAmount = totals.discountAmount;

  if (!discount || discountAmount <= 0 || subtotal <= 0) {
    return {
      allowed: true,
      reason: '',
      discountAmount: 0,
      effectivePercent: 0,
      violatedItemNames: [],
      exceedsKasirCap: false,
    };
  }

  if (discount.type === 'amount' && discount.value > subtotal) {
    return {
      allowed: false,
      reason: 'Nominal diskon tidak boleh melebihi subtotal belanja.',
      discountAmount,
      effectivePercent: 100,
      violatedItemNames: [],
      exceedsKasirCap: false,
    };
  }

  const effectivePercent =
    discount.type === 'percent'
      ? discount.value
      : subtotal > 0
      ? (discountAmount / subtotal) * 100
      : 0;

  if (userRole === 'kasir' && effectivePercent > 10.0001) {
    return {
      allowed: false,
      reason:
        'Kasir hanya dapat memberikan diskon maksimal 10%. Hubungi Admin untuk diskon lebih besar.',
      discountAmount,
      effectivePercent,
      violatedItemNames: [],
      exceedsKasirCap: true,
    };
  }

  if (items.some((item) => item.isPendingCost)) {
    return {
      allowed: false,
      reason:
        'Diskon dikunci karena ada barang yang Harga Modalnya belum diatur Admin.',
      discountAmount,
      effectivePercent,
      violatedItemNames: items
        .filter((i) => i.isPendingCost)
        .map((i) => i.name),
      exceedsKasirCap: false,
    };
  }

  const violatedItemNames: string[] = [];

  for (const item of items) {
    if (item.isCustom) continue;
    const lineSubtotal = Math.round(item.qty * item.unitPrice);
    const proportionalDiscount = (lineSubtotal / subtotal) * discountAmount;
    const netLineSubtotal = lineSubtotal - proportionalDiscount;

    // For bulk items, base unit for pricing/cost is kg (internalUnitCost is per kg);
    // for packaged items, base unit is pcs/bks/pouch (internalUnitCost / baseUnitsPerQty).
    const qtyBase = item.isBulk
      ? item.qty
      : item.qty * Math.max(1, item.baseUnitsPerQty);
    const minPricePerBase = item.isBulk
      ? item.internalUnitCost
      : item.internalUnitCost / Math.max(1, item.baseUnitsPerQty);

    if (qtyBase > 0 && netLineSubtotal / qtyBase < minPricePerBase - 1e-6) {
      violatedItemNames.push(item.name);
    }
  }

  if (violatedItemNames.length > 0 || totals.isLoss) {
    return {
      allowed: false,
      reason: 'Diskon melebihi batas toko',
      discountAmount,
      effectivePercent,
      violatedItemNames,
      exceedsKasirCap: false,
    };
  }

  return {
    allowed: true,
    reason: '',
    discountAmount,
    effectivePercent,
    violatedItemNames: [],
    exceedsKasirCap: false,
  };
}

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

export function generateEan13Barcode(): string {
  // Prefix "20" for internal warung / retail EAN-13
  let digits = '20';
  for (let i = 0; i < 10; i++) {
    digits += Math.floor(Math.random() * 10).toString();
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const num = Number(digits[i]);
    sum += i % 2 === 0 ? num : num * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${digits}${checkDigit}`;
}

export function formatCurrentTimestamp(): string {
  const now = new Date();
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const day = now.getDate().toString().padStart(2, '0');
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  const hh = now.getHours().toString().padStart(2, '0');
  const mm = now.getMinutes().toString().padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}

export function generateReceiptNumber(sequence: number): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = (now.getMonth() + 1).toString().padStart(2, '0');
  const dd = now.getDate().toString().padStart(2, '0');
  const seq = sequence.toString().padStart(3, '0');
  return `TRX-${yyyy}${mm}${dd}-${seq}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function shiftIsoDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getMonthStartIsoDate(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}-01`;
}

const ID_MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  mei: '05',
  jun: '06',
  jul: '07',
  agu: '08',
  sep: '09',
  okt: '10',
  nov: '11',
  des: '12',
};

export function parseTransactionDateIso(trx: {
  dateIso?: string;
  createdAt: string;
}): string {
  if (trx.dateIso && /^\d{4}-\d{2}-\d{2}$/.test(trx.dateIso)) {
    return trx.dateIso;
  }
  const match = trx.createdAt.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
  if (match) {
    const dd = match[1].padStart(2, '0');
    const mm = ID_MONTH_MAP[match[2].toLowerCase()] ?? '01';
    const yyyy = match[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  return getTodayIsoDate();
}

export function matchesDateRange(
  trx: { dateIso?: string; createdAt: string },
  startDate: string,
  endDate: string
): boolean {
  const iso = parseTransactionDateIso(trx);
  if (startDate && iso < startDate) return false;
  if (endDate && iso > endDate) return false;
  return true;
}

