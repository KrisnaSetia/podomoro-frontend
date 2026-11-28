import type { BranchId, UserRole } from '../types/auth';
import type { CartDiscount, CartItem, Product, ProductUnit } from '../types/pos';

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return `Rp ${rounded.toLocaleString('id-ID')}`;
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
  product: Pick<Product, 'isBulk' | 'units'>
): string {
  if (product.isBulk) {
    const totalKg = stockBase / 1000;
    if (totalKg <= 0) return 'Stok habis';
    if (totalKg >= 50) {
      const karung = Math.floor(totalKg / 50);
      const remKg = Number((totalKg - karung * 50).toFixed(2));
      return remKg > 0
        ? `${karung} karung ${remKg.toString().replace('.', ',')} kg`
        : `${karung} karung`;
    }
    return `${Number(totalKg.toFixed(2)).toString().replace('.', ',')} kg`;
  }

  if (stockBase <= 0) return 'Stok habis';

  const sortedUnits = [...product.units].sort(
    (a, b) => b.conversion - a.conversion
  );

  let remaining = Math.floor(stockBase);
  const parts: string[] = [];

  for (const unit of sortedUnits) {
    if (unit.conversion > 0 && remaining >= unit.conversion) {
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
  product: Pick<Product, 'isBulk' | 'units'>
): string {
  if (deltaBase === 0) return '0';
  const sign = deltaBase > 0 ? '+' : '-';
  return `${sign}${formatStockBaseWithUnits(Math.abs(deltaBase), product)}`;
}

export function decomposeStockToUnits(
  stockBase: number,
  units: Pick<ProductUnit, 'id' | 'conversion'>[]
): Record<string, number> {
  const sorted = [...units].sort((a, b) => b.conversion - a.conversion);
  let remaining = Math.max(0, Math.floor(stockBase));
  const result: Record<string, number> = {};

  for (const unit of sorted) {
    if (unit.conversion > 0) {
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
): { product: Product; unit: ProductUnit } | null {
  const cleaned = rawBarcode.trim().toLowerCase();
  if (!cleaned) return null;

  // Priority 1: exact match on unit-level barcode (product_uoms)
  for (const product of products) {
    for (const unit of product.units) {
      if (unit.barcode && unit.barcode.trim().toLowerCase() === cleaned) {
        return { product, unit };
      }
    }
  }

  // Fallback: product-level barcode maps to base unit
  for (const product of products) {
    if (product.barcode.trim().toLowerCase() === cleaned) {
      return { product, unit: product.units[0] };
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

export type NegotiatedStatus = 'idle' | 'safe_high' | 'safe_warn' | 'blocked';

export function evaluateNegotiatedPrice(
  negotiatedPrice: number | null,
  standardPrice: number,
  internalCostPrice: number
): { status: NegotiatedStatus; message: string } {
  if (
    negotiatedPrice === null ||
    Number.isNaN(negotiatedPrice) ||
    negotiatedPrice <= 0
  ) {
    return { status: 'idle', message: '' };
  }

  if (negotiatedPrice >= standardPrice) {
    return {
      status: 'safe_high',
      message: 'Harga sesuai atau di atas patokan',
    };
  }

  if (negotiatedPrice >= internalCostPrice) {
    return {
      status: 'safe_warn',
      message: 'Di bawah patokan, masih dalam batas aman',
    };
  }

  return {
    status: 'blocked',
    message: 'Harga terlalu rendah',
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
  return Math.round(weighted / totalQty);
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

