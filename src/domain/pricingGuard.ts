import type { UserRole } from '@/src/types/auth';
import type { CartDiscount, CartItem } from '@/src/types/pos';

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
  if (
    Math.abs(weightKg - 0.5) < 1e-6 ||
    Math.abs(weightKg - 0.25) < 1e-6
  ) {
    return roundUpToNearest50(raw);
  }
  return Math.round(raw);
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
 * Pengaman diskon nota:
 * - Role kasir dibatasi maksimal 10%; Admin bebas selama lolos margin guard.
 * - Memblokir diskon bila ada item berstatus costStatus === 'pending'.
 * - Memblokir diskon bila harga bersih per unit dasar jatuh di bawah HPP internal.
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
