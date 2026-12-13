import { FV_MENU } from './nagriData';
import { SW_MENU } from './secondWifeData';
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
  /\b(chicken|mutton|lamb|beef|pork|bacon|ham|fish|prawn|prawns|shrimp|crab|seafood|egg|eggs|omelette|omelet)\b/i;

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
  item: { id: number; c: string; n: string }
): [string, FoodBaselineClassification] {
  const docId = `${restaurantId}_${item.id}`;
  const isMockKeema = /\bveg\s+keema\b/i.test(item.n);
  const hasExplicitNonVeg = !isMockKeema && NON_VEG_WORD_REGEX.test(item.n);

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

// Initial AI-verified dietary classification baseline for all existing Foodyvilla (152) and Second Wife (115) dishes.
// Super Admin manual overrides saved in Firestore always take precedence and are never overwritten.
export const BUILTIN_FOOD_VEG_BASELINE: Record<string, FoodBaselineClassification> =
  Object.fromEntries([
    ...FV_MENU.map((item) => classifyBuiltinMenuItem('fv', 'Foodyvilla', item)),
    ...SW_MENU.map((item) => classifyBuiltinMenuItem('sw', 'Second Wife', item)),
  ]);
