import type {
  GroceryCatalogItem,
  LiveRestaurant,
  LiveRestaurantFood,
  LooseGroceryItem,
} from '../contexts/StoreConfigContext';
import { GROCERY_PHOTOS } from './nagriData';

export type SmartComboSourceType = 'grocery' | 'loose_grocery' | 'restaurant';

export interface SmartComboComponent {
  sourceType: SmartComboSourceType;
  shopId: string; // 'grocery' | 'loose_grocery' | restaurantId (e.g., 'fv', 'sw')
  shopName: string;
  shopNameHi?: string;
  productId: string;
  foodDocId?: string;
  name: string;
  nameHi?: string;
  imageUrl?: string;
  unitPrice: number;
  qty: number;
  unitLabel?: string;
}

export interface SmartComboRecord {
  comboId: string;
  title: string;
  titleHi?: string;
  description?: string;
  descriptionHi?: string;
  imageUrl?: string;
  items: SmartComboComponent[];
  originalTotalPrice: number;
  comboPrice: number;
  savingsAmount: number;
  discountPercent: number;
  commissionRateOverride?: number;
  isPublished: boolean;
  isActive: boolean;
  sortOrder?: number;
  createdByUid?: string;
  updatedByUid?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface SmartComboStockRequirement {
  collection: 'groceryProducts' | 'looseGroceryProducts' | 'restaurantFoods';
  docId: string;
  shopId: string;
  productName: string;
  qtyPerCombo: number;
  currentStockQty?: number;
}

export interface EvaluatedSmartComboItem extends SmartComboComponent {
  liveUnitPrice: number;
  liveAvailable: boolean;
  liveEnabled: boolean;
  liveStockQty?: number;
  liveImageUrl?: string;
  isRestaurantClosed: boolean;
  unavailabilityReason?: string;
}

export interface EvaluatedSmartCombo {
  combo: SmartComboRecord;
  items: EvaluatedSmartComboItem[];
  liveOriginalTotalPrice: number;
  comboPrice: number;
  savingsAmount: number;
  discountPercent: number;
  isPublishedAndActive: boolean;
  isLiveAvailable: boolean;
  maxPurchasableQty: number | null;
  unavailableReasons: string[];
  participatingRestaurantIds: string[];
  collageImages: string[];
  stockRequirements: SmartComboStockRequirement[];
}

export interface ComboSellerAllocation {
  shopId: string;
  shopName: string;
  grossOriginalAmount: number;
  allocatedComboRevenue: number;
  commissionRate: number;
  commissionAmount: number;
  netSellerEarnings: number;
}

export interface OrderComboSummary {
  comboId: string;
  comboName: string;
  quantity: number;
  originalUnitPrice: number;
  comboUnitPrice: number;
  lineTotal: number;
  componentsSummary: string;
  components: Array<{
    sourceType: SmartComboSourceType;
    shopId: string;
    shopName: string;
    productId: string;
    name: string;
    qty: number;
    unitPrice: number;
  }>;
}

export interface OrderStockDeduction {
  collection:
    | 'groceryProducts'
    | 'looseGroceryProducts'
    | 'streetFoodProducts'
    | 'restaurantFoods';
  docId: string;
  qty: number;
  shopId: string;
}

export function roundCurrency(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100) / 100;
}

export function computeComboSavingsMetrics(originalTotalPrice: number, comboPrice: number) {
  const safeOrig = Math.max(0, roundCurrency(originalTotalPrice));
  const safeCombo = Math.max(0, roundCurrency(comboPrice));
  if (safeOrig <= 0 || safeCombo <= 0 || safeCombo >= safeOrig) {
    return {
      originalTotalPrice: safeOrig,
      comboPrice: safeCombo,
      savingsAmount: 0,
      discountPercent: 0,
    };
  }
  const savingsAmount = roundCurrency(safeOrig - safeCombo);
  const discountPercent = Math.max(1, Math.min(99, Math.round((savingsAmount / safeOrig) * 100)));
  return {
    originalTotalPrice: safeOrig,
    comboPrice: safeCombo,
    savingsAmount,
    discountPercent,
  };
}

