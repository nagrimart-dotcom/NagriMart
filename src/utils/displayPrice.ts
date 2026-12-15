export interface DisplayPriceMetrics {
  displayPrice: number;
  sellingPrice: number;
  savedAmount: number;
  discountPercent: number;
}

export function formatRupeeAmount(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Validates an optional Display Price (original/MRP strikethrough price) against the
 * active Selling Price and calculates discount percentage and saved amount.
 * Returns null whenever displayPrice is absent, invalid, or not strictly higher than sellingPrice.
 */
export function getDisplayPriceMetrics(
  displayPrice: number | null | undefined,
  sellingPrice: number | null | undefined
): DisplayPriceMetrics | null {
  if (
    typeof displayPrice !== 'number' ||
    !Number.isFinite(displayPrice) ||
    displayPrice <= 0 ||
    typeof sellingPrice !== 'number' ||
    !Number.isFinite(sellingPrice) ||
    sellingPrice <= 0 ||
    displayPrice <= sellingPrice
  ) {
    return null;
  }

  const savedAmount = Math.round((displayPrice - sellingPrice) * 100) / 100;
  const discountPercent = Math.round(((displayPrice - sellingPrice) / displayPrice) * 100);

  return {
    displayPrice: Math.round(displayPrice * 100) / 100,
    sellingPrice: Math.round(sellingPrice * 100) / 100,
    savedAmount,
    discountPercent: Math.max(1, discountPercent),
  };
}

/**
 * Computes Nagri Mart's crossed-out regular price from an original restaurant selling price
 * by applying the Super Admin global markup percentage and rounding UP to the next ₹10.
 * Uses integer basis-point arithmetic to avoid IEEE-754 inaccuracies (e.g. 100 * 1.1 === 110).
 * Always derives from the original restaurant selling price (never compounds).
 */
export function calculateGlobalRestaurantRegularPrice(
  sellingPrice: number | null | undefined,
  enabled: boolean,
  percent: number
): number | undefined {
  if (
    !enabled ||
    typeof sellingPrice !== 'number' ||
    !Number.isFinite(sellingPrice) ||
    sellingPrice <= 0 ||
    typeof percent !== 'number' ||
    !Number.isFinite(percent) ||
    percent <= 0
  ) {
    return undefined;
  }

  const exactIncreased = Math.round(sellingPrice * (100 + percent) * 100) / 10000;
  const roundedUpToTen = Math.ceil(exactIncreased / 10) * 10;
  return roundedUpToTen > sellingPrice ? roundedUpToTen : undefined;
}

/**
 * Resolves the crossed-out regular price for a restaurant dish, combining any explicit
 * manual regular price (when an item-level discount exists) with the active Global
 * Restaurant Discount Pricing calculation without altering the active selling price.
 */
export function resolveRestaurantDisplayRegularPrice(params: {
  sellingPrice: number | null | undefined;
  manualRegularPrice?: number | null;
  manualDiscountPrice?: number | null;
  globalRegularPrice?: number | null;
}): number | undefined {
  const { sellingPrice, manualRegularPrice, manualDiscountPrice, globalRegularPrice } = params;
  if (typeof sellingPrice !== 'number' || !Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    return undefined;
  }

  let effectiveRegular = sellingPrice;

  if (
    typeof manualDiscountPrice === 'number' &&
    Number.isFinite(manualDiscountPrice) &&
    typeof manualRegularPrice === 'number' &&
    Number.isFinite(manualRegularPrice) &&
    manualDiscountPrice < manualRegularPrice &&
    manualRegularPrice > effectiveRegular
  ) {
    effectiveRegular = manualRegularPrice;
  }

  if (
    typeof globalRegularPrice === 'number' &&
    Number.isFinite(globalRegularPrice) &&
    globalRegularPrice > effectiveRegular
  ) {
    effectiveRegular = globalRegularPrice;
  }

  return effectiveRegular > sellingPrice ? effectiveRegular : undefined;
}

