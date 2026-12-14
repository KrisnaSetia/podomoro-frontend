import type {
  ParentPurchaseUnitConfig,
  Product,
  ProductUnit,
  ProductVariantRow,
  UnitFamily,
} from '@/src/types/pos';

export function roundCostPrecision(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Mengurutkan daftar satuan berdasarkan nilai konversi ke satuan dasar dari kecil ke besar
 * (mis. gram -> 1/4 kg -> 1/2 kg -> 1 kg -> 4 kg -> Bal -> Dus).
 */
export function sortUnitsByConversionAsc<T extends { conversion: number }>(
  units: T[]
): T[] {
  return [...units].sort((a, b) => a.conversion - b.conversion);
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
  if (norm === 'kg' || norm === 'kilogram') {
    return roundCostPrecision(safeQty * 1000, 4);
  }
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
      id:
        config.parentUnitName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
        'parent',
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
    return sortUnitsByConversionAsc(units);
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
      id:
        config.parentUnitName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
        'parent',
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
    return sortUnitsByConversionAsc(units);
  }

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

  return sortUnitsByConversionAsc(units);
}

export function getEffectiveVariantPrice(
  product: Product,
  unitId: string,
  variantName?: string
): number {
  if (
    product.hasVariants &&
    product.variants &&
    product.variants.length > 0 &&
    variantName
  ) {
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
  const sorted = sortUnitsByConversionAsc(
    sellable.length > 0 ? sellable : product.units.slice(0, 1)
  );
  return sorted;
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
  return sortUnitsByConversionAsc(list);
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

  for (const product of products) {
    for (const unit of product.units) {
      if (unit.barcode && unit.barcode.trim().toLowerCase() === cleaned) {
        return { product, unit };
      }
    }
  }

  for (const product of products) {
    if (product.barcode && product.barcode.trim().toLowerCase() === cleaned) {
      return { product, unit: getPrimaryDisplayUnit(product) };
    }
  }

  return null;
}
