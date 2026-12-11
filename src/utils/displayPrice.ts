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
