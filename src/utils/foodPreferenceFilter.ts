import type { LiveRestaurant, RestaurantFoodType } from '../contexts/StoreConfigContext';
import type { FoodDietaryClassification } from '../services/foodClassifier';

export function matchesFoodPreference(
  classification: FoodDietaryClassification | undefined,
  pref?: RestaurantFoodType
): boolean {
  if (!pref) return true;
  if (pref === 'veg') return classification === 'veg';
  if (pref === 'non_veg') return classification === 'non_veg';
  return true;
}

export function filterMenuByFoodPreference<
  T extends { vegClassification?: FoodDietaryClassification }
>(menu: T[], pref?: RestaurantFoodType): T[] {
  if (!pref) return menu;
  return menu.filter((item) => matchesFoodPreference(item.vegClassification, pref));
}

export function filterRestaurantsByFoodPreference(
  restaurants: LiveRestaurant[],
  pref?: RestaurantFoodType
): LiveRestaurant[] {
  if (!pref) return restaurants;
  const filtered: LiveRestaurant[] = [];
  for (const restaurant of restaurants) {
    const matchingMenu = filterMenuByFoodPreference(restaurant.menu, pref);
    if (matchingMenu.length > 0) {
      filtered.push({
        ...restaurant,
        menu: matchingMenu,
      });
    }
  }
  return filtered;
}
