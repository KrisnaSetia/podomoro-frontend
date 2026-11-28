import type { BranchId } from '@/src/types/auth';
import { generateEan13Barcode } from '@/src/utils/posHelpers';

export interface UnitTierDraft {
  rowId: string;
  name: string;
  qtyPerPrev: string;
  barcode: string;
  costPrice: string;
  sellPrice: string;
  manualPrice: boolean;
}

export type BranchMultiUnitStock = Record<BranchId, Record<string, string>>;

export interface ComputedTier {
  tier: UnitTierDraft;
  index: number;
  shortLabel: string;
  displayUpper: string;
  qtyPerPrevNum: number;
  totalConversion: number;
  autoCostPrice: number;
  recommendedSellPrice: number;
  effectiveSellPrice: number;
  prevDisplayUpper: string;
  baseDisplayUpper: string;
}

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

export function stripParensLabel(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*/g, '').trim();
}

export function createSingleDefaultTier(): UnitTierDraft[] {
  return [
    {
      rowId: 'tier-1',
      name: 'PCS',
      qtyPerPrev: '1',
      barcode: generateEan13Barcode(),
      costPrice: '',
      sellPrice: '',
      manualPrice: false,
    },
  ];
}

export function createEmptyBranchStock(
  tiers: UnitTierDraft[]
): BranchMultiUnitStock {
  const makeEntry = (baseDefault: number) => {
    const entry: Record<string, string> = {};
    tiers.forEach((tier, idx) => {
      entry[tier.rowId] = idx === 0 ? String(baseDefault) : '0';
    });
    return entry;
  };
  return {
    C1: makeEntry(20),
    C2: makeEntry(15),
    C3: makeEntry(10),
  };
}

export function computeTiers(effectiveTiers: UnitTierDraft[]): ComputedTier[] {
  const baseHppNum = Math.max(0, Number(effectiveTiers[0]?.costPrice) || 0);
  const baseSellNum = Math.max(0, Number(effectiveTiers[0]?.sellPrice) || 0);

  const list: ComputedTier[] = [];

  let prevConversion = 1;
  for (let i = 0; i < effectiveTiers.length; i++) {
    const tier = effectiveTiers[i];
    const shortLabel = extractShortUnitName(tier.name);
    const displayUpper = (tier.name.trim() || shortLabel).toUpperCase();
    const qtyPerPrevNum =
      i === 0 ? 1 : Math.max(1, Math.floor(Number(tier.qtyPerPrev) || 1));
    const totalConversion = i === 0 ? 1 : prevConversion * qtyPerPrevNum;
    const autoCostPrice =
      i === 0 ? baseHppNum : Math.round(baseHppNum * totalConversion);
    const recommendedSellPrice =
      i === 0 ? baseSellNum : Math.round(baseSellNum * totalConversion);
    const manualSellNum = Math.max(0, Number(tier.sellPrice) || 0);
    const effectiveSellPrice =
      i === 0
        ? baseSellNum
        : tier.manualPrice
        ? manualSellNum
        : recommendedSellPrice;

    list.push({
      tier,
      index: i,
      shortLabel,
      displayUpper,
      qtyPerPrevNum,
      totalConversion,
      autoCostPrice,
      recommendedSellPrice,
      effectiveSellPrice,
      prevDisplayUpper: i > 0 ? list[i - 1].displayUpper : '',
      baseDisplayUpper: i === 0 ? displayUpper : list[0].displayUpper,
    });

    prevConversion = totalConversion;
  }

  return list;
}
