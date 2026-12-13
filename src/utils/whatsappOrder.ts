import { EMOJI } from '../data/nagriData';
import { formatRupeeAmount } from './displayPrice';

export interface WhatsAppOrderItemInput {
  shopId: string;
  shopName: string;
  name: string;
  category?: string;
  qty: number;
  /** Effective per-pack/unit selling price */
  sellingPrice: number;
  /** Original/Display per-pack/unit price (must equal sellingPrice if not discounted) */
  originalPrice?: number;
  custom?: boolean;
}

export interface WhatsAppOrderTotals {
  originalTotal: number;
  sellingTotal: number;
  totalSavings: number;
  offerDiscount: number;
  deliveryCharge: number;
  payableTotal: number;
  discountedItemCount: number;
}

export interface BuildWhatsAppOrderMessageInput {
  customerName: string;
  customerPhone: string;
  customerLocation: string;
  items: WhatsAppOrderItemInput[];
  offerLabel?: string;
  offerDiscount?: number;
  deliveryCharge?: number;
  payableTotal?: number;
  orderDate?: Date;
  deliveryOtp?: string;
  lang?: 'en' | 'hi';
}

export interface WhatsAppOrderResult {
  message: string;
  summary: string;
  hasCustom: boolean;
  totals: WhatsAppOrderTotals;
}

const KEYWORD_EMOJIS: Array<[RegExp, string]> = [
  [/pizza/i, '🍕'],
  [/burger/i, '🍔'],
  [/fries|chips|finger/i, '🍟'],
  [/sandwich/i, '🥪'],
  [/pasta|macaroni/i, '🍝'],
  [/noodle|chowmein|chumin|hakka|maggi/i, '🍜'],
  [/soup/i, '🍲'],
  [/coffee|espresso|latte|tea|chai/i, '☕'],
  [/cold drink|coke|pepsi|sprite|fanta|thums|mojito|lagoon|shake|lassi|juice|butter milk|buttermilk|soda|beverage/i, '🥤'],
  [/ice cream|kulfi|dessert|brownie|cake/i, '🍦'],
  [/chocolate|kitkat|cadbury|dairy milk/i, '🍫'],
  [/biscuit|cookie|rusk/i, '🍪'],
  [/paneer/i, '🧀'],
  [/kofta/i, '🥘'],
  [/mushroom/i, '🍄'],
  [/dal|lentil/i, '🫕'],
  [/biryani|pulow|pulao|rice/i, '🍚'],
  [/roti|naan|kulcha|chapati/i, '🫓'],
  [/paratha/i, '🥞'],
  [/dosa|idli|uttapam/i, '🫓'],
  [/salad|papad/i, '🥗'],
  [/raita|curd|milk|dahi|butter|ghee/i, '🥛'],
  [/chilli|chili|mirch/i, '🌶️'],
  [/manchurian|crispy|dragon/i, '🥡'],
  [/potato|aloo|aalu/i, '🥔'],
  [/tomato|tamatar|ketchup|sauce/i, '🍅'],
  [/onion|pyaz|piyaz/i, '🧅'],
  [/bhindi|karela|gobhi|veg|palak|matar|matter|chana|sabzi|sabji/i, '🥦'],
  [/honey/i, '🍯'],
  [/garlic|ginger|lemon/i, '🧄'],
  [/atta|flour|wheat|besan|sugar|salt|oil/i, '🌾'],
];

