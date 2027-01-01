import type {
  ConditionGrade,
  CourierName,
  ElectronicsCategory,
  OrderQuoteResult,
  PaymentMethod,
  PriceFairness,
  PriceValidationResult,
} from '../types/marketplace';

export const ELECTRONICS_CATEGORIES: ElectronicsCategory[] = [
  'Smartphones',
  'Laptops',
  'Tablets',
  'Audio',
  'Cameras',
  'Gaming',
  'Smartwatches',
  'Accessories',
];

export const CONDITION_GRADES: ConditionGrade[] = [
  'Brand New Sealed',
  'Open Box',
  'Excellent',
  'Good',
  'Fair',
];

export const BATTERY_REQUIRED_CATEGORIES: ElectronicsCategory[] = [
  'Smartphones',
  'Laptops',
  'Tablets',
  'Smartwatches',
];

export const DEFAULT_WEIGHT_BY_CATEGORY: Record<ElectronicsCategory, number> = {
  Smartphones: 450,
  Laptops: 2100,
  Tablets: 900,
  Audio: 650,
  Cameras: 1100,
  Gaming: 4200,
  Smartwatches: 300,
  Accessories: 350,
};

export const CONDITION_MAX_MRP_RATIO: Record<ConditionGrade, number> = {
  'Brand New Sealed': 0.98,
  'Open Box': 0.9,
  Excellent: 0.82,
  Good: 0.72,
  Fair: 0.58,
};

export const CONDITION_MIN_MRP_RATIO: Record<ConditionGrade, number> = {
  'Brand New Sealed': 0.65,
  'Open Box': 0.5,
  Excellent: 0.35,
  Good: 0.25,
  Fair: 0.15,
};

export const CATEGORY_ANNUAL_DEPRECIATION: Record<ElectronicsCategory, number> = {
  Smartphones: 0.16,
  Laptops: 0.13,
  Tablets: 0.14,
  Audio: 0.15,
  Cameras: 0.08,
  Gaming: 0.1,
  Smartwatches: 0.17,
  Accessories: 0.18,
};

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function maskSerial(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (cleaned.length <= 4) return cleaned || 'N/A';
  return `•••• ${cleaned.slice(-4)}`;
}

export function roundToNearest100(value: number): number {
  return Math.max(500, Math.round(value / 100) * 100);
}

