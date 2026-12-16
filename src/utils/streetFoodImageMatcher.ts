import { FV_MENU, FV_PHOTOS } from '../data/nagriData';
import { HJ_MENU, HJ_PHOTOS } from '../data/hotelJayrajData';
import { RB_MENU, RB_PHOTOS } from '../data/rajaBiryaniData';
import { SW_MENU, SW_PHOTOS } from '../data/secondWifeData';

export interface LiveRestaurantImageCandidate {
  restaurantId: string;
  category: string;
  name: string;
  imageUrl?: string;
}

export interface StreetFoodImageMatchResult {
  imageUrl: string;
  matchedFrom: string;
}

// Restaurant photos that are casual box snapshots, unbaked/raw, watermarks, or off-dish
// and therefore must never be auto-reused for Street Food items.
const EXCLUDED_SOURCE_DISH_KEYS = new Set<string>([
  'fv:37', // Paneer Barbeque Pizza (casual slice)
  'fv:38', // Bell Pepper Pizza (pepperoni image on veg dish)
  'sw:104', // Cheese Corn Pizza (casual cardboard box snapshot)
  'sw:105', // Corn Pizza (cardboard box + phone watermark)
  'sw:106', // Paneer Pizza (casual slice on cardboard)
  'sw:107', // Onion Pizza (casual cardboard box snapshot)
  'sw:109', // Veg Cheese Pizza (pepperoni + mushrooms photo)
  'sw:110', // Capsicum Pizza (unbaked raw pizza in tin pan)
  'sw:111', // Margherita Pizza (burnt crust in box)
  'sw:112', // Farmhouse Pizza (cardboard box snapshot)
  'sw:115', // Peri Peri Pizza (raw cucumber/zucchini closeup)
]);

const SPELLING_CORRECTIONS: Array<[RegExp, string]> = [
  [/\bmaxicon\b/g, 'mexican'],
  [/\bmaxican\b/g, 'mexican'],
  [/\bmexicon\b/g, 'mexican'],
  [/\bolies\b/g, 'olive'],
  [/\bolives\b/g, 'olive'],
  [/\bdubble\b/g, 'double'],
  [/\bdoub+le\b/g, 'double'],
  [/\bpanner\b/g, 'paneer'],
  [/\bpanir\b/g, 'paneer'],
  [/\bcapcicum\b/g, 'capsicum'],
  [/\bmargarita\b/g, 'margherita'],
  [/\bmargrita\b/g, 'margherita'],
  [/\bsweetcorn\b/g, 'sweet corn'],
  [/\bburgar\b/g, 'burger'],
  [/\bsandwitch\b/g, 'sandwich'],
  [/\bsendwich\b/g, 'sandwich'],
  [/\bchilly\b/g, 'chilli'],
  [/\bchiken\b/g, 'chicken'],
  [/\bmatan\b/g, 'mutton'],
];

