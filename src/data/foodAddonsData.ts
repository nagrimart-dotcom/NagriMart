export const DEFAULT_BISLERI_ADDON_ID = 'bisleri_1l';
export const ADDON_CART_ID_PREFIX = 'addon_';
export const DEFAULT_BISLERI_IMAGE_URL = '/assets/addons/bisleri_1l.jpg';

export interface FoodAddonDoc {
  addonId: string;
  name: string;
  nameHi?: string;
  brand: string;
  size: string;
  category: string;
  price: number;
  imageUrl?: string;
  isActive: boolean;
  stockQty?: number;
  allowAllRestaurants: boolean;
  allowedRestaurantIds: string[];
  deleted?: boolean;
  sortOrder?: number;
}

export interface RestaurantAddonStateDoc {
  stateId: string;
  restaurantId: string;
  addonId: string;
  available: boolean;
  stockQty: number;
  updatedByRole?: 'super_admin' | 'restaurant_owner' | 'staff';
}

export interface LiveFoodAddon {
  addonId: string;
  name: string;
  nameHi?: string;
  brand: string;
  size: string;
  category: string;
  price: number;
  imageUrl: string;
  isActive: boolean;
  stockQty: number;
  allowAllRestaurants: boolean;
  allowedRestaurantIds: string[];
  deleted: boolean;
  isBuiltin: boolean;
  sortOrder: number;
}

export interface RestaurantResolvedAddon extends LiveFoodAddon {
  restaurantId: string;
  restaurantAvailable: boolean;
  restaurantStockQty: number;
  effectiveStockQty: number;
  isEligibleForRestaurant: boolean;
  canOrderForRestaurant: boolean;
}

export const DEFAULT_FOOD_ADDON_SEED: LiveFoodAddon = {
  addonId: DEFAULT_BISLERI_ADDON_ID,
  name: 'Bisleri Packaged Drinking Water',
  nameHi: 'बिसलेरी पैकेज्ड ड्रिंकिंग वाटर',
  brand: 'Bisleri',
  size: '1 Litre',
  category: 'Restaurant Add-on',
  price: 20,
  imageUrl: DEFAULT_BISLERI_IMAGE_URL,
  isActive: true,
  stockQty: 100,
  allowAllRestaurants: true,
  allowedRestaurantIds: [],
  deleted: false,
  isBuiltin: true,
  sortOrder: 1,
};

export function makeAddonCartItemId(addonId: string): string {
  return `${ADDON_CART_ID_PREFIX}${addonId}`;
}

export function isAddonCartItemId(itemId: string): boolean {
  return typeof itemId === 'string' && itemId.startsWith(ADDON_CART_ID_PREFIX);
}

export function parseAddonIdFromCartItemId(itemId: string): string | null {
  if (!isAddonCartItemId(itemId)) return null;
  const raw = itemId.slice(ADDON_CART_ID_PREFIX.length).trim();
  return raw || null;
}

export function makeRestaurantAddonStateId(restaurantId: string, addonId: string): string {
  return `${restaurantId}__${addonId}`;
}

export function resolveDefaultRestaurantAddonState(
  restaurantId: string,
  addonId: string
): { available: boolean; stockQty: number } {
  // Existing built-in restaurants ('fv', 'sw') start with Bisleri 1L active;
  // newly added restaurants remain eligible automatically but disabled until confirmed.
  const isBuiltinRestaurant = restaurantId === 'fv' || restaurantId === 'sw';
  const isDefaultBisleri = addonId === DEFAULT_BISLERI_ADDON_ID;
  const defaultAvailable = isBuiltinRestaurant && isDefaultBisleri;
  return {
    available: defaultAvailable,
    stockQty: defaultAvailable ? 50 : 0,
  };
}