export function validateDevicePrice(params: {
  category: ElectronicsCategory;
  condition: ConditionGrade;
  mrpInr: number;
  priceInr: number;
  ageMonths: number;
  format?: 'fixed' | 'offer' | 'auction';
}): PriceValidationResult {
  const mrp = Math.max(0, Number(params.mrpInr) || 0);
  const asking = Math.max(0, Number(params.priceInr) || 0);
  const age = Math.max(0, Math.min(120, Number(params.ageMonths) || 0));

  const maxRatio = CONDITION_MAX_MRP_RATIO[params.condition];
  const minRatio = CONDITION_MIN_MRP_RATIO[params.condition];
  const annualDep = CATEGORY_ANNUAL_DEPRECIATION[params.category];

  // Age adjustment softens gently after 36 months so classic gear retains floor
  const years = Math.min(age / 12, 4);
  const ageMultiplier = Math.max(0.45, 1 - years * annualDep);

  const effectiveCapRatio =
    params.condition === 'Brand New Sealed'
      ? maxRatio
      : Math.max(minRatio + 0.18, Math.min(maxRatio, maxRatio * (0.68 + 0.32 * ageMultiplier)));

  const maxAllowedInr = mrp > 0 ? Math.max(500, Math.round((mrp * effectiveCapRatio) / 100) * 100) : 0;
  const minAllowedInr = params.format === 'auction' ? 500 : Math.max(500, Math.round((mrp * 0.1) / 100) * 100);

  const midTarget = mrp * effectiveCapRatio * 0.86;
  const suggestedMinInr = mrp > 0 ? roundToNearest100(midTarget * 0.82) : 0;
  const suggestedMaxInr = mrp > 0 ? Math.min(maxAllowedInr, roundToNearest100(midTarget * 1.08)) : 0;
  const recommendedPriceInr =
    mrp > 0 ? roundToNearest100((suggestedMinInr + suggestedMaxInr) / 2) : 0;

  const discountVsMrpPct = mrp > 0 ? Math.round(((mrp - asking) / mrp) * 100) : 0;
  const maxAllowedPctOfMrp = Math.round(effectiveCapRatio * 100);

  let priceFairness: PriceFairness = 'fair';
  if (asking > 0 && asking <= suggestedMinInr * 1.06) {
    priceFairness = 'great';
  } else if (asking >= suggestedMaxInr * 0.98) {
    priceFairness = 'near_cap';
  }

  if (mrp < 1000) {
    return {
      allowed: false,
      suggestedMinInr: 0,
      suggestedMaxInr: 0,
      minAllowedInr: 500,
      maxAllowedInr: 0,
      recommendedPriceInr: 0,
      priceFairness: 'fair',
      discountVsMrpPct: 0,
      maxAllowedPctOfMrp,
      reason: 'Enter a realistic Original MRP of at least ₹1,000 for electronics.',
    };
  }

  if (asking < 500) {
    return {
      allowed: false,
      suggestedMinInr,
      suggestedMaxInr,
      minAllowedInr: 500,
      maxAllowedInr,
      recommendedPriceInr,
      priceFairness,
      discountVsMrpPct,
      maxAllowedPctOfMrp,
      reason: 'Minimum listing or starting price is ₹500 to prevent spam listings.',
    };
  }

  if (asking >= mrp && params.condition !== 'Brand New Sealed') {
    return {
      allowed: false,
      suggestedMinInr,
      suggestedMaxInr,
      minAllowedInr,
      maxAllowedInr,
      recommendedPriceInr,
      priceFairness: 'near_cap',
      discountVsMrpPct,
      maxAllowedPctOfMrp,
      reason: `Pre-owned ${params.condition.toLowerCase()} devices cannot be priced at or above original MRP (${formatINR(mrp)}). Maximum allowed is ${formatINR(maxAllowedInr)}.`,
    };
  }

  if (asking > maxAllowedInr) {
    return {
      allowed: false,
      suggestedMinInr,
      suggestedMaxInr,
      minAllowedInr,
      maxAllowedInr,
      recommendedPriceInr,
      priceFairness: 'near_cap',
      discountVsMrpPct,
      maxAllowedPctOfMrp,
      reason: `Exceeds Pukka's fair-market cap (${maxAllowedPctOfMrp}% of MRP) for a ${age}-month-old ${params.condition.toLowerCase()} ${params.category.toLowerCase()} device. Set ${formatINR(maxAllowedInr)} or lower.`,
    };
  }

  if (params.format !== 'auction' && asking < minAllowedInr) {
    return {
      allowed: false,
      suggestedMinInr,
      suggestedMaxInr,
      minAllowedInr,
      maxAllowedInr,
      recommendedPriceInr,
      priceFairness: 'great',
      discountVsMrpPct,
      maxAllowedPctOfMrp,
      reason: `Price looks unusually low (below ${formatINR(minAllowedInr)}). For lower starting prices, use a Timed Auction instead.`,
    };
  }

  const label =
    priceFairness === 'great'
      ? `Great deal — ${discountVsMrpPct}% below MRP`
      : priceFairness === 'near_cap'
        ? `Fair, near cap — ${discountVsMrpPct}% below MRP`
        : `Fair market — ${discountVsMrpPct}% below MRP`;

  return {
    allowed: true,
    suggestedMinInr,
    suggestedMaxInr,
    minAllowedInr,
    maxAllowedInr,
    recommendedPriceInr,
    priceFairness,
    discountVsMrpPct,
    maxAllowedPctOfMrp,
    reason: label,
  };
}

export function getMinOfferFloor(askingPriceInr: number): number {
  return Math.max(500, Math.round((askingPriceInr * 0.6) / 100) * 100);
}

