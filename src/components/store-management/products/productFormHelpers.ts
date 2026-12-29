import type { BranchId, BranchInfo } from '@/src/types/auth';
import type {
  ParentPurchaseUnitConfig,
  Product,
  ProductCategory,
  ProductUnit,
  ProductVariantRow,
  UnitFamily,
} from '@/src/types/pos';
import {
  decomposeStockToUnits,
  detectUnitFamily,
  generateSection3Units,
  getStandardBaseUnitLabel,
  getUniqueVariantNames,
  getUnitConversionToStandardBase,
  getVariantStockAtBranch,
  roundCostPrecision,
} from '@/src/utils/posHelpers';

export interface Section2Draft {
  presetId: string;
  parentUnitName: string;
  referenceParentQty: string;
  containedQtyPerParent: string;
  containedUnitLabel: string;
  costReferenceMode: 'parent' | 'base';
  referenceCost: string;
  smallestChildValue: string;
  smallestChildUnit: string;
  hasVariants: boolean;
  intermediateName: string;
  intermediateQtyPerChild: string;
}

export interface ChildUnitRowDraft {
  rowId: string;
  name: string;
  shortLabel: string;
  qtyPerRef: string;
  refRowId: string;
  baseReferenceLabel: string;
  conversion: number;
  costPrice: number;
  sellPrice: string;
  barcode: string;
  isMandatoryTemplate: boolean;
  isParentUnitRow: boolean;
  isLockedBase: boolean;
}

export interface VariantRowDraft {
  rowId: string;
  variantName: string;
  unitRowId: string;
  barcode: string;
  sellPrice: string;
  isPriceOverridden: boolean;
}

export type BranchMultiUnitStock = Record<BranchId, Record<string, string>>;
export type VariantBranchMultiUnitStock = Record<string, BranchMultiUnitStock>;

export function extractShortUnitName(rawName: string): string {
  const cleaned = rawName.trim();
  if (!cleaned) return 'pcs';
  const slashParts = cleaned
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);
  const candidate =
    slashParts.length > 1 ? slashParts[slashParts.length - 1] : cleaned;
  const withoutParens = candidate.replace(/\([^)]*\)/g, '').trim();
  if (/^\d+(?:[.,/]\d+)?\s*(kg|g|gram|gr|ml|l|liter)$/i.test(withoutParens)) {
    return withoutParens.toLowerCase();
  }
  const firstWord = withoutParens.split(/\s+/)[0] || 'pcs';
  return firstWord.toLowerCase();
}

export function buildParentConfigFromSection2(
  draft: Section2Draft
): ParentPurchaseUnitConfig {
  const parentUnitName = draft.parentUnitName.trim() || 'Dus';
  const referenceParentQty = Math.max(1, Number(draft.referenceParentQty) || 1);
  const containedQtyPerParent = Math.max(
    0.001,
    Number(draft.containedQtyPerParent) || 1
  );
  const containedUnitLabel = draft.containedUnitLabel.trim() || 'pcs';
  const smallestChildUnit = draft.smallestChildUnit.trim() || 'pcs';
  const smallestChildValue = Math.max(
    0.0001,
    Number(draft.smallestChildValue) || 1
  );
  const unitFamily: UnitFamily = detectUnitFamily(containedUnitLabel);
  const conversionToBase = getUnitConversionToStandardBase(
    containedQtyPerParent,
    containedUnitLabel
  );

  const rawCost = Math.max(0, Number(draft.referenceCost) || 0);
  let totalReferenceCost = 0;
  if (rawCost > 0) {
    if (draft.costReferenceMode === 'parent') {
      totalReferenceCost = rawCost;
    } else {
      const childConv = getUnitConversionToStandardBase(
        smallestChildValue,
        smallestChildUnit
      );
      const baseCostPer1 = childConv > 0 ? rawCost / childConv : rawCost;
      totalReferenceCost = roundCostPrecision(
        baseCostPer1 * referenceParentQty * conversionToBase,
        4
      );
    }
  }

  return {
    parentUnitName,
    referenceParentQty,
    containedQtyPerParent,
    containedUnitLabel,
    conversionToBase,
    totalReferenceCost,
    smallestChildValue,
    smallestChildUnit,
    unitFamily,
  };
}