export function resolveItemEmoji(name: string, category?: string, shopId?: string): string {
  for (const [pattern, emoji] of KEYWORD_EMOJIS) {
    if (pattern.test(name)) {
      return emoji;
    }
  }
  if (category && EMOJI[category]) {
    return EMOJI[category];
  }
  return shopId === 'grocery' ? '🛒' : '🍽️';
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function generateDeliveryOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function formatIstOrderDateTime(date: Date): { dateStr: string; timeStr: string } {
  try {
    const dateStr = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
    const timeStr = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
      .format(date)
      .toUpperCase();
    return { dateStr, timeStr };
  } catch {
    return {
      dateStr: date.toDateString(),
      timeStr: date.toTimeString().slice(0, 5),
    };
  }
}

export function calculateWhatsAppOrderTotals(
  items: WhatsAppOrderItemInput[],
  offerDiscount = 0,
  deliveryCharge = 0,
  payableTotalOverride?: number
): WhatsAppOrderTotals {
  let rawOriginal = 0;
  let rawSelling = 0;
  let discountedItemCount = 0;

  for (const item of items) {
    if (item.custom || item.qty <= 0) continue;
    const qty = item.qty;
    const unitSelling = Math.max(0, Number.isFinite(item.sellingPrice) ? item.sellingPrice : 0);
    const candidateOriginal =
      typeof item.originalPrice === 'number' && Number.isFinite(item.originalPrice)
        ? item.originalPrice
        : unitSelling;
    const unitOriginal = candidateOriginal > unitSelling ? candidateOriginal : unitSelling;

    if (unitOriginal > unitSelling) {
      discountedItemCount += 1;
    }

    rawOriginal += unitOriginal * qty;
    rawSelling += unitSelling * qty;
  }

  const originalTotal = roundCurrency(rawOriginal);
  const sellingTotal = roundCurrency(rawSelling);
  // Total savings strictly reflects product discounts (Original Total - Actual Selling Total), never delivery fees.
  const totalSavings = roundCurrency(Math.max(0, originalTotal - sellingTotal));
  const cleanOfferDiscount = roundCurrency(Math.max(0, offerDiscount));
  const cleanDelivery = roundCurrency(Math.max(0, deliveryCharge));
  const computedPayable = roundCurrency(
    Math.max(0, sellingTotal - Math.min(sellingTotal, cleanOfferDiscount) + cleanDelivery)
  );
  const payableTotal =
    typeof payableTotalOverride === 'number' && Number.isFinite(payableTotalOverride)
      ? roundCurrency(Math.max(0, payableTotalOverride))
      : computedPayable;

  return {
    originalTotal,
    sellingTotal,
    totalSavings,
    offerDiscount: cleanOfferDiscount,
    deliveryCharge: cleanDelivery,
    payableTotal,
    discountedItemCount,
  };
}

export function buildWhatsAppOrderMessage(
  input: BuildWhatsAppOrderMessageInput
): WhatsAppOrderResult {
  const {
    customerName,
    customerPhone,
    customerLocation,
    items,
    offerLabel,
    offerDiscount = 0,
    deliveryCharge = 0,
    payableTotal: payableTotalOverride,
    orderDate = new Date(),
    deliveryOtp,
    lang = 'en',
  } = input;

  const totals = calculateWhatsAppOrderTotals(
    items,
    offerDiscount,
    deliveryCharge,
    payableTotalOverride
  );

  const notProvidedText = lang === 'hi' ? 'उपलब्ध नहीं' : 'Not provided';
  const defaultCustomerText = lang === 'hi' ? 'ग्राहक' : 'Not provided';

  const lines: string[] = [];
  lines.push('🛒 *NEW ORDER – NAGRI MART*');
  lines.push('');
  lines.push(`Customer Name: ${customerName || defaultCustomerText}`);
  lines.push(`Phone: ${customerPhone || notProvidedText}`);
  lines.push(`Location: ${customerLocation || notProvidedText}`);
  lines.push('');
  lines.push('Order Items:');

  // Group items by shop while preserving insertion order
  const grouped = new Map<string, { shopName: string; entries: WhatsAppOrderItemInput[] }>();
  for (const item of items) {
    if (item.qty <= 0) continue;
    const existing = grouped.get(item.shopId);
    if (existing) {
      existing.entries.push(item);
    } else {
      grouped.set(item.shopId, { shopName: item.shopName, entries: [item] });
    }
  }

  const summaryLines: string[] = [];
  let hasCustom = false;
  const showShopHeaders = grouped.size > 0;

  for (const { shopName, entries } of grouped.values()) {
    if (showShopHeaders && shopName) {
      lines.push('');
      lines.push(`*${shopName}*`);
    }

    for (const item of entries) {
      const emoji = resolveItemEmoji(item.name, item.category, item.shopId);
      if (item.custom) {
        hasCustom = true;
        lines.push(`${emoji} ${item.name} × ${item.qty}`);
        lines.push('Price to be confirmed');
        summaryLines.push(`${shopName}: ${item.qty} x ${item.name} – price to be confirmed`);
        continue;
      }

      const unitSelling = Math.max(0, Number.isFinite(item.sellingPrice) ? item.sellingPrice : 0);
      const candidateOriginal =
        typeof item.originalPrice === 'number' && Number.isFinite(item.originalPrice)
          ? item.originalPrice
          : unitSelling;
      const unitOriginal = candidateOriginal > unitSelling ? candidateOriginal : unitSelling;

      const lineSelling = roundCurrency(unitSelling * item.qty);
      const lineOriginal = roundCurrency(unitOriginal * item.qty);
      const lineSaved = roundCurrency(Math.max(0, lineOriginal - lineSelling));

      lines.push(`${emoji} ${item.name} × ${item.qty}`);
      if (lineSaved > 0) {
        const origStr = formatRupeeAmount(lineOriginal);
        const sellStr = formatRupeeAmount(lineSelling);
        const saveStr = formatRupeeAmount(lineSaved);
        lines.push(`~₹${origStr}~ ₹${sellStr} | Save ₹${saveStr}`);
        summaryLines.push(
          `${shopName}: ${item.qty} x ${item.name} – ₹${sellStr} (MRP ₹${origStr}, Save ₹${saveStr})`
        );
      } else {
        const sellStr = formatRupeeAmount(lineSelling);
        lines.push(`₹${sellStr}`);
        summaryLines.push(`${shopName}: ${item.qty} x ${item.name} – ₹${sellStr}`);
      }
    }
  }

  lines.push('');
  lines.push('━━━━━━━━━━━━━━');

  if (totals.totalSavings > 0) {
    lines.push(`Original Total: ~₹${formatRupeeAmount(totals.originalTotal)}~`);
  }
  lines.push(`Your Total: ₹${formatRupeeAmount(totals.sellingTotal)}`);

  if (totals.offerDiscount > 0 && offerLabel) {
    lines.push(`Offer (${offerLabel}): -₹${formatRupeeAmount(totals.offerDiscount)}`);
  }

  if (totals.deliveryCharge > 0) {
    lines.push(`Delivery Charge: ₹${formatRupeeAmount(totals.deliveryCharge)}`);
    lines.push(`*Payable Total: ₹${formatRupeeAmount(totals.payableTotal)}*`);
  } else if (totals.offerDiscount > 0) {
    lines.push(`Delivery Charge: Free`);
    lines.push(`*Payable Total: ₹${formatRupeeAmount(totals.payableTotal)}*`);
  }

  if (totals.totalSavings > 0) {
    lines.push(`🎉 YOU SAVED ₹${formatRupeeAmount(totals.totalSavings)}!`);
  }

  if (hasCustom) {
    lines.push('(Total does not include items marked price to be confirmed)');
  }

  const { dateStr, timeStr } = formatIstOrderDateTime(orderDate);
  lines.push('━━━━━━━━━━━━━━');
  lines.push(`📅 Order Date: ${dateStr}`);
  lines.push(`🕒 Order Time: ${timeStr}`);
  if (deliveryOtp) {
    lines.push(`🔐 DELIVERY OTP: ${deliveryOtp}`);
  }

  return {
    message: lines.join('\n'),
    summary: summaryLines.join('\n').slice(0, 2000),
    hasCustom,
    totals,
  };
}
