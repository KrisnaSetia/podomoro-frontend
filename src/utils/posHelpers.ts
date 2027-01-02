import { roundCostPrecision } from '@/src/domain/unitConversion';
import type { BranchId } from '@/src/types/auth';
import type { CartItem, Product } from '@/src/types/pos';

// Re-export pure domain logic untuk kompatibilitas pemanggil existing
export {
  decomposeStockToUnits,
  detectUnitFamily,
  findProductAndUnitByBarcode,
  generateSection3Units,
  getBaseCostPerStandardUnit,
  getBulkKgPricing,
  getEffectiveVariantPrice,
  getPrimaryDisplayUnit,
  getReceiveUnitsForProduct,
  getSellableUnits,
  getStandardBaseUnitLabel,
  getUnitConversionToStandardBase,
  roundCostPrecision,
} from '@/src/domain/unitConversion';

export {
  buildNormalizedVariantStockMap,
  calculateMovingAverageCost,
  evaluateUnitMarginWarnings,
  evaluateVariantMarginWarnings,
  getEffectiveBaseCostForVariant,
  getEffectiveUnitCostForVariant,
  getTotalStockAllBranches,
  getTotalStockAllBranchesForVariant,
  getUniqueVariantNames,
  getVariantStockAtBranch,
  isVariantPendingCost,
  recomputeTotalStockByBranch,
} from '@/src/domain/inventoryMath';

export {
  calculateBulkWeightPrice,
  calculateCartTotals,
  evaluateCartDiscountGuard,
  evaluateNegotiatedPrice,
  roundUpToNearest50,
  type DiscountGuardResult,
  type NegotiatedStatus,
} from '@/src/domain/pricingGuard';

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return `Rp ${rounded.toLocaleString('id-ID')}`;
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
    const majUnit = isVol ? 'L' : 'kg';
    const pLabel = parentCfg?.parentUnitName.trim().toLowerCase() ?? '';
    const isDistinctLargerParent =
      Boolean(parentCfg) &&
      parentCfg!.conversionToBase > 1000 &&
      pLabel !== '' &&
      pLabel !== majUnit.toLowerCase() &&
      pLabel !== 'kilogram' &&
      pLabel !== 'liter';

    if (parentCfg && isDistinctLargerParent) {
      const parentKg = parentCfg.conversionToBase / 1000;
      if (totalMajor >= parentKg) {
        const parentCount = Math.floor(totalMajor / parentKg);
        const remMajor = Number((totalMajor - parentCount * parentKg).toFixed(3));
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

    return `${Number(totalMajor.toFixed(3)).toString().replace('.', ',')} ${isVol ? 'L' : 'kg'}`;
  }

  if (stockBase <= 0) return 'Stok habis';

  const unitsForDisplay = [...product.units].filter((u) => u.conversion >= 1);
  if (
    product.parentUnitConfig &&
    product.parentUnitConfig.conversionToBase > 1 &&
    !unitsForDisplay.some(
      (u) =>
        Math.abs(u.conversion - product.parentUnitConfig!.conversionToBase) < 1e-4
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

export function formatMultiUnitStock(
  product: Product,
  branchId: BranchId
): string {
  return formatStockBaseWithUnits(product.stockByBranch[branchId] ?? 0, product);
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

export function formatCartItemQtyLabel(
  item: Pick<CartItem, 'qty' | 'unitLabel' | 'isBulk'>
): string {
  if (item.isBulk) {
    return formatWeightKg(item.qty);
  }
  const label = item.unitLabel.trim();
  if (/^\d/.test(label)) {
    return `${item.qty} × ${label}`;
  }
  return `${item.qty} ${label}`;
}

export function isNominalBulkItem(
  item: Pick<CartItem, 'isBulk' | 'isNegotiated' | 'nominalAmount'>
): boolean {
  return Boolean(
    item.isBulk && !item.isNegotiated && item.nominalAmount && item.nominalAmount > 0
  );
}

export function formatCartItemRateLabel(
  item: Pick<
    CartItem,
    | 'unitPrice'
    | 'unitLabel'
    | 'isBulk'
    | 'nominalAmount'
    | 'isNegotiated'
    | 'negotiatedPackQty'
    | 'negotiatedPackPrice'
  >
): string {
  if (isNominalBulkItem(item) && item.nominalAmount) {
    return `Nominal ${formatRupiah(item.nominalAmount)}`;
  }
  if (
    item.isNegotiated &&
    item.negotiatedPackQty &&
    item.negotiatedPackPrice &&
    (item.isBulk || item.negotiatedPackQty > 1)
  ) {
    const packLabel = formatCartItemQtyLabel({
      qty: item.negotiatedPackQty,
      unitLabel: item.unitLabel,
      isBulk: item.isBulk,
    });
    return `${formatRupiah(item.negotiatedPackPrice)} / ${packLabel}`;
  }
  return `${formatRupiah(item.unitPrice)} / ${item.unitLabel}`;
}

export function generateEan13Barcode(): string {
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

export function generateUuidV4(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function formatCurrentTimestamp(now = new Date()): string {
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

const OFFLINE_RECEIPT_FIRST_CHARS = '23456789';
const RECEIPT_RANDOM_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateOfflineReceiptNumber(branchShortCode: string, when = new Date()): string {
  const code = branchShortCode.trim().toUpperCase() || 'CB';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(when);
  const yyyy = parts.find((p) => p.type === 'year')?.value ?? '';
  const mm = parts.find((p) => p.type === 'month')?.value ?? '';
  const dd = parts.find((p) => p.type === 'day')?.value ?? '';

  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = OFFLINE_RECEIPT_FIRST_CHARS[bytes[0] % OFFLINE_RECEIPT_FIRST_CHARS.length];
  for (let i = 1; i < 6; i++) {
    suffix += RECEIPT_RANDOM_CHARS[bytes[i] % RECEIPT_RANDOM_CHARS.length];
  }

  return `INV-${code}-${yyyy}${mm}${dd}-${suffix}`;
}

export function getTodayIsoDate(now = new Date()): string {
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