export function computeBaseCostPer1FromSection2(draft: Section2Draft): number {
  const cfg = buildParentConfigFromSection2(draft);
  const totalBase = cfg.referenceParentQty * cfg.conversionToBase;
  if (cfg.totalReferenceCost <= 0 || totalBase <= 0) return 0;
  return roundCostPrecision(cfg.totalReferenceCost / totalBase, 4);
}

export function buildChildUnitDraftsFromSection2(
  draft: Section2Draft,
  existingRows: ChildUnitRowDraft[] = []
): ChildUnitRowDraft[] {
  const cfg = buildParentConfigFromSection2(draft);
  const interQty = Math.max(0, Number(draft.intermediateQtyPerChild) || 0);
  const intermediateUnit =
    draft.intermediateName.trim() && interQty > 1
      ? { name: draft.intermediateName.trim(), qtyPerChild: interQty }
      : undefined;

  const generated = generateSection3Units(cfg, intermediateUnit);
  const standardUnitLabel = getStandardBaseUnitLabel(
    cfg.unitFamily,
    cfg.smallestChildUnit
  );

  return generated.map((u, idx) => {
    const prevMatch = existingRows.find(
      (r) =>
        r.rowId === u.id ||
        Math.abs(r.conversion - u.conversion) < 1e-4
    );
    const isLockedBase =
      Boolean(u.isMandatoryTemplate) &&
      (idx === 0 || (idx === 1 && generated[0].conversion < 1 && u.conversion === 1));

    return {
      rowId: u.id,
      name: u.label,
      shortLabel: u.shortLabel,
      qtyPerRef: String(u.conversion),
      refRowId: '',
      baseReferenceLabel:
        u.baseReferenceLabel ?? `${u.conversion} ${standardUnitLabel}`,
      conversion: u.conversion,
      costPrice: u.costPrice,
      sellPrice: prevMatch?.sellPrice ?? (u.price > 0 ? String(u.price) : ''),
      barcode: prevMatch?.barcode ?? u.barcode ?? '',
      isMandatoryTemplate: Boolean(u.isMandatoryTemplate),
      isParentUnitRow: Boolean(u.isParentUnitRow),
      isLockedBase,
    };
  });
}

export function recalculateChildUnitRows(
  rows: ChildUnitRowDraft[],
  baseCostPer1: number
): ChildUnitRowDraft[] {
  const updated: ChildUnitRowDraft[] = [];
  for (const row of rows) {
    let conversion = row.conversion;
    let baseReferenceLabel = row.baseReferenceLabel;

    if (row.refRowId) {
      const refRow = updated.find((r) => r.rowId === row.refRowId);
      const mult = Math.max(0.01, Number(row.qtyPerRef) || 1);
      if (refRow) {
        conversion = roundCostPrecision(refRow.conversion * mult, 4);
        baseReferenceLabel = `${mult} ${refRow.name}`;
      }
    }

    const costPrice =
      baseCostPer1 > 0
        ? roundCostPrecision(baseCostPer1 * conversion, 4)
        : 0;

    updated.push({
      ...row,
      conversion,
      baseReferenceLabel,
      costPrice,
    });
  }
  return updated;
}

export function createZeroBranchStock(
  rows: ChildUnitRowDraft[],
  branches: BranchInfo[]
): BranchMultiUnitStock {
  const makeEntry = () => {
    const entry: Record<string, string> = {};
    rows
      .filter((r) => r.conversion >= 1)
      .forEach((r) => {
        entry[r.rowId] = '0';
      });
    return entry;
  };
  const stocks: BranchMultiUnitStock = {};
  for (const branch of branches) {
    stocks[branch.id] = makeEntry();
  }
  return stocks;
}

export function computeBranchInitialStockBase(
  branchId: BranchId,
  branchUnitStocks: BranchMultiUnitStock,
  rows: ChildUnitRowDraft[]
): number {
  const entry = branchUnitStocks[branchId] ?? {};
  return rows
    .filter((r) => r.conversion >= 1)
    .reduce((sum, r) => {
      const qty = Math.max(0, Number(entry[r.rowId]) || 0);
      return sum + Math.round(qty * r.conversion);
    }, 0);
}