export function evaluateSmartCombo(
  combo: SmartComboRecord,
  allGroceryItems: GroceryCatalogItem[],
  allLooseGroceryItems: LooseGroceryItem[],
  allRestaurants: LiveRestaurant[]
): EvaluatedSmartCombo {
  const groceryById = new Map<string, GroceryCatalogItem>();
  for (const g of allGroceryItems) {
    groceryById.set(String(g.id), g);
  }
  const looseById = new Map<string, LooseGroceryItem>();
  for (const lg of allLooseGroceryItems) {
    looseById.set(String(lg.id), lg);
  }
  const restById = new Map<string, LiveRestaurant>();
  const dishByCompositeKey = new Map<string, { rest: LiveRestaurant; dish: LiveRestaurantFood }>();
  for (const r of allRestaurants) {
    restById.set(r.id, r);
    for (const m of r.allMenu) {
      dishByCompositeKey.set(`${r.id}|${String(m.id)}`, { rest: r, dish: m });
    }
  }

  const unavailableReasons: string[] = [];
  const participatingRestSet = new Set<string>();
  const collageImageSet = new Set<string>();
  const stockRequirements: SmartComboStockRequirement[] = [];
  const evaluatedItems: EvaluatedSmartComboItem[] = [];

  let liveOriginalTotal = 0;
  let minStockCap: number | null = null;

  if (combo.items.length === 0) {
    unavailableReasons.push('No products configured in this combo');
  }

  for (const comp of combo.items) {
    const reqQty = Math.max(1, Math.round(Number(comp.qty) || 1));
    let liveUnitPrice = Math.max(0, Number(comp.unitPrice) || 0);
    let liveAvailable = false;
    let liveEnabled = false;
    let liveStockQty: number | undefined;
    let liveImageUrl = comp.imageUrl;
    let isRestaurantClosed = false;
    let reason: string | undefined;

    if (comp.sourceType === 'grocery') {
      const g = groceryById.get(String(comp.productId));
      if (!g || g.deleted) {
        reason = `${comp.name} was removed from catalog`;
      } else {
        liveUnitPrice =
          g.discountPrice !== undefined && g.discountPrice < g.regularPrice
            ? g.discountPrice
            : Number(g.f ?? g.regularPrice ?? comp.unitPrice ?? 0);
        liveEnabled = Boolean(g.enabled);
        liveAvailable = Boolean(g.available && g.enabled);
        liveStockQty = g.stockQty;
        liveImageUrl = g.imageUrl || GROCERY_PHOTOS[String(g.id)] || comp.imageUrl;

        if (!g.enabled) {
          reason = `${g.n} is currently disabled`;
        } else if (!g.available) {
          reason = `${g.n} is out of stock`;
        } else if (g.stockQty !== undefined && g.stockQty < reqQty) {
          liveAvailable = false;
          reason = `${g.n} has insufficient stock (${g.stockQty} left, needs ${reqQty})`;
        }

        if (g.hasOverride || g.stockQty !== undefined) {
          stockRequirements.push({
            collection: 'groceryProducts',
            docId: String(g.id),
            shopId: 'grocery',
            productName: g.n,
            qtyPerCombo: reqQty,
            currentStockQty: g.stockQty,
          });
        }
      }
    } else if (comp.sourceType === 'loose_grocery') {
      const lg = looseById.get(String(comp.productId));
      if (!lg || lg.deleted) {
        reason = `${comp.name} was removed from loose grocery`;
      } else {
        liveUnitPrice =
          lg.discountPrice !== undefined && lg.discountPrice < lg.regularPrice
            ? lg.discountPrice
            : Number(lg.price ?? comp.unitPrice ?? 0);
        liveEnabled = Boolean(lg.enabled);
        liveAvailable = Boolean(lg.available && lg.enabled);
        liveStockQty = lg.stockQty;
        liveImageUrl = lg.imageUrl || comp.imageUrl;

        if (!lg.enabled) {
          reason = `${lg.n} is currently disabled`;
        } else if (!lg.available) {
          reason = `${lg.n} is out of stock`;
        } else if (lg.stockQty !== undefined && lg.stockQty < reqQty) {
          liveAvailable = false;
          reason = `${lg.n} has insufficient stock (${lg.stockQty} left, needs ${reqQty})`;
        }

        if (lg.hasOverride || lg.stockQty !== undefined) {
          stockRequirements.push({
            collection: 'looseGroceryProducts',
            docId: String(lg.id),
            shopId: 'loose_grocery',
            productName: lg.n,
            qtyPerCombo: reqQty,
            currentStockQty: lg.stockQty,
          });
        }
      }
    } else {
      const rest = restById.get(comp.shopId);
      const found = dishByCompositeKey.get(`${comp.shopId}|${String(comp.productId)}`);
      if (!rest || rest.deleted || !rest.enabled) {
        reason = `${comp.shopName} is currently unavailable`;
      } else if (!found) {
        reason = `${comp.name} (${comp.shopName}) was removed from menu`;
      } else {
        const dish = found.dish;
        participatingRestSet.add(rest.id);
        liveUnitPrice =
          dish.discountPrice !== undefined && dish.discountPrice < dish.regularPrice
            ? dish.discountPrice
            : Number(dish.f ?? dish.regularPrice ?? comp.unitPrice ?? 0);
        liveEnabled = Boolean(dish.enabled && rest.enabled);
        isRestaurantClosed = !rest.isOpen;
        liveAvailable = Boolean(rest.isOpen && dish.available && dish.enabled);
        liveStockQty = dish.stockQty;
        liveImageUrl =
          dish.imageUrl || rest.photos[String(dish.id)] || comp.imageUrl;

        if (!rest.isOpen) {
          reason = `${rest.name} is currently closed`;
        } else if (!dish.enabled) {
          reason = `${dish.n} (${rest.name}) is disabled`;
        } else if (!dish.available) {
          reason = `${dish.n} (${rest.name}) is out of stock`;
        } else if (dish.stockQty !== undefined && dish.stockQty < reqQty) {
          liveAvailable = false;
          reason = `${dish.n} (${rest.name}) has insufficient stock (${dish.stockQty} left, needs ${reqQty})`;
        }

        if (dish.hasOverride || dish.stockQty !== undefined) {
          stockRequirements.push({
            collection: 'restaurantFoods',
            docId: dish.foodDocId,
            shopId: rest.id,
            productName: dish.n,
            qtyPerCombo: reqQty,
            currentStockQty: dish.stockQty,
          });
        }
      }
    }

    if (liveUnitPrice <= 0) {
      liveAvailable = false;
      if (!reason) reason = `${comp.name} does not have a valid selling price`;
    }

    if (liveStockQty !== undefined && liveStockQty >= 0) {
      const capForThis = Math.floor(liveStockQty / reqQty);
      minStockCap = minStockCap === null ? capForThis : Math.min(minStockCap, capForThis);
    }

    if (reason && !unavailableReasons.includes(reason)) {
      unavailableReasons.push(reason);
    }

    if (liveImageUrl) {
      collageImageSet.add(liveImageUrl);
    }

    liveOriginalTotal += liveUnitPrice * reqQty;

    evaluatedItems.push({
      ...comp,
      qty: reqQty,
      liveUnitPrice,
      liveAvailable,
      liveEnabled,
      liveStockQty,
      liveImageUrl,
      isRestaurantClosed,
      unavailabilityReason: reason,
    });
  }

  const metrics = computeComboSavingsMetrics(liveOriginalTotal, combo.comboPrice);
  const isPublishedAndActive = Boolean(combo.isPublished && combo.isActive);
  const isLiveAvailable =
    isPublishedAndActive &&
    evaluatedItems.length > 0 &&
    combo.comboPrice > 0 &&
    unavailableReasons.length === 0 &&
    evaluatedItems.every((x) => x.liveAvailable && x.liveEnabled);

  return {
    combo,
    items: evaluatedItems,
    liveOriginalTotalPrice: metrics.originalTotalPrice || combo.originalTotalPrice,
    comboPrice: combo.comboPrice,
    savingsAmount: metrics.savingsAmount,
    discountPercent: metrics.discountPercent,
    isPublishedAndActive,
    isLiveAvailable,
    maxPurchasableQty: minStockCap,
    unavailableReasons,
    participatingRestaurantIds: Array.from(participatingRestSet),
    collageImages: Array.from(collageImageSet).slice(0, 4),
    stockRequirements,
  };
}