export function normalizeDishMatchText(raw: string): string {
  let s = raw
    .trim()
    .toLowerCase()
    .replace(/[+&/]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
  for (const [pattern, replacement] of SPELLING_CORRECTIONS) {
    s = s.replace(pattern, replacement);
  }
  return s.replace(/\s+/g, ' ').trim();
}

function normalizeCategoryFamily(rawCategory: string): string {
  const c = normalizeDishMatchText(rawCategory);
  if (c.includes('pizza')) return 'pizza';
  if (c.includes('sandwich')) return 'sandwich';
  if (c.includes('burger') || c.includes('vada pav')) return 'burger';
  if (c.includes('momo')) return 'momos';
  if (c.includes('pasta')) return 'pasta';
  if (c.includes('noodle') || c.includes('maggi') || c.includes('chow')) return 'noodles';
  if (c.includes('fries') || c.includes('starter') || c.includes('snack') || c.includes('fulka')) {
    return 'snacks';
  }
  if (c.includes('rice') || c.includes('biryani') || c.includes('pulav') || c.includes('pulow')) {
    return 'rice';
  }
  if (c.includes('beverage') || c.includes('shake') || c.includes('coffee') || c.includes('tea')) {
    return 'beverage';
  }
  if (c.includes('soup')) return 'soup';
  if (c.includes('charge')) return 'charges';
  return c;
}

function stripCategoryWord(tokens: string[], catFamily: string): string[] {
  const stop = new Set([catFamily, 'special', 'classic', 'regular', 'style', 'dish']);
  return tokens.filter((t) => t.length > 0 && !stop.has(t));
}

function tokenizeNormalized(normText: string): string[] {
  return normText
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

// Curated studio-grade dish equivalents mapping minor name variants cleanly
// while reading strictly from Nagri Mart's verified restaurant photo assets.
const CURATED_DISH_FAMILY_MATCHES: Array<{
  categoryFamily: string;
  normalizedNames: string[];
  imageUrl: string;
  sourceLabel: string;
}> = [
  {
    categoryFamily: 'pizza',
    normalizedNames: ['corn', 'corn pizza', 'sweet corn', 'sweet corn pizza', 'cheese corn', 'cheese corn pizza'],
    imageUrl: FV_PHOTOS['31'],
    sourceLabel: 'Foodyvilla (Sweet Corn Pizza)',
  },
  {
    categoryFamily: 'pizza',
    normalizedNames: [
      'paneer',
      'paneer pizza',
      'tandoori paneer',
      'tandoori paneer pizza',
      'peri peri paneer',
      'peri peri paneer pizza',
    ],
    imageUrl: FV_PHOTOS['33'],
    sourceLabel: 'Foodyvilla (Peri Peri Paneer Pizza)',
  },
  {
    categoryFamily: 'pizza',
    normalizedNames: ['veg sweet corn', 'veg sweet corn pizza', 'veg paneer mix', 'veg paneer mix pizza', 'veg pizza'],
    imageUrl: FV_PHOTOS['30'],
    sourceLabel: 'Foodyvilla (Veg Pizza)',
  },
  {
    categoryFamily: 'pizza',
    normalizedNames: ['veg loaded', 'veg loaded pizza', 'fresh from pizza', 'fresh veggies pizza'],
    imageUrl: FV_PHOTOS['36'],
    sourceLabel: 'Foodyvilla (Fresh from Pizza)',
  },
  {
    categoryFamily: 'pizza',
    normalizedNames: ['margherita', 'margherita pizza'],
    imageUrl: FV_PHOTOS['34'],
    sourceLabel: 'Foodyvilla (Margherita Pizza)',
  },
  {
    categoryFamily: 'pizza',
    normalizedNames: ['mexican', 'mexican pizza'],
    imageUrl: FV_PHOTOS['32'],
    sourceLabel: 'Foodyvilla (Mexican Pizza)',
  },
  {
    categoryFamily: 'sandwich',
    normalizedNames: ['veg sandwich'],
    imageUrl: SW_PHOTOS['60'],
    sourceLabel: 'Second Wife (Veg Sandwich)',
  },
  {
    categoryFamily: 'sandwich',
    normalizedNames: ['veg cheese sandwich', 'cheese veg sandwich'],
    imageUrl: SW_PHOTOS['66'],
    sourceLabel: 'Second Wife (Veg Cheese Sandwich)',
  },
  {
    categoryFamily: 'sandwich',
    normalizedNames: ['cheese corn sandwich', 'corn cheese sandwich'],
    imageUrl: FV_PHOTOS['24'] && SW_PHOTOS['63'] ? SW_PHOTOS['63'] : FV_PHOTOS['24'],
    sourceLabel: 'Second Wife (Cheese Corn Sandwich)',
  },
  {
    categoryFamily: 'sandwich',
    normalizedNames: ['paneer sandwich'],
    imageUrl: SW_PHOTOS['62'],
    sourceLabel: 'Second Wife (Paneer Sandwich)',
  },
  {
    categoryFamily: 'sandwich',
    normalizedNames: ['double layer sandwich', 'club sandwich', 'restaurant special sandwich'],
    imageUrl: SW_PHOTOS['67'],
    sourceLabel: 'Second Wife (Club / Special Sandwich)',
  },
];

interface BuiltCatalogSource {
  restaurantName: string;
  key: string;
  categoryFamily: string;
  normName: string;
  coreTokens: string[];
  imageUrl: string;
}

const STATIC_CATALOG_SOURCES: BuiltCatalogSource[] = (() => {
  const out: BuiltCatalogSource[] = [];
  const restaurants = [
    { id: 'fv', name: 'Foodyvilla', menu: FV_MENU, photos: FV_PHOTOS },
    { id: 'sw', name: 'Second Wife', menu: SW_MENU, photos: SW_PHOTOS },
    { id: 'hj', name: 'Hotel Jayraj', menu: HJ_MENU, photos: HJ_PHOTOS },
    { id: 'rb', name: 'Raja Biryani', menu: RB_MENU, photos: RB_PHOTOS },
  ];

  for (const r of restaurants) {
    for (const item of r.menu) {
      const key = `${r.id}:${item.id}`;
      if (EXCLUDED_SOURCE_DISH_KEYS.has(key)) continue;
      const imageUrl = r.photos[String(item.id)];
      if (!imageUrl) continue;
      const categoryFamily = normalizeCategoryFamily(item.c);
      const normName = normalizeDishMatchText(item.n);
      const coreTokens = stripCategoryWord(tokenizeNormalized(normName), categoryFamily);
      out.push({
        restaurantName: r.name,
        key,
        categoryFamily,
        normName,
        coreTokens,
        imageUrl,
      });
    }
  }
  return out;
})();

/**
 * Finds a genuinely matching product image from existing Nagri Mart restaurants
 * (Foodyvilla, Second Wife, Hotel Jayraj, Raja Biryani, plus any live Firestore restaurant items)
 * based on matching food category and product name (with minor spelling tolerance).
 * Never mutates source restaurant catalogs and returns null rather than guessing an unrelated dish.
 */
export function findMatchingRestaurantDishImage(
  itemName: string,
  itemCategory: string,
  liveRestaurantCandidates: LiveRestaurantImageCandidate[] = []
): StreetFoodImageMatchResult | null {
  const normTargetName = normalizeDishMatchText(itemName);
  const targetCatFamily = normalizeCategoryFamily(itemCategory);
  if (!normTargetName || !targetCatFamily || targetCatFamily === 'charges') {
    return null;
  }

  // 1. Check live custom-uploaded restaurant items first ONLY on exact normalized name + same category family
  for (const live of liveRestaurantCandidates) {
    if (!live.imageUrl) continue;
    const liveCat = normalizeCategoryFamily(live.category);
    if (liveCat !== targetCatFamily) continue;
    const liveNorm = normalizeDishMatchText(live.name);
    if (liveNorm === normTargetName) {
      return {
        imageUrl: live.imageUrl,
        matchedFrom: `${live.restaurantId.toUpperCase()} (${live.name})`,
      };
    }
  }

  // 2. Check curated high-quality studio dish matches (category + normalized name / minor typo variants)
  const targetWithCat = normTargetName.includes(targetCatFamily)
    ? normTargetName
    : `${normTargetName} ${targetCatFamily}`.trim();
  for (const curated of CURATED_DISH_FAMILY_MATCHES) {
    if (curated.categoryFamily !== targetCatFamily || !curated.imageUrl) continue;
    if (
      curated.normalizedNames.includes(normTargetName) ||
      curated.normalizedNames.includes(targetWithCat)
    ) {
      return {
        imageUrl: curated.imageUrl,
        matchedFrom: curated.sourceLabel,
      };
    }
  }

  // 3. Check exact or very high token-set match across clean static restaurant catalogs within SAME category family
  const targetCoreTokens = stripCategoryWord(tokenizeNormalized(normTargetName), targetCatFamily);
  if (targetCoreTokens.length === 0) return null;

  for (const src of STATIC_CATALOG_SOURCES) {
    if (src.categoryFamily !== targetCatFamily) continue;
    if (src.normName === normTargetName || src.normName === targetWithCat) {
      return {
        imageUrl: src.imageUrl,
        matchedFrom: `${src.restaurantName}`,
      };
    }
  }

  // Strict bi-directional core token equivalence (e.g., "Corn" in Pizza == "Corn Pizza" in Pizza;
  // "Masala Fries" vs "Peri Peri Fries" must NOT false-match).
  for (const src of STATIC_CATALOG_SOURCES) {
    if (src.categoryFamily !== targetCatFamily || src.coreTokens.length === 0) continue;
    if (src.coreTokens.length !== targetCoreTokens.length) continue;
    const srcSet = new Set(src.coreTokens);
    const allMatch = targetCoreTokens.every((tok) => srcSet.has(tok));
    if (allMatch) {
      return {
        imageUrl: src.imageUrl,
        matchedFrom: `${src.restaurantName}`,
      };
    }
  }

  return null;
}

/**
 * Checks whether a Street Food product belongs to Pizza Corner's removed Parcel / Packaging charge.
 * Applies strictly to Pizza Corner so parcel/delivery charges on all other vendors and restaurants remain untouched.
 */
export function isRemovedPizzaCornerParcelCharge(input: {
  productId?: string;
  vendorId?: string;
  vendorName?: string;
  category?: string;
  name?: string;
}): boolean {
  if (input.productId === 'sf_pizza_corner_24') return true;

  const vendorId = (input.vendorId || '').trim().toLowerCase();
  const vendorName = (input.vendorName || '').trim().toLowerCase();
  const isPizzaCorner = vendorId === 'pizza_corner' || vendorName === 'pizza corner';
  if (!isPizzaCorner) return false;

  const normName = (input.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const normCategory = (input.category || '').trim().toLowerCase().replace(/\s+/g, ' ');

  if (/^parcel(\s+packaging)?\s*(charge|charges|fee|fees)?$/.test(normName)) return true;
  if (/^packaging\s*(charge|charges|fee|fees)?$/.test(normName)) return true;
  if (
    (normCategory === 'charges' || normCategory === 'charge' || normCategory === 'fees') &&
    /(parcel|packaging|packing)/i.test(normName)
  ) {
    return true;
  }

  return false;
}