export function buildInitial4SectionState(
  editingProduct: Product | null,
  categories: ProductCategory[],
  defaultSupplierId: string,
  branches: BranchInfo[]
) {
  if (!editingProduct) {
    const emptyBranchStocks: BranchMultiUnitStock = {};
    for (const b of branches) {
      emptyBranchStocks[b.id] = {};
    }
    const defaultSection2: Section2Draft = {
      presetId: '',
      parentUnitName: 'Dus',
      referenceParentQty: '1',
      containedQtyPerParent: '40',
      containedUnitLabel: 'pcs',
      costReferenceMode: 'parent',
      referenceCost: '',
      smallestChildValue: '1',
      smallestChildUnit: 'pcs',
      hasVariants: false,
      intermediateName: '',
      intermediateQtyPerChild: '',
    };
    return {
      name: '',
      category: categories[0] ?? 'Sembako',
      supplierId: defaultSupplierId,
      imageUrl: '',
      minStockBase: 40,
      isBestSeller: false,
      soldCount: 0,
      section2: defaultSection2,
      hasGeneratedUnits: false,
      childRows: [] as ChildUnitRowDraft[],
      variantRows: [] as VariantRowDraft[],
      hasInitialStock: false,
      branchUnitStocks: emptyBranchStocks,
      variantBranchUnitStocks: {} as VariantBranchMultiUnitStock,
    };
  }

  const sortedUnits = [...editingProduct.units].sort(
    (a, b) => a.conversion - b.conversion
  );
  const smallestUnit = sortedUnits[0];
  const largestUnit = sortedUnits[sortedUnits.length - 1];
  const cfg = editingProduct.parentUnitConfig;

  const section2: Section2Draft = cfg
    ? {
        presetId: '',
        parentUnitName: cfg.parentUnitName,
        referenceParentQty: String(cfg.referenceParentQty || 1),
        containedQtyPerParent: String(cfg.containedQtyPerParent),
        containedUnitLabel: cfg.containedUnitLabel,
        costReferenceMode: 'parent',
        referenceCost:
          editingProduct.costStatus === 'pending' || cfg.totalReferenceCost <= 0
            ? ''
            : String(cfg.totalReferenceCost),
        smallestChildValue: String(cfg.smallestChildValue || 1),
        smallestChildUnit: cfg.smallestChildUnit || 'pcs',
        hasVariants: Boolean(editingProduct.hasVariants),
        intermediateName: '',
        intermediateQtyPerChild: '',
      }
    : {
        presetId: '',
        parentUnitName: largestUnit?.label || 'Dus',
        referenceParentQty: '1',
        containedQtyPerParent: String(largestUnit?.conversion || 1),
        containedUnitLabel: smallestUnit?.shortLabel || 'pcs',
        costReferenceMode: 'parent',
        referenceCost:
          editingProduct.costStatus === 'pending' || !largestUnit?.costPrice
            ? ''
            : String(largestUnit.costPrice),
        smallestChildValue: String(smallestUnit?.conversion || 1),
        smallestChildUnit: editingProduct.isBulk
          ? 'gram'
          : smallestUnit?.shortLabel || 'pcs',
        hasVariants: Boolean(editingProduct.hasVariants),
        intermediateName: '',
        intermediateQtyPerChild: '',
      };

  const childRows: ChildUnitRowDraft[] = sortedUnits.map((u, idx) => ({
    rowId: u.id,
    name: u.label,
    shortLabel: u.shortLabel,
    qtyPerRef: String(u.conversion),
    refRowId: '',
    baseReferenceLabel:
      u.baseReferenceLabel ??
      `${u.conversion} ${section2.smallestChildUnit}`,
    conversion: u.conversion,
    costPrice: u.costPrice,
    sellPrice: u.price > 0 ? String(u.price) : '',
    barcode: u.barcode ?? '',
    isMandatoryTemplate: Boolean(u.isMandatoryTemplate ?? idx === 0),
    isParentUnitRow: Boolean(u.isParentUnitRow),
    isLockedBase:
      idx === 0 || (idx === 1 && sortedUnits[0].conversion < 1 && u.conversion === 1),
  }));

  const variantRows: VariantRowDraft[] = (editingProduct.variants ?? []).map(
    (v) => {
      const parentUnit = childRows.find((r) => r.rowId === v.unitId);
      const inheritedPrice = Number(parentUnit?.sellPrice || 0);
      const isOverridden =
        Boolean(v.isPriceOverridden) ||
        (v.price > 0 && inheritedPrice > 0 && v.price !== inheritedPrice);
      return {
        rowId: v.id,
        variantName: v.variantName,
        unitRowId: v.unitId,
        barcode: v.barcode ?? '',
        sellPrice: isOverridden && v.price > 0 ? String(v.price) : '',
        isPriceOverridden: isOverridden,
      };
    }
  );

  const branchUnitStocks: BranchMultiUnitStock = {};
  const eligibleStockUnits = sortedUnits.filter((u) => u.conversion >= 1);
  for (const b of branches) {
    const split = decomposeStockToUnits(
      editingProduct.stockByBranch[b.id] ?? 0,
      eligibleStockUnits
    );
    const entry: Record<string, string> = {};
    for (const u of eligibleStockUnits) {
      entry[u.id] = String(split[u.id] ?? 0);
    }
    branchUnitStocks[b.id] = entry;
  }

  const variantBranchUnitStocks: VariantBranchMultiUnitStock = {};
  const variantNames = getUniqueVariantNames(editingProduct);
  for (const vName of variantNames) {
    const vBranchStocks: BranchMultiUnitStock = {};
    for (const b of branches) {
      const vStockBase = getVariantStockAtBranch(editingProduct, vName, b.id);
      const split = decomposeStockToUnits(vStockBase, eligibleStockUnits);
      const entry: Record<string, string> = {};
      for (const u of eligibleStockUnits) {
        entry[u.id] = String(split[u.id] ?? 0);
      }
      vBranchStocks[b.id] = entry;
    }
    variantBranchUnitStocks[vName] = vBranchStocks;
  }

  return {
    name: editingProduct.name,
    category: editingProduct.category,
    supplierId: editingProduct.supplierId,
    imageUrl: editingProduct.imageUrl ?? '',
    minStockBase: editingProduct.minStockBase,
    isBestSeller: Boolean(editingProduct.isBestSeller),
    soldCount: editingProduct.soldCount ?? 0,
    section2,
    hasGeneratedUnits: true,
    childRows,
    variantRows,
    hasInitialStock: false,
    branchUnitStocks,
    variantBranchUnitStocks,
  };
}

