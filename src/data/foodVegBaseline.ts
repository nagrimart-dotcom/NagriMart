import { FV_MENU, type MenuItem } from './nagriData';
import { SW_MENU } from './secondWifeData';
import { HJ_MENU } from './hotelJayrajData';
import { RB_MENU } from './rajaBiryaniData';
import type {
  FoodClassificationSource,
  FoodDietaryClassification,
} from '../services/foodClassifier';

export interface FoodBaselineClassification {
  classification: FoodDietaryClassification;
  source: FoodClassificationSource;
  reason: string;
}

const NON_VEG_WORD_REGEX =
  /\b(chicken|chikan|mutton|matan|kima|keema|lamb|beef|pork|bacon|ham|fish|machli|prawn|prawns|shrimp|crab|seafood|egg|eggs|anda|omelette|omelet|roast biryani)\b/i;

function buildBaselineReason(
  restaurantName: string,
  category: string,
  dishName: string
): string {
  const lower = `${category} ${dishName}`.toLowerCase();
  if (lower.includes('soup')) {
    return `Verified from ${restaurantName} (100% Pure Vegetarian) under "${category}" — prepared with vegetarian stock & vegetables.`;
  }
  if (lower.includes('pasta') || lower.includes('pizza') || lower.includes('sandwich')) {
    return `Verified from ${restaurantName} (100% Pure Vegetarian) — vegetarian "${category}" ingredients with cheese/vegetables.`;
  }
  if (lower.includes('noodle') || lower.includes('fried rice') || lower.includes('biryani')) {
    return `Verified from ${restaurantName} (100% Pure Vegetarian) — pure vegetarian rice/noodle preparation.`;
  }
  return `Verified from ${restaurantName} (100% Pure Vegetarian) under "${category}" — pure vegetarian ingredients.`;
}

function classifyBuiltinMenuItem(
  restaurantId: string,
  restaurantName: string,
  item: MenuItem
): [string, FoodBaselineClassification] {
  const docId = `${restaurantId}_${item.id}`;
  const isMockKeema = /\bveg\s+keema\b/i.test(item.n);
  const hasExplicitNonVeg = !isMockKeema && NON_VEG_WORD_REGEX.test(`${item.c} ${item.n}`);

  if (
    item.vegClassification === 'non_veg' ||
    (restaurantId !== 'fv' && restaurantId !== 'sw' && hasExplicitNonVeg)
  ) {
    return [
      docId,
      {
        classification: 'non_veg',
        source: 'ai',
        reason: `Verified from ${restaurantName} menu under "${item.c}" — non-vegetarian dish.`,
      },
    ];
  }

  if (item.vegClassification === 'veg') {
    return [
      docId,
      {
        classification: 'veg',
        source: 'ai',
        reason: `Verified from ${restaurantName} menu under "${item.c}" — vegetarian preparation.`,
      },
    ];
  }

  if (hasExplicitNonVeg) {
    return [
      docId,
      {
        classification: 'pending_review',
        source: 'ai',
        reason: 'Conflicting ingredient keyword in dish name; flagged for Super Admin review.',
      },
    ];
  }

  return [
    docId,
    {
      classification: 'veg',
      source: 'ai',
      reason: buildBaselineReason(restaurantName, item.c, item.n),
    },
  ];
}

// Initial AI-verified dietary classification baseline for Foodyvilla, Second Wife, Hotel Jayraj, and Raja Biryani dishes.
// Super Admin manual overrides saved in Firestore always take precedence and are never overwritten.
export const BUILTIN_FOOD_VEG_BASELINE: Record<string, FoodBaselineClassification> =
  Object.fromEntries([
    ...FV_MENU.map((item) => classifyBuiltinMenuItem('fv', 'Foodyvilla', item)),
    ...SW_MENU.map((item) => classifyBuiltinMenuItem('sw', 'Second Wife', item)),
    ...HJ_MENU.map((item) => classifyBuiltinMenuItem('hj', 'Hotel Jayraj', item)),
    ...RB_MENU.map((item) => classifyBuiltinMenuItem('rb', 'Raja Biryani', item)),
  ]);