export function getHubForPinCode(pinCode: string): { hubName: string; routingCode: string; hubAddress: string } {
  const prefix = (pinCode || '560001').trim().charAt(0);
  switch (prefix) {
    case '1':
    case '2':
      return {
        hubName: 'Pukka Verification Hub — NCR Gurugram',
        routingCode: 'DEL-HUB-02',
        hubAddress: 'Plot 42, Udyog Vihar Phase IV, Gurugram, Haryana 122015',
      };
    case '4':
      return {
        hubName: 'Pukka Verification Hub — Mumbai Andheri',
        routingCode: 'BOM-HUB-01',
        hubAddress: 'Unit 7, Marol MIDC Industrial Estate, Mumbai, Maharashtra 400093',
      };
    case '5':
      return {
        hubName: 'Pukka Verification Hub — Bengaluru Koramangala',
        routingCode: 'BLR-HUB-04',
        hubAddress: 'No. 18, 80 Feet Road, Koramangala 4th Block, Bengaluru, Karnataka 560034',
      };
    case '6':
      return {
        hubName: 'Pukka Verification Hub — Chennai Guindy',
        routingCode: 'MAA-HUB-05',
        hubAddress: 'SIDCO Tech Park Block C, Guindy, Chennai, Tamil Nadu 600032',
      };
    case '7':
      return {
        hubName: 'Pukka Verification Hub — Kolkata Salt Lake',
        routingCode: 'CCU-HUB-06',
        hubAddress: 'Sector V Electronics Complex, Bidhannagar, Kolkata, West Bengal 700091',
      };
    default:
      return {
        hubName: 'Pukka Verification Hub — Hyderabad HITEC',
        routingCode: 'HYD-HUB-03',
        hubAddress: 'Building 9, Madhapur Tech Lane, Hyderabad, Telangana 500081',
      };
  }
}

export function selectCourierForShipment(weightGrams: number, declaredValueInr: number): CourierName {
  if (declaredValueInr >= 45000) return 'BlueDart';
  if (weightGrams >= 2500) return 'Delhivery';
  if (declaredValueInr >= 15000) return 'DTDC';
  return 'Xpressbees';
}

export function calculateOrderQuote(params: {
  itemPriceInr: number;
  weightGrams: number;
  pinCode: string;
  paymentMethod: PaymentMethod;
}): OrderQuoteResult {
  const itemPrice = Math.max(0, Math.round(params.itemPriceInr));
  // 2% escrow + verification hub fee, capped at ₹1,499
  const escrowFeeInr = Math.min(1499, Math.max(199, Math.round(itemPrice * 0.02)));
  // Weight-based insured courier fee
  const shippingFeeInr =
    params.weightGrams <= 500
      ? 149
      : params.weightGrams <= 1500
        ? 229
        : params.weightGrams <= 3000
          ? 349
          : 449;
  // 18% GST applies only to platform escrow/logistics service fees
  const gstInr = Math.round((escrowFeeInr + shippingFeeInr) * 0.18);
  const totalInr = itemPrice + escrowFeeInr + shippingFeeInr + gstInr;
  const codAdvanceInr = params.paymentMethod === 'COD' ? Math.min(2000, Math.round(totalInr * 0.1)) : 0;
  const hub = getHubForPinCode(params.pinCode);

  return {
    itemPriceInr: itemPrice,
    escrowFeeInr,
    shippingFeeInr,
    gstInr,
    totalInr,
    codAdvanceInr,
    estimatedDays: hub.routingCode.startsWith('BLR') || hub.routingCode.startsWith('BOM') ? '3–5 business days' : '4–6 business days',
    hubName: hub.hubName,
  };
}

export function formatCountdown(endIso?: string, nowMs: number = Date.now()): {
  label: string;
  urgent: boolean;
  ended: boolean;
} {
  if (!endIso) return { label: '—', urgent: false, ended: false };
  const diff = new Date(endIso).getTime() - nowMs;
  if (diff <= 0) return { label: 'Ended', urgent: false, ended: true };

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);

  if (days > 0) {
    return { label: `${days}d ${hours}h`, urgent: false, ended: false };
  }
  if (hours > 0) {
    return { label: `${hours}h ${mins}m ${secs}s`, urgent: hours < 3, ended: false };
  }
  return { label: `${mins}m ${secs}s`, urgent: true, ended: false };
}

export function isValidPinCode(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pin.trim());
}

export function isValidPhone(phone: string): boolean {
  return /^[6-9][0-9]{9}$/.test(phone.replace(/\D/g, '').slice(-10));
}

export function getFairnessLabel(fairness: PriceFairness): string {
  switch (fairness) {
    case 'great':
      return 'Great Price';
    case 'near_cap':
      return 'Near MRP Cap';
    default:
      return 'Fair Market';
  }
}

export function getNextBidMinimum(currentBid: number): number {
  if (currentBid < 5000) return currentBid + 250;
  if (currentBid < 25000) return currentBid + 500;
  if (currentBid < 75000) return currentBid + 1000;
  return currentBid + 2000;
}