export function buildProductUnitsFromDraft(
  childRows: ChildUnitRowDraft[],
  hasVariants: boolean,
  isPendingCost: boolean
): ProductUnit[] {
  return childRows.map((r) => ({
    id: r.rowId,
    label: r.name.trim() || r.shortLabel.toUpperCase(),
    shortLabel: extractShortUnitName(r.shortLabel || r.name),
    baseReferenceLabel: r.baseReferenceLabel,
    conversion: r.conversion,
    barcode: hasVariants ? '' : r.barcode.trim(),
    price: Math.max(0, Math.round(Number(r.sellPrice) || 0)),
    costPrice: isPendingCost ? 0 : roundCostPrecision(r.costPrice, 4),
    isMandatoryTemplate: r.isMandatoryTemplate,
    isParentUnitRow: r.isParentUnitRow,
  }));
}

export function buildVariantsFromDraft(
  variantRows: VariantRowDraft[],
  builtUnits: ProductUnit[]
): ProductVariantRow[] {
  return variantRows
    .filter((v) => v.variantName.trim() !== '')
    .map((v, idx) => {
      const unit =
        builtUnits.find((u) => u.id === v.unitRowId) ?? builtUnits[0];
      const overrideNum = Math.max(0, Math.round(Number(v.sellPrice) || 0));
      const useOverride = overrideNum > 0 && overrideNum !== unit.price;
      return {
        id: v.rowId || `var-${Date.now()}-${idx}`,
        variantName: v.variantName.trim(),
        unitId: unit.id,
        unitLabel: unit.label,
        barcode: v.barcode.trim(),
        price: useOverride ? overrideNum : unit.price,
        isPriceOverridden: useOverride,
      };
    });
}