/**
 * Allocates combo revenue proportionally across participating sellers using largest-remainder
 * integer-paise rounding so the sum of allocated seller revenues equals comboPrice * comboQty
 * to the exact paisa, and applies commission once per seller (no double-charging).
 */
export function calculateComboSellerAllocations(
  items: Array<{
    shopId: string;
    shopName: string;
    unitPrice: number;
    qty: number;
  }>,
  comboUnitPrice: number,
  comboQty: number,
  defaultCommissionRate: number,
  restaurantCommissionMap?: Record<string, number | undefined>,
  comboCommissionOverride?: number
): ComboSellerAllocation[] {
  const safeComboQty = Math.max(1, Math.round(comboQty));
  const totalComboPaise = Math.max(0, Math.round(comboUnitPrice * safeComboQty * 100));

  const grouped = new Map<
    string,
    { shopId: string; shopName: string; grossOriginalPaise: number }
  >();

  let totalOriginalPaise = 0;
  for (const item of items) {
    const lineOrigPaise = Math.max(
      0,
      Math.round(Number(item.unitPrice || 0) * Math.max(1, item.qty) * safeComboQty * 100)
    );
    totalOriginalPaise += lineOrigPaise;
    const prev = grouped.get(item.shopId);
    if (prev) {
      prev.grossOriginalPaise += lineOrigPaise;
    } else {
      grouped.set(item.shopId, {
        shopId: item.shopId,
        shopName: item.shopName,
        grossOriginalPaise: lineOrigPaise,
      });
    }
  }

  const sellers = Array.from(grouped.values());
  if (sellers.length === 0) return [];

  const allocationsPaise: number[] = [];
  if (totalOriginalPaise <= 0) {
    const base = Math.floor(totalComboPaise / sellers.length);
    let rem = totalComboPaise - base * sellers.length;
    for (let i = 0; i < sellers.length; i++) {
      allocationsPaise.push(base + (rem > 0 ? 1 : 0));
      if (rem > 0) rem -= 1;
    }
  } else {
    const rawShares = sellers.map((s, idx) => {
      const exact = (totalComboPaise * s.grossOriginalPaise) / totalOriginalPaise;
      const floorVal = Math.floor(exact);
      return { idx, floorVal, frac: exact - floorVal };
    });
    let remaining = totalComboPaise - rawShares.reduce((sum, x) => sum + x.floorVal, 0);
    const byLargestFrac = [...rawShares].sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < byLargestFrac.length && remaining > 0; i++) {
      rawShares[byLargestFrac[i].idx].floorVal += 1;
      remaining -= 1;
    }
    rawShares.forEach((r) => allocationsPaise.push(r.floorVal));
  }

  return sellers.map((seller, idx) => {
    const allocatedRevenue = roundCurrency(allocationsPaise[idx] / 100);
    const rate =
      typeof comboCommissionOverride === 'number' && Number.isFinite(comboCommissionOverride)
        ? Math.max(0, Math.min(100, comboCommissionOverride))
        : typeof restaurantCommissionMap?.[seller.shopId] === 'number' &&
          Number.isFinite(restaurantCommissionMap[seller.shopId])
        ? Math.max(0, Math.min(100, restaurantCommissionMap[seller.shopId]!))
        : Math.max(0, Math.min(100, Number(defaultCommissionRate) || 0));

    const commissionAmount = roundCurrency((allocatedRevenue * rate) / 100);
    const netSellerEarnings = roundCurrency(allocatedRevenue - commissionAmount);
    return {
      shopId: seller.shopId,
      shopName: seller.shopName,
      grossOriginalAmount: roundCurrency(seller.grossOriginalPaise / 100),
      allocatedComboRevenue: allocatedRevenue,
      commissionRate: roundCurrency(rate),
      commissionAmount,
      netSellerEarnings,
    };
  });
}

export function mergeSellerAllocations(
  allocations: ComboSellerAllocation[]
): ComboSellerAllocation[] {
  const map = new Map<string, ComboSellerAllocation>();
  for (const a of allocations) {
    const prev = map.get(a.shopId);
    if (!prev) {
      map.set(a.shopId, { ...a });
    } else {
      const nextRev = roundCurrency(prev.allocatedComboRevenue + a.allocatedComboRevenue);
      const nextComm = roundCurrency(prev.commissionAmount + a.commissionAmount);
      const nextNet = roundCurrency(prev.netSellerEarnings + a.netSellerEarnings);
      map.set(a.shopId, {
        shopId: prev.shopId,
        shopName: prev.shopName,
        grossOriginalAmount: roundCurrency(prev.grossOriginalAmount + a.grossOriginalAmount),
        allocatedComboRevenue: nextRev,
        commissionRate: nextRev > 0 ? roundCurrency((nextComm / nextRev) * 100) : prev.commissionRate,
        commissionAmount: nextComm,
        netSellerEarnings: nextNet,
      });
    }
  }
  return Array.from(map.values());
}
