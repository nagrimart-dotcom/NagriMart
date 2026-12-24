import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CAT_HI,
  DELIVERY_CHARGE,
  DISH_HI,
  FV_MENU,
  FV_PHOTOS,
  GROCERY,
  GROCERY_PHOTOS,
  MenuItem,
  SHOPS,
  SHOP_HI,
  WHATSAPP_NUMBER,
} from '../data/nagriData';
import { SW_CAT_IMG, SW_LOGO_URL, SW_MENU, SW_PHOTOS } from '../data/secondWifeData';
import { HJ_CAT_IMG, HJ_COVER_URL, HJ_LOGO_URL, HJ_MENU, HJ_PHOTOS } from '../data/hotelJayrajData';
import { RB_CAT_IMG, RB_COVER_URL, RB_LOGO_URL, RB_MENU, RB_PHOTOS } from '../data/rajaBiryaniData';
import { BUILTIN_FOOD_VEG_BASELINE } from '../data/foodVegBaseline';
import {
  classifyFoodsBatchWithAI,
  classifyFoodWithAI,
  type FoodClassificationSource,
  type FoodDietaryClassification,
} from '../services/foodClassifier';
import {
  getPresetsForLooseUnit,
  INITIAL_LOOSE_GROCERY,
  isLooseUnit,
  LOOSE_CATEGORY_META,
  LoosePresetOption,
  LooseUnit,
} from '../data/looseGroceryData';
import {
  DEFAULT_BISLERI_ADDON_ID,
  DEFAULT_BISLERI_IMAGE_URL,
  DEFAULT_FOOD_ADDON_SEED,
  FoodAddonDoc,
  LiveFoodAddon,
  makeRestaurantAddonStateId,
  resolveDefaultRestaurantAddonState,
  RestaurantAddonStateDoc,
  RestaurantResolvedAddon,
} from '../data/foodAddonsData';
export type {
  FoodAddonDoc,
  LiveFoodAddon,
  RestaurantAddonStateDoc,
  RestaurantResolvedAddon,
};
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_RESTAURANT_CLOSE_MINUTES,
  DEFAULT_RESTAURANT_CLOSE_TIME,
  DEFAULT_RESTAURANT_OPEN_MINUTES,
  DEFAULT_RESTAURANT_OPEN_TIME,
  DEFAULT_BREAKFAST_CLOSE_TIME,
  DEFAULT_BREAKFAST_CLOSED_MSG_EN,
  DEFAULT_BREAKFAST_CLOSED_MSG_HI,
  DEFAULT_BREAKFAST_OPEN_TIME,
  DEFAULT_VENDOR_CLOSE_TIME,
  DEFAULT_VENDOR_OPEN_TIME,
  IST_TIMEZONE,
  ManualOverrideMode,
  normalizeHHMM,
  normalizeManualOverride,
  parseTimeToMinutes,
  resolveRestaurantScheduleStatus,
  resolveVendorScheduleStatus,
  RestaurantScheduleResolution,
  sanitizeWeeklyVendorSchedule,
  validateRestaurantSchedule,
  validateVendorSchedule,
  WeeklyVendorSchedule,
} from '../utils/businessHours';
import { calculateGlobalRestaurantRegularPrice } from '../utils/displayPrice';
import {
  INITIAL_STREET_FOOD_MASTER_PRODUCTS,
  INITIAL_STREET_FOOD_PRODUCTS,
  INITIAL_STREET_FOOD_VENDORS,
  STREET_FOOD_CATEGORIES,
} from '../data/streetFoodCatalogData';
import {
  INITIAL_BREAKFAST_PRODUCTS,
  INITIAL_BREAKFAST_VENDORS,
} from '../data/morningBreakfastCatalogData';
import { normalizeMenuProductName, slugifyVendorId } from '../utils/streetFoodMenuImport';
import {
  findMatchingRestaurantDishImage,
  isRemovedPizzaCornerParcelCharge,
  type LiveRestaurantImageCandidate,
} from '../utils/streetFoodImageMatcher';
import { useAuth } from './AuthContext';

export interface AreaDeliveryRule {
  area: string;
  charge: number;
}

export interface StoreSettingsState {
  orderingEnabled: boolean;
  closedMessageEn: string;
  closedMessageHi: string;
  groceryDeliveryCharge: number;
  restaurantDeliveryCharge: number;
  freeDeliveryThreshold: number;
  minOrderAmount: number;
  areaDeliveryCharges: AreaDeliveryRule[];
  whatsappNumber: string;
  announcementEn: string;
  announcementHi: string;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  platformCommissionRate: number;
  nonVegSectionEnabled: boolean;
  globalRestaurantDiscountEnabled: boolean;
  globalRestaurantDiscountPercent: number;
  breakfastSectionEnabled: boolean;
  breakfastOpenTime: string;
  breakfastCloseTime: string;
  breakfastManualOverride: ManualOverrideMode;
  breakfastClosedMessageEn: string;
  breakfastClosedMessageHi: string;
}

export interface GroceryProductDoc {
  productId: string;
  available: boolean;
  price: number;
  discountPrice?: number;
  stockNote?: string;
  name?: string;
  nameHi?: string;
  description?: string;
  category?: string;
  unit?: string;
  imageUrl?: string;
  stockQty?: number;
  enabled?: boolean;
  deleted?: boolean;
  isCustom?: boolean;
}

export interface GroceryCatalogItem extends Omit<MenuItem, 'id'> {
  id: number | string;
  rawCategory: string;
  description?: string;
  regularPrice: number;
  discountPrice?: number;
  imageUrl?: string;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  enabled: boolean;
  deleted: boolean;
  isCustom: boolean;
  originalPrice: number | null;
  hasOverride: boolean;
}

export interface LooseGroceryProductDoc {
  productId: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit: LooseUnit;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  enabled: boolean;
  deleted?: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

export interface LooseGroceryItem {
  id: string;
  rawCategory: string;
  c: string;
  n: string;
  nh?: string;
  description?: string;
  unit: LooseUnit;
  price: number;
  regularPrice: number;
  discountPrice?: number;
  imageUrl?: string;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  enabled: boolean;
  deleted: boolean;
  isCustom: boolean;
  originalPrice: number;
  hasOverride: boolean;
  presets: LoosePresetOption[];
  sortOrder: number;
}

export interface StreetFoodMasterProductDoc {
  masterProductId: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  imageUrl?: string;
  available: boolean;
  enabled: boolean;
  deleted?: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

export interface LiveStreetFoodMasterProduct {
  masterProductId: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  imageUrl?: string;
  available: boolean;
  enabled: boolean;
  deleted: boolean;
  isCustom: boolean;
  sortOrder: number;
  assignedVendorCount: number;
  assignedVendorIds: string[];
  assignedVendorNames: string[];
}

export interface StreetFoodProductDoc {
  productId: string;
  masterProductId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  vendorId?: string;
  vendorName?: string;
  vendorNameHi?: string;
  enabled: boolean;
  deleted?: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

export interface StreetFoodCatalogItem extends GroceryCatalogItem {
  id: string;
  masterProductId?: string;
  isMasterUnassigned?: boolean;
  vendorId?: string;
  vendorName?: string;
  vendorNameHi?: string;
  sortOrder: number;
}

export interface BreakfastProductDoc {
  productId: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  isVeg?: boolean;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  vendorId?: string;
  vendorName?: string;
  vendorNameHi?: string;
  enabled: boolean;
  deleted?: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

export interface BreakfastCatalogItem extends GroceryCatalogItem {
  id: string;
  isVeg: boolean;
  vegClassification: FoodDietaryClassification;
  vendorId?: string;
  vendorName?: string;
  vendorNameHi?: string;
  sortOrder: number;
}

export interface BreakfastVendorDoc {
  vendorId: string;
  name: string;
  nameHi?: string;
  description?: string;
  address?: string;
  logoUrl?: string;
  available: boolean;
  openTime?: string;
  closeTime?: string;
  openMinutes?: number;
  closeMinutes?: number;
  timezone?: string;
  scheduleEnabled?: boolean;
  manualOverride?: ManualOverrideMode;
  weeklySchedule?: WeeklyVendorSchedule;
  scheduleUpdatedAtMs?: number;
  enabled: boolean;
  deleted?: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

export interface LiveBreakfastVendor {
  vendorId: string;
  name: string;
  nameHi?: string;
  description?: string;
  address?: string;
  logoUrl?: string;
  available: boolean;
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  timezone: string;
  scheduleEnabled: boolean;
  manualOverride: ManualOverrideMode;
  weeklySchedule?: WeeklyVendorSchedule;
  scheduleStatus: RestaurantScheduleResolution;
  enabled: boolean;
  deleted: boolean;
  isCustom: boolean;
  sortOrder: number;
  itemCount: number;
  availableItemCount: number;
  categories: string[];
}

export interface StreetFoodVendorDoc {
  vendorId: string;
  name: string;
  nameHi?: string;
  description?: string;
  address?: string;
  logoUrl?: string;
  available: boolean;
  openTime?: string;
  closeTime?: string;
  openMinutes?: number;
  closeMinutes?: number;
  timezone?: string;
  scheduleEnabled?: boolean;
  manualOverride?: ManualOverrideMode;
  weeklySchedule?: WeeklyVendorSchedule;
  scheduleUpdatedAtMs?: number;
  enabled: boolean;
  deleted?: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

export interface LiveStreetFoodVendor {
  vendorId: string;
  name: string;
  nameHi?: string;
  description?: string;
  address?: string;
  logoUrl?: string;
  available: boolean;
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  timezone: string;
  scheduleEnabled: boolean;
  manualOverride: ManualOverrideMode;
  weeklySchedule?: WeeklyVendorSchedule;
  scheduleStatus: RestaurantScheduleResolution;
  enabled: boolean;
  deleted: boolean;
  isCustom: boolean;
  sortOrder: number;
  itemCount: number;
  availableItemCount: number;
  categories: string[];
}

export interface LooseCategorySummary {
  name: string;
  nameHi: string;
  imageUrl?: string;
  emoji: string;
  itemCount: number;
}

export type PublicSubscriptionStatus = 'active' | 'expired' | 'deactivated' | 'cancelled' | 'none';
export type SubscriptionPlanTier = 'trial' | 'basic' | 'standard' | 'premium' | 'custom';
export type RestaurantFoodType = 'veg' | 'non_veg';

export interface RestaurantDoc {
  restaurantId: string;
  name: string;
  nameHi?: string;
  description?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  phone?: string;
  address?: string;
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
  openMinutes?: number;
  closeMinutes?: number;
  timezone?: string;
  scheduleEnabled?: boolean;
  manualOverride?: ManualOverrideMode;
  scheduleUpdatedAtMs?: number;
  enabled: boolean;
  deleted?: boolean;
  isCustom?: boolean;
  sortOrder?: number;
  foodType?: RestaurantFoodType;
  ownerEmail?: string;
  ownerUserId?: string;
  subscriptionStatus?: PublicSubscriptionStatus;
  subscriptionExpiresAtMs?: number;
  subscriptionPlanTier?: SubscriptionPlanTier;
  subscriptionAllowedSlots?: number;
  freeTrialUsed?: boolean;
  commissionRate?: number;
}

export interface RestaurantFoodDoc {
  foodDocId: string;
  restaurantId: string;
  itemId: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  price: number;
  halfPrice?: number;
  discountPrice?: number;
  displayPrice?: number;
  unit?: string;
  imageUrl?: string;
  available: boolean;
  stockQty?: number;
  enabled: boolean;
  deleted?: boolean;
  needsPriceReview?: boolean;
  priceNote?: string;
  isCustom?: boolean;
  vegClassification?: FoodDietaryClassification;
  vegClassificationSource?: FoodClassificationSource;
  vegClassificationReason?: string;
}

export interface LiveRestaurantFood extends Omit<MenuItem, 'id'> {
  id: number | string;
  foodDocId: string;
  restaurantId: string;
  rawCategory: string;
  description?: string;
  regularPrice: number;
  discountPrice?: number;
  displayPrice?: number;
  rawDisplayPrice?: number;
  globalRegularPrice?: number;
  globalHalfRegularPrice?: number;
  imageUrl?: string;
  available: boolean;
  stockQty?: number;
  enabled: boolean;
  deleted: boolean;
  isCustom: boolean;
  hasOverride: boolean;
  vegClassification: FoodDietaryClassification;
  vegClassificationSource?: FoodClassificationSource;
  vegClassificationReason?: string;
}

export interface LiveRestaurant {
  id: string;
  name: string;
  nameHi?: string;
  description?: string;
  logo: string;
  coverImageUrl?: string;
  phone?: string;
  address?: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  timezone: string;
  scheduleEnabled: boolean;
  manualOverride: ManualOverrideMode;
  scheduleStatus: RestaurantScheduleResolution;
  enabled: boolean;
  deleted: boolean;
  isCustom: boolean;
  sortOrder: number;
  foodType: RestaurantFoodType;
  ownerEmail?: string;
  ownerUserId?: string;
  subscriptionStatus?: PublicSubscriptionStatus;
  subscriptionExpiresAtMs?: number;
  subscriptionPlanTier?: SubscriptionPlanTier;
  subscriptionAllowedSlots?: number;
  freeTrialUsed?: boolean;
  commissionRate?: number;
  menu: LiveRestaurantFood[];
  allMenu: LiveRestaurantFood[];
  photos: Record<string, string>;
  catImg: Record<string, string>;
}

export interface CategoryDoc {
  categoryId: string;
  scope: 'grocery' | 'restaurant' | 'street_food';
  restaurantId?: string;
  sourceName: string;
  name: string;
  nameHi?: string;
  imageUrl?: string;
  enabled: boolean;
  deleted?: boolean;
  sortOrder?: number;
}

export interface LiveCategoryItem {
  categoryId: string;
  scope: 'grocery' | 'restaurant' | 'street_food';
  restaurantId?: string;
  sourceName: string;
  name: string;
  nameHi?: string;
  imageUrl?: string;
  enabled: boolean;
  deleted: boolean;
  sortOrder: number;
  isCustom: boolean;
  itemCount: number;
}

export interface DeliveryCalculation {
  deliveryCharge: number;
  groceryChargeApplied: number;
  restaurantChargeApplied: number;
  matchedAreaRule: AreaDeliveryRule | null;
  freeDeliveryApplied: boolean;
  belowMinOrder: boolean;
  minOrderRemaining: number;
}

export type OrderLifecycleStatus =
  | 'sent_to_whatsapp'
  | 'confirmed'
  | 'preparing'
  | 'delivered'
  | 'cancelled';

export function makeCategoryDocId(
  scope: 'grocery' | 'restaurant' | 'street_food',
  restaurantId: string | undefined,
  sourceName: string
): string {
  const slug = sourceName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'cat';
  const raw =
    scope === 'grocery'
      ? `grocery__${slug}`
      : scope === 'street_food'
      ? `sf__${slug}`
      : `rest_${(restaurantId || 'all').replace(/[^a-zA-Z0-9_-]/g, '_')}__${slug}`;
  return raw.slice(0, 80);
}

export function sanitizeFirestoreId(raw: string, maxLen = 64): string {
  const clean = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (clean || `id_${Date.now()}`).slice(0, maxLen);
}

export function parseAreaRules(raw: unknown): AreaDeliveryRule[] {
  if (!Array.isArray(raw)) return [];
  const out: AreaDeliveryRule[] = [];
  for (const entry of raw.slice(0, 25)) {
    if (typeof entry !== 'string') continue;
    const idx = entry.lastIndexOf('|');
    if (idx <= 0) continue;
    const area = entry.slice(0, idx).trim();
    const charge = Number(entry.slice(idx + 1).trim());
    if (area && Number.isFinite(charge) && charge >= 0 && charge <= 10000) {
      out.push({ area, charge: Math.round(charge * 100) / 100 });
    }
  }
  return out;
}

export function serializeAreaRules(rules: AreaDeliveryRule[]): string[] {
  return rules
    .filter((r) => r.area.trim().length > 0 && Number.isFinite(r.charge) && r.charge >= 0)
    .slice(0, 25)
    .map((r) => {
      const cleanArea = r.area.replace(/\|/g, '-').trim().slice(0, 80);
      const cleanCharge = Math.max(0, Math.min(10000, Math.round(r.charge * 100) / 100));
      return `${cleanArea}|${cleanCharge}`.slice(0, 100);
    });
}

export function calculateDeliverySummary(params: {
  subtotal: number;
  hasItems: boolean;
  hasGrocery: boolean;
  hasRestaurant: boolean;
  locality: string;
  settings: StoreSettingsState;
}): DeliveryCalculation {
  const { subtotal, hasItems, hasGrocery, hasRestaurant, locality, settings } = params;
  if (!hasItems) {
    return {
      deliveryCharge: 0,
      groceryChargeApplied: 0,
      restaurantChargeApplied: 0,
      matchedAreaRule: null,
      freeDeliveryApplied: false,
      belowMinOrder: false,
      minOrderRemaining: 0,
    };
  }

  const normalizedLoc = locality.trim().toLowerCase();
  const matchedAreaRule = normalizedLoc
    ? settings.areaDeliveryCharges.find((rule) => {
        const area = rule.area.trim().toLowerCase();
        return area.length > 0 && normalizedLoc === area;
      }) ||
      [...settings.areaDeliveryCharges]
        .filter((rule) => {
          const area = rule.area.trim().toLowerCase();
          return area.length > 0 && normalizedLoc.includes(area);
        })
        .sort((a, b) => b.area.trim().length - a.area.trim().length)[0] ||
      null
    : null;

  const groceryChargeApplied = hasGrocery ? settings.groceryDeliveryCharge : 0;
  const restaurantChargeApplied = hasRestaurant ? settings.restaurantDeliveryCharge : 0;

  let deliveryCharge = matchedAreaRule
    ? matchedAreaRule.charge
    : groceryChargeApplied + restaurantChargeApplied;

  let freeDeliveryApplied = false;
  if (settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold) {
    deliveryCharge = 0;
    freeDeliveryApplied = true;
  }

  const belowMinOrder =
    settings.minOrderAmount > 0 && subtotal < settings.minOrderAmount;
  const minOrderRemaining = belowMinOrder
    ? Math.max(0, Math.round((settings.minOrderAmount - subtotal) * 100) / 100)
    : 0;

  return {
    deliveryCharge,
    groceryChargeApplied: freeDeliveryApplied || matchedAreaRule ? 0 : groceryChargeApplied,
    restaurantChargeApplied: freeDeliveryApplied || matchedAreaRule ? 0 : restaurantChargeApplied,
    matchedAreaRule,
    freeDeliveryApplied,
    belowMinOrder,
    minOrderRemaining,
  };
}

const DEFAULT_STORE_SETTINGS: StoreSettingsState = {
  orderingEnabled: true,
  closedMessageEn:
    'Online ordering is temporarily paused. Please check back shortly or message us on WhatsApp.',
  closedMessageHi:
    'ऑनलाइन ऑर्डरिंग अभी अस्थायी रूप से बंद है। कृपया थोड़ी देर बाद देखें या WhatsApp पर संपर्क करें।',
  groceryDeliveryCharge: DELIVERY_CHARGE,
  restaurantDeliveryCharge: DELIVERY_CHARGE,
  freeDeliveryThreshold: 0,
  minOrderAmount: 0,
  areaDeliveryCharges: [],
  whatsappNumber: WHATSAPP_NUMBER,
  announcementEn: '',
  announcementHi: '',
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
  platformCommissionRate: 10,
  nonVegSectionEnabled: true,
  globalRestaurantDiscountEnabled: false,
  globalRestaurantDiscountPercent: 10,
  breakfastSectionEnabled: true,
  breakfastOpenTime: DEFAULT_BREAKFAST_OPEN_TIME,
  breakfastCloseTime: DEFAULT_BREAKFAST_CLOSE_TIME,
  breakfastManualOverride: 'auto',
  breakfastClosedMessageEn: DEFAULT_BREAKFAST_CLOSED_MSG_EN,
  breakfastClosedMessageHi: DEFAULT_BREAKFAST_CLOSED_MSG_HI,
};

interface UpsertGroceryPayload {
  productId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  price: number;
  discountPrice?: number;
  unit?: string;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  enabled: boolean;
  isCustom?: boolean;
}

interface UpsertLooseGroceryPayload {
  productId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit: LooseUnit;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  enabled: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

interface UpsertStreetFoodPayload {
  productId?: string;
  masterProductId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  vendorId?: string;
  vendorName?: string;
  vendorNameHi?: string;
  enabled: boolean;
  sortOrder?: number;
}

export interface UpsertStreetFoodMasterPayload {
  masterProductId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  available: boolean;
  enabled: boolean;
  sortOrder?: number;
}

export interface AssignMasterProductEntry {
  masterProductId: string;
  price: number;
  discountPrice?: number;
  stockQty?: number;
  available: boolean;
}

export interface AssignMasterProductsToVendorPayload {
  vendorId: string;
  entries: AssignMasterProductEntry[];
}

export interface SaveStreetFoodVendorSchedulePayload {
  vendorId: string;
  openTime: string;
  closeTime: string;
  scheduleEnabled: boolean;
  weeklySchedule?: WeeklyVendorSchedule;
  manualOverride?: ManualOverrideMode;
}

export interface UpsertStreetFoodVendorPayload {
  vendorId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  address?: string;
  logoUrl?: string;
  hasExplicitLogoUrl?: boolean;
  available: boolean;
  enabled: boolean;
  sortOrder?: number;
}

export interface UpsertBreakfastProductPayload {
  productId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  isVeg: boolean;
  available: boolean;
  stockQty?: number;
  stockNote?: string;
  vendorId?: string;
  vendorName?: string;
  vendorNameHi?: string;
  enabled: boolean;
  sortOrder?: number;
}

export interface SaveBreakfastVendorSchedulePayload {
  vendorId: string;
  openTime: string;
  closeTime: string;
  scheduleEnabled: boolean;
  weeklySchedule?: WeeklyVendorSchedule;
  manualOverride?: ManualOverrideMode;
}

export interface UpsertBreakfastVendorPayload {
  vendorId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  address?: string;
  logoUrl?: string;
  hasExplicitLogoUrl?: boolean;
  available: boolean;
  enabled: boolean;
  sortOrder?: number;
}

export interface ImportStreetFoodMenuItemInput {
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  unit?: string;
  price: number;
  discountPrice?: number;
  stockQty?: number;
  imageUrl?: string;
  available?: boolean;
}

export interface ImportStreetFoodMenuBatchPayload {
  vendorId?: string;
  vendorName: string;
  vendorNameHi?: string;
  vendorDescription?: string;
  vendorAddress?: string;
  items: ImportStreetFoodMenuItemInput[];
}

export interface StreetFoodBatchImportResult {
  vendorId: string;
  vendorName: string;
  importedCount: number;
  skippedDuplicateCount: number;
  skippedDuplicateNames: string[];
  preservedImageCount: number;
  matchedExistingImageCount: number;
}

interface UpsertRestaurantPayload {
  restaurantId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  logoUrl?: string;
  hasExplicitLogoUrl?: boolean;
  coverImageUrl?: string;
  hasExplicitCoverUrl?: boolean;
  phone?: string;
  address?: string;
  isOpen: boolean;
  enabled: boolean;
  isCustom?: boolean;
  sortOrder?: number;
  foodType?: RestaurantFoodType;
  commissionRate?: number;
}

interface UpsertRestaurantFoodPayload {
  foodDocId?: string;
  restaurantId: string;
  itemId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category: string;
  price: number;
  halfPrice?: number;
  discountPrice?: number;
  displayPrice?: number;
  hasExplicitDisplayPrice?: boolean;
  unit?: string;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  available: boolean;
  stockQty?: number;
  enabled: boolean;
  needsPriceReview?: boolean;
  priceNote?: string;
  isCustom?: boolean;
  vegClassification?: FoodDietaryClassification;
  vegClassificationSource?: FoodClassificationSource;
  vegClassificationReason?: string;
  hasExplicitVegClassification?: boolean;
}

interface UpsertCategoryPayload {
  categoryId?: string;
  scope: 'grocery' | 'restaurant' | 'street_food';
  restaurantId?: string;
  sourceName: string;
  name: string;
  nameHi?: string;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  enabled: boolean;
  sortOrder?: number;
}

interface UpsertFoodAddonPayload {
  addonId?: string;
  name: string;
  nameHi?: string;
  brand: string;
  size: string;
  category?: string;
  price: number;
  imageUrl?: string;
  hasExplicitImageUrl?: boolean;
  isActive: boolean;
  stockQty?: number;
  allowAllRestaurants: boolean;
  allowedRestaurantIds?: string[];
  sortOrder?: number;
}

interface StoreConfigContextValue {
  allGroceryItems: GroceryCatalogItem[];
  groceryCatalog: GroceryCatalogItem[];
  groceryOverrides: Record<string, GroceryProductDoc>;
  allLooseGroceryItems: LooseGroceryItem[];
  looseGroceryCatalog: LooseGroceryItem[];
  looseGroceryOverrides: Record<string, LooseGroceryProductDoc>;
  looseGroceryCategories: LooseCategorySummary[];
  allStreetFoodMasterProducts: LiveStreetFoodMasterProduct[];
  streetFoodMasterProducts: LiveStreetFoodMasterProduct[];
  allStreetFoodItems: StreetFoodCatalogItem[];
  streetFoodCatalog: StreetFoodCatalogItem[];
  streetFoodOverrides: Record<string, StreetFoodProductDoc>;
  allStreetFoodVendors: LiveStreetFoodVendor[];
  streetFoodVendors: LiveStreetFoodVendor[];
  allBreakfastItems: BreakfastCatalogItem[];
  breakfastCatalog: BreakfastCatalogItem[];
  breakfastOverrides: Record<string, BreakfastProductDoc>;
  allBreakfastVendors: LiveBreakfastVendor[];
  breakfastVendors: LiveBreakfastVendor[];
  breakfastScheduleStatus: RestaurantScheduleResolution;
  allRestaurants: LiveRestaurant[];
  liveRestaurants: LiveRestaurant[];
  allCategories: LiveCategoryItem[];
  groceryCategories: LiveCategoryItem[];
  streetFoodCategories: LiveCategoryItem[];
  allFoodAddons: LiveFoodAddon[];
  restaurantAddonStates: Record<string, RestaurantAddonStateDoc>;
  storeSettings: StoreSettingsState;
  catalogLoading: boolean;
  getGroceryItemState: (productId: number | string) => {
    available: boolean;
    price: number | null;
    regularPrice: number | null;
    discountPrice?: number;
    stockQty?: number;
    stockNote?: string;
    originalPrice: number | null;
  };
  getLooseGroceryItemState: (productId: string) => LooseGroceryItem | null;
  getStreetFoodItemState: (productId: string) => StreetFoodCatalogItem | null;
  getStreetFoodVendor: (vendorId: string) => LiveStreetFoodVendor | null;
  getBreakfastItemState: (productId: string) => BreakfastCatalogItem | null;
  getBreakfastVendor: (vendorId: string) => LiveBreakfastVendor | null;
  getFoodItemState: (
    restaurantId: string,
    itemId: number | string
  ) => LiveRestaurantFood | null;
  getAddonsForRestaurant: (
    restaurantId: string,
    onlyAvailable?: boolean
  ) => RestaurantResolvedAddon[];
  getAddonStateForRestaurant: (
    restaurantId: string,
    addonId: string
  ) => RestaurantResolvedAddon | null;
  // Grocery CRUD
  updateGroceryProduct: (
    productId: string,
    payload: { available: boolean; price: number; stockNote?: string; stockQty?: number }
  ) => Promise<void>;
  upsertGroceryProduct: (payload: UpsertGroceryPayload) => Promise<string>;
  deleteGroceryProduct: (productId: string, isCustom: boolean) => Promise<void>;
  resetGroceryProduct: (productId: string) => Promise<void>;
  // Loose Grocery CRUD
  upsertLooseGroceryProduct: (payload: UpsertLooseGroceryPayload) => Promise<string>;
  toggleLooseGroceryStock: (
    productId: string,
    available: boolean,
    stockQty?: number,
    stockNote?: string
  ) => Promise<void>;
  deleteLooseGroceryProduct: (productId: string, isCustom: boolean) => Promise<void>;
  resetLooseGroceryProduct: (productId: string) => Promise<void>;
  // Street Food CRUD, Master Catalogue, Vendor Assignment, & Scheduling
  upsertStreetFoodMasterProduct: (payload: UpsertStreetFoodMasterPayload) => Promise<string>;
  deleteStreetFoodMasterProduct: (masterProductId: string) => Promise<void>;
  assignMasterProductsToVendor: (
    payload: AssignMasterProductsToVendorPayload
  ) => Promise<number>;
  unassignStreetFoodVendorProduct: (productId: string) => Promise<void>;
  upsertStreetFoodProduct: (payload: UpsertStreetFoodPayload) => Promise<string>;
  toggleStreetFoodStock: (
    productId: string,
    available: boolean,
    stockQty?: number,
    stockNote?: string
  ) => Promise<void>;
  deleteStreetFoodProduct: (productId: string) => Promise<void>;
  upsertStreetFoodVendor: (payload: UpsertStreetFoodVendorPayload) => Promise<string>;
  saveStreetFoodVendorSchedule: (
    payload: SaveStreetFoodVendorSchedulePayload
  ) => Promise<RestaurantScheduleResolution>;
  setStreetFoodVendorManualOverride: (
    vendorId: string,
    mode: ManualOverrideMode
  ) => Promise<void>;
  deleteStreetFoodVendor: (vendorId: string) => Promise<void>;
  importStreetFoodMenuBatch: (
    payload: ImportStreetFoodMenuBatchPayload
  ) => Promise<StreetFoodBatchImportResult>;
  // Morning Breakfast CRUD & Scheduling
  upsertBreakfastProduct: (payload: UpsertBreakfastProductPayload) => Promise<string>;
  toggleBreakfastStock: (
    productId: string,
    available: boolean,
    stockQty?: number,
    stockNote?: string
  ) => Promise<void>;
  deleteBreakfastProduct: (productId: string) => Promise<void>;
  upsertBreakfastVendor: (payload: UpsertBreakfastVendorPayload) => Promise<string>;
  saveBreakfastVendorSchedule: (
    payload: SaveBreakfastVendorSchedulePayload
  ) => Promise<RestaurantScheduleResolution>;
  setBreakfastVendorManualOverride: (
    vendorId: string,
    mode: ManualOverrideMode
  ) => Promise<void>;
  deleteBreakfastVendor: (vendorId: string) => Promise<void>;
  // Restaurant CRUD & Scheduling
  upsertRestaurant: (payload: UpsertRestaurantPayload) => Promise<string>;
  toggleRestaurantOpen: (restaurantId: string, isOpen: boolean) => Promise<void>;
  setRestaurantManualOverride: (restaurantId: string, mode: ManualOverrideMode) => Promise<void>;
  updateRestaurantSchedule: (
    restaurantId: string,
    payload: { openTime: string; closeTime: string }
  ) => Promise<RestaurantScheduleResolution>;
  deleteRestaurant: (restaurantId: string, isCustom: boolean) => Promise<void>;
  // Restaurant Food CRUD
  upsertRestaurantFood: (payload: UpsertRestaurantFoodPayload) => Promise<string>;
  toggleFoodStock: (
    restaurantId: string,
    itemId: number | string,
    available: boolean,
    stockQty?: number
  ) => Promise<void>;
  deleteRestaurantFood: (foodDocId: string, isCustom: boolean) => Promise<void>;
  setFoodVegClassification: (
    item: LiveRestaurantFood,
    classification: FoodDietaryClassification,
    reason?: string
  ) => Promise<void>;
  runBatchFoodVegClassificationAI: (
    items: LiveRestaurantFood[]
  ) => Promise<{
    processed: number;
    classified: number;
    pendingReview: number;
    skippedLocked: number;
  }>;
  // Restaurant Food Add-on CRUD
  upsertFoodAddon: (payload: UpsertFoodAddonPayload) => Promise<string>;
  deleteFoodAddon: (addonId: string, isBuiltin: boolean) => Promise<void>;
  setRestaurantAddonAvailability: (
    restaurantId: string,
    addonId: string,
    available: boolean,
    stockQty?: number
  ) => Promise<void>;
  // Category CRUD
  upsertCategory: (payload: UpsertCategoryPayload) => Promise<string>;
  deleteCategory: (category: LiveCategoryItem) => Promise<void>;
  // Store Settings & Orders
  updateStoreSettings: (payload: Partial<StoreSettingsState>) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderLifecycleStatus) => Promise<void>;
  clearLegacyFoodDisplayPrices: () => Promise<number>;
}

const LEGACY_REPLACED_FOOD_IMAGES: Record<string, string[]> = {
  hj_20: ['/src/assets/images/fv_dal_tadka_1796907014185.jpg'],
  hj_23: ['/assets/nagri/fv_item_120.jpg'],
  hj_34: ['/assets/nagri/fv_item_145.jpg'],
  hj_37: ['/src/assets/images/chicken_curry_butter_1797239787695.jpg'],
  hj_38: ['/src/assets/images/chicken_curry_butter_1797239787695.jpg'],
  hj_39: ['/src/assets/images/chicken_curry_butter_1797239787695.jpg'],
  hj_40: ['/src/assets/images/chicken_mutton_biryani_1797239789814.jpg'],
  hj_41: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  hj_42: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  hj_43: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  hj_44: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  hj_45: [
    '/src/assets/images/egg_curry_omelette_1797239791176.jpg',
    '/src/assets/images/hj_egg_bhurji_1797241678660.jpg',
  ],
  hj_46: [
    '/src/assets/images/egg_curry_omelette_1797239791176.jpg',
    '/src/assets/images/hj_egg_bhurji_1797241678660.jpg',
  ],
  hj_47: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  hj_48: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  hj_49: [
    '/src/assets/images/chicken_mutton_biryani_1797239789814.jpg',
    '/src/assets/images/hj_egg_biryani_1797241680284.jpg',
  ],
  hj_50: ['/src/assets/images/fish_curry_roasted_1797239791054.jpg'],
  hj_51: ['/src/assets/images/fish_curry_roasted_1797239791054.jpg'],
  hj_52: ['/src/assets/images/fish_curry_roasted_1797239791054.jpg'],
  hj_53: ['/src/assets/images/fish_curry_roasted_1797239791054.jpg'],
  rb_1: ['/src/assets/images/chicken_mutton_biryani_1797239789814.jpg'],
  rb_2: ['/src/assets/images/mutton_curry_masala_1797239789089.jpg'],
  rb_3: ['/src/assets/images/mutton_curry_masala_1797239789089.jpg'],
  rb_4: ['/src/assets/images/mutton_curry_masala_1797239789089.jpg'],
  rb_5: ['/src/assets/images/mutton_curry_masala_1797239789089.jpg'],
  rb_6: ['/src/assets/images/chicken_mutton_biryani_1797239789814.jpg'],
  rb_10: ['/src/assets/images/fish_curry_roasted_1797239791054.jpg'],
  rb_11: ['/src/assets/images/fish_curry_roasted_1797239791054.jpg'],
  rb_12: ['/src/assets/images/fish_curry_roasted_1797239791054.jpg'],
  rb_13: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  rb_14: [
    '/src/assets/images/egg_curry_omelette_1797239791176.jpg',
    '/src/assets/images/hj_egg_bhurji_1797241678660.jpg',
  ],
  rb_15: ['/src/assets/images/egg_curry_omelette_1797239791176.jpg'],
  rb_17: ['/assets/nagri/fv_item_145.jpg'],
  rb_24: ['/src/assets/images/chicken_curry_butter_1797239787695.jpg'],
  rb_25: [
    '/src/assets/images/chicken_curry_butter_1797239787695.jpg',
    '/src/assets/images/rb_chicken_leg_piece_1797241680080.jpg',
  ],
  rb_26: [
    '/src/assets/images/chicken_curry_butter_1797239787695.jpg',
    '/src/assets/images/rb_chicken_pakoda_1797241685470.jpg',
  ],
  rb_27: ['/src/assets/images/chicken_curry_butter_1797239787695.jpg'],
  rb_28: ['/src/assets/images/chicken_curry_butter_1797239787695.jpg'],
  rb_29: ['/src/assets/images/chicken_mutton_biryani_1797239789814.jpg'],
  rb_30: [
    '/src/assets/images/chicken_mutton_biryani_1797239789814.jpg',
    '/src/assets/images/hj_egg_biryani_1797241680284.jpg',
  ],
  rb_31: ['/src/assets/images/chicken_mutton_biryani_1797239789814.jpg'],
  rb_32: ['/src/assets/images/chicken_mutton_biryani_1797239789814.jpg'],
  rb_35: ['/assets/aistudio/1796906075795_ca7f57d6.jpg'],
  sw_82: ['/assets/sw/sw_item_82.jpg'],
  fv_90: ['/assets/nagri/fv_item_90.jpg'],
  fv_145: ['/assets/nagri/fv_item_145.jpg'],
};

const NEW_FOOD_IMAGES_BY_DOC_ID: Record<string, string> = {
  hj_20: HJ_PHOTOS['20'] || '',
  hj_23: HJ_PHOTOS['23'] || '',
  hj_34: HJ_PHOTOS['34'] || '',
  hj_37: HJ_PHOTOS['37'] || '',
  hj_38: HJ_PHOTOS['38'] || '',
  hj_39: HJ_PHOTOS['39'] || '',
  hj_40: HJ_PHOTOS['40'] || '',
  hj_41: HJ_PHOTOS['41'] || '',
  hj_42: HJ_PHOTOS['42'] || '',
  hj_43: HJ_PHOTOS['43'] || '',
  hj_44: HJ_PHOTOS['44'] || '',
  hj_45: HJ_PHOTOS['45'] || '',
  hj_46: HJ_PHOTOS['46'] || '',
  hj_47: HJ_PHOTOS['47'] || '',
  hj_48: HJ_PHOTOS['48'] || '',
  hj_49: HJ_PHOTOS['49'] || '',
  hj_50: HJ_PHOTOS['50'] || '',
  hj_51: HJ_PHOTOS['51'] || '',
  hj_52: HJ_PHOTOS['52'] || '',
  hj_53: HJ_PHOTOS['53'] || '',
  rb_1: RB_PHOTOS['1'] || '',
  rb_2: RB_PHOTOS['2'] || '',
  rb_3: RB_PHOTOS['3'] || '',
  rb_4: RB_PHOTOS['4'] || '',
  rb_5: RB_PHOTOS['5'] || '',
  rb_6: RB_PHOTOS['6'] || '',
  rb_10: RB_PHOTOS['10'] || '',
  rb_11: RB_PHOTOS['11'] || '',
  rb_12: RB_PHOTOS['12'] || '',
  rb_13: RB_PHOTOS['13'] || '',
  rb_14: RB_PHOTOS['14'] || '',
  rb_15: RB_PHOTOS['15'] || '',
  rb_17: RB_PHOTOS['17'] || '',
  rb_24: RB_PHOTOS['24'] || '',
  rb_25: RB_PHOTOS['25'] || '',
  rb_26: RB_PHOTOS['26'] || '',
  rb_27: RB_PHOTOS['27'] || '',
  rb_28: RB_PHOTOS['28'] || '',
  rb_29: RB_PHOTOS['29'] || '',
  rb_30: RB_PHOTOS['30'] || '',
  rb_31: RB_PHOTOS['31'] || '',
  rb_32: RB_PHOTOS['32'] || '',
  rb_35: RB_PHOTOS['35'] || '',
  sw_82: SW_PHOTOS['82'] || '',
  fv_90: FV_PHOTOS['90'] || '',
  fv_145: FV_PHOTOS['145'] || '',
};

const LEGACY_REPLACED_RESTAURANT_LOGOS: Record<string, string> = {
  sw: '/assets/sw/sw_logo.jpg',
  hj: '/src/assets/images/indian_veg_thali_1797239791440.jpg',
  rb: '/src/assets/images/chicken_mutton_biryani_1797239789814.jpg',
};

const NEW_RESTAURANT_LOGOS_BY_ID: Record<string, string> = {
  hj: HJ_LOGO_URL,
  rb: RB_LOGO_URL,
};

const StoreConfigContext = createContext<StoreConfigContextValue | null>(null);

export function StoreConfigProvider({ children }: { children: React.ReactNode }) {
  const {
    user,
    isAdmin,
    isSuperAdmin,
    isRestaurantAdmin,
    adminRestaurantId,
    ownerCanViewOrders,
  } = useAuth();
  const [groceryDocs, setGroceryDocs] = useState<Record<string, GroceryProductDoc>>({});
  const [looseGroceryDocs, setLooseGroceryDocs] = useState<Record<string, LooseGroceryProductDoc>>({});
  const [streetFoodMasterDocs, setStreetFoodMasterDocs] = useState<
    Record<string, StreetFoodMasterProductDoc>
  >({});
  const [streetFoodDocs, setStreetFoodDocs] = useState<Record<string, StreetFoodProductDoc>>({});
  const [streetFoodVendorDocs, setStreetFoodVendorDocs] = useState<
    Record<string, StreetFoodVendorDoc>
  >({});
  const [breakfastDocs, setBreakfastDocs] = useState<Record<string, BreakfastProductDoc>>({});
  const [breakfastVendorDocs, setBreakfastVendorDocs] = useState<
    Record<string, BreakfastVendorDoc>
  >({});
  const [restaurantDocs, setRestaurantDocs] = useState<Record<string, RestaurantDoc>>({});
  const [foodDocs, setFoodDocs] = useState<Record<string, RestaurantFoodDoc>>({});
  const [categoryDocs, setCategoryDocs] = useState<Record<string, CategoryDoc>>({});
  const [foodAddonDocs, setFoodAddonDocs] = useState<Record<string, FoodAddonDoc>>({});
  const [restaurantAddonStateDocs, setRestaurantAddonStateDocs] = useState<
    Record<string, RestaurantAddonStateDoc>
  >({});
  const [storeSettings, setStoreSettings] =
    useState<StoreSettingsState>(DEFAULT_STORE_SETTINGS);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [restaurantsSynced, setRestaurantsSynced] = useState(false);
  const [foodsSynced, setFoodsSynced] = useState(false);
  const [settingsSynced, setSettingsSynced] = useState(false);
  const [settingsHasNonVegFlag, setSettingsHasNonVegFlag] = useState<boolean>(true);
  const hasAutoSyncedNonVegRef = useRef(false);
  const hasReconciledLegacyFoodImagesRef = useRef(false);
  const [istMinuteKey, setIstMinuteKey] = useState<number>(() =>
    Math.floor((Date.now() + 19_800_000) / 60_000)
  );
  const istNowMs = useMemo(
    () => istMinuteKey * 60_000 - 19_800_000,
    [istMinuteKey]
  );

  // Sync IST minute bucket cleanly (no state churn until minute actually changes)
  useEffect(() => {
    const syncClock = () =>
      setIstMinuteKey(Math.floor((Date.now() + 19_800_000) / 60_000));
    const timer = window.setInterval(syncClock, 15000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const unsubProducts = onSnapshot(
      query(collection(db, 'groceryProducts'), limit(400)),
      (snapshot) => {
        const next: Record<string, GroceryProductDoc> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (
            typeof data.available === 'boolean' &&
            typeof data.price === 'number' &&
            Number.isFinite(data.price) &&
            data.price >= 0
          ) {
            next[docSnap.id] = {
              productId: docSnap.id,
              available: data.available,
              price: data.price,
              discountPrice:
                typeof data.discountPrice === 'number' && Number.isFinite(data.discountPrice)
                  ? data.discountPrice
                  : undefined,
              stockNote: typeof data.stockNote === 'string' ? data.stockNote : undefined,
              name: typeof data.name === 'string' ? data.name : undefined,
              nameHi: typeof data.nameHi === 'string' ? data.nameHi : undefined,
              description: typeof data.description === 'string' ? data.description : undefined,
              category: typeof data.category === 'string' ? data.category : undefined,
              unit: typeof data.unit === 'string' ? data.unit : undefined,
              imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
              stockQty: typeof data.stockQty === 'number' ? data.stockQty : undefined,
              enabled: typeof data.enabled === 'boolean' ? data.enabled : undefined,
              deleted: typeof data.deleted === 'boolean' ? data.deleted : undefined,
              isCustom: typeof data.isCustom === 'boolean' ? data.isCustom : undefined,
            };
          }
        });
        setGroceryDocs(next);
        setCatalogLoading(false);
      },
      (err) => {
        console.error('Failed to sync live grocery catalog:', err);
        setCatalogLoading(false);
      }
    );

    const unsubLooseProducts = onSnapshot(
      query(collection(db, 'looseGroceryProducts'), limit(400)),
      (snapshot) => {
        const next: Record<string, LooseGroceryProductDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            typeof d.name === 'string' &&
            typeof d.category === 'string' &&
            isLooseUnit(d.unit) &&
            typeof d.price === 'number' &&
            Number.isFinite(d.price) &&
            d.price >= 0 &&
            typeof d.available === 'boolean' &&
            typeof d.enabled === 'boolean'
          ) {
            next[docSnap.id] = {
              productId: docSnap.id,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              description: typeof d.description === 'string' ? d.description : undefined,
              category: d.category,
              unit: d.unit,
              price: d.price,
              discountPrice:
                typeof d.discountPrice === 'number' && Number.isFinite(d.discountPrice)
                  ? d.discountPrice
                  : undefined,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
              available: d.available,
              stockQty: typeof d.stockQty === 'number' ? d.stockQty : undefined,
              stockNote: typeof d.stockNote === 'string' ? d.stockNote : undefined,
              enabled: d.enabled,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              isCustom: typeof d.isCustom === 'boolean' ? d.isCustom : undefined,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setLooseGroceryDocs(next);
      },
      (err) => {
        console.error('Failed to sync loose grocery catalog:', err);
      }
    );

    const unsubStreetFoodMasters = onSnapshot(
      query(collection(db, 'streetFoodMasterProducts'), limit(300)),
      (snapshot) => {
        const next: Record<string, StreetFoodMasterProductDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            typeof d.name === 'string' &&
            typeof d.category === 'string' &&
            typeof d.available === 'boolean' &&
            typeof d.enabled === 'boolean'
          ) {
            next[docSnap.id] = {
              masterProductId: docSnap.id,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              description: typeof d.description === 'string' ? d.description : undefined,
              category: d.category,
              unit: typeof d.unit === 'string' ? d.unit : undefined,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
              available: d.available,
              enabled: d.enabled,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              isCustom: typeof d.isCustom === 'boolean' ? d.isCustom : undefined,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setStreetFoodMasterDocs(next);
      },
      (err) => {
        console.error('Failed to sync street food master catalogue:', err);
      }
    );

    const unsubStreetFood = onSnapshot(
      query(collection(db, 'streetFoodProducts'), limit(600)),
      (snapshot) => {
        const next: Record<string, StreetFoodProductDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            typeof d.name === 'string' &&
            typeof d.category === 'string' &&
            typeof d.price === 'number' &&
            Number.isFinite(d.price) &&
            d.price >= 0 &&
            typeof d.available === 'boolean' &&
            typeof d.enabled === 'boolean'
          ) {
            next[docSnap.id] = {
              productId: docSnap.id,
              masterProductId:
                typeof d.masterProductId === 'string' && d.masterProductId.trim()
                  ? d.masterProductId.trim()
                  : undefined,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              description: typeof d.description === 'string' ? d.description : undefined,
              category: d.category,
              unit: typeof d.unit === 'string' ? d.unit : undefined,
              price: d.price,
              discountPrice:
                typeof d.discountPrice === 'number' && Number.isFinite(d.discountPrice)
                  ? d.discountPrice
                  : undefined,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
              available: d.available,
              stockQty: typeof d.stockQty === 'number' ? d.stockQty : undefined,
              stockNote: typeof d.stockNote === 'string' ? d.stockNote : undefined,
              vendorId: typeof d.vendorId === 'string' && d.vendorId.trim() ? d.vendorId.trim() : undefined,
              vendorName:
                typeof d.vendorName === 'string' && d.vendorName.trim() ? d.vendorName.trim() : undefined,
              vendorNameHi:
                typeof d.vendorNameHi === 'string' && d.vendorNameHi.trim()
                  ? d.vendorNameHi.trim()
                  : undefined,
              enabled: d.enabled,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              isCustom: typeof d.isCustom === 'boolean' ? d.isCustom : undefined,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setStreetFoodDocs(next);
      },
      (err) => {
        console.error('Failed to sync street food catalog:', err);
      }
    );

    const unsubStreetFoodVendors = onSnapshot(
      query(collection(db, 'streetFoodVendors'), limit(100)),
      (snapshot) => {
        const next: Record<string, StreetFoodVendorDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.name === 'string' && d.name.trim().length > 0) {
            const safeAvailable = typeof d.available === 'boolean' ? d.available : true;
            const safeEnabled = typeof d.enabled === 'boolean' ? d.enabled : true;
            const openTime =
              typeof d.openTime === 'string'
                ? normalizeHHMM(d.openTime, DEFAULT_VENDOR_OPEN_TIME)
                : undefined;
            const closeTime =
              typeof d.closeTime === 'string'
                ? normalizeHHMM(d.closeTime, DEFAULT_VENDOR_CLOSE_TIME)
                : undefined;
            const scheduleUpdatedAtMs =
              d.scheduleUpdatedAt && typeof d.scheduleUpdatedAt.toMillis === 'function'
                ? d.scheduleUpdatedAt.toMillis()
                : undefined;
            next[docSnap.id] = {
              vendorId: docSnap.id,
              name: d.name.trim(),
              nameHi: typeof d.nameHi === 'string' && d.nameHi.trim() ? d.nameHi.trim() : undefined,
              description:
                typeof d.description === 'string' && d.description.trim()
                  ? d.description.trim()
                  : undefined,
              address:
                typeof d.address === 'string' && d.address.trim() ? d.address.trim() : undefined,
              logoUrl:
                typeof d.logoUrl === 'string' && d.logoUrl.trim() ? d.logoUrl.trim() : undefined,
              available: safeAvailable,
              openTime,
              closeTime,
              openMinutes:
                typeof d.openMinutes === 'number' && Number.isFinite(d.openMinutes)
                  ? d.openMinutes
                  : undefined,
              closeMinutes:
                typeof d.closeMinutes === 'number' && Number.isFinite(d.closeMinutes)
                  ? d.closeMinutes
                  : undefined,
              timezone: typeof d.timezone === 'string' ? d.timezone : IST_TIMEZONE,
              scheduleEnabled:
                typeof d.scheduleEnabled === 'boolean' ? d.scheduleEnabled : true,
              manualOverride:
                d.manualOverride === 'auto' ||
                d.manualOverride === 'open' ||
                d.manualOverride === 'closed'
                  ? d.manualOverride
                  : undefined,
              weeklySchedule: sanitizeWeeklyVendorSchedule(
                d.weeklySchedule,
                openTime || DEFAULT_VENDOR_OPEN_TIME,
                closeTime || DEFAULT_VENDOR_CLOSE_TIME
              ),
              scheduleUpdatedAtMs,
              enabled: safeEnabled,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              isCustom: typeof d.isCustom === 'boolean' ? d.isCustom : undefined,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setStreetFoodVendorDocs(next);
      },
      (err) => {
        console.error('Failed to sync street food vendors:', err);
      }
    );

    const unsubRestaurants = onSnapshot(
      query(collection(db, 'restaurants'), limit(100)),
      (snapshot) => {
        const next: Record<string, RestaurantDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.name === 'string' && typeof d.isOpen === 'boolean' && typeof d.enabled === 'boolean') {
            const subStatusRaw = String(d.subscriptionStatus || '');
            const subscriptionStatus: PublicSubscriptionStatus | undefined =
              subStatusRaw === 'active' ||
              subStatusRaw === 'expired' ||
              subStatusRaw === 'deactivated' ||
              subStatusRaw === 'cancelled' ||
              subStatusRaw === 'none'
                ? subStatusRaw
                : undefined;
            const subTierRaw = String(d.subscriptionPlanTier || '');
            const subscriptionPlanTier: SubscriptionPlanTier | undefined =
              subTierRaw === 'trial' ||
              subTierRaw === 'basic' ||
              subTierRaw === 'standard' ||
              subTierRaw === 'premium' ||
              subTierRaw === 'custom'
                ? subTierRaw
                : undefined;
            const subExpMs =
              d.subscriptionExpiresAt && typeof d.subscriptionExpiresAt.toMillis === 'function'
                ? d.subscriptionExpiresAt.toMillis()
                : undefined;
            const scheduleUpdatedAtMs =
              d.scheduleUpdatedAt && typeof d.scheduleUpdatedAt.toMillis === 'function'
                ? d.scheduleUpdatedAt.toMillis()
                : undefined;
            next[docSnap.id] = {
              restaurantId: docSnap.id,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              description: typeof d.description === 'string' ? d.description : undefined,
              logoUrl: typeof d.logoUrl === 'string' ? d.logoUrl : undefined,
              coverImageUrl: typeof d.coverImageUrl === 'string' ? d.coverImageUrl : undefined,
              phone: typeof d.phone === 'string' ? d.phone : undefined,
              address: typeof d.address === 'string' ? d.address : undefined,
              isOpen: d.isOpen,
              openTime:
                typeof d.openTime === 'string'
                  ? normalizeHHMM(d.openTime, DEFAULT_RESTAURANT_OPEN_TIME)
                  : undefined,
              closeTime:
                typeof d.closeTime === 'string'
                  ? normalizeHHMM(d.closeTime, DEFAULT_RESTAURANT_CLOSE_TIME)
                  : undefined,
              openMinutes:
                typeof d.openMinutes === 'number' && Number.isFinite(d.openMinutes)
                  ? d.openMinutes
                  : undefined,
              closeMinutes:
                typeof d.closeMinutes === 'number' && Number.isFinite(d.closeMinutes)
                  ? d.closeMinutes
                  : undefined,
              timezone: typeof d.timezone === 'string' ? d.timezone : IST_TIMEZONE,
              scheduleEnabled:
                typeof d.scheduleEnabled === 'boolean' ? d.scheduleEnabled : true,
              manualOverride:
                d.manualOverride === 'auto' ||
                d.manualOverride === 'open' ||
                d.manualOverride === 'closed'
                  ? d.manualOverride
                  : undefined,
              scheduleUpdatedAtMs,
              enabled: d.enabled,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              isCustom: typeof d.isCustom === 'boolean' ? d.isCustom : undefined,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
              foodType: d.foodType === 'non_veg' ? 'non_veg' : 'veg',
              ownerEmail: typeof d.ownerEmail === 'string' ? d.ownerEmail : undefined,
              ownerUserId: typeof d.ownerUserId === 'string' ? d.ownerUserId : undefined,
              subscriptionStatus,
              subscriptionExpiresAtMs: subExpMs,
              subscriptionPlanTier,
              subscriptionAllowedSlots:
                typeof d.subscriptionAllowedSlots === 'number'
                  ? d.subscriptionAllowedSlots
                  : undefined,
              freeTrialUsed: typeof d.freeTrialUsed === 'boolean' ? d.freeTrialUsed : undefined,
              commissionRate:
                typeof d.commissionRate === 'number' &&
                Number.isFinite(d.commissionRate) &&
                d.commissionRate >= 0 &&
                d.commissionRate <= 100
                  ? d.commissionRate
                  : undefined,
            };
          }
        });
        setRestaurantDocs(next);
        setRestaurantsSynced(true);
      },
      (err) => {
        console.error('Failed to sync restaurants:', err);
        setRestaurantsSynced(true);
      }
    );

    const unsubFoods = onSnapshot(
      query(collection(db, 'restaurantFoods'), limit(1000)),
      (snapshot) => {
        const next: Record<string, RestaurantFoodDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            typeof d.restaurantId === 'string' &&
            typeof d.itemId === 'string' &&
            typeof d.name === 'string' &&
            typeof d.category === 'string' &&
            typeof d.price === 'number' &&
            typeof d.available === 'boolean' &&
            typeof d.enabled === 'boolean'
          ) {
            next[docSnap.id] = {
              foodDocId: docSnap.id,
              restaurantId: d.restaurantId,
              itemId: d.itemId,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              description: typeof d.description === 'string' ? d.description : undefined,
              category: d.category,
              price: d.price,
              halfPrice: typeof d.halfPrice === 'number' ? d.halfPrice : undefined,
              discountPrice: typeof d.discountPrice === 'number' ? d.discountPrice : undefined,
              displayPrice:
                typeof d.displayPrice === 'number' &&
                Number.isFinite(d.displayPrice) &&
                d.displayPrice > 0
                  ? d.displayPrice
                  : undefined,
              unit: typeof d.unit === 'string' ? d.unit : undefined,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
              available: d.available,
              stockQty: typeof d.stockQty === 'number' ? d.stockQty : undefined,
              enabled: d.enabled,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              needsPriceReview:
                typeof d.needsPriceReview === 'boolean' ? d.needsPriceReview : undefined,
              priceNote: typeof d.priceNote === 'string' ? d.priceNote : undefined,
              isCustom: typeof d.isCustom === 'boolean' ? d.isCustom : undefined,
              vegClassification:
                d.vegClassification === 'veg' ||
                d.vegClassification === 'non_veg' ||
                d.vegClassification === 'pending_review'
                  ? d.vegClassification
                  : undefined,
              vegClassificationSource:
                d.vegClassificationSource === 'ai' ||
                d.vegClassificationSource === 'super_admin'
                  ? d.vegClassificationSource
                  : undefined,
              vegClassificationReason:
                typeof d.vegClassificationReason === 'string'
                  ? d.vegClassificationReason
                  : undefined,
            };
          }
        });
        setFoodDocs(next);
        setFoodsSynced(true);
      },
      (err) => {
        console.error('Failed to sync restaurant foods:', err);
        setFoodsSynced(true);
      }
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), limit(250)),
      (snapshot) => {
        const next: Record<string, CategoryDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            (d.scope === 'grocery' || d.scope === 'restaurant' || d.scope === 'street_food') &&
            typeof d.sourceName === 'string' &&
            typeof d.name === 'string' &&
            typeof d.enabled === 'boolean'
          ) {
            next[docSnap.id] = {
              categoryId: docSnap.id,
              scope: d.scope,
              restaurantId: typeof d.restaurantId === 'string' ? d.restaurantId : undefined,
              sourceName: d.sourceName,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
              enabled: d.enabled,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setCategoryDocs(next);
      },
      (err) => {
        console.error('Failed to sync categories:', err);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'storeSettings', 'nagrimart'),
      (docSnap) => {
        if (!docSnap.exists()) {
          setStoreSettings(DEFAULT_STORE_SETTINGS);
          setSettingsHasNonVegFlag(false);
          setSettingsSynced(true);
          return;
        }
        const data = docSnap.data();
        setSettingsHasNonVegFlag(typeof data.nonVegSectionEnabled === 'boolean');
        setSettingsSynced(true);
        setStoreSettings({
          orderingEnabled:
            typeof data.orderingEnabled === 'boolean' ? data.orderingEnabled : true,
          closedMessageEn:
            typeof data.closedMessageEn === 'string' && data.closedMessageEn.trim()
              ? data.closedMessageEn.trim()
              : DEFAULT_STORE_SETTINGS.closedMessageEn,
          closedMessageHi:
            typeof data.closedMessageHi === 'string' && data.closedMessageHi.trim()
              ? data.closedMessageHi.trim()
              : DEFAULT_STORE_SETTINGS.closedMessageHi,
          groceryDeliveryCharge:
            typeof data.groceryDeliveryCharge === 'number' &&
            Number.isFinite(data.groceryDeliveryCharge) &&
            data.groceryDeliveryCharge >= 0
              ? data.groceryDeliveryCharge
              : DEFAULT_STORE_SETTINGS.groceryDeliveryCharge,
          restaurantDeliveryCharge:
            typeof data.restaurantDeliveryCharge === 'number' &&
            Number.isFinite(data.restaurantDeliveryCharge) &&
            data.restaurantDeliveryCharge >= 0
              ? data.restaurantDeliveryCharge
              : DEFAULT_STORE_SETTINGS.restaurantDeliveryCharge,
          freeDeliveryThreshold:
            typeof data.freeDeliveryThreshold === 'number' &&
            Number.isFinite(data.freeDeliveryThreshold) &&
            data.freeDeliveryThreshold >= 0
              ? data.freeDeliveryThreshold
              : 0,
          minOrderAmount:
            typeof data.minOrderAmount === 'number' &&
            Number.isFinite(data.minOrderAmount) &&
            data.minOrderAmount >= 0
              ? data.minOrderAmount
              : 0,
          areaDeliveryCharges: parseAreaRules(data.areaDeliveryCharges),
          whatsappNumber:
            typeof data.whatsappNumber === 'string' && /^[0-9]{10,15}$/.test(data.whatsappNumber)
              ? data.whatsappNumber
              : DEFAULT_STORE_SETTINGS.whatsappNumber,
          announcementEn:
            typeof data.announcementEn === 'string' ? data.announcementEn.trim() : '',
          announcementHi:
            typeof data.announcementHi === 'string' ? data.announcementHi.trim() : '',
          cloudinaryCloudName:
            typeof data.cloudinaryCloudName === 'string'
              ? data.cloudinaryCloudName.trim()
              : '',
          cloudinaryUploadPreset:
            typeof data.cloudinaryUploadPreset === 'string'
              ? data.cloudinaryUploadPreset.trim()
              : '',
          platformCommissionRate:
            typeof data.platformCommissionRate === 'number' &&
            Number.isFinite(data.platformCommissionRate) &&
            data.platformCommissionRate >= 0 &&
            data.platformCommissionRate <= 100
              ? data.platformCommissionRate
              : DEFAULT_STORE_SETTINGS.platformCommissionRate,
          nonVegSectionEnabled:
            typeof data.nonVegSectionEnabled === 'boolean' ? data.nonVegSectionEnabled : true,
          globalRestaurantDiscountEnabled:
            typeof data.globalRestaurantDiscountEnabled === 'boolean'
              ? data.globalRestaurantDiscountEnabled
              : false,
          globalRestaurantDiscountPercent:
            typeof data.globalRestaurantDiscountPercent === 'number' &&
            Number.isFinite(data.globalRestaurantDiscountPercent) &&
            data.globalRestaurantDiscountPercent >= 0 &&
            data.globalRestaurantDiscountPercent <= 200
              ? Math.round(data.globalRestaurantDiscountPercent * 100) / 100
              : DEFAULT_STORE_SETTINGS.globalRestaurantDiscountPercent,
          breakfastSectionEnabled:
            typeof data.breakfastSectionEnabled === 'boolean'
              ? data.breakfastSectionEnabled
              : DEFAULT_STORE_SETTINGS.breakfastSectionEnabled,
          breakfastOpenTime:
            typeof data.breakfastOpenTime === 'string' &&
            /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(data.breakfastOpenTime)
              ? data.breakfastOpenTime
              : DEFAULT_STORE_SETTINGS.breakfastOpenTime,
          breakfastCloseTime:
            typeof data.breakfastCloseTime === 'string' &&
            /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(data.breakfastCloseTime)
              ? data.breakfastCloseTime
              : DEFAULT_STORE_SETTINGS.breakfastCloseTime,
          breakfastManualOverride: normalizeManualOverride(
            data.breakfastManualOverride ?? DEFAULT_STORE_SETTINGS.breakfastManualOverride
          ),
          breakfastClosedMessageEn:
            typeof data.breakfastClosedMessageEn === 'string' && data.breakfastClosedMessageEn.trim()
              ? data.breakfastClosedMessageEn.trim()
              : DEFAULT_STORE_SETTINGS.breakfastClosedMessageEn,
          breakfastClosedMessageHi:
            typeof data.breakfastClosedMessageHi === 'string' && data.breakfastClosedMessageHi.trim()
              ? data.breakfastClosedMessageHi.trim()
              : DEFAULT_STORE_SETTINGS.breakfastClosedMessageHi,
        });
      },
      (err) => {
        console.error('Failed to sync live store settings:', err);
        setSettingsSynced(true);
      }
    );

    const unsubFoodAddons = onSnapshot(
      query(collection(db, 'foodAddons'), limit(100)),
      (snapshot) => {
        const next: Record<string, FoodAddonDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            typeof d.name === 'string' &&
            typeof d.brand === 'string' &&
            typeof d.size === 'string' &&
            typeof d.price === 'number' &&
            Number.isFinite(d.price) &&
            d.price >= 0 &&
            typeof d.isActive === 'boolean'
          ) {
            next[docSnap.id] = {
              addonId: docSnap.id,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              brand: d.brand,
              size: d.size,
              category: typeof d.category === 'string' ? d.category : 'Restaurant Add-on',
              price: d.price,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
              isActive: d.isActive,
              stockQty:
                typeof d.stockQty === 'number' && Number.isFinite(d.stockQty)
                  ? Math.max(0, Math.round(d.stockQty))
                  : undefined,
              allowAllRestaurants:
                typeof d.allowAllRestaurants === 'boolean' ? d.allowAllRestaurants : true,
              allowedRestaurantIds: Array.isArray(d.allowedRestaurantIds)
                ? d.allowedRestaurantIds.filter((x): x is string => typeof x === 'string')
                : [],
              deleted: typeof d.deleted === 'boolean' ? d.deleted : undefined,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setFoodAddonDocs(next);
      },
      (err) => {
        console.error('Failed to sync food add-ons:', err);
      }
    );

    const unsubRestaurantAddonStates = onSnapshot(
      query(collection(db, 'restaurantAddonStates'), limit(500)),
      (snapshot) => {
        const next: Record<string, RestaurantAddonStateDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            typeof d.restaurantId === 'string' &&
            typeof d.addonId === 'string' &&
            typeof d.available === 'boolean' &&
            typeof d.stockQty === 'number' &&
            Number.isFinite(d.stockQty)
          ) {
            next[docSnap.id] = {
              stateId: docSnap.id,
              restaurantId: d.restaurantId,
              addonId: d.addonId,
              available: d.available,
              stockQty: Math.max(0, Math.round(d.stockQty)),
              updatedByRole:
                d.updatedByRole === 'super_admin' ||
                d.updatedByRole === 'restaurant_owner' ||
                d.updatedByRole === 'staff'
                  ? d.updatedByRole
                  : undefined,
            };
          }
        });
        setRestaurantAddonStateDocs(next);
      },
      (err) => {
        console.error('Failed to sync restaurant add-on states:', err);
      }
    );

    const unsubBreakfastProducts = onSnapshot(
      query(collection(db, 'breakfastProducts'), limit(400)),
      (snapshot) => {
        const next: Record<string, BreakfastProductDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.productId === 'string' && typeof d.price === 'number') {
            next[d.productId] = {
              productId: d.productId,
              name: typeof d.name === 'string' ? d.name : d.productId,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              description: typeof d.description === 'string' ? d.description : undefined,
              category: typeof d.category === 'string' ? d.category : 'Breakfast',
              unit: typeof d.unit === 'string' ? d.unit : undefined,
              price: d.price,
              discountPrice:
                typeof d.discountPrice === 'number' && d.discountPrice > 0
                  ? d.discountPrice
                  : undefined,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
              isVeg: typeof d.isVeg === 'boolean' ? d.isVeg : true,
              available: typeof d.available === 'boolean' ? d.available : true,
              stockQty: typeof d.stockQty === 'number' ? d.stockQty : undefined,
              stockNote: typeof d.stockNote === 'string' ? d.stockNote : undefined,
              vendorId: typeof d.vendorId === 'string' ? d.vendorId : undefined,
              vendorName: typeof d.vendorName === 'string' ? d.vendorName : undefined,
              vendorNameHi: typeof d.vendorNameHi === 'string' ? d.vendorNameHi : undefined,
              enabled: typeof d.enabled === 'boolean' ? d.enabled : true,
              deleted: d.deleted === true,
              isCustom: d.isCustom === true,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setBreakfastDocs(next);
      },
      (err) => {
        console.error('Failed to sync breakfastProducts:', err);
      }
    );

    const unsubBreakfastVendors = onSnapshot(
      query(collection(db, 'breakfastVendors'), limit(100)),
      (snapshot) => {
        const next: Record<string, BreakfastVendorDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.vendorId === 'string' && typeof d.name === 'string') {
            next[d.vendorId] = {
              vendorId: d.vendorId,
              name: d.name,
              nameHi: typeof d.nameHi === 'string' ? d.nameHi : undefined,
              description: typeof d.description === 'string' ? d.description : undefined,
              address: typeof d.address === 'string' ? d.address : undefined,
              logoUrl: typeof d.logoUrl === 'string' ? d.logoUrl : undefined,
              available: typeof d.available === 'boolean' ? d.available : true,
              openTime: typeof d.openTime === 'string' ? d.openTime : undefined,
              closeTime: typeof d.closeTime === 'string' ? d.closeTime : undefined,
              openMinutes: typeof d.openMinutes === 'number' ? d.openMinutes : undefined,
              closeMinutes: typeof d.closeMinutes === 'number' ? d.closeMinutes : undefined,
              timezone: typeof d.timezone === 'string' ? d.timezone : undefined,
              scheduleEnabled:
                typeof d.scheduleEnabled === 'boolean' ? d.scheduleEnabled : undefined,
              manualOverride:
                d.manualOverride === 'auto' ||
                d.manualOverride === 'open' ||
                d.manualOverride === 'closed'
                  ? d.manualOverride
                  : undefined,
              weeklySchedule: sanitizeWeeklyVendorSchedule(
                d.weeklySchedule as WeeklyVendorSchedule | undefined,
                typeof d.openTime === 'string' ? d.openTime : DEFAULT_BREAKFAST_OPEN_TIME,
                typeof d.closeTime === 'string' ? d.closeTime : DEFAULT_BREAKFAST_CLOSE_TIME
              ),
              scheduleUpdatedAtMs:
                d.scheduleUpdatedAt && typeof d.scheduleUpdatedAt.toMillis === 'function'
                  ? d.scheduleUpdatedAt.toMillis()
                  : undefined,
              enabled: typeof d.enabled === 'boolean' ? d.enabled : true,
              deleted: d.deleted === true,
              isCustom: d.isCustom === true,
              sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : undefined,
            };
          }
        });
        setBreakfastVendorDocs(next);
      },
      (err) => {
        console.error('Failed to sync breakfastVendors:', err);
      }
    );

    return () => {
      unsubProducts();
      unsubLooseProducts();
      unsubStreetFoodMasters();
      unsubStreetFood();
      unsubStreetFoodVendors();
      unsubBreakfastProducts();
      unsubBreakfastVendors();
      unsubRestaurants();
      unsubFoods();
      unsubCategories();
      unsubSettings();
      unsubFoodAddons();
      unsubRestaurantAddonStates();
    };
  }, []);

  // Category lookup helper for applying renames / disables / deletions cleanly
  const groceryCatLookup = useMemo(() => {
    const map = new Map<string, CategoryDoc>();
    Object.values(categoryDocs).forEach((cat) => {
      if (cat.scope === 'grocery') {
        map.set(cat.sourceName.toLowerCase(), cat);
      }
    });
    return map;
  }, [categoryDocs]);

  const allGroceryItems = useMemo<GroceryCatalogItem[]>(() => {
    const seenIds = new Set<string>();
    const merged: GroceryCatalogItem[] = [];

    for (const item of GROCERY) {
      const idKey = String(item.id);
      seenIds.add(idKey);
      const ov = groceryDocs[idKey];
      if (ov?.deleted) continue;

      const rawCategory = ov?.category || item.c;
      const catDoc = groceryCatLookup.get(rawCategory.toLowerCase());
      if (catDoc?.deleted) continue;

      const regularPrice = ov ? ov.price : Number(item.f ?? 0);
      const discountPrice =
        ov?.discountPrice !== undefined && ov.discountPrice > 0 && ov.discountPrice < regularPrice
          ? ov.discountPrice
          : undefined;
      const effectivePrice = discountPrice ?? regularPrice;
      const imageUrl =
        ov && ov.imageUrl !== undefined ? ov.imageUrl : GROCERY_PHOTOS[idKey];

      merged.push({
        ...item,
        c: catDoc?.name || rawCategory,
        rawCategory,
        n: ov?.name || item.n,
        nh: ov?.nameHi !== undefined ? ov.nameHi : item.nh,
        description: ov?.description,
        u: ov?.unit !== undefined ? ov.unit : item.u,
        f: effectivePrice,
        regularPrice,
        discountPrice,
        imageUrl: imageUrl || undefined,
        available: ov ? ov.available : true,
        stockQty: ov?.stockQty,
        stockNote: ov?.stockNote,
        enabled: (ov?.enabled !== false) && (catDoc ? catDoc.enabled : true),
        deleted: false,
        isCustom: false,
        originalPrice: item.f ?? null,
        hasOverride: Boolean(ov),
      });
    }

    for (const ov of Object.values(groceryDocs)) {
      if (seenIds.has(ov.productId) || ov.deleted) continue;
      const rawCategory = ov.category || 'General';
      const catDoc = groceryCatLookup.get(rawCategory.toLowerCase());
      if (catDoc?.deleted) continue;
      const regularPrice = ov.price;
      const discountPrice =
        ov.discountPrice !== undefined && ov.discountPrice > 0 && ov.discountPrice < regularPrice
          ? ov.discountPrice
          : undefined;
      const effectivePrice = discountPrice ?? regularPrice;

      merged.push({
        id: ov.productId,
        rawCategory,
        c: catDoc?.name || rawCategory,
        n: ov.name || ov.productId,
        nh: ov.nameHi,
        description: ov.description,
        u: ov.unit,
        h: null,
        f: effectivePrice,
        regularPrice,
        discountPrice,
        imageUrl: ov.imageUrl || undefined,
        available: ov.available,
        stockQty: ov.stockQty,
        stockNote: ov.stockNote,
        enabled: (ov.enabled !== false) && (catDoc ? catDoc.enabled : true),
        deleted: false,
        isCustom: true,
        originalPrice: regularPrice,
        hasOverride: true,
      });
    }

    return merged;
  }, [groceryDocs, groceryCatLookup]);

  const groceryCatalog = useMemo<GroceryCatalogItem[]>(() => {
    return allGroceryItems.filter((item) => item.enabled);
  }, [allGroceryItems]);

  const allGroceryByIdMap = useMemo(() => {
    const map = new Map<string, GroceryCatalogItem>();
    for (const item of allGroceryItems) {
      map.set(String(item.id), item);
    }
    return map;
  }, [allGroceryItems]);

  const baseGroceryByIdMap = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const item of GROCERY) {
      map.set(String(item.id), item);
    }
    return map;
  }, []);

  const getGroceryItemState = useCallback(
    (productId: number | string) => {
      const idKey = String(productId);
      const liveItem = allGroceryByIdMap.get(idKey);
      if (liveItem) {
        return {
          available: liveItem.available && liveItem.enabled,
          price: liveItem.f ?? null,
          regularPrice: liveItem.regularPrice,
          discountPrice: liveItem.discountPrice,
          stockQty: liveItem.stockQty,
          stockNote: liveItem.stockNote,
          originalPrice: liveItem.originalPrice,
        };
      }
      const base = baseGroceryByIdMap.get(idKey);
      return {
        available: Boolean(base),
        price: base?.f ?? null,
        regularPrice: base?.f ?? null,
        discountPrice: undefined,
        stockQty: undefined,
        stockNote: undefined,
        originalPrice: base?.f ?? null,
      };
    },
    [allGroceryByIdMap, baseGroceryByIdMap]
  );

  // Merge Loose Grocery & Daily Essentials (built-in 17 seeds + Super Admin Firestore items)
  const allLooseGroceryItems = useMemo<LooseGroceryItem[]>(() => {
    const seenIds = new Set<string>();
    const merged: LooseGroceryItem[] = [];

    for (const seed of INITIAL_LOOSE_GROCERY) {
      seenIds.add(seed.id);
      const ov = looseGroceryDocs[seed.id];
      if (ov?.deleted) continue;

      const unit: LooseUnit = ov && isLooseUnit(ov.unit) ? ov.unit : seed.unit;
      const regularPrice = ov ? ov.price : seed.price;
      const discountPrice =
        ov?.discountPrice !== undefined && ov.discountPrice > 0 && ov.discountPrice < regularPrice
          ? ov.discountPrice
          : undefined;
      const effectivePrice = discountPrice ?? regularPrice;
      const imageUrl = ov && ov.imageUrl !== undefined ? ov.imageUrl : seed.imageUrl;

      merged.push({
        id: seed.id,
        rawCategory: ov?.category || seed.c,
        c: ov?.category || seed.c,
        n: ov?.name || seed.n,
        nh: ov?.nameHi !== undefined ? ov.nameHi : seed.nh,
        description: ov?.description,
        unit,
        price: effectivePrice,
        regularPrice,
        discountPrice,
        imageUrl: imageUrl || undefined,
        available: ov ? ov.available : true,
        stockQty: ov?.stockQty,
        stockNote: ov?.stockNote,
        enabled: ov ? ov.enabled : true,
        deleted: false,
        isCustom: false,
        originalPrice: seed.price,
        hasOverride: Boolean(ov),
        presets: getPresetsForLooseUnit(unit, seed.presets),
        sortOrder: ov?.sortOrder ?? seed.sortOrder,
      });
    }

    for (const ov of Object.values(looseGroceryDocs)) {
      if (seenIds.has(ov.productId) || ov.deleted) continue;
      const regularPrice = ov.price;
      const discountPrice =
        ov.discountPrice !== undefined && ov.discountPrice > 0 && ov.discountPrice < regularPrice
          ? ov.discountPrice
          : undefined;
      const effectivePrice = discountPrice ?? regularPrice;

      merged.push({
        id: ov.productId,
        rawCategory: ov.category || 'Daily Essentials',
        c: ov.category || 'Daily Essentials',
        n: ov.name || ov.productId,
        nh: ov.nameHi,
        description: ov.description,
        unit: ov.unit,
        price: effectivePrice,
        regularPrice,
        discountPrice,
        imageUrl: ov.imageUrl || undefined,
        available: ov.available,
        stockQty: ov.stockQty,
        stockNote: ov.stockNote,
        enabled: ov.enabled,
        deleted: false,
        isCustom: true,
        originalPrice: regularPrice,
        hasOverride: true,
        presets: getPresetsForLooseUnit(ov.unit),
        sortOrder: ov.sortOrder ?? 100,
      });
    }

    merged.sort((a, b) => a.sortOrder - b.sortOrder || a.n.localeCompare(b.n));
    return merged;
  }, [looseGroceryDocs]);

  const looseGroceryCatalog = useMemo<LooseGroceryItem[]>(() => {
    return allLooseGroceryItems.filter((item) => item.enabled);
  }, [allLooseGroceryItems]);

  const looseGroceryCategories = useMemo<LooseCategorySummary[]>(() => {
    const counts = new Map<string, number>();
    looseGroceryCatalog.forEach((item) => {
      counts.set(item.c, (counts.get(item.c) || 0) + 1);
    });
    const order = ['Vegetables', 'Daily Essentials'];
    const allNames = [...new Set([...order.filter((n) => (counts.get(n) || 0) > 0), ...counts.keys()])];
    return allNames.map((name) => {
      const meta = LOOSE_CATEGORY_META[name];
      const firstWithImg = looseGroceryCatalog.find((x) => x.c === name && x.imageUrl)?.imageUrl;
      return {
        name,
        nameHi: meta?.nameHi || CAT_HI[name] || name,
        imageUrl: meta?.imageUrl || firstWithImg,
        emoji: meta?.emoji || '🌾',
        itemCount: counts.get(name) || 0,
      };
    });
  }, [looseGroceryCatalog]);

  const allLooseByIdMap = useMemo(() => {
    const map = new Map<string, LooseGroceryItem>();
    for (const item of allLooseGroceryItems) {
      map.set(item.id, item);
    }
    return map;
  }, [allLooseGroceryItems]);

  const getLooseGroceryItemState = useCallback(
    (productId: string) => {
      return allLooseByIdMap.get(productId) || null;
    },
    [allLooseByIdMap]
  );

  // Read-only live restaurant image index (including any custom Firestore restaurant dish uploads)
  const liveRestaurantImageCandidates = useMemo<LiveRestaurantImageCandidate[]>(() => {
    const out: LiveRestaurantImageCandidate[] = [];
    for (const f of Object.values(foodDocs)) {
      if (f.deleted || !f.imageUrl) continue;
      out.push({
        restaurantId: f.restaurantId,
        category: f.category,
        name: f.name,
        imageUrl: f.imageUrl,
      });
    }
    return out;
  }, [foodDocs]);

  // Street Food category overrides lookup
  const streetFoodCatLookup = useMemo(() => {
    const map = new Map<string, CategoryDoc>();
    Object.values(categoryDocs).forEach((cat) => {
      if (cat.scope === 'street_food') {
        map.set(cat.sourceName.toLowerCase(), cat);
      }
    });
    return map;
  }, [categoryDocs]);

  // Central Street Food Master Product Catalogue base map (seeded + Super Admin Firestore master docs)
  const streetFoodMasterBaseMap = useMemo(() => {
    const map = new Map<
      string,
      {
        masterProductId: string;
        name: string;
        nameHi?: string;
        description?: string;
        category: string;
        unit?: string;
        imageUrl?: string;
        available: boolean;
        enabled: boolean;
        deleted: boolean;
        isCustom: boolean;
        sortOrder: number;
      }
    >();

    for (const seed of INITIAL_STREET_FOOD_MASTER_PRODUCTS) {
      const ov = streetFoodMasterDocs[seed.masterProductId];
      if (ov?.deleted) continue;
      map.set(seed.masterProductId, {
        masterProductId: seed.masterProductId,
        name: ov?.name || seed.name,
        nameHi: ov?.nameHi !== undefined ? ov.nameHi : seed.nameHi,
        description: ov?.description !== undefined ? ov.description : seed.description,
        category: (ov?.category || seed.category).trim() || 'Pani Puri',
        unit: (ov?.unit !== undefined ? ov.unit : seed.unit) || undefined,
        imageUrl: (ov && ov.imageUrl !== undefined ? ov.imageUrl : seed.imageUrl) || undefined,
        available: ov ? ov.available : seed.available,
        enabled: ov ? ov.enabled : seed.enabled,
        deleted: false,
        isCustom: false,
        sortOrder: ov?.sortOrder ?? seed.sortOrder,
      });
    }

    for (const ov of Object.values(streetFoodMasterDocs)) {
      if (map.has(ov.masterProductId) || ov.deleted) continue;
      map.set(ov.masterProductId, {
        masterProductId: ov.masterProductId,
        name: ov.name,
        nameHi: ov.nameHi,
        description: ov.description,
        category: ov.category.trim() || 'Pani Puri',
        unit: ov.unit || undefined,
        imageUrl: ov.imageUrl || undefined,
        available: ov.available,
        enabled: ov.enabled,
        deleted: false,
        isCustom: true,
        sortOrder: ov.sortOrder ?? 50,
      });
    }

    return map;
  }, [streetFoodMasterDocs]);

  // Live Street Food Catalog (vendor items + master-linked assignments + unassigned Out-of-Stock master items)
  const allStreetFoodItems = useMemo<StreetFoodCatalogItem[]>(() => {
    const seenIds = new Set<string>();
    const assignedMasterIds = new Set<string>();
    const items: StreetFoodCatalogItem[] = [];

    for (const seed of INITIAL_STREET_FOOD_PRODUCTS) {
      seenIds.add(seed.productId);
      const ov = streetFoodDocs[seed.productId];
      if (ov?.deleted) continue;

      const resolvedMasterId = ov?.masterProductId !== undefined ? ov.masterProductId : seed.masterProductId;
      const masterRecord = resolvedMasterId ? streetFoodMasterBaseMap.get(resolvedMasterId) : undefined;
      if (resolvedMasterId && (!masterRecord || masterRecord.deleted)) continue;

      const resolvedVendorId = ov?.vendorId !== undefined ? ov.vendorId : seed.vendorId;
      const rawCategory = (masterRecord?.category || ov?.category || seed.category).trim() || 'Snacks';
      const catOv = streetFoodCatLookup.get(rawCategory.toLowerCase());
      if (catOv?.deleted) continue;
      const category = catOv?.name || rawCategory;
      const itemName = masterRecord?.name || ov?.name || seed.name;
      if (
        isRemovedPizzaCornerParcelCharge({
          productId: seed.productId,
          vendorId: resolvedVendorId,
          vendorName: ov?.vendorName || seed.vendorName,
          category,
          name: itemName,
        })
      ) {
        continue;
      }

      const regularPrice =
        ov && !(seed.previousPrice !== undefined && ov.price === seed.previousPrice)
          ? ov.price
          : seed.price;
      const discountPrice =
        ov?.discountPrice !== undefined && ov.discountPrice > 0 && ov.discountPrice < regularPrice
          ? ov.discountPrice
          : seed.discountPrice !== undefined &&
              seed.discountPrice > 0 &&
              seed.discountPrice < regularPrice
            ? seed.discountPrice
            : undefined;
      const effectivePrice = discountPrice ?? regularPrice;
      const vendorOv = resolvedVendorId ? streetFoodVendorDocs[resolvedVendorId] : undefined;
      if (vendorOv?.deleted) continue;
      const imageUrl =
        masterRecord?.imageUrl ||
        (ov &&
        ov.imageUrl !== undefined &&
        !(seed.previousImageUrl !== undefined && ov.imageUrl === seed.previousImageUrl)
          ? ov.imageUrl
          : seed.imageUrl ||
            findMatchingRestaurantDishImage(itemName, category, liveRestaurantImageCandidates)
              ?.imageUrl);

      const isEnabled =
        (ov ? ov.enabled : seed.enabled) &&
        (vendorOv ? vendorOv.enabled : true) &&
        (masterRecord ? masterRecord.enabled : true) &&
        (catOv ? catOv.enabled : true);

      if (resolvedMasterId && isEnabled) {
        assignedMasterIds.add(resolvedMasterId);
      }

      items.push({
        id: seed.productId,
        masterProductId: resolvedMasterId || undefined,
        isMasterUnassigned: false,
        rawCategory,
        c: category,
        n: itemName,
        nh: masterRecord?.nameHi ?? (ov?.nameHi !== undefined ? ov.nameHi : seed.nameHi),
        description:
          masterRecord?.description ?? (ov?.description !== undefined ? ov.description : seed.description),
        u: (masterRecord?.unit ?? (ov?.unit !== undefined ? ov.unit : seed.unit)) || undefined,
        h: null,
        f: effectivePrice,
        regularPrice,
        discountPrice,
        imageUrl: imageUrl || undefined,
        available: ov ? ov.available : seed.available,
        stockQty: ov?.stockQty ?? seed.stockQty,
        stockNote: ov?.stockNote,
        vendorId: resolvedVendorId || undefined,
        vendorName:
          vendorOv?.name || (ov?.vendorName !== undefined ? ov.vendorName : seed.vendorName) || undefined,
        vendorNameHi:
          vendorOv?.nameHi ||
          (ov?.vendorNameHi !== undefined ? ov.vendorNameHi : seed.vendorNameHi) ||
          undefined,
        enabled: isEnabled,
        deleted: false,
        isCustom: false,
        originalPrice: seed.price,
        hasOverride: Boolean(ov),
        sortOrder: ov?.sortOrder ?? seed.sortOrder,
      });
    }

    for (const d of Object.values(streetFoodDocs)) {
      if (seenIds.has(d.productId) || d.deleted) continue;
      const vendorOv = d.vendorId ? streetFoodVendorDocs[d.vendorId] : undefined;
      if (vendorOv?.deleted) continue;

      const resolvedMasterId = d.masterProductId;
      const masterRecord = resolvedMasterId ? streetFoodMasterBaseMap.get(resolvedMasterId) : undefined;
      if (resolvedMasterId && (!masterRecord || masterRecord.deleted)) continue;

      const rawCategory = (masterRecord?.category || d.category).trim() || 'Snacks';
      const catOv = streetFoodCatLookup.get(rawCategory.toLowerCase());
      if (catOv?.deleted) continue;
      const category = catOv?.name || rawCategory;
      const itemName = masterRecord?.name || d.name;

      if (
        isRemovedPizzaCornerParcelCharge({
          productId: d.productId,
          vendorId: d.vendorId,
          vendorName: vendorOv?.name || d.vendorName,
          category,
          name: itemName,
        })
      ) {
        continue;
      }
      const seedByName =
        d.vendorId
          ? INITIAL_STREET_FOOD_PRODUCTS.find(
              (s) =>
                s.vendorId === d.vendorId &&
                normalizeMenuProductName(s.name) === normalizeMenuProductName(itemName)
            )
          : undefined;
      const regularPrice =
        seedByName &&
        seedByName.previousPrice !== undefined &&
        d.price === seedByName.previousPrice
          ? seedByName.price
          : d.price;
      const discountPrice =
        d.discountPrice !== undefined && d.discountPrice > 0 && d.discountPrice < regularPrice
          ? d.discountPrice
          : undefined;
      const effectivePrice = discountPrice ?? regularPrice;
      const seedByNameImage =
        d.imageUrl === undefined ||
        (seedByName?.previousImageUrl !== undefined && d.imageUrl === seedByName.previousImageUrl)
          ? seedByName?.imageUrl
          : undefined;
      const resolvedImageUrl =
        masterRecord?.imageUrl ||
        (d.imageUrl !== undefined &&
        !(seedByName?.previousImageUrl !== undefined && d.imageUrl === seedByName.previousImageUrl)
          ? d.imageUrl
          : seedByNameImage ||
            findMatchingRestaurantDishImage(itemName, category, liveRestaurantImageCandidates)
              ?.imageUrl);

      const isEnabled =
        d.enabled &&
        (vendorOv ? vendorOv.enabled : true) &&
        (masterRecord ? masterRecord.enabled : true) &&
        (catOv ? catOv.enabled : true);

      if (resolvedMasterId && isEnabled) {
        assignedMasterIds.add(resolvedMasterId);
      }

      items.push({
        id: d.productId,
        masterProductId: resolvedMasterId || undefined,
        isMasterUnassigned: false,
        rawCategory,
        c: category,
        n: itemName,
        nh: masterRecord?.nameHi ?? d.nameHi,
        description: masterRecord?.description ?? d.description,
        u: (masterRecord?.unit ?? d.unit) || undefined,
        h: null,
        f: effectivePrice,
        regularPrice,
        discountPrice,
        imageUrl: resolvedImageUrl || undefined,
        available: d.available,
        stockQty: d.stockQty,
        stockNote: d.stockNote,
        vendorId: d.vendorId,
        vendorName: vendorOv?.name || d.vendorName,
        vendorNameHi: vendorOv?.nameHi || d.vendorNameHi,
        enabled: isEnabled,
        deleted: false,
        isCustom: true,
        originalPrice: regularPrice,
        hasOverride: true,
        sortOrder: d.sortOrder ?? 50,
      });
    }

    // Append unassigned master products so customers see them inside their category marked Out of Stock (unorderable)
    for (const master of streetFoodMasterBaseMap.values()) {
      if (master.deleted || !master.enabled) continue;
      if (assignedMasterIds.has(master.masterProductId)) continue;
      const catOv = streetFoodCatLookup.get(master.category.toLowerCase());
      if (catOv?.deleted || (catOv && !catOv.enabled)) continue;
      const category = catOv?.name || master.category;

      items.push({
        id: master.masterProductId,
        masterProductId: master.masterProductId,
        isMasterUnassigned: true,
        rawCategory: master.category,
        c: category,
        n: master.name,
        nh: master.nameHi,
        description: master.description,
        u: master.unit,
        h: null,
        f: null,
        regularPrice: 0,
        imageUrl: master.imageUrl || undefined,
        available: false,
        stockQty: 0,
        vendorId: undefined,
        vendorName: undefined,
        vendorNameHi: undefined,
        enabled: true,
        deleted: false,
        isCustom: master.isCustom,
        originalPrice: null,
        hasOverride: false,
        sortOrder: 500 + master.sortOrder,
      });
    }

    items.sort((a, b) => a.sortOrder - b.sortOrder || a.n.localeCompare(b.n));
    return items;
  }, [
    streetFoodMasterBaseMap,
    streetFoodDocs,
    streetFoodVendorDocs,
    streetFoodCatLookup,
    liveRestaurantImageCandidates,
  ]);

  const streetFoodCatalog = useMemo<StreetFoodCatalogItem[]>(() => {
    return allStreetFoodItems.filter((item) => item.enabled);
  }, [allStreetFoodItems]);

  const allStreetFoodMasterProducts = useMemo<LiveStreetFoodMasterProduct[]>(() => {
    const assignmentsByMaster = new Map<
      string,
      { vendorIds: string[]; vendorNames: string[] }
    >();
    for (const item of allStreetFoodItems) {
      if (!item.masterProductId || item.isMasterUnassigned || !item.enabled) continue;
      const vid = item.vendorId || '';
      const vname = item.vendorName || vid;
      const entry = assignmentsByMaster.get(item.masterProductId) || {
        vendorIds: [],
        vendorNames: [],
      };
      if (vid && !entry.vendorIds.includes(vid)) {
        entry.vendorIds.push(vid);
        entry.vendorNames.push(vname);
      }
      assignmentsByMaster.set(item.masterProductId, entry);
    }

    return Array.from(streetFoodMasterBaseMap.values())
      .map((m) => {
        const assigned = assignmentsByMaster.get(m.masterProductId);
        return {
          ...m,
          assignedVendorCount: assigned ? assigned.vendorIds.length : 0,
          assignedVendorIds: assigned ? assigned.vendorIds : [],
          assignedVendorNames: assigned ? assigned.vendorNames : [],
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }, [streetFoodMasterBaseMap, allStreetFoodItems]);

  const streetFoodMasterProducts = useMemo<LiveStreetFoodMasterProduct[]>(() => {
    return allStreetFoodMasterProducts.filter((m) => m.enabled && !m.deleted);
  }, [allStreetFoodMasterProducts]);

  const allStreetFoodVendors = useMemo<LiveStreetFoodVendor[]>(() => {
    const seenIds = new Set<string>();
    const vendorStats = new Map<
      string,
      { itemCount: number; availableItemCount: number; categories: string[] }
    >();

    for (const item of allStreetFoodItems) {
      if (item.isMasterUnassigned) continue;
      const vid =
        item.vendorId || (item.vendorName ? slugifyVendorId(item.vendorName) : '');
      if (!vid) continue;
      const entry = vendorStats.get(vid) || {
        itemCount: 0,
        availableItemCount: 0,
        categories: [],
      };
      if (item.enabled) {
        entry.itemCount += 1;
        if (item.available) entry.availableItemCount += 1;
        if (item.c && !entry.categories.includes(item.c)) {
          entry.categories.push(item.c);
        }
      }
      vendorStats.set(vid, entry);
    }

    const buildVendorEntry = (params: {
      vendorId: string;
      name: string;
      nameHi?: string;
      description?: string;
      address?: string;
      logoUrl?: string;
      rawAvailable: boolean;
      openTime?: string;
      closeTime?: string;
      scheduleEnabled?: boolean;
      manualOverride?: ManualOverrideMode;
      weeklySchedule?: WeeklyVendorSchedule;
      enabled: boolean;
      isCustom: boolean;
      sortOrder: number;
    }): LiveStreetFoodVendor => {
      const effectiveManualOverride: ManualOverrideMode =
        params.manualOverride ?? (params.rawAvailable === false ? 'closed' : 'auto');
      const scheduleStatus = resolveVendorScheduleStatus({
        openTime: params.openTime || DEFAULT_VENDOR_OPEN_TIME,
        closeTime: params.closeTime || DEFAULT_VENDOR_CLOSE_TIME,
        scheduleEnabled: params.scheduleEnabled ?? true,
        manualOverride: effectiveManualOverride,
        weeklySchedule: params.weeklySchedule,
        nowMs: istNowMs,
      });
      const stats = vendorStats.get(params.vendorId);
      return {
        vendorId: params.vendorId,
        name: params.name,
        nameHi: params.nameHi,
        description: params.description,
        address: params.address,
        logoUrl: params.logoUrl,
        available: scheduleStatus.isOpen,
        openTime: normalizeHHMM(params.openTime, DEFAULT_VENDOR_OPEN_TIME),
        closeTime: normalizeHHMM(params.closeTime, DEFAULT_VENDOR_CLOSE_TIME),
        openMinutes: scheduleStatus.openMinutes,
        closeMinutes: scheduleStatus.closeMinutes,
        timezone: IST_TIMEZONE,
        scheduleEnabled: params.scheduleEnabled ?? true,
        manualOverride: effectiveManualOverride,
        weeklySchedule: params.weeklySchedule,
        scheduleStatus,
        enabled: params.enabled,
        deleted: false,
        isCustom: params.isCustom,
        sortOrder: params.sortOrder,
        itemCount: stats?.itemCount || 0,
        availableItemCount: stats?.availableItemCount || 0,
        categories: stats?.categories || [],
      };
    };

    const list: LiveStreetFoodVendor[] = [];

    for (const seed of INITIAL_STREET_FOOD_VENDORS) {
      seenIds.add(seed.vendorId);
      const ov = streetFoodVendorDocs[seed.vendorId];
      if (ov?.deleted) continue;
      list.push(
        buildVendorEntry({
          vendorId: seed.vendorId,
          name: ov?.name || seed.name,
          nameHi: ov?.nameHi !== undefined ? ov.nameHi : seed.nameHi,
          description: ov?.description !== undefined ? ov.description : seed.description,
          address: ov?.address !== undefined ? ov.address : seed.address,
          logoUrl: (ov && ov.logoUrl !== undefined ? ov.logoUrl : seed.logoUrl) || undefined,
          rawAvailable: ov ? ov.available : seed.available,
          openTime: ov?.openTime || seed.openTime,
          closeTime: ov?.closeTime || seed.closeTime,
          scheduleEnabled: ov?.scheduleEnabled ?? seed.scheduleEnabled ?? true,
          manualOverride: ov?.manualOverride ?? seed.manualOverride,
          weeklySchedule: ov?.weeklySchedule ?? seed.weeklySchedule,
          enabled: ov ? ov.enabled : seed.enabled,
          isCustom: false,
          sortOrder: ov?.sortOrder ?? seed.sortOrder,
        })
      );
    }

    for (const docV of Object.values(streetFoodVendorDocs)) {
      if (seenIds.has(docV.vendorId) || docV.deleted) continue;
      seenIds.add(docV.vendorId);
      list.push(
        buildVendorEntry({
          vendorId: docV.vendorId,
          name: docV.name,
          nameHi: docV.nameHi,
          description: docV.description,
          address: docV.address,
          logoUrl: docV.logoUrl || undefined,
          rawAvailable: docV.available,
          openTime: docV.openTime,
          closeTime: docV.closeTime,
          scheduleEnabled: docV.scheduleEnabled ?? true,
          manualOverride: docV.manualOverride,
          weeklySchedule: docV.weeklySchedule,
          enabled: docV.enabled,
          isCustom: true,
          sortOrder: docV.sortOrder ?? 50,
        })
      );
    }

    // Derive vendors for any standalone streetFoodProducts carrying vendorId/vendorName without a vendor doc
    for (const item of allStreetFoodItems) {
      if (item.isMasterUnassigned) continue;
      const vid =
        item.vendorId || (item.vendorName ? slugifyVendorId(item.vendorName) : '');
      if (!vid || seenIds.has(vid)) continue;
      seenIds.add(vid);
      list.push(
        buildVendorEntry({
          vendorId: vid,
          name: item.vendorName || vid,
          nameHi: item.vendorNameHi,
          rawAvailable: true,
          enabled: true,
          isCustom: true,
          sortOrder: 80,
        })
      );
    }

    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    return list;
  }, [allStreetFoodItems, streetFoodVendorDocs, istNowMs]);

  const streetFoodVendors = useMemo<LiveStreetFoodVendor[]>(() => {
    return allStreetFoodVendors.filter((v) => v.enabled && !v.deleted);
  }, [allStreetFoodVendors]);

  const streetFoodVendorsByIdMap = useMemo(() => {
    const map = new Map<string, LiveStreetFoodVendor>();
    for (const v of allStreetFoodVendors) {
      map.set(v.vendorId, v);
    }
    return map;
  }, [allStreetFoodVendors]);

  const getStreetFoodVendor = useCallback(
    (vendorId: string) => {
      return streetFoodVendorsByIdMap.get(vendorId) || null;
    },
    [streetFoodVendorsByIdMap]
  );

  // Morning Breakfast schedule status (section-level IST timings stored in storeSettings)
  const breakfastScheduleStatus = useMemo<RestaurantScheduleResolution>(() => {
    return resolveVendorScheduleStatus({
      openTime: storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME,
      closeTime: storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME,
      scheduleEnabled: true,
      manualOverride: storeSettings.breakfastSectionEnabled
        ? storeSettings.breakfastManualOverride
        : 'closed',
      nowMs: istNowMs,
    });
  }, [
    storeSettings.breakfastOpenTime,
    storeSettings.breakfastCloseTime,
    storeSettings.breakfastSectionEnabled,
    storeSettings.breakfastManualOverride,
    istNowMs,
  ]);

  const allBreakfastItems = useMemo<BreakfastCatalogItem[]>(() => {
    const items: BreakfastCatalogItem[] = [];
    const seenIds = new Set<string>();

    const toCatalogItem = (params: {
      id: string;
      name: string;
      nameHi?: string;
      description?: string;
      category: string;
      unit?: string;
      regularPrice: number;
      discountPrice?: number;
      imageUrl?: string;
      isVeg: boolean;
      available: boolean;
      stockQty?: number;
      stockNote?: string;
      vendorId?: string;
      vendorName?: string;
      vendorNameHi?: string;
      enabled: boolean;
      isCustom: boolean;
      originalPrice: number | null;
      hasOverride: boolean;
      sortOrder: number;
    }): BreakfastCatalogItem => {
      const hasDiscount =
        typeof params.discountPrice === 'number' &&
        params.discountPrice > 0 &&
        params.discountPrice < params.regularPrice;
      const sellingPrice = hasDiscount ? params.discountPrice! : params.regularPrice;
      return {
        id: params.id,
        rawCategory: params.category,
        n: params.name,
        nh: params.nameHi,
        description: params.description,
        c: params.category,
        u: params.unit || '1 Plate',
        h: null,
        f: sellingPrice,
        regularPrice: params.regularPrice,
        discountPrice: hasDiscount ? params.discountPrice : undefined,
        imageUrl: params.imageUrl || undefined,
        isVeg: params.isVeg,
        vegClassification: params.isVeg ? 'veg' : 'non_veg',
        available: params.available,
        stockQty: params.stockQty,
        stockNote: params.stockNote,
        vendorId: params.vendorId,
        vendorName: params.vendorName,
        vendorNameHi: params.vendorNameHi,
        enabled: params.enabled,
        deleted: false,
        isCustom: params.isCustom,
        originalPrice: params.originalPrice,
        hasOverride: params.hasOverride,
        sortOrder: params.sortOrder,
      };
    };

    for (const seed of INITIAL_BREAKFAST_PRODUCTS) {
      seenIds.add(seed.productId);
      const ov = breakfastDocs[seed.productId];
      if (ov?.deleted) continue;
      const resolvedVendorId = ov?.vendorId !== undefined ? ov.vendorId : seed.vendorId;
      const vendorOv = resolvedVendorId ? breakfastVendorDocs[resolvedVendorId] : undefined;
      const seedVendor = resolvedVendorId
        ? INITIAL_BREAKFAST_VENDORS.find((v) => v.vendorId === resolvedVendorId)
        : undefined;
      items.push(
        toCatalogItem({
          id: seed.productId,
          name: ov?.name || seed.name,
          nameHi: ov?.nameHi !== undefined ? ov.nameHi : seed.nameHi,
          description: ov?.description !== undefined ? ov.description : seed.description,
          category: ov?.category || seed.category,
          unit: ov?.unit !== undefined ? ov.unit : seed.unit,
          regularPrice: ov ? ov.price : seed.price,
          discountPrice: ov ? ov.discountPrice : seed.discountPrice,
          imageUrl:
            (ov && ov.imageUrl !== undefined ? ov.imageUrl : seed.imageUrl) || undefined,
          isVeg: ov?.isVeg !== undefined ? ov.isVeg : seed.isVeg,
          available: ov ? ov.available : seed.available,
          stockQty: ov?.stockQty !== undefined ? ov.stockQty : seed.stockQty,
          stockNote: ov?.stockNote,
          vendorId: resolvedVendorId,
          vendorName:
            vendorOv?.name || ov?.vendorName || seedVendor?.name || seed.vendorName,
          vendorNameHi:
            vendorOv?.nameHi ||
            ov?.vendorNameHi ||
            seedVendor?.nameHi ||
            seed.vendorNameHi,
          enabled: ov ? ov.enabled : seed.enabled,
          isCustom: false,
          originalPrice: seed.price,
          hasOverride: Boolean(ov),
          sortOrder: ov?.sortOrder ?? seed.sortOrder,
        })
      );
    }

    for (const docItem of Object.values(breakfastDocs)) {
      if (seenIds.has(docItem.productId) || docItem.deleted) continue;
      seenIds.add(docItem.productId);
      const vendorOv = docItem.vendorId ? breakfastVendorDocs[docItem.vendorId] : undefined;
      const seedVendor = docItem.vendorId
        ? INITIAL_BREAKFAST_VENDORS.find((v) => v.vendorId === docItem.vendorId)
        : undefined;
      items.push(
        toCatalogItem({
          id: docItem.productId,
          name: docItem.name,
          nameHi: docItem.nameHi,
          description: docItem.description,
          category: docItem.category,
          unit: docItem.unit,
          regularPrice: docItem.price,
          discountPrice: docItem.discountPrice,
          imageUrl: docItem.imageUrl || undefined,
          isVeg: docItem.isVeg !== false,
          available: docItem.available,
          stockQty: docItem.stockQty,
          stockNote: docItem.stockNote,
          vendorId: docItem.vendorId,
          vendorName: vendorOv?.name || docItem.vendorName || seedVendor?.name,
          vendorNameHi: vendorOv?.nameHi || docItem.vendorNameHi || seedVendor?.nameHi,
          enabled: docItem.enabled,
          isCustom: true,
          originalPrice: null,
          hasOverride: true,
          sortOrder: docItem.sortOrder ?? 100,
        })
      );
    }

    items.sort((a, b) => a.sortOrder - b.sortOrder || a.n.localeCompare(b.n));
    return items;
  }, [breakfastDocs, breakfastVendorDocs]);

  const breakfastCatalog = useMemo<BreakfastCatalogItem[]>(() => {
    return allBreakfastItems.filter((item) => item.enabled);
  }, [allBreakfastItems]);

  const allBreakfastVendors = useMemo<LiveBreakfastVendor[]>(() => {
    const seenIds = new Set<string>();
    const vendorStats = new Map<
      string,
      { itemCount: number; availableItemCount: number; categories: string[] }
    >();

    for (const item of allBreakfastItems) {
      const vid = item.vendorId || '';
      if (!vid) continue;
      const entry = vendorStats.get(vid) || {
        itemCount: 0,
        availableItemCount: 0,
        categories: [],
      };
      if (item.enabled) {
        entry.itemCount += 1;
        if (item.available) entry.availableItemCount += 1;
        if (item.c && !entry.categories.includes(item.c)) {
          entry.categories.push(item.c);
        }
      }
      vendorStats.set(vid, entry);
    }

    const buildEntry = (params: {
      vendorId: string;
      name: string;
      nameHi?: string;
      description?: string;
      address?: string;
      logoUrl?: string;
      rawAvailable: boolean;
      openTime?: string;
      closeTime?: string;
      scheduleEnabled?: boolean;
      manualOverride?: ManualOverrideMode;
      weeklySchedule?: WeeklyVendorSchedule;
      enabled: boolean;
      isCustom: boolean;
      sortOrder: number;
    }): LiveBreakfastVendor => {
      const effectiveOpen = params.openTime || storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME;
      const effectiveClose = params.closeTime || storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME;
      const effectiveManualOverride: ManualOverrideMode =
        params.manualOverride ?? (params.rawAvailable === false ? 'closed' : 'auto');
      const scheduleStatus = resolveVendorScheduleStatus({
        openTime: effectiveOpen,
        closeTime: effectiveClose,
        scheduleEnabled: params.scheduleEnabled ?? true,
        manualOverride: effectiveManualOverride,
        weeklySchedule: params.weeklySchedule,
        nowMs: istNowMs,
      });
      const stats = vendorStats.get(params.vendorId);
      return {
        vendorId: params.vendorId,
        name: params.name,
        nameHi: params.nameHi,
        description: params.description,
        address: params.address,
        logoUrl: params.logoUrl,
        available: scheduleStatus.isOpen,
        openTime: normalizeHHMM(effectiveOpen, DEFAULT_BREAKFAST_OPEN_TIME),
        closeTime: normalizeHHMM(effectiveClose, DEFAULT_BREAKFAST_CLOSE_TIME),
        openMinutes: scheduleStatus.openMinutes,
        closeMinutes: scheduleStatus.closeMinutes,
        timezone: IST_TIMEZONE,
        scheduleEnabled: params.scheduleEnabled ?? true,
        manualOverride: effectiveManualOverride,
        weeklySchedule: params.weeklySchedule,
        scheduleStatus,
        enabled: params.enabled,
        deleted: false,
        isCustom: params.isCustom,
        sortOrder: params.sortOrder,
        itemCount: stats?.itemCount || 0,
        availableItemCount: stats?.availableItemCount || 0,
        categories: stats?.categories || [],
      };
    };

    const list: LiveBreakfastVendor[] = [];
    for (const seed of INITIAL_BREAKFAST_VENDORS) {
      seenIds.add(seed.vendorId);
      const ov = breakfastVendorDocs[seed.vendorId];
      if (ov?.deleted) continue;
      list.push(
        buildEntry({
          vendorId: seed.vendorId,
          name: ov?.name || seed.name,
          nameHi: ov?.nameHi !== undefined ? ov.nameHi : seed.nameHi,
          description: ov?.description !== undefined ? ov.description : seed.description,
          address: ov?.address !== undefined ? ov.address : seed.address,
          logoUrl: (ov && ov.logoUrl !== undefined ? ov.logoUrl : seed.logoUrl) || undefined,
          rawAvailable: ov ? ov.available : seed.available,
          openTime: ov?.openTime,
          closeTime: ov?.closeTime,
          scheduleEnabled: ov?.scheduleEnabled ?? seed.scheduleEnabled ?? true,
          manualOverride: ov?.manualOverride ?? seed.manualOverride,
          weeklySchedule: ov?.weeklySchedule ?? seed.weeklySchedule,
          enabled: ov ? ov.enabled : seed.enabled,
          isCustom: false,
          sortOrder: ov?.sortOrder ?? seed.sortOrder,
        })
      );
    }

    for (const docV of Object.values(breakfastVendorDocs)) {
      if (seenIds.has(docV.vendorId) || docV.deleted) continue;
      seenIds.add(docV.vendorId);
      list.push(
        buildEntry({
          vendorId: docV.vendorId,
          name: docV.name,
          nameHi: docV.nameHi,
          description: docV.description,
          address: docV.address,
          logoUrl: docV.logoUrl || undefined,
          rawAvailable: docV.available,
          openTime: docV.openTime,
          closeTime: docV.closeTime,
          scheduleEnabled: docV.scheduleEnabled ?? true,
          manualOverride: docV.manualOverride,
          weeklySchedule: docV.weeklySchedule,
          enabled: docV.enabled,
          isCustom: true,
          sortOrder: docV.sortOrder ?? 50,
        })
      );
    }

    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    return list;
  }, [
    allBreakfastItems,
    breakfastVendorDocs,
    storeSettings.breakfastOpenTime,
    storeSettings.breakfastCloseTime,
    istNowMs,
  ]);

  const breakfastVendors = useMemo<LiveBreakfastVendor[]>(() => {
    return allBreakfastVendors.filter((v) => v.enabled && !v.deleted);
  }, [allBreakfastVendors]);

  const breakfastVendorsByIdMap = useMemo(() => {
    const map = new Map<string, LiveBreakfastVendor>();
    for (const v of allBreakfastVendors) {
      map.set(v.vendorId, v);
    }
    return map;
  }, [allBreakfastVendors]);

  const getBreakfastVendor = useCallback(
    (vendorId: string) => breakfastVendorsByIdMap.get(vendorId) || null,
    [breakfastVendorsByIdMap]
  );

  const allBreakfastByIdMap = useMemo(() => {
    const map = new Map<string, BreakfastCatalogItem>();
    for (const item of allBreakfastItems) {
      map.set(item.id, item);
    }
    return map;
  }, [allBreakfastItems]);

  const getBreakfastItemState = useCallback(
    (productId: string) => allBreakfastByIdMap.get(productId) || null,
    [allBreakfastByIdMap]
  );

  const allStreetFoodByIdMap = useMemo(() => {
    const map = new Map<string, StreetFoodCatalogItem>();
    for (const item of allStreetFoodItems) {
      map.set(item.id, item);
    }
    return map;
  }, [allStreetFoodItems]);

  const getStreetFoodItemState = useCallback(
    (productId: string) => {
      return allStreetFoodByIdMap.get(productId) || null;
    },
    [allStreetFoodByIdMap]
  );

  // Pre-build static restaurant configs & food menus independently of the 1-minute schedule clock
  const baseRestaurantEntries = useMemo(() => {
    const baseRestaurants: Array<{
      id: string;
      name: string;
      nameHi: string;
      description?: string;
      logo: string;
      coverImageUrl?: string;
      phone?: string;
      menu: MenuItem[];
      photos: Record<string, string>;
      catImg: Record<string, string>;
      sortOrder: number;
      foodType: RestaurantFoodType;
    }> = [
      {
        id: 'fv',
        name: SHOPS.fv.name,
        nameHi: SHOP_HI.fv || SHOPS.fv.name,
        logo: SHOPS.fv.logo,
        menu: FV_MENU,
        photos: FV_PHOTOS,
        catImg: SHOPS.fv.catImg || {},
        sortOrder: 1,
        foodType: 'veg',
      },
      {
        id: 'sw',
        name: SHOPS.sw.name,
        nameHi: SHOP_HI.sw || SHOPS.sw.name,
        logo: SW_LOGO_URL,
        menu: SW_MENU,
        photos: SW_PHOTOS,
        catImg: SW_CAT_IMG,
        sortOrder: 2,
        foodType: 'veg',
      },
      {
        id: 'hj',
        name: SHOPS.hj.name,
        nameHi: SHOP_HI.hj || SHOPS.hj.name,
        description: 'Veg & Non-Veg Dining · Thali, Paneer, Chicken, Fish & Egg',
        logo: HJ_LOGO_URL,
        coverImageUrl: HJ_COVER_URL,
        menu: HJ_MENU,
        photos: HJ_PHOTOS,
        catImg: HJ_CAT_IMG,
        sortOrder: 3,
        foodType: 'non_veg',
      },
      {
        id: 'rb',
        name: SHOPS.rb.name,
        nameHi: SHOP_HI.rb || SHOPS.rb.name,
        description: 'Speciality Dum Biryani, Mutton, Deshi Chicken, Fish & Egg',
        logo: RB_LOGO_URL,
        coverImageUrl: RB_COVER_URL,
        phone: '8435664141',
        menu: RB_MENU,
        photos: RB_PHOTOS,
        catImg: RB_CAT_IMG,
        sortOrder: 4,
        foodType: 'non_veg',
      },
    ];

    const restCatsByRest = new Map<string, Map<string, CategoryDoc>>();
    Object.values(categoryDocs).forEach((cat) => {
      if (cat.scope !== 'restaurant') return;
      const targetKey = cat.restaurantId || '*';
      let map = restCatsByRest.get(targetKey);
      if (!map) {
        map = new Map<string, CategoryDoc>();
        restCatsByRest.set(targetKey, map);
      }
      map.set(cat.sourceName.toLowerCase(), cat);
    });

    const foodsByRest = new Map<string, RestaurantFoodDoc[]>();
    Object.values(foodDocs).forEach((ov) => {
      let arr = foodsByRest.get(ov.restaurantId);
      if (!arr) {
        arr = [];
        foodsByRest.set(ov.restaurantId, arr);
      }
      arr.push(ov);
    });

    const buildMenuForRestaurant = (
      restId: string,
      baseMenu: MenuItem[],
      basePhotos: Record<string, string>,
      baseCatImg: Record<string, string>
    ) => {
      const restCatMap = new Map<string, CategoryDoc>();
      const globalCats = restCatsByRest.get('*');
      if (globalCats) {
        globalCats.forEach((cat, key) => restCatMap.set(key, cat));
      }
      const scopedCats = restCatsByRest.get(restId);
      if (scopedCats) {
        scopedCats.forEach((cat, key) => restCatMap.set(key, cat));
      }

      const seenFoodDocIds = new Set<string>();
      const allMenu: LiveRestaurantFood[] = [];
      const photos: Record<string, string> = {};

      for (const m of baseMenu) {
        const foodDocId = `${restId}_${m.id}`;
        seenFoodDocIds.add(foodDocId);
        const ov = foodDocs[foodDocId];
        if (ov?.deleted) continue;

        const rawCategory = ov?.category || m.c;
        const catDoc = restCatMap.get(rawCategory.toLowerCase());
        if (catDoc?.deleted) continue;

        const baseFull = m.f ?? null;
        const regularPrice = ov ? ov.price : Number(baseFull ?? 0);
        const halfPrice =
          ov && ov.halfPrice !== undefined
            ? ov.halfPrice > 0
              ? ov.halfPrice
              : null
            : m.h ?? null;
        const discountPrice =
          ov?.discountPrice !== undefined && ov.discountPrice > 0 && ov.discountPrice < regularPrice
            ? ov.discountPrice
            : undefined;
        const needsReview = ov
          ? Boolean(ov.needsPriceReview && regularPrice === 0)
          : Boolean(m.needsPriceReview);
        const effectiveFull =
          needsReview && regularPrice === 0 ? null : discountPrice ?? regularPrice;
        const rawDisplayPrice =
          ov?.displayPrice !== undefined && Number.isFinite(ov.displayPrice) && ov.displayPrice > 0
            ? ov.displayPrice
            : undefined;

        const legacyReplacedUrls = LEGACY_REPLACED_FOOD_IMAGES[foodDocId];
        const resolvedPhoto =
          ov && ov.imageUrl !== undefined
            ? legacyReplacedUrls && legacyReplacedUrls.includes(ov.imageUrl)
              ? basePhotos[String(m.id)] || ov.imageUrl
              : ov.imageUrl
            : basePhotos[String(m.id)] || '';
        if (resolvedPhoto) {
          photos[String(m.id)] = resolvedPhoto;
        }

        const defaultHindi =
          restId === 'fv' ? DISH_HI[String(m.id)] || m.nh : m.nh;
        const baseline = BUILTIN_FOOD_VEG_BASELINE[foodDocId];
        const resolvedVegClass: FoodDietaryClassification =
          ov?.vegClassification || baseline?.classification || 'pending_review';
        const resolvedVegSource: FoodClassificationSource | undefined =
          ov?.vegClassificationSource || baseline?.source || 'ai';
        const resolvedVegReason =
          ov?.vegClassificationReason ?? baseline?.reason;

        allMenu.push({
          id: m.id,
          foodDocId,
          restaurantId: restId,
          rawCategory,
          c: catDoc?.name || rawCategory,
          n: ov?.name || m.n,
          nh: ov?.nameHi !== undefined ? ov.nameHi : defaultHindi,
          description: ov?.description !== undefined ? ov.description : m.description,
          u: ov?.unit !== undefined ? ov.unit : m.u,
          h: halfPrice,
          f: effectiveFull,
          regularPrice,
          discountPrice,
          displayPrice: undefined,
          rawDisplayPrice,
          globalRegularPrice: calculateGlobalRestaurantRegularPrice(
            effectiveFull,
            storeSettings.globalRestaurantDiscountEnabled,
            storeSettings.globalRestaurantDiscountPercent
          ),
          globalHalfRegularPrice: calculateGlobalRestaurantRegularPrice(
            halfPrice,
            storeSettings.globalRestaurantDiscountEnabled,
            storeSettings.globalRestaurantDiscountPercent
          ),
          imageUrl: resolvedPhoto || undefined,
          available: ov ? ov.available : true,
          stockQty: ov?.stockQty,
          enabled: (ov ? ov.enabled : true) && (catDoc ? catDoc.enabled : true),
          deleted: false,
          needsPriceReview: needsReview,
          priceNote: ov?.priceNote !== undefined ? ov.priceNote : m.priceNote,
          isCustom: false,
          hasOverride: Boolean(ov),
          vegClassification: resolvedVegClass,
          vegClassificationSource: resolvedVegSource,
          vegClassificationReason: resolvedVegReason,
        });
      }

      const customFoods = foodsByRest.get(restId) || [];
      for (const ov of customFoods) {
        if (seenFoodDocIds.has(ov.foodDocId) || ov.deleted) {
          continue;
        }
        const rawCategory = ov.category;
        const catDoc = restCatMap.get(rawCategory.toLowerCase());
        if (catDoc?.deleted) continue;

        const regularPrice = ov.price;
        const discountPrice =
          ov.discountPrice !== undefined && ov.discountPrice > 0 && ov.discountPrice < regularPrice
            ? ov.discountPrice
            : undefined;
        const needsReview = Boolean(ov.needsPriceReview && regularPrice === 0);
        const effectiveFull =
          needsReview && regularPrice === 0 ? null : discountPrice ?? regularPrice;
        const rawDisplayPrice =
          ov.displayPrice !== undefined && Number.isFinite(ov.displayPrice) && ov.displayPrice > 0
            ? ov.displayPrice
            : undefined;

        if (ov.imageUrl) {
          photos[ov.itemId] = ov.imageUrl;
        }

        const resolvedHalf = ov.halfPrice && ov.halfPrice > 0 ? ov.halfPrice : null;

        allMenu.push({
          id: ov.itemId,
          foodDocId: ov.foodDocId,
          restaurantId: restId,
          rawCategory,
          c: catDoc?.name || rawCategory,
          n: ov.name,
          nh: ov.nameHi,
          description: ov.description,
          u: ov.unit,
          h: resolvedHalf,
          f: effectiveFull,
          regularPrice,
          discountPrice,
          displayPrice: undefined,
          rawDisplayPrice,
          globalRegularPrice: calculateGlobalRestaurantRegularPrice(
            effectiveFull,
            storeSettings.globalRestaurantDiscountEnabled,
            storeSettings.globalRestaurantDiscountPercent
          ),
          globalHalfRegularPrice: calculateGlobalRestaurantRegularPrice(
            resolvedHalf,
            storeSettings.globalRestaurantDiscountEnabled,
            storeSettings.globalRestaurantDiscountPercent
          ),
          imageUrl: ov.imageUrl || undefined,
          available: ov.available,
          stockQty: ov.stockQty,
          enabled: ov.enabled && (catDoc ? catDoc.enabled : true),
          deleted: false,
          needsPriceReview: needsReview,
          priceNote: ov.priceNote,
          isCustom: true,
          hasOverride: true,
          vegClassification: ov.vegClassification || 'pending_review',
          vegClassificationSource:
            ov.vegClassificationSource || (ov.vegClassification ? 'ai' : undefined),
          vegClassificationReason: ov.vegClassificationReason,
        });
      }

      const catImg: Record<string, string> = { ...baseCatImg };
      restCatMap.forEach((catDoc) => {
        if (catDoc.deleted) return;
        const displayCat = catDoc.name;
        if (catDoc.imageUrl !== undefined) {
          if (catDoc.imageUrl) {
            catImg[displayCat] = catDoc.imageUrl;
          } else {
            delete catImg[displayCat];
          }
        } else if (baseCatImg[catDoc.sourceName]) {
          catImg[displayCat] = baseCatImg[catDoc.sourceName];
        }
      });

      return {
        allMenu,
        menu: allMenu.filter((item) => item.enabled),
        photos,
        catImg,
      };
    };

    const seenRestIds = new Set<string>();
    const entries: Array<{
      id: string;
      name: string;
      nameHi?: string;
      description?: string;
      logo: string;
      coverImageUrl?: string;
      phone?: string;
      address?: string;
      openTime: string;
      closeTime: string;
      manualOverride: ManualOverrideMode;
      timezone: string;
      scheduleEnabled: boolean;
      enabled: boolean;
      isCustom: boolean;
      sortOrder: number;
      foodType: RestaurantFoodType;
      ownerEmail?: string;
      ownerUserId?: string;
      subscriptionStatus?: PublicSubscriptionStatus;
      subscriptionExpiresAtMs?: number;
      subscriptionPlanTier?: SubscriptionPlanTier;
      subscriptionAllowedSlots?: number;
      freeTrialUsed?: boolean;
      commissionRate?: number;
      built: {
        allMenu: LiveRestaurantFood[];
        menu: LiveRestaurantFood[];
        photos: Record<string, string>;
        catImg: Record<string, string>;
      };
    }> = [];

    for (const base of baseRestaurants) {
      seenRestIds.add(base.id);
      const ov = restaurantDocs[base.id];
      if (ov?.deleted) continue;

      const built = buildMenuForRestaurant(
        base.id,
        base.menu,
        base.photos,
        base.catImg
      );

      entries.push({
        id: base.id,
        name: ov?.name || base.name,
        nameHi: ov?.nameHi !== undefined ? ov.nameHi : base.nameHi,
        description: ov?.description !== undefined ? ov.description : base.description,
        logo:
          ov &&
          ov.logoUrl !== undefined &&
          ov.logoUrl !== LEGACY_REPLACED_RESTAURANT_LOGOS[base.id]
            ? ov.logoUrl
            : base.logo,
        coverImageUrl: ov?.coverImageUrl !== undefined ? ov.coverImageUrl : base.coverImageUrl,
        phone: ov?.phone !== undefined ? ov.phone : base.phone,
        address: ov?.address,
        openTime: ov?.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
        closeTime: ov?.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
        manualOverride: ov?.manualOverride || 'auto',
        timezone: ov?.timezone || IST_TIMEZONE,
        scheduleEnabled: ov?.scheduleEnabled ?? true,
        enabled: ov ? ov.enabled : true,
        isCustom: false,
        sortOrder: ov?.sortOrder ?? base.sortOrder,
        foodType: ov?.foodType || base.foodType,
        ownerEmail: ov?.ownerEmail,
        ownerUserId: ov?.ownerUserId,
        subscriptionStatus: ov?.subscriptionStatus,
        subscriptionExpiresAtMs: ov?.subscriptionExpiresAtMs,
        subscriptionPlanTier: ov?.subscriptionPlanTier,
        subscriptionAllowedSlots: ov?.subscriptionAllowedSlots,
        freeTrialUsed: ov?.freeTrialUsed,
        commissionRate: ov?.commissionRate,
        built,
      });
    }

    for (const ov of Object.values(restaurantDocs)) {
      if (seenRestIds.has(ov.restaurantId) || ov.deleted) continue;
      const built = buildMenuForRestaurant(ov.restaurantId, [], {}, {});

      entries.push({
        id: ov.restaurantId,
        name: ov.name,
        nameHi: ov.nameHi,
        description: ov.description,
        logo: ov.logoUrl || '',
        coverImageUrl: ov.coverImageUrl,
        phone: ov.phone,
        address: ov.address,
        openTime: ov.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
        closeTime: ov.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
        manualOverride: ov.manualOverride || 'auto',
        timezone: ov.timezone || IST_TIMEZONE,
        scheduleEnabled: ov.scheduleEnabled ?? true,
        enabled: ov.enabled,
        isCustom: true,
        sortOrder: ov.sortOrder ?? 100,
        foodType: ov.foodType || 'veg',
        ownerEmail: ov.ownerEmail,
        ownerUserId: ov.ownerUserId,
        subscriptionStatus: ov.subscriptionStatus,
        subscriptionExpiresAtMs: ov.subscriptionExpiresAtMs,
        subscriptionPlanTier: ov.subscriptionPlanTier,
        subscriptionAllowedSlots: ov.subscriptionAllowedSlots,
        freeTrialUsed: ov.freeTrialUsed,
        commissionRate: ov.commissionRate,
        built,
      });
    }

    entries.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    return entries;
  }, [
    restaurantDocs,
    foodDocs,
    categoryDocs,
    storeSettings.globalRestaurantDiscountEnabled,
    storeSettings.globalRestaurantDiscountPercent,
  ]);

  // Apply 1-minute IST schedule resolution cheaply without rebuilding menus/photos
  const allRestaurants = useMemo<LiveRestaurant[]>(() => {
    return baseRestaurantEntries.map((entry) => {
      const scheduleStatus = resolveRestaurantScheduleStatus({
        openTime: entry.openTime,
        closeTime: entry.closeTime,
        manualOverride: entry.manualOverride,
        nowMs: istNowMs,
      });

      return {
        id: entry.id,
        name: entry.name,
        nameHi: entry.nameHi,
        description: entry.description,
        logo: entry.logo,
        coverImageUrl: entry.coverImageUrl,
        phone: entry.phone,
        address: entry.address,
        isOpen: scheduleStatus.isOpen,
        openTime: scheduleStatus.openTime,
        closeTime: scheduleStatus.closeTime,
        openMinutes: scheduleStatus.openMinutes,
        closeMinutes: scheduleStatus.closeMinutes,
        timezone: entry.timezone,
        scheduleEnabled: entry.scheduleEnabled,
        manualOverride: scheduleStatus.manualOverride,
        scheduleStatus,
        enabled: entry.enabled,
        deleted: false,
        isCustom: entry.isCustom,
        sortOrder: entry.sortOrder,
        foodType: entry.foodType,
        ownerEmail: entry.ownerEmail,
        ownerUserId: entry.ownerUserId,
        subscriptionStatus: entry.subscriptionStatus,
        subscriptionExpiresAtMs: entry.subscriptionExpiresAtMs,
        subscriptionPlanTier: entry.subscriptionPlanTier,
        subscriptionAllowedSlots: entry.subscriptionAllowedSlots,
        freeTrialUsed: entry.freeTrialUsed,
        commissionRate: entry.commissionRate,
        ...entry.built,
      };
    });
  }, [baseRestaurantEntries, istNowMs]);

  const liveRestaurants = useMemo<LiveRestaurant[]>(() => {
    return allRestaurants.filter((r) => r.enabled);
  }, [allRestaurants]);

  const foodItemByRestAndIdMap = useMemo(() => {
    const map = new Map<string, LiveRestaurantFood>();
    for (const r of baseRestaurantEntries) {
      for (const m of r.built.allMenu) {
        map.set(`${r.id}|${m.id}`, m);
      }
    }
    return map;
  }, [baseRestaurantEntries]);

  const getFoodItemState = useCallback(
    (restaurantId: string, itemId: number | string) => {
      return foodItemByRestAndIdMap.get(`${restaurantId}|${itemId}`) || null;
    },
    [foodItemByRestAndIdMap]
  );

  // Merge built-in Bisleri 1L water bottle seed with centrally managed Firestore add-ons
  const allFoodAddons = useMemo<LiveFoodAddon[]>(() => {
    const merged: LiveFoodAddon[] = [];
    const seenIds = new Set<string>();

    const seedOv = foodAddonDocs[DEFAULT_BISLERI_ADDON_ID];
    seenIds.add(DEFAULT_BISLERI_ADDON_ID);
    if (!seedOv?.deleted) {
      merged.push({
        addonId: DEFAULT_BISLERI_ADDON_ID,
        name: seedOv?.name || DEFAULT_FOOD_ADDON_SEED.name,
        nameHi:
          seedOv?.nameHi !== undefined ? seedOv.nameHi : DEFAULT_FOOD_ADDON_SEED.nameHi,
        brand: seedOv?.brand || DEFAULT_FOOD_ADDON_SEED.brand,
        size: seedOv?.size || DEFAULT_FOOD_ADDON_SEED.size,
        category: seedOv?.category || DEFAULT_FOOD_ADDON_SEED.category,
        price: seedOv ? seedOv.price : DEFAULT_FOOD_ADDON_SEED.price,
        imageUrl:
          seedOv && seedOv.imageUrl !== undefined && seedOv.imageUrl.trim()
            ? seedOv.imageUrl.trim()
            : DEFAULT_BISLERI_IMAGE_URL,
        isActive: seedOv ? seedOv.isActive : DEFAULT_FOOD_ADDON_SEED.isActive,
        stockQty:
          seedOv?.stockQty !== undefined
            ? seedOv.stockQty
            : DEFAULT_FOOD_ADDON_SEED.stockQty,
        allowAllRestaurants: seedOv
          ? seedOv.allowAllRestaurants
          : DEFAULT_FOOD_ADDON_SEED.allowAllRestaurants,
        allowedRestaurantIds: seedOv ? seedOv.allowedRestaurantIds : [],
        deleted: false,
        isBuiltin: true,
        sortOrder: seedOv?.sortOrder ?? DEFAULT_FOOD_ADDON_SEED.sortOrder,
      });
    }

    for (const ov of Object.values(foodAddonDocs)) {
      if (seenIds.has(ov.addonId) || ov.deleted) continue;
      merged.push({
        addonId: ov.addonId,
        name: ov.name,
        nameHi: ov.nameHi,
        brand: ov.brand,
        size: ov.size,
        category: ov.category || 'Restaurant Add-on',
        price: ov.price,
        imageUrl: ov.imageUrl?.trim() || DEFAULT_BISLERI_IMAGE_URL,
        isActive: ov.isActive,
        stockQty: ov.stockQty ?? 100,
        allowAllRestaurants: ov.allowAllRestaurants,
        allowedRestaurantIds: ov.allowedRestaurantIds || [],
        deleted: false,
        isBuiltin: false,
        sortOrder: ov.sortOrder ?? 100,
      });
    }

    merged.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    return merged;
  }, [foodAddonDocs]);

  const getAddonStateForRestaurant = useCallback(
    (restaurantId: string, addonId: string): RestaurantResolvedAddon | null => {
      if (
        !restaurantId ||
        restaurantId === 'grocery' ||
        restaurantId === 'loose_grocery' ||
        restaurantId === 'custom'
      ) {
        return null;
      }
      const addon = allFoodAddons.find((a) => a.addonId === addonId && !a.deleted);
      if (!addon) return null;
      const stateKey = makeRestaurantAddonStateId(restaurantId, addonId);
      const ov = restaurantAddonStateDocs[stateKey];
      const defState = resolveDefaultRestaurantAddonState(restaurantId, addonId);
      const restaurantAvailable = ov ? ov.available : defState.available;
      const restaurantStockQty = ov ? ov.stockQty : defState.stockQty;
      const isEligibleForRestaurant =
        addon.allowAllRestaurants || addon.allowedRestaurantIds.includes(restaurantId);
      const effectiveStockQty = Math.max(0, Math.min(addon.stockQty, restaurantStockQty));
      const canOrderForRestaurant =
        addon.isActive &&
        !addon.deleted &&
        isEligibleForRestaurant &&
        restaurantAvailable &&
        effectiveStockQty > 0;

      return {
        ...addon,
        restaurantId,
        restaurantAvailable,
        restaurantStockQty,
        effectiveStockQty,
        isEligibleForRestaurant,
        canOrderForRestaurant,
      };
    },
    [allFoodAddons, restaurantAddonStateDocs]
  );

  const getAddonsForRestaurant = useCallback(
    (restaurantId: string, onlyAvailable = true): RestaurantResolvedAddon[] => {
      const list: RestaurantResolvedAddon[] = [];
      for (const addon of allFoodAddons) {
        const resolved = getAddonStateForRestaurant(restaurantId, addon.addonId);
        if (!resolved) continue;
        if (onlyAvailable && !resolved.canOrderForRestaurant) continue;
        list.push(resolved);
      }
      return list;
    },
    [allFoodAddons, getAddonStateForRestaurant]
  );

  // Build unified category list for both Grocery and Restaurants (independent of clock ticks)
  const allCategories = useMemo<LiveCategoryItem[]>(() => {
    const map = new Map<string, LiveCategoryItem>();

    // Grocery built-in categories
    const grocCounts = new Map<string, number>();
    for (const g of allGroceryItems) {
      grocCounts.set(g.rawCategory, (grocCounts.get(g.rawCategory) || 0) + 1);
    }

    const baseGrocCats = [...new Set([...GROCERY.map((x) => x.c), ...allGroceryItems.map((x) => x.rawCategory)])];
    baseGrocCats.forEach((sourceName, idx) => {
      const catId = makeCategoryDocId('grocery', undefined, sourceName);
      const ov = categoryDocs[catId];
      if (ov?.deleted) return;
      const defaultImg = SHOPS.grocery.catImg?.[sourceName];
      const resolvedImg = ov && ov.imageUrl !== undefined ? ov.imageUrl : defaultImg;
      map.set(catId, {
        categoryId: catId,
        scope: 'grocery',
        sourceName,
        name: ov?.name || sourceName,
        nameHi: ov?.nameHi !== undefined ? ov.nameHi : CAT_HI[sourceName],
        imageUrl: resolvedImg || undefined,
        enabled: ov ? ov.enabled : true,
        deleted: false,
        sortOrder: ov?.sortOrder ?? idx + 1,
        isCustom: !GROCERY.some((g) => g.c === sourceName),
        itemCount: grocCounts.get(sourceName) || 0,
      });
    });

    // Restaurant categories (per restaurant)
    for (const rest of baseRestaurantEntries) {
      const baseMenuForRest =
        rest.id === 'fv'
          ? FV_MENU
          : rest.id === 'sw'
          ? SW_MENU
          : rest.id === 'hj'
          ? HJ_MENU
          : rest.id === 'rb'
          ? RB_MENU
          : [];
      const baseCats = [...new Set(baseMenuForRest.map((m) => m.c))];
      const itemCats = rest.built.allMenu.map((m) => m.rawCategory);
      const uniqueSourceCats = [...new Set([...baseCats, ...itemCats])];
      const baseCatImgs =
        rest.id === 'fv'
          ? SHOPS.fv.catImg || {}
          : rest.id === 'sw'
          ? SW_CAT_IMG
          : rest.id === 'hj'
          ? HJ_CAT_IMG
          : rest.id === 'rb'
          ? RB_CAT_IMG
          : {};

      uniqueSourceCats.forEach((sourceName, idx) => {
        const catId = makeCategoryDocId('restaurant', rest.id, sourceName);
        const ov = categoryDocs[catId];
        if (ov?.deleted) return;
        const defaultImg = baseCatImgs[sourceName];
        const resolvedImg = ov && ov.imageUrl !== undefined ? ov.imageUrl : defaultImg;
        const itemCount = rest.built.allMenu.filter((m) => m.rawCategory === sourceName).length;
        map.set(catId, {
          categoryId: catId,
          scope: 'restaurant',
          restaurantId: rest.id,
          sourceName,
          name: ov?.name || sourceName,
          nameHi: ov?.nameHi !== undefined ? ov.nameHi : CAT_HI[sourceName],
          imageUrl: resolvedImg || undefined,
          enabled: ov ? ov.enabled : true,
          deleted: false,
          sortOrder: ov?.sortOrder ?? idx + 1,
          isCustom: !baseCats.includes(sourceName),
          itemCount,
        });
      });
    }

    // Street Food categories (always includes core 4 categories + vendor menu categories)
    const sfCounts = new Map<string, number>();
    const sfFallbackImg = new Map<string, string>();
    for (const s of allStreetFoodItems) {
      if (!s.enabled) continue;
      sfCounts.set(s.rawCategory, (sfCounts.get(s.rawCategory) || 0) + 1);
      if (s.imageUrl && !sfFallbackImg.has(s.rawCategory)) {
        sfFallbackImg.set(s.rawCategory, s.imageUrl);
      }
    }
    const baseSfCats = [
      ...new Set([
        ...STREET_FOOD_CATEGORIES.map((c) => c.sourceName),
        ...allStreetFoodItems.map((x) => x.rawCategory),
      ]),
    ];
    baseSfCats.forEach((sourceName, idx) => {
      const catId = makeCategoryDocId('street_food', undefined, sourceName);
      const ov = categoryDocs[catId];
      if (ov?.deleted) return;
      const seedCat = STREET_FOOD_CATEGORIES.find(
        (c) => c.sourceName.toLowerCase() === sourceName.toLowerCase()
      );
      const defaultImg = seedCat?.imageUrl || sfFallbackImg.get(sourceName);
      const resolvedImg = ov && ov.imageUrl !== undefined ? ov.imageUrl : defaultImg;
      map.set(catId, {
        categoryId: catId,
        scope: 'street_food',
        sourceName,
        name: ov?.name || seedCat?.name || sourceName,
        nameHi: ov?.nameHi !== undefined ? ov.nameHi : seedCat?.nameHi || CAT_HI[sourceName],
        imageUrl: resolvedImg || undefined,
        enabled: ov ? ov.enabled : true,
        deleted: false,
        sortOrder: ov?.sortOrder ?? seedCat?.sortOrder ?? idx + 10,
        isCustom: !seedCat,
        itemCount: sfCounts.get(sourceName) || 0,
      });
    });

    // Any standalone custom categories from Firestore not yet covered
    Object.values(categoryDocs).forEach((ov) => {
      if (ov.deleted || map.has(ov.categoryId)) return;
      map.set(ov.categoryId, {
        categoryId: ov.categoryId,
        scope: ov.scope,
        restaurantId: ov.restaurantId,
        sourceName: ov.sourceName,
        name: ov.name,
        nameHi: ov.nameHi,
        imageUrl: ov.imageUrl || undefined,
        enabled: ov.enabled,
        deleted: false,
        sortOrder: ov.sortOrder ?? 100,
        isCustom: true,
        itemCount: 0,
      });
    });

    return Array.from(map.values()).sort(
      (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
    );
  }, [allGroceryItems, allStreetFoodItems, baseRestaurantEntries, categoryDocs]);

  const groceryCategories = useMemo<LiveCategoryItem[]>(() => {
    return allCategories.filter((c) => c.scope === 'grocery' && c.enabled && !c.deleted);
  }, [allCategories]);

  const streetFoodCategories = useMemo<LiveCategoryItem[]>(() => {
    return allCategories.filter((c) => c.scope === 'street_food' && c.enabled && !c.deleted);
  }, [allCategories]);

  // Helper assertions
  const requireAdmin = () => {
    if (!user || !isAdmin || (isRestaurantAdmin && !isSuperAdmin)) {
      throw new Error('Unauthorized: Admin access required.');
    }
  };
  const requireSuperAdmin = () => {
    if (!user || !isSuperAdmin) {
      throw new Error('Unauthorized: Super Admin privileges required.');
    }
  };
  const requireRestaurantManageAccess = (restaurantId: string) => {
    if (isSuperAdmin) return;
    if (isRestaurantAdmin && adminRestaurantId === restaurantId) return;
    throw new Error('Unauthorized: You can only manage your assigned restaurant.');
  };

  // Grocery Stock Quick Update (staff + super admin)
  const updateGroceryProduct = async (
    productId: string,
    payload: { available: boolean; price: number; stockNote?: string; stockQty?: number }
  ) => {
    requireAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const existing = allGroceryItems.find((x) => String(x.id) === cleanId);
    const docPath = `groceryProducts/${cleanId}`;
    const existingOverride = groceryDocs[cleanId];

    // Staff can only update availability/stockQty/stockNote on existing docs or preserve current price
    if (!isSuperAdmin && !existingOverride) {
      throw new Error('Only Super Admin can create initial product overrides or change prices.');
    }

    const cleanPrice = isSuperAdmin
      ? Math.max(0, Math.min(100000, Math.round(Number(payload.price) * 100) / 100))
      : existingOverride?.price ?? existing?.regularPrice ?? 0;
    const cleanNote = (payload.stockNote ?? existingOverride?.stockNote ?? '')
      .trim()
      .slice(0, 120);
    const cleanQty =
      payload.stockQty !== undefined && Number.isFinite(payload.stockQty)
        ? Math.max(0, Math.min(100000, Math.round(payload.stockQty)))
        : existingOverride?.stockQty;

    try {
      if (existingOverride) {
        await updateDoc(doc(db, 'groceryProducts', cleanId), {
          available: Boolean(payload.available),
          ...(isSuperAdmin ? { price: cleanPrice } : {}),
          ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
          stockNote: cleanNote,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'groceryProducts', cleanId), {
          productId: cleanId,
          available: Boolean(payload.available),
          price: cleanPrice,
          ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
          stockNote: cleanNote,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  // Grocery Full Super Admin Create / Update
  const upsertGroceryProduct = async (payload: UpsertGroceryPayload): Promise<string> => {
    requireSuperAdmin();
    const isNew = !payload.productId;
    const cleanId = payload.productId
      ? sanitizeFirestoreId(payload.productId, 64)
      : `groc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const docPath = `groceryProducts/${cleanId}`;
    const existingOverride = groceryDocs[cleanId];
    const cleanPrice = Math.max(0, Math.min(100000, Math.round(Number(payload.price) * 100) / 100));
    const cleanDiscount =
      payload.discountPrice !== undefined &&
      Number.isFinite(payload.discountPrice) &&
      payload.discountPrice > 0 &&
      payload.discountPrice < cleanPrice
        ? Math.round(Number(payload.discountPrice) * 100) / 100
        : 0;

    const record: Record<string, unknown> = {
      productId: cleanId,
      available: Boolean(payload.available),
      price: cleanPrice,
      discountPrice: cleanDiscount,
      stockNote: (payload.stockNote || '').trim().slice(0, 120),
      name: payload.name.trim().slice(0, 120) || 'Product',
      nameHi: (payload.nameHi || '').trim().slice(0, 120),
      description: (payload.description || '').trim().slice(0, 300),
      category: payload.category.trim().slice(0, 80) || 'General',
      unit: (payload.unit || '').trim().slice(0, 40),
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: Boolean(payload.isCustom ?? (isNew || Boolean(existingOverride?.isCustom))),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.stockQty !== undefined && Number.isFinite(payload.stockQty)) {
      record.stockQty = Math.max(0, Math.min(100000, Math.round(payload.stockQty)));
    }
    if (payload.hasExplicitImageUrl) {
      record.imageUrl = (payload.imageUrl || '').trim().slice(0, 1000);
    } else if (existingOverride?.imageUrl !== undefined) {
      record.imageUrl = existingOverride.imageUrl;
    }

    try {
      await setDoc(doc(db, 'groceryProducts', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteGroceryProduct = async (productId: string, isCustom: boolean) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const docPath = `groceryProducts/${cleanId}`;
    try {
      if (isCustom) {
        await deleteDoc(doc(db, 'groceryProducts', cleanId));
      } else {
        const base = GROCERY.find((g) => String(g.id) === cleanId);
        await setDoc(doc(db, 'groceryProducts', cleanId), {
          productId: cleanId,
          available: false,
          price: Number(base?.f ?? 0),
          enabled: false,
          deleted: true,
          isCustom: false,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const resetGroceryProduct = async (productId: string) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const docPath = `groceryProducts/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'groceryProducts', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  // Loose Grocery & Daily Essentials CRUD (Strictly Super Admin for prices/units/create/delete)
  const upsertLooseGroceryProduct = async (
    payload: UpsertLooseGroceryPayload
  ): Promise<string> => {
    requireSuperAdmin();
    const isNew = !payload.productId;
    const cleanId = payload.productId
      ? sanitizeFirestoreId(payload.productId, 64)
      : `loose_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const docPath = `looseGroceryProducts/${cleanId}`;
    const existingOverride = looseGroceryDocs[cleanId];
    const seedMatch = INITIAL_LOOSE_GROCERY.find((x) => x.id === cleanId);
    const cleanPrice = Math.max(
      0,
      Math.min(100000, Math.round(Number(payload.price) * 100) / 100)
    );
    const cleanDiscount =
      payload.discountPrice !== undefined &&
      Number.isFinite(payload.discountPrice) &&
      payload.discountPrice > 0 &&
      payload.discountPrice < cleanPrice
        ? Math.round(Number(payload.discountPrice) * 100) / 100
        : 0;

    const record: Record<string, unknown> = {
      productId: cleanId,
      name: payload.name.trim().slice(0, 120) || 'Product',
      nameHi: (payload.nameHi || '').trim().slice(0, 120),
      description: (payload.description || '').trim().slice(0, 300),
      category: payload.category.trim().slice(0, 80) || 'Daily Essentials',
      unit: payload.unit,
      price: cleanPrice,
      discountPrice: cleanDiscount,
      stockNote: (payload.stockNote || '').trim().slice(0, 120),
      available: Boolean(payload.available),
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: Boolean(
        payload.isCustom ?? (isNew || Boolean(existingOverride?.isCustom) || !seedMatch)
      ),
      sortOrder: Math.max(
        0,
        Math.min(
          1000,
          Math.round(payload.sortOrder ?? existingOverride?.sortOrder ?? seedMatch?.sortOrder ?? 50)
        )
      ),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.stockQty !== undefined && Number.isFinite(payload.stockQty)) {
      record.stockQty = Math.max(0, Math.min(100000, Math.round(payload.stockQty)));
    }
    if (payload.hasExplicitImageUrl) {
      record.imageUrl = (payload.imageUrl || '').trim().slice(0, 1000);
    } else if (existingOverride?.imageUrl !== undefined) {
      record.imageUrl = existingOverride.imageUrl;
    }

    try {
      await setDoc(doc(db, 'looseGroceryProducts', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const toggleLooseGroceryStock = async (
    productId: string,
    available: boolean,
    stockQty?: number,
    stockNote?: string
  ) => {
    requireAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const existingOv = looseGroceryDocs[cleanId];
    const seed = INITIAL_LOOSE_GROCERY.find((x) => x.id === cleanId);
    const docPath = `looseGroceryProducts/${cleanId}`;

    if (!isSuperAdmin && !existingOv) {
      throw new Error('Only Super Admin can create initial loose product records or modify prices.');
    }

    const cleanNote = (stockNote ?? existingOv?.stockNote ?? '').trim().slice(0, 120);
    const cleanQty =
      stockQty !== undefined && Number.isFinite(stockQty)
        ? Math.max(0, Math.min(100000, Math.round(stockQty)))
        : existingOv?.stockQty;

    try {
      if (existingOv) {
        await updateDoc(doc(db, 'looseGroceryProducts', cleanId), {
          available: Boolean(available),
          ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
          stockNote: cleanNote,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else if (seed && isSuperAdmin) {
        await setDoc(doc(db, 'looseGroceryProducts', cleanId), {
          productId: cleanId,
          name: seed.n,
          nameHi: seed.nh,
          category: seed.c,
          unit: seed.unit,
          price: seed.price,
          available: Boolean(available),
          ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
          stockNote: cleanNote,
          enabled: true,
          deleted: false,
          isCustom: false,
          sortOrder: seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteLooseGroceryProduct = async (productId: string, isCustom: boolean) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const docPath = `looseGroceryProducts/${cleanId}`;
    const seed = INITIAL_LOOSE_GROCERY.find((x) => x.id === cleanId);
    try {
      if (isCustom || !seed) {
        await deleteDoc(doc(db, 'looseGroceryProducts', cleanId));
      } else {
        await setDoc(doc(db, 'looseGroceryProducts', cleanId), {
          productId: cleanId,
          name: seed.n,
          nameHi: seed.nh,
          category: seed.c,
          unit: seed.unit,
          price: seed.price,
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          sortOrder: seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const resetLooseGroceryProduct = async (productId: string) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const docPath = `looseGroceryProducts/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'looseGroceryProducts', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  // Master Product Catalogue CRUD (Super Admin only)
  const upsertStreetFoodMasterProduct = async (
    payload: UpsertStreetFoodMasterPayload
  ): Promise<string> => {
    requireSuperAdmin();
    const rawName = payload.name.trim().slice(0, 120);
    if (!rawName) {
      throw new Error('Master product name is required.');
    }
    const cleanId = payload.masterProductId
      ? sanitizeFirestoreId(payload.masterProductId, 64)
      : sanitizeFirestoreId(`sf_master_${slugifyVendorId(rawName)}_${Date.now().toString(36)}`, 64);
    const docPath = `streetFoodMasterProducts/${cleanId}`;
    const existing = streetFoodMasterDocs[cleanId];
    const seed = INITIAL_STREET_FOOD_MASTER_PRODUCTS.find((x) => x.masterProductId === cleanId);

    const record: Record<string, unknown> = {
      masterProductId: cleanId,
      name: rawName,
      nameHi: (payload.nameHi || '').trim().slice(0, 120),
      description: (payload.description || '').trim().slice(0, 300),
      category: payload.category.trim().slice(0, 80) || 'Pani Puri',
      unit: (payload.unit || '').trim().slice(0, 40),
      available: Boolean(payload.available),
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: seed ? false : true,
      sortOrder: Math.max(
        0,
        Math.min(1000, Math.round(payload.sortOrder ?? existing?.sortOrder ?? seed?.sortOrder ?? 50))
      ),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitImageUrl) {
      record.imageUrl = (payload.imageUrl || '').trim().slice(0, 1000);
    } else if (existing?.imageUrl !== undefined) {
      record.imageUrl = existing.imageUrl;
    } else if (seed?.imageUrl) {
      record.imageUrl = seed.imageUrl;
    }

    try {
      await setDoc(doc(db, 'streetFoodMasterProducts', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteStreetFoodMasterProduct = async (masterProductId: string) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(masterProductId, 64);
    const docPath = `streetFoodMasterProducts/${cleanId}`;
    const seed = INITIAL_STREET_FOOD_MASTER_PRODUCTS.find((x) => x.masterProductId === cleanId);
    const existing = streetFoodMasterDocs[cleanId];
    try {
      if (seed && !existing?.isCustom) {
        await setDoc(doc(db, 'streetFoodMasterProducts', cleanId), {
          masterProductId: cleanId,
          name: existing?.name || seed.name,
          nameHi: existing?.nameHi || seed.nameHi || '',
          category: existing?.category || seed.category,
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          sortOrder: existing?.sortOrder ?? seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'streetFoodMasterProducts', cleanId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const assignMasterProductsToVendor = async (
    payload: AssignMasterProductsToVendorPayload
  ): Promise<number> => {
    requireSuperAdmin();
    const cleanVendorId = sanitizeFirestoreId(payload.vendorId, 64);
    const vendor = streetFoodVendorsByIdMap.get(cleanVendorId);
    if (!vendor) {
      throw new Error('Selected Street Food vendor not found.');
    }
    if (!payload.entries || payload.entries.length === 0) {
      return 0;
    }

    const batch = writeBatch(db);
    let writeCount = 0;

    for (const entry of payload.entries) {
      const cleanMasterId = sanitizeFirestoreId(entry.masterProductId, 64);
      const master = streetFoodMasterBaseMap.get(cleanMasterId);
      if (!master || master.deleted) continue;

      const cleanPrice = Math.max(
        0,
        Math.min(100000, Math.round(Number(entry.price) * 100) / 100)
      );
      if (!Number.isFinite(cleanPrice) || cleanPrice < 0) continue;

      const cleanDiscount =
        entry.discountPrice !== undefined &&
        Number.isFinite(entry.discountPrice) &&
        entry.discountPrice > 0 &&
        entry.discountPrice < cleanPrice
          ? Math.round(Number(entry.discountPrice) * 100) / 100
          : 0;

      const existingAssignment = allStreetFoodItems.find(
        (it) => !it.isMasterUnassigned && it.vendorId === cleanVendorId && it.masterProductId === cleanMasterId
      );
      const assignDocId = existingAssignment
        ? sanitizeFirestoreId(String(existingAssignment.id), 64)
        : sanitizeFirestoreId(
            `sf_assign_${cleanVendorId.slice(0, 22)}_${cleanMasterId.slice(0, 28)}`,
            64
          );

      const record: Record<string, unknown> = {
        productId: assignDocId,
        masterProductId: cleanMasterId,
        name: master.name.slice(0, 120),
        nameHi: (master.nameHi || '').slice(0, 120),
        description: (master.description || '').slice(0, 300),
        category: master.category.slice(0, 80),
        unit: (master.unit || '').slice(0, 40),
        price: cleanPrice,
        discountPrice: cleanDiscount,
        stockNote: '',
        vendorId: cleanVendorId,
        vendorName: vendor.name.slice(0, 100),
        vendorNameHi: (vendor.nameHi || '').slice(0, 100),
        available: Boolean(entry.available),
        enabled: true,
        deleted: false,
        isCustom: true,
        sortOrder: existingAssignment?.sortOrder ?? Math.min(1000, 100 + master.sortOrder),
        updatedByUid: user!.uid,
        updatedAt: serverTimestamp(),
      };
      if (entry.stockQty !== undefined && Number.isFinite(entry.stockQty)) {
        record.stockQty = Math.max(0, Math.min(100000, Math.round(entry.stockQty)));
      }
      if (master.imageUrl) {
        record.imageUrl = master.imageUrl.slice(0, 1000);
      }

      batch.set(doc(db, 'streetFoodProducts', assignDocId), record);
      writeCount += 1;
    }

    if (writeCount === 0) return 0;

    try {
      await batch.commit();
      return writeCount;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `streetFoodVendors/${cleanVendorId}`);
    }
  };

  // Unassigns product ONLY from that vendor without deleting the central Master Product Catalogue item
  const unassignStreetFoodVendorProduct = async (productId: string) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const seed = INITIAL_STREET_FOOD_PRODUCTS.find((x) => x.productId === cleanId);
    const existing = streetFoodDocs[cleanId];
    const docPath = `streetFoodProducts/${cleanId}`;
    try {
      if (seed && !existing?.isCustom) {
        await setDoc(doc(db, 'streetFoodProducts', cleanId), {
          productId: cleanId,
          ...(seed.masterProductId ? { masterProductId: seed.masterProductId } : {}),
          name: existing?.name || seed.name,
          nameHi: existing?.nameHi || seed.nameHi || '',
          category: existing?.category || seed.category,
          price: existing?.price ?? seed.price,
          vendorId: existing?.vendorId || seed.vendorId,
          vendorName: existing?.vendorName || seed.vendorName,
          vendorNameHi: existing?.vendorNameHi || seed.vendorNameHi || '',
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          sortOrder: existing?.sortOrder ?? seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'streetFoodProducts', cleanId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  // Street Food CRUD & Vendor Batch Import (Super Admin for create/price/import/delete; Admin allowed stock toggle)
  const upsertStreetFoodProduct = async (payload: UpsertStreetFoodPayload): Promise<string> => {
    requireSuperAdmin();
    const cleanId = payload.productId
      ? sanitizeFirestoreId(payload.productId, 64)
      : `sf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const docPath = `streetFoodProducts/${cleanId}`;
    const existing = streetFoodDocs[cleanId];
    const seed = INITIAL_STREET_FOOD_PRODUCTS.find((x) => x.productId === cleanId);
    const resolvedMasterId =
      payload.masterProductId ?? existing?.masterProductId ?? seed?.masterProductId ?? '';
    const cleanPrice = Math.max(
      0,
      Math.min(100000, Math.round(Number(payload.price) * 100) / 100)
    );
    const cleanDiscount =
      payload.discountPrice !== undefined &&
      Number.isFinite(payload.discountPrice) &&
      payload.discountPrice > 0 &&
      payload.discountPrice < cleanPrice
        ? Math.round(Number(payload.discountPrice) * 100) / 100
        : 0;

    const cleanVendorId = payload.vendorId
      ? sanitizeFirestoreId(payload.vendorId, 64)
      : payload.vendorName?.trim()
        ? sanitizeFirestoreId(slugifyVendorId(payload.vendorName), 64)
        : '';
    const knownVendor = cleanVendorId ? streetFoodVendorsByIdMap.get(cleanVendorId) : undefined;
    const resolvedVendorName =
      (payload.vendorName || knownVendor?.name || '').trim().slice(0, 100);
    const resolvedVendorNameHi =
      (payload.vendorNameHi || knownVendor?.nameHi || '').trim().slice(0, 100);

    const record: Record<string, unknown> = {
      productId: cleanId,
      ...(resolvedMasterId ? { masterProductId: sanitizeFirestoreId(resolvedMasterId, 64) } : {}),
      name: payload.name.trim().slice(0, 120) || 'Street Food Item',
      nameHi: (payload.nameHi || '').trim().slice(0, 120),
      description: (payload.description || '').trim().slice(0, 300),
      category: payload.category.trim().slice(0, 80) || 'Momos',
      unit: (payload.unit || '').trim().slice(0, 40),
      price: cleanPrice,
      discountPrice: cleanDiscount,
      stockNote: (payload.stockNote || '').trim().slice(0, 120),
      vendorId: cleanVendorId,
      vendorName: resolvedVendorName,
      vendorNameHi: resolvedVendorNameHi,
      available: Boolean(payload.available),
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: seed ? false : true,
      sortOrder: Math.max(
        0,
        Math.min(1000, Math.round(payload.sortOrder ?? existing?.sortOrder ?? seed?.sortOrder ?? 50))
      ),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.stockQty !== undefined && Number.isFinite(payload.stockQty)) {
      record.stockQty = Math.max(0, Math.min(100000, Math.round(payload.stockQty)));
    }
    if (payload.hasExplicitImageUrl) {
      record.imageUrl = (payload.imageUrl || '').trim().slice(0, 1000);
    } else if (existing?.imageUrl !== undefined) {
      record.imageUrl = existing.imageUrl;
    } else if (seed?.imageUrl) {
      record.imageUrl = seed.imageUrl;
    }

    try {
      await setDoc(doc(db, 'streetFoodProducts', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const toggleStreetFoodStock = async (
    productId: string,
    available: boolean,
    stockQty?: number,
    stockNote?: string
  ) => {
    requireAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const existing = streetFoodDocs[cleanId];
    const seed = INITIAL_STREET_FOOD_PRODUCTS.find((x) => x.productId === cleanId);
    if (!existing && !seed) {
      throw new Error('Street Food product record not found.');
    }
    if (!existing && !isSuperAdmin) {
      throw new Error('Only Super Admin can create initial street food product records.');
    }
    const docPath = `streetFoodProducts/${cleanId}`;
    const cleanNote = (stockNote ?? existing?.stockNote ?? '').trim().slice(0, 120);
    const cleanQty =
      stockQty !== undefined && Number.isFinite(stockQty)
        ? Math.max(0, Math.min(100000, Math.round(stockQty)))
        : existing?.stockQty;

    try {
      if (existing) {
        await updateDoc(doc(db, 'streetFoodProducts', cleanId), {
          available: Boolean(available),
          ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
          stockNote: cleanNote,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else if (seed && isSuperAdmin) {
        await setDoc(doc(db, 'streetFoodProducts', cleanId), {
          productId: cleanId,
          ...(seed.masterProductId ? { masterProductId: seed.masterProductId } : {}),
          name: seed.name,
          nameHi: seed.nameHi || '',
          description: seed.description || '',
          category: seed.category,
          unit: seed.unit || '',
          price: seed.price,
          discountPrice: seed.discountPrice || 0,
          ...(seed.imageUrl ? { imageUrl: seed.imageUrl } : {}),
          vendorId: seed.vendorId,
          vendorName: seed.vendorName,
          vendorNameHi: seed.vendorNameHi || '',
          available: Boolean(available),
          ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
          stockNote: cleanNote,
          enabled: seed.enabled,
          deleted: false,
          isCustom: false,
          sortOrder: seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteStreetFoodProduct = async (productId: string) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const docPath = `streetFoodProducts/${cleanId}`;
    const seed = INITIAL_STREET_FOOD_PRODUCTS.find((x) => x.productId === cleanId);
    const existing = streetFoodDocs[cleanId];
    try {
      if (seed && !existing?.isCustom) {
        await setDoc(doc(db, 'streetFoodProducts', cleanId), {
          productId: cleanId,
          ...(seed.masterProductId ? { masterProductId: seed.masterProductId } : {}),
          name: existing?.name || seed.name,
          nameHi: existing?.nameHi || seed.nameHi || '',
          category: existing?.category || seed.category,
          price: existing?.price ?? seed.price,
          vendorId: existing?.vendorId || seed.vendorId,
          vendorName: existing?.vendorName || seed.vendorName,
          vendorNameHi: existing?.vendorNameHi || seed.vendorNameHi || '',
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          sortOrder: existing?.sortOrder ?? seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'streetFoodProducts', cleanId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  // --- Morning Breakfast Super Admin CRUD ---
  const upsertBreakfastProduct = async (
    payload: UpsertBreakfastProductPayload
  ): Promise<string> => {
    requireSuperAdmin();
    const rawName = payload.name.trim().slice(0, 120);
    if (!rawName) {
      throw new Error('Breakfast item name is required.');
    }
    const cleanId = sanitizeFirestoreId(
      payload.productId ? payload.productId : `bf_${slugifyVendorId(rawName)}_${Date.now().toString(36)}`,
      64
    );
    const docPath = `breakfastProducts/${cleanId}`;
    const existing = breakfastDocs[cleanId];
    const seed = INITIAL_BREAKFAST_PRODUCTS.find((x) => x.productId === cleanId);
    const cleanPrice = Math.max(0, Math.min(100000, Math.round(Number(payload.price) * 100) / 100));
    const cleanDiscount =
      typeof payload.discountPrice === 'number' &&
      Number.isFinite(payload.discountPrice) &&
      payload.discountPrice > 0 &&
      payload.discountPrice < cleanPrice
        ? Math.round(payload.discountPrice * 100) / 100
        : undefined;
    const cleanVendorId = payload.vendorId
      ? sanitizeFirestoreId(payload.vendorId, 64)
      : existing?.vendorId || seed?.vendorId || '';
    const vendorLive = cleanVendorId ? breakfastVendorsByIdMap.get(cleanVendorId) : undefined;

    const record: Record<string, unknown> = {
      productId: cleanId,
      name: rawName,
      nameHi: (payload.nameHi ?? existing?.nameHi ?? seed?.nameHi ?? '').trim().slice(0, 120),
      description: (payload.description ?? existing?.description ?? seed?.description ?? '')
        .trim()
        .slice(0, 300),
      category: (payload.category || existing?.category || seed?.category || 'Breakfast')
        .trim()
        .slice(0, 80),
      unit: (payload.unit ?? existing?.unit ?? seed?.unit ?? '1 Plate').trim().slice(0, 40),
      price: cleanPrice,
      ...(cleanDiscount !== undefined ? { discountPrice: cleanDiscount } : {}),
      isVeg: Boolean(payload.isVeg),
      available: Boolean(payload.available),
      ...(typeof payload.stockQty === 'number' && Number.isFinite(payload.stockQty)
        ? { stockQty: Math.max(0, Math.min(100000, Math.round(payload.stockQty))) }
        : {}),
      stockNote: (payload.stockNote ?? existing?.stockNote ?? '').trim().slice(0, 120),
      vendorId: cleanVendorId,
      vendorName: (payload.vendorName ?? vendorLive?.name ?? existing?.vendorName ?? seed?.vendorName ?? '')
        .trim()
        .slice(0, 100),
      vendorNameHi: (
        payload.vendorNameHi ??
        vendorLive?.nameHi ??
        existing?.vendorNameHi ??
        seed?.vendorNameHi ??
        ''
      )
        .trim()
        .slice(0, 100),
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: seed ? false : true,
      sortOrder: Math.max(
        0,
        Math.min(
          1000,
          Math.round(Number(payload.sortOrder ?? existing?.sortOrder ?? seed?.sortOrder ?? 100))
        )
      ),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitImageUrl) {
      record.imageUrl = (payload.imageUrl || '').trim().slice(0, 1000);
    } else if (existing?.imageUrl !== undefined) {
      record.imageUrl = existing.imageUrl.trim().slice(0, 1000);
    } else if (seed?.imageUrl) {
      record.imageUrl = seed.imageUrl.trim().slice(0, 1000);
    }

    try {
      await setDoc(doc(db, 'breakfastProducts', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const toggleBreakfastStock = async (
    productId: string,
    available: boolean,
    stockQty?: number,
    stockNote?: string
  ): Promise<void> => {
    if (!user || !isAdmin) {
      throw new Error('Admin sign-in required.');
    }
    const cleanId = sanitizeFirestoreId(productId, 64);
    const docPath = `breakfastProducts/${cleanId}`;
    const existing = breakfastDocs[cleanId];
    const seed = INITIAL_BREAKFAST_PRODUCTS.find((x) => x.productId === cleanId);
    if (!existing && !seed) {
      throw new Error('Breakfast item not found.');
    }
    try {
      if (existing) {
        const patch: Record<string, unknown> = {
          available: Boolean(available),
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        };
        if (typeof stockQty === 'number' && Number.isFinite(stockQty)) {
          patch.stockQty = Math.max(0, Math.min(100000, Math.round(stockQty)));
        }
        if (stockNote !== undefined) {
          patch.stockNote = stockNote.trim().slice(0, 120);
        }
        await updateDoc(doc(db, 'breakfastProducts', cleanId), patch);
      } else if (seed && isSuperAdmin) {
        await setDoc(doc(db, 'breakfastProducts', cleanId), {
          productId: cleanId,
          name: seed.name,
          nameHi: seed.nameHi,
          description: seed.description,
          category: seed.category,
          unit: seed.unit,
          price: seed.price,
          imageUrl: seed.imageUrl,
          isVeg: seed.isVeg,
          available: Boolean(available),
          ...(typeof stockQty === 'number' && Number.isFinite(stockQty)
            ? { stockQty: Math.max(0, Math.min(100000, Math.round(stockQty))) }
            : {}),
          stockNote: (stockNote ?? '').trim().slice(0, 120),
          vendorId: seed.vendorId,
          vendorName: seed.vendorName,
          vendorNameHi: seed.vendorNameHi,
          enabled: seed.enabled,
          deleted: false,
          isCustom: false,
          sortOrder: seed.sortOrder,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteBreakfastProduct = async (productId: string): Promise<void> => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(productId, 64);
    const docPath = `breakfastProducts/${cleanId}`;
    const seed = INITIAL_BREAKFAST_PRODUCTS.find((x) => x.productId === cleanId);
    const existing = breakfastDocs[cleanId];
    try {
      if (seed) {
        await setDoc(doc(db, 'breakfastProducts', cleanId), {
          productId: cleanId,
          name: existing?.name || seed.name,
          category: existing?.category || seed.category,
          price: existing?.price ?? seed.price,
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          sortOrder: existing?.sortOrder ?? seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'breakfastProducts', cleanId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const upsertBreakfastVendor = async (
    payload: UpsertBreakfastVendorPayload
  ): Promise<string> => {
    requireSuperAdmin();
    const rawName = payload.name.trim().slice(0, 100);
    if (!rawName) {
      throw new Error('Vendor name is required.');
    }
    const cleanId = sanitizeFirestoreId(
      payload.vendorId ? payload.vendorId : slugifyVendorId(rawName),
      64
    );
    const docPath = `breakfastVendors/${cleanId}`;
    const existing = breakfastVendorDocs[cleanId];
    const seed = INITIAL_BREAKFAST_VENDORS.find((x) => x.vendorId === cleanId);
    const liveVendor = breakfastVendorsByIdMap.get(cleanId);

    const openTime = normalizeHHMM(
      existing?.openTime || liveVendor?.openTime || storeSettings.breakfastOpenTime,
      DEFAULT_BREAKFAST_OPEN_TIME
    );
    const closeTime = normalizeHHMM(
      existing?.closeTime || liveVendor?.closeTime || storeSettings.breakfastCloseTime,
      DEFAULT_BREAKFAST_CLOSE_TIME
    );
    const openMinutes = parseTimeToMinutes(openTime, 360);
    const closeMinutes = parseTimeToMinutes(closeTime, 660);
    const safeCloseTime = openMinutes === closeMinutes ? DEFAULT_BREAKFAST_CLOSE_TIME : closeTime;
    const safeCloseMinutes = openMinutes === closeMinutes ? 660 : closeMinutes;
    const scheduleEnabled =
      existing?.scheduleEnabled ?? liveVendor?.scheduleEnabled ?? seed?.scheduleEnabled ?? true;
    const nextManualOverride: ManualOverrideMode = payload.available
      ? existing?.manualOverride === 'closed'
        ? 'auto'
        : existing?.manualOverride || 'auto'
      : 'closed';
    const resolved = resolveVendorScheduleStatus({
      openTime,
      closeTime: safeCloseTime,
      scheduleEnabled,
      manualOverride: nextManualOverride,
      weeklySchedule: existing?.weeklySchedule,
      nowMs: Date.now(),
    });

    const record: Record<string, unknown> = {
      vendorId: cleanId,
      name: rawName,
      nameHi: (payload.nameHi ?? existing?.nameHi ?? seed?.nameHi ?? '').trim().slice(0, 100),
      description: (payload.description ?? existing?.description ?? seed?.description ?? '')
        .trim()
        .slice(0, 300),
      address: (payload.address ?? existing?.address ?? seed?.address ?? '').trim().slice(0, 200),
      available: resolved.isOpen,
      openTime,
      closeTime: safeCloseTime,
      openMinutes,
      closeMinutes: safeCloseMinutes,
      timezone: IST_TIMEZONE,
      scheduleEnabled,
      manualOverride: nextManualOverride,
      ...(existing?.weeklySchedule ? { weeklySchedule: existing.weeklySchedule } : {}),
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: seed ? false : true,
      sortOrder: Math.max(
        0,
        Math.min(
          1000,
          Math.round(Number(payload.sortOrder ?? existing?.sortOrder ?? seed?.sortOrder ?? 50))
        )
      ),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitLogoUrl) {
      record.logoUrl = (payload.logoUrl || '').trim().slice(0, 1000);
    } else if (existing?.logoUrl !== undefined) {
      record.logoUrl = existing.logoUrl.trim().slice(0, 1000);
    } else if (seed?.logoUrl) {
      record.logoUrl = seed.logoUrl.trim().slice(0, 1000);
    }

    try {
      await setDoc(doc(db, 'breakfastVendors', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const saveBreakfastVendorSchedule = async (
    payload: SaveBreakfastVendorSchedulePayload
  ): Promise<RestaurantScheduleResolution> => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(payload.vendorId, 64);
    const liveVendor = breakfastVendorsByIdMap.get(cleanId);
    const existing = breakfastVendorDocs[cleanId];
    const seed = INITIAL_BREAKFAST_VENDORS.find((x) => x.vendorId === cleanId);
    const docPath = `breakfastVendors/${cleanId}`;
    const cleanWeekly = sanitizeWeeklyVendorSchedule(
      payload.weeklySchedule ?? existing?.weeklySchedule,
      payload.openTime,
      payload.closeTime
    );
    const validation = validateVendorSchedule(payload.openTime, payload.closeTime, cleanWeekly);
    if (!validation.valid) {
      throw new Error(validation.errorEn || 'Invalid vendor schedule.');
    }
    const nextOverride = normalizeManualOverride(
      payload.manualOverride ?? existing?.manualOverride ?? liveVendor?.manualOverride ?? 'auto'
    );
    const resolved = resolveVendorScheduleStatus({
      openTime: validation.openTime,
      closeTime: validation.closeTime,
      scheduleEnabled: payload.scheduleEnabled,
      manualOverride: nextOverride,
      weeklySchedule: cleanWeekly,
      nowMs: Date.now(),
    });
    const record: Record<string, unknown> = {
      vendorId: cleanId,
      name: (existing?.name || liveVendor?.name || seed?.name || cleanId).trim().slice(0, 100),
      nameHi: (existing?.nameHi ?? liveVendor?.nameHi ?? seed?.nameHi ?? '').trim().slice(0, 100),
      description: (existing?.description ?? liveVendor?.description ?? seed?.description ?? '')
        .trim()
        .slice(0, 300),
      address: (existing?.address ?? liveVendor?.address ?? seed?.address ?? '').trim().slice(0, 200),
      logoUrl: (existing?.logoUrl ?? liveVendor?.logoUrl ?? seed?.logoUrl ?? '').trim().slice(0, 1000),
      available: resolved.isOpen,
      openTime: validation.openTime,
      closeTime: validation.closeTime,
      openMinutes: validation.openMinutes,
      closeMinutes: validation.closeMinutes,
      timezone: IST_TIMEZONE,
      scheduleEnabled: Boolean(payload.scheduleEnabled),
      manualOverride: nextOverride,
      ...(cleanWeekly ? { weeklySchedule: cleanWeekly } : {}),
      scheduleUpdatedAt: serverTimestamp(),
      enabled: existing?.enabled ?? liveVendor?.enabled ?? seed?.enabled ?? true,
      deleted: false,
      isCustom: seed ? false : true,
      sortOrder: existing?.sortOrder ?? liveVendor?.sortOrder ?? seed?.sortOrder ?? 50,
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'breakfastVendors', cleanId), record);
      return resolved;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const setBreakfastVendorManualOverride = async (
    vendorId: string,
    mode: ManualOverrideMode
  ): Promise<void> => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(vendorId, 64);
    const liveVendor = breakfastVendorsByIdMap.get(cleanId);
    const existing = breakfastVendorDocs[cleanId];
    const openTime = existing?.openTime || liveVendor?.openTime || storeSettings.breakfastOpenTime;
    const closeTime = existing?.closeTime || liveVendor?.closeTime || storeSettings.breakfastCloseTime;
    await saveBreakfastVendorSchedule({
      vendorId: cleanId,
      openTime,
      closeTime,
      scheduleEnabled: existing?.scheduleEnabled ?? liveVendor?.scheduleEnabled ?? true,
      weeklySchedule: existing?.weeklySchedule ?? liveVendor?.weeklySchedule,
      manualOverride: mode,
    });
  };

  const deleteBreakfastVendor = async (vendorId: string): Promise<void> => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(vendorId, 64);
    const docPath = `breakfastVendors/${cleanId}`;
    const seed = INITIAL_BREAKFAST_VENDORS.find((x) => x.vendorId === cleanId);
    const existing = breakfastVendorDocs[cleanId];
    try {
      if (seed) {
        await setDoc(doc(db, 'breakfastVendors', cleanId), {
          vendorId: cleanId,
          name: existing?.name || seed.name,
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          sortOrder: existing?.sortOrder ?? seed.sortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'breakfastVendors', cleanId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const upsertStreetFoodVendor = async (
    payload: UpsertStreetFoodVendorPayload
  ): Promise<string> => {
    requireSuperAdmin();
    const rawName = payload.name.trim().slice(0, 100);
    if (!rawName) {
      throw new Error('Vendor name is required.');
    }
    const cleanId = sanitizeFirestoreId(
      payload.vendorId ? payload.vendorId : slugifyVendorId(rawName),
      64
    );
    const docPath = `streetFoodVendors/${cleanId}`;
    const existing = streetFoodVendorDocs[cleanId];
    const seed = INITIAL_STREET_FOOD_VENDORS.find((x) => x.vendorId === cleanId);
    const liveVendor = streetFoodVendorsByIdMap.get(cleanId);

    const rawOpenTime = normalizeHHMM(
      existing?.openTime || liveVendor?.openTime || seed?.openTime,
      DEFAULT_VENDOR_OPEN_TIME
    );
    const rawCloseTime = normalizeHHMM(
      existing?.closeTime || liveVendor?.closeTime || seed?.closeTime,
      DEFAULT_VENDOR_CLOSE_TIME
    );
    const rawOpenMinutes = parseTimeToMinutes(rawOpenTime, 600);
    const rawCloseMinutes = parseTimeToMinutes(rawCloseTime, 1320);
    const openTime = rawOpenMinutes === rawCloseMinutes ? DEFAULT_VENDOR_OPEN_TIME : rawOpenTime;
    const closeTime = rawOpenMinutes === rawCloseMinutes ? DEFAULT_VENDOR_CLOSE_TIME : rawCloseTime;
    const openMinutes = rawOpenMinutes === rawCloseMinutes ? 600 : rawOpenMinutes;
    const closeMinutes = rawOpenMinutes === rawCloseMinutes ? 1320 : rawCloseMinutes;
    const scheduleEnabled = existing?.scheduleEnabled ?? liveVendor?.scheduleEnabled ?? seed?.scheduleEnabled ?? true;
    const rawWeekly = sanitizeWeeklyVendorSchedule(
      existing?.weeklySchedule ?? liveVendor?.weeklySchedule ?? seed?.weeklySchedule,
      openTime,
      closeTime
    );
    const weeklySchedule = rawWeekly
      ? (Object.fromEntries(
          Object.entries(rawWeekly).map(([day, entry]) => [
            day,
            entry && entry.enabled && entry.openTime === entry.closeTime
              ? { enabled: true, openTime, closeTime }
              : entry,
          ])
        ) as WeeklyVendorSchedule)
      : undefined;
    const nextManualOverride: ManualOverrideMode = payload.available
      ? existing?.manualOverride === 'closed'
        ? 'auto'
        : existing?.manualOverride || 'auto'
      : 'closed';

    const resolvedSchedule = resolveVendorScheduleStatus({
      openTime,
      closeTime,
      scheduleEnabled,
      manualOverride: nextManualOverride,
      weeklySchedule,
      nowMs: Date.now(),
    });

    const record: Record<string, unknown> = {
      vendorId: cleanId,
      name: rawName,
      nameHi: (payload.nameHi ?? existing?.nameHi ?? seed?.nameHi ?? '').trim().slice(0, 100),
      description: (payload.description ?? existing?.description ?? seed?.description ?? '')
        .trim()
        .slice(0, 300),
      address: (payload.address ?? existing?.address ?? seed?.address ?? '').trim().slice(0, 200),
      available: resolvedSchedule.isOpen,
      openTime,
      closeTime,
      openMinutes,
      closeMinutes,
      timezone: IST_TIMEZONE,
      scheduleEnabled,
      manualOverride: nextManualOverride,
      ...(weeklySchedule ? { weeklySchedule } : {}),
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: seed ? false : true,
      sortOrder: Math.max(
        0,
        Math.min(
          1000,
          Math.round(
            Number.isFinite(Number(payload.sortOrder ?? existing?.sortOrder ?? seed?.sortOrder ?? liveVendor?.sortOrder))
              ? Number(payload.sortOrder ?? existing?.sortOrder ?? seed?.sortOrder ?? liveVendor?.sortOrder)
              : 50
          )
        )
      ),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitLogoUrl) {
      record.logoUrl = (payload.logoUrl || '').trim().slice(0, 1000);
    } else if (existing?.logoUrl !== undefined) {
      record.logoUrl = existing.logoUrl.trim().slice(0, 1000);
    } else if (seed?.logoUrl) {
      record.logoUrl = seed.logoUrl.trim().slice(0, 1000);
    }

    try {
      await setDoc(doc(db, 'streetFoodVendors', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const saveStreetFoodVendorSchedule = async (
    payload: SaveStreetFoodVendorSchedulePayload
  ): Promise<RestaurantScheduleResolution> => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(payload.vendorId, 64);
    const liveVendor = streetFoodVendorsByIdMap.get(cleanId);
    const existing = streetFoodVendorDocs[cleanId];
    const seed = INITIAL_STREET_FOOD_VENDORS.find((x) => x.vendorId === cleanId);
    const docPath = `streetFoodVendors/${cleanId}`;

    const rawCleanWeekly = payload.weeklySchedule
      ? sanitizeWeeklyVendorSchedule(payload.weeklySchedule, payload.openTime, payload.closeTime)
      : sanitizeWeeklyVendorSchedule(existing?.weeklySchedule, payload.openTime, payload.closeTime);
    const cleanWeekly =
      payload.weeklySchedule || !rawCleanWeekly
        ? rawCleanWeekly
        : (Object.fromEntries(
            Object.entries(rawCleanWeekly).map(([day, entry]) => [
              day,
              entry && entry.enabled && entry.openTime === entry.closeTime
                ? {
                    enabled: true,
                    openTime: normalizeHHMM(payload.openTime, DEFAULT_VENDOR_OPEN_TIME),
                    closeTime: normalizeHHMM(payload.closeTime, DEFAULT_VENDOR_CLOSE_TIME),
                  }
                : entry,
            ])
          ) as WeeklyVendorSchedule);

    const validation = validateVendorSchedule(
      payload.openTime,
      payload.closeTime,
      cleanWeekly
    );
    if (!validation.valid) {
      throw new Error(validation.errorEn || 'Invalid vendor schedule.');
    }

    const nextOverride = payload.manualOverride
      ? normalizeManualOverride(payload.manualOverride)
      : normalizeManualOverride(existing?.manualOverride ?? liveVendor?.manualOverride ?? 'auto');

    const resolved = resolveVendorScheduleStatus({
      openTime: validation.openTime,
      closeTime: validation.closeTime,
      scheduleEnabled: payload.scheduleEnabled,
      manualOverride: nextOverride,
      weeklySchedule: cleanWeekly,
      nowMs: Date.now(),
    });

    const buildCanonicalVendorRecord = (overrides: {
      available: boolean;
      openTime: string;
      closeTime: string;
      openMinutes: number;
      closeMinutes: number;
      scheduleEnabled: boolean;
      manualOverride: ManualOverrideMode;
      weeklySchedule?: WeeklyVendorSchedule;
      includeScheduleUpdatedAt?: boolean;
    }): Record<string, unknown> => {
      const cleanName = (existing?.name || liveVendor?.name || seed?.name || cleanId)
        .trim()
        .slice(0, 100);
      const cleanLogoUrl = (existing?.logoUrl ?? liveVendor?.logoUrl ?? seed?.logoUrl ?? '')
        .trim()
        .slice(0, 1000);
      const rawSortOrder = Number(existing?.sortOrder ?? liveVendor?.sortOrder ?? seed?.sortOrder ?? 50);
      const cleanSortOrder = Number.isFinite(rawSortOrder)
        ? Math.max(0, Math.min(1000, Math.round(rawSortOrder)))
        : 50;

      const record: Record<string, unknown> = {
        vendorId: cleanId,
        name: cleanName || cleanId.slice(0, 100),
        nameHi: (existing?.nameHi ?? liveVendor?.nameHi ?? seed?.nameHi ?? '').trim().slice(0, 100),
        description: (existing?.description ?? liveVendor?.description ?? seed?.description ?? '')
          .trim()
          .slice(0, 300),
        address: (existing?.address ?? liveVendor?.address ?? seed?.address ?? '')
          .trim()
          .slice(0, 200),
        ...(cleanLogoUrl ? { logoUrl: cleanLogoUrl } : {}),
        available: overrides.available,
        openTime: overrides.openTime,
        closeTime: overrides.closeTime,
        openMinutes: overrides.openMinutes,
        closeMinutes: overrides.closeMinutes,
        timezone: IST_TIMEZONE,
        scheduleEnabled: Boolean(overrides.scheduleEnabled),
        manualOverride: overrides.manualOverride,
        ...(overrides.weeklySchedule ? { weeklySchedule: overrides.weeklySchedule } : {}),
        ...(overrides.includeScheduleUpdatedAt ? { scheduleUpdatedAt: serverTimestamp() } : {}),
        enabled: Boolean(existing?.enabled ?? liveVendor?.enabled ?? seed?.enabled ?? true),
        deleted: Boolean(existing?.deleted ?? false),
        isCustom: Boolean(existing?.isCustom ?? (seed ? false : true)),
        sortOrder: cleanSortOrder,
        updatedByUid: user!.uid,
        updatedAt: serverTimestamp(),
      };
      return record;
    };

    try {
      await setDoc(
        doc(db, 'streetFoodVendors', cleanId),
        buildCanonicalVendorRecord({
          available: resolved.isOpen,
          openTime: validation.openTime,
          closeTime: validation.closeTime,
          openMinutes: validation.openMinutes,
          closeMinutes: validation.closeMinutes,
          scheduleEnabled: Boolean(payload.scheduleEnabled),
          manualOverride: nextOverride,
          weeklySchedule: cleanWeekly,
          includeScheduleUpdatedAt: true,
        })
      );
      return resolved;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const setStreetFoodVendorManualOverride = async (
    vendorId: string,
    mode: ManualOverrideMode
  ) => {
    requireAdmin();
    const cleanId = sanitizeFirestoreId(vendorId, 64);
    const cleanMode = normalizeManualOverride(mode);
    const existing = streetFoodVendorDocs[cleanId];
    const seed = INITIAL_STREET_FOOD_VENDORS.find((x) => x.vendorId === cleanId);
    const liveVendor = streetFoodVendorsByIdMap.get(cleanId);
    const docPath = `streetFoodVendors/${cleanId}`;

    const openTime = normalizeHHMM(
      existing?.openTime || liveVendor?.openTime || seed?.openTime,
      DEFAULT_VENDOR_OPEN_TIME
    );
    const closeTime = normalizeHHMM(
      existing?.closeTime || liveVendor?.closeTime || seed?.closeTime,
      DEFAULT_VENDOR_CLOSE_TIME
    );
    const openMinutes = parseTimeToMinutes(openTime, 600);
    const closeMinutes = parseTimeToMinutes(closeTime, 1320);
    const safeOpenMinutes = openMinutes === closeMinutes ? 600 : openMinutes;
    const safeCloseMinutes = openMinutes === closeMinutes ? 1320 : closeMinutes;
    const safeOpenTime = openMinutes === closeMinutes ? DEFAULT_VENDOR_OPEN_TIME : openTime;
    const safeCloseTime = openMinutes === closeMinutes ? DEFAULT_VENDOR_CLOSE_TIME : closeTime;
    const rawWeekly = sanitizeWeeklyVendorSchedule(
      existing?.weeklySchedule ?? liveVendor?.weeklySchedule,
      safeOpenTime,
      safeCloseTime
    );
    const cleanWeekly = rawWeekly
      ? (Object.fromEntries(
          Object.entries(rawWeekly).map(([day, entry]) => [
            day,
            entry && entry.enabled && entry.openTime === entry.closeTime
              ? { enabled: true, openTime: safeOpenTime, closeTime: safeCloseTime }
              : entry,
          ])
        ) as WeeklyVendorSchedule)
      : undefined;

    const resolved = resolveVendorScheduleStatus({
      openTime: safeOpenTime,
      closeTime: safeCloseTime,
      scheduleEnabled: existing?.scheduleEnabled ?? liveVendor?.scheduleEnabled ?? true,
      manualOverride: cleanMode,
      weeklySchedule: cleanWeekly,
      nowMs: Date.now(),
    });

    try {
      if (isSuperAdmin) {
        const cleanName = (existing?.name || liveVendor?.name || seed?.name || cleanId)
          .trim()
          .slice(0, 100);
        const cleanLogoUrl = (existing?.logoUrl ?? liveVendor?.logoUrl ?? seed?.logoUrl ?? '')
          .trim()
          .slice(0, 1000);
        const rawSortOrder = Number(existing?.sortOrder ?? liveVendor?.sortOrder ?? seed?.sortOrder ?? 50);
        const cleanSortOrder = Number.isFinite(rawSortOrder)
          ? Math.max(0, Math.min(1000, Math.round(rawSortOrder)))
          : 50;

        await setDoc(doc(db, 'streetFoodVendors', cleanId), {
          vendorId: cleanId,
          name: cleanName || cleanId.slice(0, 100),
          nameHi: (existing?.nameHi ?? liveVendor?.nameHi ?? seed?.nameHi ?? '').trim().slice(0, 100),
          description: (existing?.description ?? liveVendor?.description ?? seed?.description ?? '')
            .trim()
            .slice(0, 300),
          address: (existing?.address ?? liveVendor?.address ?? seed?.address ?? '')
            .trim()
            .slice(0, 200),
          ...(cleanLogoUrl ? { logoUrl: cleanLogoUrl } : {}),
          available: resolved.isOpen,
          openTime: safeOpenTime,
          closeTime: safeCloseTime,
          openMinutes: safeOpenMinutes,
          closeMinutes: safeCloseMinutes,
          timezone: IST_TIMEZONE,
          scheduleEnabled: Boolean(existing?.scheduleEnabled ?? liveVendor?.scheduleEnabled ?? true),
          manualOverride: cleanMode,
          ...(cleanWeekly ? { weeklySchedule: cleanWeekly } : {}),
          enabled: Boolean(existing?.enabled ?? liveVendor?.enabled ?? seed?.enabled ?? true),
          deleted: Boolean(existing?.deleted ?? false),
          isCustom: Boolean(existing?.isCustom ?? (seed ? false : true)),
          sortOrder: cleanSortOrder,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else if (existing) {
        await updateDoc(doc(db, 'streetFoodVendors', cleanId), {
          manualOverride: cleanMode,
          available: resolved.isOpen,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        throw new Error('Vendor schedule document not initialized yet.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteStreetFoodVendor = async (vendorId: string) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(vendorId, 64);
    const docPath = `streetFoodVendors/${cleanId}`;
    const seed = INITIAL_STREET_FOOD_VENDORS.find((x) => x.vendorId === cleanId);
    const existing = streetFoodVendorDocs[cleanId];
    try {
      if (seed && !existing?.isCustom) {
        const rawSort = Number(existing?.sortOrder ?? seed.sortOrder);
        await setDoc(doc(db, 'streetFoodVendors', cleanId), {
          vendorId: cleanId,
          name: (existing?.name || seed.name).trim().slice(0, 100),
          nameHi: (existing?.nameHi || seed.nameHi || '').trim().slice(0, 100),
          description: (existing?.description || seed.description || '').trim().slice(0, 300),
          address: (existing?.address || seed.address || '').trim().slice(0, 200),
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          sortOrder: Number.isFinite(rawSort) ? Math.max(0, Math.min(1000, Math.round(rawSort))) : 50,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'streetFoodVendors', cleanId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const importStreetFoodMenuBatch = async (
    payload: ImportStreetFoodMenuBatchPayload
  ): Promise<StreetFoodBatchImportResult> => {
    requireSuperAdmin();
    const cleanVendorName = payload.vendorName.trim().slice(0, 100);
    if (!cleanVendorName) {
      throw new Error('Vendor name is required before importing menu items.');
    }
    const cleanVendorId = sanitizeFirestoreId(
      payload.vendorId ? payload.vendorId : slugifyVendorId(cleanVendorName),
      64
    );
    const existingVendorDoc = streetFoodVendorDocs[cleanVendorId];
    const seedVendor = INITIAL_STREET_FOOD_VENDORS.find((v) => v.vendorId === cleanVendorId);
    const resolvedVendorNameHi = (
      payload.vendorNameHi ??
      existingVendorDoc?.nameHi ??
      seedVendor?.nameHi ??
      ''
    )
      .trim()
      .slice(0, 100);
    const resolvedVendorDesc = (
      payload.vendorDescription ??
      existingVendorDoc?.description ??
      seedVendor?.description ??
      ''
    )
      .trim()
      .slice(0, 300);
    const resolvedVendorAddr = (
      payload.vendorAddress ??
      existingVendorDoc?.address ??
      seedVendor?.address ??
      ''
    )
      .trim()
      .slice(0, 200);

    // Track existing items belonging ONLY to this Street Food vendor (to prevent duplicates and preserve images)
    const existingVendorItems = allStreetFoodItems.filter(
      (item) => (item.vendorId || '') === cleanVendorId
    );
    const existingNamesMap = new Map<string, StreetFoodCatalogItem>();
    const usedIds = new Set<string>(allStreetFoodItems.map((x) => String(x.id)));
    for (const item of existingVendorItems) {
      existingNamesMap.set(normalizeMenuProductName(item.n), item);
    }

    const vendorMaxOrder = existingVendorItems.reduce(
      (max, item) => Math.max(max, item.sortOrder || 0),
      0
    );

    const skippedDuplicateNames: string[] = [];
    let preservedImageCount = 0;
    let matchedExistingImageCount = 0;

    interface PreparedWrite {
      productId: string;
      data: Record<string, unknown>;
    }
    const writes: PreparedWrite[] = [];
    let nextOrder = vendorMaxOrder + 1;

    for (const rawItem of payload.items) {
      const itemName = rawItem.name.trim().slice(0, 120);
      const itemCategory = rawItem.category.trim().slice(0, 80);
      const itemPrice = Math.round(Number(rawItem.price) * 100) / 100;
      if (!itemName || !itemCategory || !Number.isFinite(itemPrice) || itemPrice < 0 || itemPrice > 100000) {
        continue;
      }

      // Never re-introduce parcel/packaging charges for Pizza Corner
      if (
        isRemovedPizzaCornerParcelCharge({
          vendorId: cleanVendorId,
          vendorName: cleanVendorName,
          category: itemCategory,
          name: itemName,
        })
      ) {
        continue;
      }

      const normName = normalizeMenuProductName(itemName);
      if (existingNamesMap.has(normName)) {
        skippedDuplicateNames.push(itemName);
        continue;
      }

      // Generate deterministic yet non-colliding ID for this vendor item
      const itemSlug = slugifyVendorId(itemName).slice(0, 32);
      const prefix = `sf_${cleanVendorId.slice(0, 20)}_${itemSlug}`.slice(0, 56);
      let candidateId = sanitizeFirestoreId(prefix, 64);
      let suffix = 2;
      while (usedIds.has(candidateId) || streetFoodDocs[candidateId]) {
        candidateId = sanitizeFirestoreId(`${prefix.slice(0, 58)}_${suffix}`, 64);
        suffix += 1;
      }
      usedIds.add(candidateId);

      // Preserve row-provided image first; otherwise reuse matching dish photo from existing Nagri Mart restaurants (read-only)
      let resolvedImageUrl = (rawItem.imageUrl || '').trim().slice(0, 1000);
      if (resolvedImageUrl) {
        preservedImageCount += 1;
      } else {
        const matched = findMatchingRestaurantDishImage(
          itemName,
          itemCategory,
          liveRestaurantImageCandidates
        );
        if (matched) {
          resolvedImageUrl = matched.imageUrl;
          matchedExistingImageCount += 1;
        }
      }

      const cleanDiscount =
        rawItem.discountPrice !== undefined &&
        Number.isFinite(rawItem.discountPrice) &&
        rawItem.discountPrice > 0 &&
        rawItem.discountPrice < itemPrice
          ? Math.round(Number(rawItem.discountPrice) * 100) / 100
          : 0;

      const record: Record<string, unknown> = {
        productId: candidateId,
        name: itemName,
        nameHi: (rawItem.nameHi || '').trim().slice(0, 120),
        description: (rawItem.description || '').trim().slice(0, 300),
        category: itemCategory,
        unit: (rawItem.unit || '').trim().slice(0, 40),
        price: itemPrice,
        discountPrice: cleanDiscount,
        stockNote: '',
        vendorId: cleanVendorId,
        vendorName: cleanVendorName,
        vendorNameHi: resolvedVendorNameHi,
        available: rawItem.available !== undefined ? Boolean(rawItem.available) : true,
        enabled: true,
        deleted: false,
        isCustom: true,
        sortOrder: Math.min(1000, nextOrder),
        updatedByUid: user!.uid,
        updatedAt: serverTimestamp(),
      };

      if (rawItem.stockQty !== undefined && Number.isFinite(rawItem.stockQty)) {
        record.stockQty = Math.max(0, Math.min(100000, Math.round(rawItem.stockQty)));
      }
      if (resolvedImageUrl) {
        record.imageUrl = resolvedImageUrl;
      }

      writes.push({ productId: candidateId, data: record });
      // Prevent duplicates within the incoming payload as well
      existingNamesMap.set(normName, {
        id: candidateId,
        rawCategory: itemCategory,
        c: itemCategory,
        n: itemName,
        h: null,
        f: cleanDiscount > 0 ? cleanDiscount : itemPrice,
        regularPrice: itemPrice,
        available: true,
        enabled: true,
        deleted: false,
        isCustom: true,
        originalPrice: itemPrice,
        hasOverride: true,
        sortOrder: nextOrder,
      });
      nextOrder += 1;
    }

    const impRawOpen = normalizeHHMM(
      existingVendorDoc?.openTime || seedVendor?.openTime,
      DEFAULT_VENDOR_OPEN_TIME
    );
    const impRawClose = normalizeHHMM(
      existingVendorDoc?.closeTime || seedVendor?.closeTime,
      DEFAULT_VENDOR_CLOSE_TIME
    );
    const impOpenMin = parseTimeToMinutes(impRawOpen, 600);
    const impCloseMin = parseTimeToMinutes(impRawClose, 1320);
    const impSafeOpen = impOpenMin === impCloseMin ? DEFAULT_VENDOR_OPEN_TIME : impRawOpen;
    const impSafeClose = impOpenMin === impCloseMin ? DEFAULT_VENDOR_CLOSE_TIME : impRawClose;
    const impSafeOpenMin = impOpenMin === impCloseMin ? 600 : impOpenMin;
    const impSafeCloseMin = impOpenMin === impCloseMin ? 1320 : impCloseMin;
    const impRawWeekly = sanitizeWeeklyVendorSchedule(
      existingVendorDoc?.weeklySchedule ?? seedVendor?.weeklySchedule,
      impSafeOpen,
      impSafeClose
    );
    const impWeekly = impRawWeekly
      ? (Object.fromEntries(
          Object.entries(impRawWeekly).map(([day, entry]) => [
            day,
            entry && entry.enabled && entry.openTime === entry.closeTime
              ? { enabled: true, openTime: impSafeOpen, closeTime: impSafeClose }
              : entry,
          ])
        ) as WeeklyVendorSchedule)
      : undefined;
    const impSort = Number(existingVendorDoc?.sortOrder ?? seedVendor?.sortOrder ?? 50);

    const vendorRecord: Record<string, unknown> = {
      vendorId: cleanVendorId,
      name: cleanVendorName,
      nameHi: resolvedVendorNameHi,
      description: resolvedVendorDesc,
      address: resolvedVendorAddr,
      available: existingVendorDoc?.available ?? seedVendor?.available ?? true,
      openTime: impSafeOpen,
      closeTime: impSafeClose,
      openMinutes: impSafeOpenMin,
      closeMinutes: impSafeCloseMin,
      timezone: IST_TIMEZONE,
      scheduleEnabled: existingVendorDoc?.scheduleEnabled ?? seedVendor?.scheduleEnabled ?? true,
      manualOverride: normalizeManualOverride(existingVendorDoc?.manualOverride ?? seedVendor?.manualOverride ?? 'auto'),
      ...(impWeekly ? { weeklySchedule: impWeekly } : {}),
      enabled: existingVendorDoc?.enabled ?? seedVendor?.enabled ?? true,
      deleted: false,
      isCustom: seedVendor ? false : true,
      sortOrder: Number.isFinite(impSort) ? Math.max(0, Math.min(1000, Math.round(impSort))) : 50,
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };
    if (existingVendorDoc?.logoUrl || seedVendor?.logoUrl) {
      vendorRecord.logoUrl = (existingVendorDoc?.logoUrl || seedVendor?.logoUrl || '').trim().slice(0, 1000);
    }

    const docPath = `streetFoodVendors/${cleanVendorId}`;
    try {
      const CHUNK_SIZE = 350;
      let vendorWritten = false;
      for (let i = 0; i < Math.max(1, writes.length); i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        if (!vendorWritten) {
          batch.set(doc(db, 'streetFoodVendors', cleanVendorId), vendorRecord);
          vendorWritten = true;
        }
        const chunk = writes.slice(i, i + CHUNK_SIZE);
        for (const itemWrite of chunk) {
          batch.set(doc(db, 'streetFoodProducts', itemWrite.productId), itemWrite.data);
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }

    return {
      vendorId: cleanVendorId,
      vendorName: cleanVendorName,
      importedCount: writes.length,
      skippedDuplicateCount: skippedDuplicateNames.length,
      skippedDuplicateNames,
      preservedImageCount,
      matchedExistingImageCount,
    };
  };

  // Restaurant CRUD
  const upsertRestaurant = async (payload: UpsertRestaurantPayload): Promise<string> => {
    if (!user) throw new Error('Unauthorized: Sign-in required.');
    const isNew = !payload.restaurantId;
    if (isNew && !isSuperAdmin) {
      throw new Error('Unauthorized: Only Super Admin can create new restaurants.');
    }
    const cleanId = payload.restaurantId
      ? sanitizeFirestoreId(payload.restaurantId, 64)
      : `rest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (!isSuperAdmin) {
      requireRestaurantManageAccess(cleanId);
    }

    const existingOv = restaurantDocs[cleanId];
    const existingLive = allRestaurants.find((r) => r.id === cleanId);
    const docPath = `restaurants/${cleanId}`;
    const preservedOpenTime = existingOv?.openTime || existingLive?.openTime || DEFAULT_RESTAURANT_OPEN_TIME;
    const preservedCloseTime = existingOv?.closeTime || existingLive?.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME;
    const preservedOpenMin =
      existingOv?.openMinutes ?? existingLive?.openMinutes ?? parseTimeToMinutes(preservedOpenTime, DEFAULT_RESTAURANT_OPEN_MINUTES);
    const preservedCloseMin =
      existingOv?.closeMinutes ?? existingLive?.closeMinutes ?? parseTimeToMinutes(preservedCloseTime, DEFAULT_RESTAURANT_CLOSE_MINUTES);
    const autoCheck = resolveRestaurantScheduleStatus({
      openTime: preservedOpenTime,
      closeTime: preservedCloseTime,
      manualOverride: 'auto',
    });

    if (!isSuperAdmin) {
      const restRef = doc(db, 'restaurants', cleanId);
      const currentUid = auth.currentUser?.uid || user.uid;
      try {
        const liveSnap = await getDoc(restRef);
        if (!liveSnap.exists()) {
          throw new Error(
            'Only Super Admin can initialize or configure restaurant timing records.'
          );
        }
        const liveData = liveSnap.data();
        const ownerPatch: Record<string, unknown> = {
          name:
            payload.name.trim().slice(0, 100) ||
            existingOv?.name ||
            existingLive?.name ||
            'Restaurant',
          nameHi: (payload.nameHi || '').trim().slice(0, 100),
          description: (payload.description || '').trim().slice(0, 300),
          phone: (payload.phone || '').trim().slice(0, 25),
          address: (payload.address || '').trim().slice(0, 200),
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        };
        if (
          (!liveData?.ownerUserId || String(liveData.ownerUserId).trim() === '') &&
          currentUid
        ) {
          ownerPatch.ownerUserId = currentUid;
        }
        if (payload.hasExplicitLogoUrl) {
          ownerPatch.logoUrl = (payload.logoUrl || '').trim().slice(0, 1000);
        }
        if (payload.hasExplicitCoverUrl) {
          ownerPatch.coverImageUrl = (payload.coverImageUrl || '').trim().slice(0, 1000);
        }
        await updateDoc(restRef, ownerPatch);
        return cleanId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    }

    const desiredOpen = Boolean(payload.isOpen);
    const nextOverride: ManualOverrideMode =
      existingOv?.manualOverride === undefined && desiredOpen === existingLive?.isOpen
        ? 'auto'
        : desiredOpen === autoCheck.withinOperatingHours
        ? 'auto'
        : desiredOpen
        ? 'open'
        : 'closed';

    const record: Record<string, unknown> = {
      restaurantId: cleanId,
      name: payload.name.trim().slice(0, 100) || 'Restaurant',
      nameHi: (payload.nameHi || '').trim().slice(0, 100),
      description: (payload.description || '').trim().slice(0, 300),
      phone: (payload.phone || '').trim().slice(0, 25),
      address: (payload.address || '').trim().slice(0, 200),
      isOpen: desiredOpen,
      openTime: preservedOpenTime,
      closeTime: preservedCloseTime,
      openMinutes: preservedOpenMin,
      closeMinutes: preservedCloseMin,
      timezone: IST_TIMEZONE,
      scheduleEnabled: existingOv?.scheduleEnabled ?? true,
      manualOverride: isNew ? (desiredOpen ? 'auto' : 'closed') : nextOverride,
      enabled: Boolean(payload.enabled),
      deleted: false,
      isCustom: Boolean(payload.isCustom ?? isNew ?? existingOv?.isCustom),
      sortOrder: Math.max(0, Math.min(1000, Math.round(payload.sortOrder ?? existingOv?.sortOrder ?? 10))),
      foodType: payload.foodType || existingOv?.foodType || existingLive?.foodType || 'veg',
      ...(existingOv?.ownerEmail ? { ownerEmail: existingOv.ownerEmail } : {}),
      ...(existingOv?.ownerUserId ? { ownerUserId: existingOv.ownerUserId } : {}),
      ...(existingOv?.subscriptionStatus ? { subscriptionStatus: existingOv.subscriptionStatus } : {}),
      ...(existingOv?.subscriptionExpiresAtMs
        ? { subscriptionExpiresAt: Timestamp.fromMillis(existingOv.subscriptionExpiresAtMs) }
        : {}),
      ...(existingOv?.subscriptionPlanTier
        ? { subscriptionPlanTier: existingOv.subscriptionPlanTier }
        : {}),
      ...(existingOv?.subscriptionAllowedSlots !== undefined
        ? { subscriptionAllowedSlots: existingOv.subscriptionAllowedSlots }
        : {}),
      ...(existingOv?.freeTrialUsed !== undefined
        ? { freeTrialUsed: existingOv.freeTrialUsed }
        : {}),
      ...(payload.commissionRate !== undefined
        ? {
            commissionRate: Math.max(
              0,
              Math.min(100, Math.round(Number(payload.commissionRate) * 100) / 100)
            ),
          }
        : existingOv?.commissionRate !== undefined
        ? { commissionRate: existingOv.commissionRate }
        : {}),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitLogoUrl) {
      record.logoUrl = (payload.logoUrl || '').trim().slice(0, 1000);
    } else if (existingOv?.logoUrl !== undefined) {
      record.logoUrl = existingOv.logoUrl;
    }

    if (payload.hasExplicitCoverUrl) {
      record.coverImageUrl = (payload.coverImageUrl || '').trim().slice(0, 1000);
    } else if (existingOv?.coverImageUrl !== undefined) {
      record.coverImageUrl = existingOv.coverImageUrl;
    }

    try {
      await setDoc(doc(db, 'restaurants', cleanId), record);
      return cleanId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const setRestaurantManualOverride = async (
    restaurantId: string,
    mode: ManualOverrideMode
  ) => {
    requireSuperAdmin();
    const currentUid = auth.currentUser?.uid || user?.uid;
    if (!currentUid) {
      throw new Error('Unauthorized: Please sign in with your verified Super Admin account.');
    }
    const cleanId = sanitizeFirestoreId(restaurantId, 64);
    const cleanMode = normalizeManualOverride(mode);
    const existing = allRestaurants.find((r) => r.id === cleanId);
    if (!existing) throw new Error('Restaurant not found.');
    const existingOv = restaurantDocs[cleanId];
    const openTime = existingOv?.openTime || existing.openTime || DEFAULT_RESTAURANT_OPEN_TIME;
    const closeTime = existingOv?.closeTime || existing.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME;
    const openMinutes =
      existingOv?.openMinutes ?? existing.openMinutes ?? DEFAULT_RESTAURANT_OPEN_MINUTES;
    const closeMinutes =
      existingOv?.closeMinutes ?? existing.closeMinutes ?? DEFAULT_RESTAURANT_CLOSE_MINUTES;

    const now = Date.now();
    const resolved = resolveRestaurantScheduleStatus({
      openTime,
      closeTime,
      manualOverride: cleanMode,
      nowMs: now,
    });
    setIstMinuteKey(Math.floor((now + 19_800_000) / 60_000));

    const docPath = `restaurants/${cleanId}`;
    const restRef = doc(db, 'restaurants', cleanId);
    try {
      const liveSnap = await getDoc(restRef);
      if (liveSnap.exists() || existingOv) {
        await updateDoc(restRef, {
          isOpen: resolved.isOpen,
          manualOverride: cleanMode,
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(restRef, {
          restaurantId: cleanId,
          name: existing.name.slice(0, 100),
          nameHi: (existing.nameHi || '').slice(0, 100),
          isOpen: resolved.isOpen,
          openTime,
          closeTime,
          openMinutes,
          closeMinutes,
          timezone: IST_TIMEZONE,
          scheduleEnabled: true,
          manualOverride: cleanMode,
          enabled: existing.enabled,
          deleted: false,
          isCustom: existing.isCustom,
          sortOrder: existing.sortOrder,
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        });
      }

      const verifiedSnap = await getDocFromServer(restRef);
      if (verifiedSnap.exists()) {
        const vd = verifiedSnap.data();
        setRestaurantDocs((prev) => ({
          ...prev,
          [cleanId]: {
            ...(prev[cleanId] || {
              restaurantId: cleanId,
              name: typeof vd.name === 'string' ? vd.name : existing.name,
              enabled: typeof vd.enabled === 'boolean' ? vd.enabled : existing.enabled,
              isOpen: resolved.isOpen,
            }),
            isOpen: typeof vd.isOpen === 'boolean' ? vd.isOpen : resolved.isOpen,
            manualOverride:
              vd.manualOverride === 'auto' ||
              vd.manualOverride === 'open' ||
              vd.manualOverride === 'closed'
                ? vd.manualOverride
                : cleanMode,
          },
        }));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const toggleRestaurantOpen = async (restaurantId: string, isOpen: boolean) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(restaurantId, 64);
    const existing = allRestaurants.find((r) => r.id === cleanId);
    if (!existing) throw new Error('Restaurant not found.');

    const autoCheck = resolveRestaurantScheduleStatus({
      openTime: existing.openTime,
      closeTime: existing.closeTime,
      manualOverride: 'auto',
      nowMs: Date.now(),
    });
    const nextMode: ManualOverrideMode =
      Boolean(isOpen) === autoCheck.withinOperatingHours
        ? 'auto'
        : isOpen
        ? 'open'
        : 'closed';
    await setRestaurantManualOverride(cleanId, nextMode);
  };

  const updateRestaurantSchedule = async (
    restaurantId: string,
    payload: { openTime: string; closeTime: string }
  ): Promise<RestaurantScheduleResolution> => {
    requireSuperAdmin();
    const currentUid = auth.currentUser?.uid || user?.uid;
    if (!currentUid) {
      throw new Error('Unauthorized: Please sign in with your verified Super Admin account.');
    }
    const cleanId = sanitizeFirestoreId(restaurantId, 64);
    const existing = allRestaurants.find((r) => r.id === cleanId);
    if (!existing) throw new Error('Restaurant not found.');

    const validation = validateRestaurantSchedule(payload.openTime, payload.closeTime);
    if (!validation.valid) {
      throw new Error(validation.errorEn || 'Closing time must be later than opening time.');
    }

    const now = Date.now();
    const docPath = `restaurants/${cleanId}`;
    const restRef = doc(db, 'restaurants', cleanId);
    try {
      const liveSnap = await getDoc(restRef);
      const resolved = resolveRestaurantScheduleStatus({
        openTime: validation.openTime,
        closeTime: validation.closeTime,
        manualOverride: 'auto',
        nowMs: now,
      });
      setIstMinuteKey(Math.floor((now + 19_800_000) / 60_000));

      if (liveSnap.exists()) {
        await updateDoc(restRef, {
          openTime: validation.openTime,
          closeTime: validation.closeTime,
          openMinutes: validation.openMinutes,
          closeMinutes: validation.closeMinutes,
          timezone: IST_TIMEZONE,
          scheduleEnabled: true,
          manualOverride: 'auto',
          isOpen: resolved.isOpen,
          scheduleUpdatedAt: serverTimestamp(),
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(restRef, {
          restaurantId: cleanId,
          name: existing.name.slice(0, 100),
          nameHi: (existing.nameHi || '').slice(0, 100),
          isOpen: resolved.isOpen,
          openTime: validation.openTime,
          closeTime: validation.closeTime,
          openMinutes: validation.openMinutes,
          closeMinutes: validation.closeMinutes,
          timezone: IST_TIMEZONE,
          scheduleEnabled: true,
          manualOverride: 'auto',
          scheduleUpdatedAt: serverTimestamp(),
          enabled: existing.enabled,
          deleted: false,
          isCustom: existing.isCustom,
          sortOrder: existing.sortOrder,
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        });
      }

      const verifiedSnap = await getDocFromServer(restRef);
      if (verifiedSnap.exists()) {
        const vd = verifiedSnap.data();
        const confirmedOpenTime =
          typeof vd.openTime === 'string'
            ? normalizeHHMM(vd.openTime, validation.openTime)
            : validation.openTime;
        const confirmedCloseTime =
          typeof vd.closeTime === 'string'
            ? normalizeHHMM(vd.closeTime, validation.closeTime)
            : validation.closeTime;
        const confirmedResolved = resolveRestaurantScheduleStatus({
          openTime: confirmedOpenTime,
          closeTime: confirmedCloseTime,
          manualOverride: 'auto',
          nowMs: Date.now(),
        });
        setRestaurantDocs((prev) => ({
          ...prev,
          [cleanId]: {
            ...(prev[cleanId] || {
              restaurantId: cleanId,
              name: typeof vd.name === 'string' ? vd.name : existing.name,
              enabled: typeof vd.enabled === 'boolean' ? vd.enabled : existing.enabled,
              isOpen: confirmedResolved.isOpen,
            }),
            openTime: confirmedOpenTime,
            closeTime: confirmedCloseTime,
            openMinutes: confirmedResolved.openMinutes,
            closeMinutes: confirmedResolved.closeMinutes,
            timezone: IST_TIMEZONE,
            scheduleEnabled: true,
            manualOverride: 'auto',
            isOpen: confirmedResolved.isOpen,
          },
        }));
        return confirmedResolved;
      }
      return resolved;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
      throw err;
    }
  };

  const deleteRestaurant = async (restaurantId: string, isCustom: boolean) => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(restaurantId, 64);
    const docPath = `restaurants/${cleanId}`;
    const existing = allRestaurants.find((r) => r.id === cleanId);
    try {
      if (isCustom) {
        await deleteDoc(doc(db, 'restaurants', cleanId));
      } else {
        await setDoc(doc(db, 'restaurants', cleanId), {
          restaurantId: cleanId,
          name: (existing?.name || cleanId).slice(0, 100),
          isOpen: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  // Restaurant Food CRUD
  const upsertRestaurantFood = async (
    payload: UpsertRestaurantFoodPayload
  ): Promise<string> => {
    if (!user) throw new Error('Unauthorized: Sign-in required.');
    const cleanRestId = sanitizeFirestoreId(payload.restaurantId, 64);
    requireRestaurantManageAccess(cleanRestId);

    const cleanItemId = payload.itemId
      ? sanitizeFirestoreId(payload.itemId, 64)
      : `d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanDocId = payload.foodDocId
      ? sanitizeFirestoreId(payload.foodDocId, 80)
      : sanitizeFirestoreId(`${cleanRestId}_${cleanItemId}`, 80);

    const existingOv = foodDocs[cleanDocId];
    if (!isSuperAdmin && (!payload.foodDocId || !payload.itemId || (!existingOv && payload.isCustom))) {
      throw new Error('Unauthorized: Only Super Admin can add new products.');
    }
    if (existingOv && existingOv.restaurantId !== cleanRestId) {
      throw new Error('Unauthorized: Food item belongs to another restaurant.');
    }
    const docPath = `restaurantFoods/${cleanDocId}`;
    const cleanPrice = Math.max(0, Math.min(100000, Math.round(Number(payload.price) * 100) / 100));
    const cleanDiscount =
      payload.discountPrice !== undefined &&
      Number.isFinite(payload.discountPrice) &&
      payload.discountPrice > 0 &&
      payload.discountPrice < cleanPrice
        ? Math.round(Number(payload.discountPrice) * 100) / 100
        : 0;
    const cleanHalf =
      payload.halfPrice !== undefined &&
      Number.isFinite(payload.halfPrice) &&
      payload.halfPrice > 0
        ? Math.round(Number(payload.halfPrice) * 100) / 100
        : 0;
    const cleanQty =
      payload.stockQty !== undefined && Number.isFinite(payload.stockQty)
        ? Math.max(0, Math.min(100000, Math.round(payload.stockQty)))
        : undefined;

    if (!isSuperAdmin && payload.hasExplicitDisplayPrice) {
      throw new Error('Unauthorized: Only Super Admin can manage Display Price.');
    }
    if (!isSuperAdmin && payload.hasExplicitVegClassification) {
      throw new Error('Unauthorized: Only Super Admin can override Veg/Non-Veg status.');
    }

    const restMeta = restaurantDocs[cleanRestId];
    const liveRestMeta = allRestaurants.find((r) => r.id === cleanRestId);
    const restDisplayName =
      restMeta?.name ||
      liveRestMeta?.name ||
      (cleanRestId === 'fv'
        ? 'Foodyvilla'
        : cleanRestId === 'sw'
        ? 'Second Wife'
        : cleanRestId === 'hj'
        ? 'Hotel Jayraj'
        : cleanRestId === 'rb'
        ? 'Raja Biryani'
        : cleanRestId);
    const restFoodType = restMeta?.foodType || liveRestMeta?.foodType || 'veg';
    const baseline = BUILTIN_FOOD_VEG_BASELINE[cleanDocId];
    const cleanName = payload.name.trim().slice(0, 120) || 'Dish';
    const cleanDesc = (payload.description || '').trim().slice(0, 300);
    const cleanCat = payload.category.trim().slice(0, 80) || 'Specials';
    const existingItemLive = getFoodItemState(cleanRestId, cleanItemId);
    const resolvedPhotoForAI = payload.hasExplicitImageUrl
      ? (payload.imageUrl || '').trim().slice(0, 1000)
      : existingOv?.imageUrl || existingItemLive?.imageUrl || '';

    const isSuperAdminLocked = existingOv?.vegClassificationSource === 'super_admin';
    const isNewItem = !existingOv && !payload.foodDocId;
    const textChanged = Boolean(
      existingOv
        ? existingOv.name.trim() !== cleanName ||
            (existingOv.description || '').trim() !== cleanDesc ||
            existingOv.category.trim() !== cleanCat
        : existingItemLive
        ? existingItemLive.n.trim() !== cleanName ||
          (existingItemLive.description || '').trim() !== cleanDesc
        : true
    );

    if (!isSuperAdmin) {
      try {
        if (existingOv) {
          let aiPatch: Record<string, string> = {};
          if (!isSuperAdminLocked && (textChanged || !existingOv.vegClassification)) {
            const aiRes = await classifyFoodWithAI({
              foodDocId: cleanDocId,
              name: cleanName,
              nameHi: payload.nameHi,
              description: cleanDesc,
              category: existingOv.category,
              restaurantId: cleanRestId,
              restaurantName: restDisplayName,
              restaurantFoodType: restFoodType,
              unit: existingOv.unit,
              priceNote: existingOv.priceNote,
              imageUrl: existingOv.imageUrl || existingItemLive?.imageUrl,
            });
            aiPatch = {
              vegClassification: aiRes.classification,
              vegClassificationSource: 'ai',
              vegClassificationReason: aiRes.reason.slice(0, 240),
            };
          }

          await updateDoc(doc(db, 'restaurantFoods', cleanDocId), {
            name: payload.name.trim().slice(0, 120) || existingOv.name,
            nameHi: (payload.nameHi || '').trim().slice(0, 120),
            description: cleanDesc,
            price: cleanPrice,
            halfPrice: cleanHalf,
            discountPrice: cleanDiscount,
            available: Boolean(payload.available),
            ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
            ...aiPatch,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          return cleanDocId;
        }

        // First-time edit on a built-in seed menu dish (never creates custom products or images)
        const seedItem = getFoodItemState(cleanRestId, cleanItemId);
        if (!seedItem || seedItem.isCustom || !['fv', 'sw', 'hj', 'rb'].includes(cleanRestId)) {
          throw new Error('Unauthorized: Only Super Admin can add new products.');
        }

        let vegClass: FoodDietaryClassification = baseline?.classification || 'pending_review';
        let vegReason = baseline?.reason || '';
        if (textChanged || !baseline) {
          const aiRes = await classifyFoodWithAI({
            foodDocId: cleanDocId,
            name: payload.name.trim().slice(0, 120) || seedItem.n.slice(0, 120),
            nameHi: payload.nameHi,
            description: cleanDesc,
            category: seedItem.rawCategory,
            restaurantId: cleanRestId,
            restaurantName: restDisplayName,
            restaurantFoodType: restFoodType,
            unit: seedItem.u,
            priceNote: seedItem.priceNote,
            imageUrl: seedItem.imageUrl,
          });
          vegClass = aiRes.classification;
          vegReason = aiRes.reason;
        }

        await setDoc(doc(db, 'restaurantFoods', cleanDocId), {
          foodDocId: cleanDocId,
          restaurantId: cleanRestId,
          itemId: String(seedItem.id),
          name: payload.name.trim().slice(0, 120) || seedItem.n.slice(0, 120),
          nameHi: (payload.nameHi || '').trim().slice(0, 120),
          description: cleanDesc,
          category: seedItem.rawCategory.slice(0, 80) || 'Specials',
          price: cleanPrice,
          halfPrice: cleanHalf,
          discountPrice: cleanDiscount,
          ...(seedItem.u ? { unit: seedItem.u.slice(0, 40) } : {}),
          available: Boolean(payload.available),
          ...(cleanQty !== undefined ? { stockQty: cleanQty } : {}),
          enabled: true,
          deleted: false,
          needsPriceReview: Boolean(seedItem.needsPriceReview),
          ...(seedItem.priceNote ? { priceNote: seedItem.priceNote.slice(0, 160) } : {}),
          isCustom: false,
          vegClassification: vegClass,
          vegClassificationSource: 'ai',
          ...(vegReason ? { vegClassificationReason: vegReason.slice(0, 240) } : {}),
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        return cleanDocId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    }

    let resolvedVegClass: FoodDietaryClassification | undefined =
      existingOv?.vegClassification || baseline?.classification;
    let resolvedVegSource: FoodClassificationSource | undefined =
      existingOv?.vegClassificationSource || baseline?.source;
    let resolvedVegReason: string | undefined =
      existingOv?.vegClassificationReason ?? baseline?.reason;

    if (payload.hasExplicitVegClassification && payload.vegClassification) {
      resolvedVegClass = payload.vegClassification;
      resolvedVegSource = payload.vegClassificationSource || 'super_admin';
      resolvedVegReason =
        (payload.vegClassificationReason || '').trim().slice(0, 240) ||
        (resolvedVegSource === 'super_admin'
          ? 'Manually set by Nagri Mart Super Admin.'
          : 'Classified by AI.');
    } else if (!isSuperAdminLocked && (isNewItem || textChanged || !resolvedVegClass)) {
      const aiRes = await classifyFoodWithAI({
        foodDocId: cleanDocId,
        name: cleanName,
        nameHi: payload.nameHi,
        description: cleanDesc,
        category: cleanCat,
        restaurantId: cleanRestId,
        restaurantName: restDisplayName,
        restaurantFoodType: restFoodType,
        unit: payload.unit,
        priceNote: payload.priceNote,
        imageUrl: resolvedPhotoForAI,
      });
      resolvedVegClass = aiRes.classification;
      resolvedVegSource = 'ai';
      resolvedVegReason = aiRes.reason.slice(0, 240);
    }

    const record: Record<string, unknown> = {
      foodDocId: cleanDocId,
      restaurantId: cleanRestId,
      itemId: cleanItemId,
      name: cleanName,
      nameHi: (payload.nameHi || '').trim().slice(0, 120),
      description: cleanDesc,
      category: cleanCat,
      price: cleanPrice,
      halfPrice: cleanHalf,
      discountPrice: cleanDiscount,
      unit: (payload.unit || '').trim().slice(0, 40),
      available: Boolean(payload.available),
      enabled: Boolean(payload.enabled),
      deleted: false,
      needsPriceReview: Boolean(payload.needsPriceReview),
      priceNote: (payload.priceNote || '').trim().slice(0, 160),
      isCustom: Boolean(payload.isCustom ?? (!payload.foodDocId || Boolean(existingOv?.isCustom))),
      ...(resolvedVegClass ? { vegClassification: resolvedVegClass } : {}),
      ...(resolvedVegSource ? { vegClassificationSource: resolvedVegSource } : {}),
      ...(resolvedVegReason ? { vegClassificationReason: resolvedVegReason.slice(0, 240) } : {}),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitDisplayPrice) {
      if (payload.displayPrice !== undefined) {
        const cleanDisplay = Math.round(Number(payload.displayPrice) * 100) / 100;
        const activeSellingPrice = cleanDiscount > 0 ? cleanDiscount : cleanPrice;
        if (
          !Number.isFinite(cleanDisplay) ||
          cleanDisplay <= 0 ||
          cleanDisplay > 100000 ||
          cleanPrice <= 0 ||
          cleanDisplay <= cleanPrice ||
          cleanDisplay <= activeSellingPrice
        ) {
          throw new Error(
            'Invalid Display Price: Must be a positive number higher than the Selling Price.'
          );
        }
        record.displayPrice = cleanDisplay;
      }
      // If payload.displayPrice is undefined while hasExplicitDisplayPrice is true, omit field so setDoc removes it
    } else if (existingOv?.displayPrice !== undefined) {
      record.displayPrice = existingOv.displayPrice;
    }

    if (cleanQty !== undefined) {
      record.stockQty = cleanQty;
    }
    if (payload.hasExplicitImageUrl) {
      record.imageUrl = (payload.imageUrl || '').trim().slice(0, 1000);
    } else if (existingOv?.imageUrl !== undefined) {
      record.imageUrl = existingOv.imageUrl;
    }

    try {
      await setDoc(doc(db, 'restaurantFoods', cleanDocId), record);
      return cleanDocId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const toggleFoodStock = async (
    restaurantId: string,
    itemId: number | string,
    available: boolean,
    stockQty?: number
  ) => {
    const cleanRestId = sanitizeFirestoreId(restaurantId, 64);
    if (
      !isSuperAdmin &&
      !(isAdmin && !isRestaurantAdmin) &&
      !(isRestaurantAdmin && adminRestaurantId === cleanRestId)
    ) {
      throw new Error('Unauthorized: Restaurant food stock access required.');
    }
    const item = getFoodItemState(cleanRestId, itemId);
    if (!item) throw new Error('Dish not found.');
    const cleanDocId = item.foodDocId;
    const docPath = `restaurantFoods/${cleanDocId}`;
    const existingOv = foodDocs[cleanDocId];

    try {
      if (existingOv) {
        await updateDoc(doc(db, 'restaurantFoods', cleanDocId), {
          available: Boolean(available),
          ...(stockQty !== undefined && Number.isFinite(stockQty)
            ? { stockQty: Math.max(0, Math.min(100000, Math.round(stockQty))) }
            : {}),
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        if (!isSuperAdmin && !(isRestaurantAdmin && adminRestaurantId === item.restaurantId)) {
          requireSuperAdmin();
        }
        if (!isSuperAdmin && (item.isCustom || !['fv', 'sw', 'hj', 'rb'].includes(item.restaurantId))) {
          throw new Error('Unauthorized: Only Super Admin can initialize custom dish records.');
        }
        await setDoc(doc(db, 'restaurantFoods', cleanDocId), {
          foodDocId: cleanDocId,
          restaurantId: item.restaurantId,
          itemId: String(item.id),
          name: item.n.slice(0, 120),
          nameHi: (item.nh || '').slice(0, 120),
          category: item.rawCategory.slice(0, 80),
          price: item.regularPrice,
          ...(item.h ? { halfPrice: item.h } : {}),
          ...(item.discountPrice ? { discountPrice: item.discountPrice } : {}),
          available: Boolean(available),
          ...(stockQty !== undefined && Number.isFinite(stockQty)
            ? { stockQty: Math.max(0, Math.min(100000, Math.round(stockQty))) }
            : {}),
          enabled: isSuperAdmin ? item.enabled : true,
          deleted: false,
          needsPriceReview: Boolean(item.needsPriceReview),
          priceNote: (item.priceNote || '').slice(0, 160),
          isCustom: isSuperAdmin ? item.isCustom : false,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteRestaurantFood = async (foodDocId: string, isCustom: boolean) => {
    requireSuperAdmin();
    const cleanDocId = sanitizeFirestoreId(foodDocId, 80);
    const rest = allRestaurants.find((r) => r.allMenu.some((m) => m.foodDocId === cleanDocId));
    const item = rest?.allMenu.find((m) => m.foodDocId === cleanDocId);
    const resolvedRestId = foodDocs[cleanDocId]?.restaurantId || item?.restaurantId || cleanDocId.split('_')[0] || '';
    const docPath = `restaurantFoods/${cleanDocId}`;
    try {
      if (isCustom) {
        await deleteDoc(doc(db, 'restaurantFoods', cleanDocId));
      } else {
        await setDoc(doc(db, 'restaurantFoods', cleanDocId), {
          foodDocId: cleanDocId,
          restaurantId: resolvedRestId || 'fv',
          itemId: String(item?.id || cleanDocId.split('_')[1] || '1'),
          name: (item?.n || cleanDocId).slice(0, 120),
          category: (item?.rawCategory || 'General').slice(0, 80),
          price: item?.regularPrice ?? 0,
          available: false,
          enabled: false,
          deleted: true,
          isCustom: false,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const setFoodVegClassification = async (
    item: LiveRestaurantFood,
    classification: FoodDietaryClassification,
    reason?: string
  ) => {
    requireSuperAdmin();
    const cleanDocId = sanitizeFirestoreId(item.foodDocId, 80);
    const docPath = `restaurantFoods/${cleanDocId}`;
    const existingOv = foodDocs[cleanDocId];
    const cleanReason =
      (reason || '').trim().slice(0, 240) ||
      (classification === 'veg'
        ? 'Manually verified as Vegetarian by Super Admin.'
        : classification === 'non_veg'
        ? 'Manually verified as Non-Vegetarian by Super Admin.'
        : 'Marked as Pending Review by Super Admin.');

    try {
      if (existingOv) {
        await updateDoc(doc(db, 'restaurantFoods', cleanDocId), {
          vegClassification: classification,
          vegClassificationSource: 'super_admin',
          vegClassificationReason: cleanReason,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'restaurantFoods', cleanDocId), {
          foodDocId: cleanDocId,
          restaurantId: item.restaurantId,
          itemId: String(item.id),
          name: item.n.slice(0, 120),
          nameHi: (item.nh || '').slice(0, 120),
          ...(item.description ? { description: item.description.slice(0, 300) } : {}),
          category: item.rawCategory.slice(0, 80),
          price: item.regularPrice,
          ...(item.h ? { halfPrice: item.h } : {}),
          ...(item.discountPrice ? { discountPrice: item.discountPrice } : {}),
          ...(item.rawDisplayPrice ? { displayPrice: item.rawDisplayPrice } : {}),
          ...(item.u ? { unit: item.u.slice(0, 40) } : {}),
          available: item.available,
          ...(item.stockQty !== undefined ? { stockQty: item.stockQty } : {}),
          enabled: item.enabled,
          deleted: false,
          needsPriceReview: Boolean(item.needsPriceReview),
          ...(item.priceNote ? { priceNote: item.priceNote.slice(0, 160) } : {}),
          isCustom: item.isCustom,
          vegClassification: classification,
          vegClassificationSource: 'super_admin',
          vegClassificationReason: cleanReason,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const runBatchFoodVegClassificationAI = async (items: LiveRestaurantFood[]) => {
    requireSuperAdmin();
    const eligible = items.filter((it) => it.vegClassificationSource !== 'super_admin');
    const skippedLocked = items.length - eligible.length;
    if (eligible.length === 0) {
      return { processed: 0, classified: 0, pendingReview: 0, skippedLocked };
    }

    const restLookup = new Map(allRestaurants.map((r) => [r.id, r]));
    const requestItems = eligible.map((it) => {
      const rest = restLookup.get(it.restaurantId);
      return {
        foodDocId: it.foodDocId,
        name: it.n,
        nameHi: it.nh,
        description: it.description,
        category: it.rawCategory,
        restaurantId: it.restaurantId,
        restaurantName: rest?.name || it.restaurantId,
        restaurantFoodType: rest?.foodType || 'veg',
        unit: it.u,
        priceNote: it.priceNote,
        imageUrl: it.imageUrl,
      };
    });

    const aiResults = await classifyFoodsBatchWithAI(requestItems);
    let classified = 0;
    let pendingReview = 0;

    for (let i = 0; i < eligible.length; i += 250) {
      const batch = writeBatch(db);
      const slice = eligible.slice(i, i + 250);
      slice.forEach((item, offset) => {
        const res = aiResults[i + offset];
        if (!res) return;
        if (res.classification === 'pending_review') {
          pendingReview += 1;
        } else {
          classified += 1;
        }
        const cleanDocId = sanitizeFirestoreId(item.foodDocId, 80);
        const existingOv = foodDocs[cleanDocId];
        if (existingOv?.vegClassificationSource === 'super_admin') return;
        const ref = doc(db, 'restaurantFoods', cleanDocId);
        if (existingOv) {
          batch.update(ref, {
            vegClassification: res.classification,
            vegClassificationSource: 'ai',
            vegClassificationReason: res.reason.slice(0, 240),
            updatedByUid: user!.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            foodDocId: cleanDocId,
            restaurantId: item.restaurantId,
            itemId: String(item.id),
            name: item.n.slice(0, 120),
            nameHi: (item.nh || '').slice(0, 120),
            ...(item.description ? { description: item.description.slice(0, 300) } : {}),
            category: item.rawCategory.slice(0, 80),
            price: item.regularPrice,
            ...(item.h ? { halfPrice: item.h } : {}),
            ...(item.discountPrice ? { discountPrice: item.discountPrice } : {}),
            ...(item.rawDisplayPrice ? { displayPrice: item.rawDisplayPrice } : {}),
            ...(item.u ? { unit: item.u.slice(0, 40) } : {}),
            available: item.available,
            ...(item.stockQty !== undefined ? { stockQty: item.stockQty } : {}),
            enabled: item.enabled,
            deleted: false,
            needsPriceReview: Boolean(item.needsPriceReview),
            ...(item.priceNote ? { priceNote: item.priceNote.slice(0, 160) } : {}),
            isCustom: item.isCustom,
            vegClassification: res.classification,
            vegClassificationSource: 'ai',
            vegClassificationReason: res.reason.slice(0, 240),
            updatedByUid: user!.uid,
            updatedAt: serverTimestamp(),
          });
        }
      });
      await batch.commit();
    }

    return {
      processed: eligible.length,
      classified,
      pendingReview,
      skippedLocked,
    };
  };

  // Category CRUD (Strictly Super Admin only)
  const upsertCategory = async (payload: UpsertCategoryPayload): Promise<string> => {
    requireSuperAdmin();
    const source = payload.sourceName.trim().slice(0, 80);
    const cleanRestId = payload.restaurantId
      ? sanitizeFirestoreId(payload.restaurantId, 64)
      : undefined;
    const cleanCatId = payload.categoryId
      ? sanitizeFirestoreId(payload.categoryId, 80)
      : makeCategoryDocId(payload.scope, cleanRestId, source || payload.name);
    const existingOv = categoryDocs[cleanCatId];
    const docPath = `categories/${cleanCatId}`;

    const record: Record<string, unknown> = {
      categoryId: cleanCatId,
      scope: payload.scope,
      ...(cleanRestId ? { restaurantId: cleanRestId } : {}),
      sourceName: (source || payload.name).slice(0, 80),
      name: payload.name.trim().slice(0, 80) || source,
      nameHi: (payload.nameHi || '').trim().slice(0, 80),
      enabled: Boolean(payload.enabled),
      deleted: false,
      sortOrder: Math.max(0, Math.min(1000, Math.round(payload.sortOrder ?? existingOv?.sortOrder ?? 50))),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitImageUrl) {
      record.imageUrl = (payload.imageUrl || '').trim().slice(0, 1000);
    } else if (existingOv?.imageUrl !== undefined) {
      record.imageUrl = existingOv.imageUrl;
    }

    try {
      await setDoc(doc(db, 'categories', cleanCatId), record);
      return cleanCatId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteCategory = async (category: LiveCategoryItem) => {
    requireSuperAdmin();
    const cleanCatId = sanitizeFirestoreId(category.categoryId, 80);
    const docPath = `categories/${cleanCatId}`;
    try {
      if (category.isCustom && category.itemCount === 0) {
        await deleteDoc(doc(db, 'categories', cleanCatId));
      } else {
        await setDoc(doc(db, 'categories', cleanCatId), {
          categoryId: cleanCatId,
          scope: category.scope,
          ...(category.restaurantId ? { restaurantId: category.restaurantId } : {}),
          sourceName: category.sourceName.slice(0, 80),
          name: category.name.slice(0, 80),
          enabled: false,
          deleted: true,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const updateStoreSettings = async (payload: Partial<StoreSettingsState>) => {
    requireSuperAdmin();
    const docPath = 'storeSettings/nagrimart';
    const nextOrdering =
      payload.orderingEnabled !== undefined
        ? Boolean(payload.orderingEnabled)
        : storeSettings.orderingEnabled;
    const cleanMsgEn = (payload.closedMessageEn ?? storeSettings.closedMessageEn)
      .trim()
      .slice(0, 240);
    const cleanMsgHi = (payload.closedMessageHi ?? storeSettings.closedMessageHi)
      .trim()
      .slice(0, 240);
    const cleanGrocCharge = Math.max(
      0,
      Math.min(
        10000,
        Math.round(
          Number(payload.groceryDeliveryCharge ?? storeSettings.groceryDeliveryCharge) * 100
        ) / 100
      )
    );
    const cleanRestCharge = Math.max(
      0,
      Math.min(
        10000,
        Math.round(
          Number(payload.restaurantDeliveryCharge ?? storeSettings.restaurantDeliveryCharge) * 100
        ) / 100
      )
    );
    const cleanFreeThreshold = Math.max(
      0,
      Math.min(
        100000,
        Math.round(
          Number(payload.freeDeliveryThreshold ?? storeSettings.freeDeliveryThreshold) * 100
        ) / 100
      )
    );
    const cleanMinOrder = Math.max(
      0,
      Math.min(
        100000,
        Math.round(Number(payload.minOrderAmount ?? storeSettings.minOrderAmount) * 100) / 100
      )
    );
    const cleanAreas = serializeAreaRules(
      payload.areaDeliveryCharges ?? storeSettings.areaDeliveryCharges
    );
    const cleanWaDigits = (payload.whatsappNumber ?? storeSettings.whatsappNumber)
      .replace(/[^0-9]/g, '')
      .slice(0, 20);
    const safeWa =
      /^[0-9]{10,15}$/.test(cleanWaDigits) ? cleanWaDigits : storeSettings.whatsappNumber;
    const cleanAnnEn = (payload.announcementEn ?? storeSettings.announcementEn)
      .trim()
      .slice(0, 240);
    const cleanAnnHi = (payload.announcementHi ?? storeSettings.announcementHi)
      .trim()
      .slice(0, 240);
    const cleanCloudName = (payload.cloudinaryCloudName ?? storeSettings.cloudinaryCloudName)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 100);
    const cleanUploadPreset = (
      payload.cloudinaryUploadPreset ?? storeSettings.cloudinaryUploadPreset
    )
      .trim()
      .replace(/[^a-zA-Z0-9_.-]/g, '')
      .slice(0, 100);

    const cleanPlatformCommission = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          Number(payload.platformCommissionRate ?? storeSettings.platformCommissionRate ?? 10) * 100
        ) / 100
      )
    );

    const nextNonVegEnabled =
      payload.nonVegSectionEnabled !== undefined
        ? Boolean(payload.nonVegSectionEnabled)
        : storeSettings.nonVegSectionEnabled;

    const nextGlobalDiscountEnabled =
      payload.globalRestaurantDiscountEnabled !== undefined
        ? Boolean(payload.globalRestaurantDiscountEnabled)
        : storeSettings.globalRestaurantDiscountEnabled;

    const rawGlobalDiscountPercent = Number(
      payload.globalRestaurantDiscountPercent ?? storeSettings.globalRestaurantDiscountPercent ?? 10
    );
    const cleanGlobalDiscountPercent = Number.isFinite(rawGlobalDiscountPercent)
      ? Math.max(0, Math.min(200, Math.round(rawGlobalDiscountPercent * 100) / 100))
      : storeSettings.globalRestaurantDiscountPercent;

    const nextBreakfastSectionEnabled =
      payload.breakfastSectionEnabled !== undefined
        ? Boolean(payload.breakfastSectionEnabled)
        : storeSettings.breakfastSectionEnabled;
    const cleanBreakfastOpenTime = normalizeHHMM(
      payload.breakfastOpenTime ?? storeSettings.breakfastOpenTime,
      DEFAULT_BREAKFAST_OPEN_TIME
    );
    const cleanBreakfastCloseTime = normalizeHHMM(
      payload.breakfastCloseTime ?? storeSettings.breakfastCloseTime,
      DEFAULT_BREAKFAST_CLOSE_TIME
    );
    const nextBreakfastManualOverride = normalizeManualOverride(
      payload.breakfastManualOverride ?? storeSettings.breakfastManualOverride
    );
    const cleanBreakfastClosedMsgEn = (
      payload.breakfastClosedMessageEn ?? storeSettings.breakfastClosedMessageEn
    )
      .trim()
      .slice(0, 240);
    const cleanBreakfastClosedMsgHi = (
      payload.breakfastClosedMessageHi ?? storeSettings.breakfastClosedMessageHi
    )
      .trim()
      .slice(0, 240);

    try {
      await setDoc(doc(db, 'storeSettings', 'nagrimart'), {
        settingId: 'nagrimart',
        orderingEnabled: nextOrdering,
        closedMessageEn: cleanMsgEn,
        closedMessageHi: cleanMsgHi,
        groceryDeliveryCharge: cleanGrocCharge,
        restaurantDeliveryCharge: cleanRestCharge,
        freeDeliveryThreshold: cleanFreeThreshold,
        minOrderAmount: cleanMinOrder,
        areaDeliveryCharges: cleanAreas,
        whatsappNumber: safeWa,
        announcementEn: cleanAnnEn,
        announcementHi: cleanAnnHi,
        cloudinaryCloudName: cleanCloudName,
        cloudinaryUploadPreset: cleanUploadPreset,
        platformCommissionRate: cleanPlatformCommission,
        nonVegSectionEnabled: nextNonVegEnabled,
        globalRestaurantDiscountEnabled: nextGlobalDiscountEnabled,
        globalRestaurantDiscountPercent: cleanGlobalDiscountPercent,
        breakfastSectionEnabled: nextBreakfastSectionEnabled,
        breakfastOpenTime: cleanBreakfastOpenTime,
        breakfastCloseTime: cleanBreakfastCloseTime,
        breakfastManualOverride: nextBreakfastManualOverride,
        breakfastClosedMessageEn: cleanBreakfastClosedMsgEn,
        breakfastClosedMessageHi: cleanBreakfastClosedMsgHi,
        updatedByUid: user!.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  // Idempotent Super Admin Firestore materialization for Hotel Jayraj & Raja Biryani
  useEffect(() => {
    if (
      hasAutoSyncedNonVegRef.current ||
      !user ||
      !isSuperAdmin ||
      !restaurantsSynced ||
      !foodsSynced ||
      !settingsSynced
    ) {
      return;
    }

    const needRestHj = !restaurantDocs['hj'];
    const needRestRb = !restaurantDocs['rb'];
    const missingHjFoods = HJ_MENU.filter((m) => !foodDocs[`hj_${m.id}`]);
    const missingRbFoods = RB_MENU.filter((m) => !foodDocs[`rb_${m.id}`]);
    const needSettingsFlag = !settingsHasNonVegFlag;

    if (
      !needRestHj &&
      !needRestRb &&
      missingHjFoods.length === 0 &&
      missingRbFoods.length === 0 &&
      !needSettingsFlag
    ) {
      hasAutoSyncedNonVegRef.current = true;
      return;
    }

    hasAutoSyncedNonVegRef.current = true;
    const currentUid = auth.currentUser?.uid || user.uid;
    if (!currentUid) return;

    const autoCheck = resolveRestaurantScheduleStatus({
      openTime: DEFAULT_RESTAURANT_OPEN_TIME,
      closeTime: DEFAULT_RESTAURANT_CLOSE_TIME,
      manualOverride: 'auto',
      nowMs: Date.now(),
    });

    const batch = writeBatch(db);

    if (needRestHj) {
      batch.set(doc(db, 'restaurants', 'hj'), {
        restaurantId: 'hj',
        name: SHOPS.hj.name.slice(0, 100),
        nameHi: (SHOP_HI.hj || SHOPS.hj.name).slice(0, 100),
        description: 'Veg & Non-Veg Dining · Thali, Paneer, Chicken, Fish & Egg',
        logoUrl: HJ_LOGO_URL,
        coverImageUrl: HJ_COVER_URL,
        isOpen: autoCheck.isOpen,
        openTime: DEFAULT_RESTAURANT_OPEN_TIME,
        closeTime: DEFAULT_RESTAURANT_CLOSE_TIME,
        openMinutes: DEFAULT_RESTAURANT_OPEN_MINUTES,
        closeMinutes: DEFAULT_RESTAURANT_CLOSE_MINUTES,
        timezone: IST_TIMEZONE,
        scheduleEnabled: true,
        manualOverride: 'auto',
        enabled: true,
        deleted: false,
        isCustom: false,
        sortOrder: 3,
        foodType: 'non_veg',
        updatedByUid: currentUid,
        updatedAt: serverTimestamp(),
      });
    }

    if (needRestRb) {
      batch.set(doc(db, 'restaurants', 'rb'), {
        restaurantId: 'rb',
        name: SHOPS.rb.name.slice(0, 100),
        nameHi: (SHOP_HI.rb || SHOPS.rb.name).slice(0, 100),
        description: 'Speciality Dum Biryani, Mutton, Deshi Chicken, Fish & Egg',
        logoUrl: RB_LOGO_URL,
        coverImageUrl: RB_COVER_URL,
        phone: '8435664141',
        isOpen: autoCheck.isOpen,
        openTime: DEFAULT_RESTAURANT_OPEN_TIME,
        closeTime: DEFAULT_RESTAURANT_CLOSE_TIME,
        openMinutes: DEFAULT_RESTAURANT_OPEN_MINUTES,
        closeMinutes: DEFAULT_RESTAURANT_CLOSE_MINUTES,
        timezone: IST_TIMEZONE,
        scheduleEnabled: true,
        manualOverride: 'auto',
        enabled: true,
        deleted: false,
        isCustom: false,
        sortOrder: 4,
        foodType: 'non_veg',
        updatedByUid: currentUid,
        updatedAt: serverTimestamp(),
      });
    }

    const queueFoodDocs = (
      restId: 'hj' | 'rb',
      items: MenuItem[],
      photos: Record<string, string>
    ) => {
      for (const m of items) {
        const foodDocId = `${restId}_${m.id}`;
        const baseline = BUILTIN_FOOD_VEG_BASELINE[foodDocId];
        const vegClassification = m.vegClassification || baseline?.classification || 'pending_review';
        const vegClassificationReason = baseline?.reason;
        const imgUrl = photos[String(m.id)];
        batch.set(doc(db, 'restaurantFoods', foodDocId), {
          foodDocId,
          restaurantId: restId,
          itemId: String(m.id),
          name: m.n.slice(0, 120),
          ...(m.nh ? { nameHi: m.nh.slice(0, 120) } : {}),
          ...(m.description ? { description: m.description.slice(0, 300) } : {}),
          category: m.c.slice(0, 80),
          price: Number(m.f ?? 0),
          ...(m.u ? { unit: m.u.slice(0, 40) } : {}),
          ...(imgUrl ? { imageUrl: imgUrl.slice(0, 1000) } : {}),
          available: true,
          enabled: true,
          deleted: false,
          isCustom: false,
          vegClassification,
          vegClassificationSource: 'ai',
          ...(vegClassificationReason
            ? { vegClassificationReason: vegClassificationReason.slice(0, 240) }
            : {}),
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        });
      }
    };

    if (missingHjFoods.length > 0) {
      queueFoodDocs('hj', missingHjFoods, HJ_PHOTOS);
    }
    if (missingRbFoods.length > 0) {
      queueFoodDocs('rb', missingRbFoods, RB_PHOTOS);
    }

    if (needSettingsFlag) {
      batch.set(
        doc(db, 'storeSettings', 'nagrimart'),
        {
          settingId: 'nagrimart',
          orderingEnabled: storeSettings.orderingEnabled,
          nonVegSectionEnabled: true,
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    void batch.commit().catch((err) => {
      console.error('Failed to auto-sync Hotel Jayraj / Raja Biryani to Firestore:', err);
    });
  }, [
    user,
    isSuperAdmin,
    restaurantsSynced,
    foodsSynced,
    settingsSynced,
    settingsHasNonVegFlag,
    restaurantDocs,
    foodDocs,
    storeSettings.orderingEnabled,
  ]);

  // Idempotent Super Admin Firestore update replacing stale seeded dish & restaurant logo photos
  useEffect(() => {
    if (
      hasReconciledLegacyFoodImagesRef.current ||
      !user ||
      !isSuperAdmin ||
      !foodsSynced ||
      !restaurantsSynced
    ) {
      return;
    }

    const foodUpdates = Object.entries(LEGACY_REPLACED_FOOD_IMAGES)
      .map(([foodDocId, legacyUrls]) => {
        const docItem = foodDocs[foodDocId];
        const nextUrl = NEW_FOOD_IMAGES_BY_DOC_ID[foodDocId];
        if (
          !docItem ||
          !docItem.imageUrl ||
          !nextUrl ||
          !legacyUrls.includes(docItem.imageUrl) ||
          docItem.imageUrl === nextUrl
        ) {
          return null;
        }
        return { foodDocId, nextUrl };
      })
      .filter((entry): entry is { foodDocId: string; nextUrl: string } => entry !== null);

    const restUpdates = Object.entries(NEW_RESTAURANT_LOGOS_BY_ID)
      .map(([restId, nextLogoUrl]) => {
        const docItem = restaurantDocs[restId];
        const legacyLogoUrl = LEGACY_REPLACED_RESTAURANT_LOGOS[restId];
        if (!docItem || !nextLogoUrl) return null;
        if (docItem.logoUrl && docItem.logoUrl !== legacyLogoUrl) return null;
        if (docItem.logoUrl === nextLogoUrl) return null;
        return { restId, nextLogoUrl };
      })
      .filter((entry): entry is { restId: string; nextLogoUrl: string } => entry !== null);

    hasReconciledLegacyFoodImagesRef.current = true;
    if (foodUpdates.length === 0 && restUpdates.length === 0) return;

    const currentUid = auth.currentUser?.uid || user.uid;
    if (!currentUid) return;

    const batch = writeBatch(db);
    for (const { foodDocId, nextUrl } of foodUpdates) {
      batch.update(doc(db, 'restaurantFoods', foodDocId), {
        imageUrl: nextUrl.slice(0, 1000),
        updatedByUid: currentUid,
        updatedAt: serverTimestamp(),
      });
    }
    for (const { restId, nextLogoUrl } of restUpdates) {
      batch.update(doc(db, 'restaurants', restId), {
        logoUrl: nextLogoUrl.slice(0, 1000),
        updatedByUid: currentUid,
        updatedAt: serverTimestamp(),
      });
    }

    void batch.commit().catch((err) => {
      console.error('Failed to reconcile legacy dish or logo images in Firestore:', err);
    });
  }, [user, isSuperAdmin, foodsSynced, restaurantsSynced, foodDocs, restaurantDocs]);

  const updateOrderStatus = async (orderId: string, status: OrderLifecycleStatus) => {
    if (!user) throw new Error('Unauthorized: Sign-in required.');
    const canManageOrder =
      isSuperAdmin ||
      (isAdmin && !isRestaurantAdmin) ||
      (isRestaurantAdmin && ownerCanViewOrders);
    if (!canManageOrder) {
      throw new Error('Unauthorized: Order status access required.');
    }
    const cleanId = sanitizeFirestoreId(orderId, 128);
    const docPath = `orders/${cleanId}`;
    const currentUid = auth.currentUser?.uid || user.uid;
    let orderUserId: string | null = null;
    try {
      await runTransaction(db, async (tx) => {
        const orderRef = doc(db, 'orders', cleanId);
        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists()) {
          throw new Error('Order not found.');
        }
        const orderData = orderSnap.data();
        if (typeof orderData.userId === 'string') {
          orderUserId = orderData.userId;
        }
        const prevStatus = String(orderData.status || 'sent_to_whatsapp');
        const alreadyRestored = Boolean(orderData.stockRestored);
        const rawDeductions = Array.isArray(orderData.stockDeductions)
          ? (orderData.stockDeductions as Array<{
              collection?: string;
              docId?: string;
              qty?: number;
            }>)
          : [];

        const shouldRestoreStock =
          status === 'cancelled' &&
          prevStatus !== 'cancelled' &&
          !alreadyRestored &&
          rawDeductions.length > 0;

        const stockReads: Array<{
          ref: ReturnType<typeof doc>;
          nextQty: number;
        }> = [];

        if (shouldRestoreStock) {
          for (const d of rawDeductions) {
            const col = d.collection;
            const dId = typeof d.docId === 'string' ? d.docId : '';
            const addQty = Math.max(0, Math.round(Number(d.qty) || 0));
            if (
              !dId ||
              addQty <= 0 ||
              (col !== 'groceryProducts' &&
                col !== 'looseGroceryProducts' &&
                col !== 'streetFoodProducts' &&
                col !== 'restaurantFoods')
            ) {
              continue;
            }
            const itemRef = doc(db, col, dId);
            const itemSnap = await tx.get(itemRef);
            if (!itemSnap.exists()) continue;
            const itemData = itemSnap.data();
            if (typeof itemData.stockQty === 'number' && Number.isFinite(itemData.stockQty)) {
              const nextQty = Math.min(100000, Math.max(0, Math.round(itemData.stockQty) + addQty));
              stockReads.push({ ref: itemRef, nextQty });
            }
          }
        }

        if (shouldRestoreStock) {
          for (const s of stockReads) {
            tx.update(s.ref, {
              stockQty: s.nextQty,
              available: s.nextQty > 0,
              updatedByUid: currentUid,
              updatedAt: serverTimestamp(),
            });
          }
          tx.update(orderRef, {
            status,
            stockRestored: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(orderRef, {
            status,
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }

    if (orderUserId) {
      try {
        await updateDoc(doc(db, 'users', orderUserId, 'recentOrders', cleanId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if user deleted their recent order history or entry expired after 30 days
      }
    }
  };

  const clearLegacyFoodDisplayPrices = async (): Promise<number> => {
    requireSuperAdmin();
    const docsWithDisplay = Object.values(foodDocs).filter(
      (f) => f.displayPrice !== undefined && f.displayPrice > 0
    );
    if (docsWithDisplay.length === 0) return 0;

    let cleared = 0;
    const currentUid = auth.currentUser?.uid || user!.uid;
    for (let i = 0; i < docsWithDisplay.length; i += 400) {
      const chunk = docsWithDisplay.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.update(doc(db, 'restaurantFoods', item.foodDocId), {
          displayPrice: deleteField(),
          updatedByUid: currentUid,
          updatedAt: serverTimestamp(),
        });
        cleared += 1;
      }
      await batch.commit();
    }
    return cleared;
  };

  const upsertFoodAddon = async (payload: UpsertFoodAddonPayload): Promise<string> => {
    requireSuperAdmin();
    const cleanAddonId = payload.addonId
      ? sanitizeFirestoreId(payload.addonId, 64)
      : sanitizeFirestoreId(`addon_${payload.brand || 'water'}_${Date.now()}`, 64);
    const existingOv = foodAddonDocs[cleanAddonId];
    const isSeed = cleanAddonId === DEFAULT_BISLERI_ADDON_ID;
    const docPath = `foodAddons/${cleanAddonId}`;

    const cleanName = payload.name.trim().slice(0, 120) || 'Packaged Drinking Water';
    const cleanNameHi = (payload.nameHi || '').trim().slice(0, 120);
    const cleanBrand = payload.brand.trim().slice(0, 80) || 'Bisleri';
    const cleanSize = payload.size.trim().slice(0, 40) || '1 Litre';
    const cleanCategory = (payload.category || 'Restaurant Add-on').trim().slice(0, 80);
    const cleanPrice = Math.max(0, Math.min(10000, Math.round(Number(payload.price) * 100) / 100));
    const cleanStockQty =
      payload.stockQty !== undefined && Number.isFinite(payload.stockQty)
        ? Math.max(0, Math.min(100000, Math.round(payload.stockQty)))
        : existingOv?.stockQty ?? (isSeed ? DEFAULT_FOOD_ADDON_SEED.stockQty : 100);
    const cleanAllowedIds = Array.from(
      new Set(
        (payload.allowedRestaurantIds || [])
          .map((id) => sanitizeFirestoreId(id, 64))
          .filter(Boolean)
      )
    ).slice(0, 100);

    const record: Record<string, unknown> = {
      addonId: cleanAddonId,
      name: cleanName,
      ...(cleanNameHi ? { nameHi: cleanNameHi } : {}),
      brand: cleanBrand,
      size: cleanSize,
      category: cleanCategory,
      price: cleanPrice,
      isActive: Boolean(payload.isActive),
      stockQty: cleanStockQty,
      allowAllRestaurants: Boolean(payload.allowAllRestaurants),
      allowedRestaurantIds: cleanAllowedIds,
      deleted: false,
      sortOrder: Math.max(
        0,
        Math.min(1000, Math.round(payload.sortOrder ?? existingOv?.sortOrder ?? (isSeed ? 1 : 20)))
      ),
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };

    if (payload.hasExplicitImageUrl) {
      const trimmedImg = (payload.imageUrl || '').trim().slice(0, 1000);
      if (trimmedImg) {
        record.imageUrl = trimmedImg;
      } else if (isSeed) {
        record.imageUrl = DEFAULT_BISLERI_IMAGE_URL;
      }
    } else if (existingOv?.imageUrl) {
      record.imageUrl = existingOv.imageUrl;
    } else if (isSeed) {
      record.imageUrl = DEFAULT_BISLERI_IMAGE_URL;
    }

    try {
      await setDoc(doc(db, 'foodAddons', cleanAddonId), record);
      return cleanAddonId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const deleteFoodAddon = async (addonId: string, isBuiltin: boolean) => {
    requireSuperAdmin();
    const cleanAddonId = sanitizeFirestoreId(addonId, 64);
    const docPath = `foodAddons/${cleanAddonId}`;
    const existing = allFoodAddons.find((a) => a.addonId === cleanAddonId);
    try {
      if (!isBuiltin) {
        await deleteDoc(doc(db, 'foodAddons', cleanAddonId));
      } else {
        await setDoc(doc(db, 'foodAddons', cleanAddonId), {
          addonId: cleanAddonId,
          name: (existing?.name || DEFAULT_FOOD_ADDON_SEED.name).slice(0, 120),
          brand: (existing?.brand || DEFAULT_FOOD_ADDON_SEED.brand).slice(0, 80),
          size: (existing?.size || DEFAULT_FOOD_ADDON_SEED.size).slice(0, 40),
          category: (existing?.category || DEFAULT_FOOD_ADDON_SEED.category).slice(0, 80),
          price: existing?.price ?? DEFAULT_FOOD_ADDON_SEED.price,
          imageUrl: existing?.imageUrl || DEFAULT_BISLERI_IMAGE_URL,
          isActive: false,
          stockQty: 0,
          allowAllRestaurants: existing?.allowAllRestaurants ?? true,
          allowedRestaurantIds: existing?.allowedRestaurantIds || [],
          deleted: true,
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const setRestaurantAddonAvailability = async (
    restaurantId: string,
    addonId: string,
    available: boolean,
    stockQty?: number
  ) => {
    if (!user) throw new Error('Unauthorized: Sign-in required.');
    const cleanRestId = sanitizeFirestoreId(restaurantId, 64);
    const cleanAddonId = sanitizeFirestoreId(addonId, 64);
    requireRestaurantManageAccess(cleanRestId);

    const stateId = makeRestaurantAddonStateId(cleanRestId, cleanAddonId);
    const docPath = `restaurantAddonStates/${stateId}`;
    const existingOv = restaurantAddonStateDocs[stateId];
    const resolved = getAddonStateForRestaurant(cleanRestId, cleanAddonId);
    const nextQty =
      stockQty !== undefined && Number.isFinite(stockQty)
        ? Math.max(0, Math.min(100000, Math.round(stockQty)))
        : available && (existingOv?.stockQty ?? resolved?.restaurantStockQty ?? 0) <= 0
        ? 50
        : existingOv?.stockQty ?? resolved?.restaurantStockQty ?? (available ? 50 : 0);

    const updatedByRole = isSuperAdmin ? 'super_admin' : 'restaurant_owner';

    try {
      if (existingOv) {
        await updateDoc(doc(db, 'restaurantAddonStates', stateId), {
          available: Boolean(available),
          stockQty: nextQty,
          updatedByRole,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'restaurantAddonStates', stateId), {
          stateId,
          restaurantId: cleanRestId,
          addonId: cleanAddonId,
          available: Boolean(available),
          stockQty: nextQty,
          updatedByRole,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const actionsRef = useRef({
    updateGroceryProduct,
    upsertGroceryProduct,
    deleteGroceryProduct,
    resetGroceryProduct,
    upsertLooseGroceryProduct,
    toggleLooseGroceryStock,
    deleteLooseGroceryProduct,
    resetLooseGroceryProduct,
    upsertStreetFoodMasterProduct,
    deleteStreetFoodMasterProduct,
    assignMasterProductsToVendor,
    unassignStreetFoodVendorProduct,
    upsertStreetFoodProduct,
    toggleStreetFoodStock,
    deleteStreetFoodProduct,
    upsertStreetFoodVendor,
    saveStreetFoodVendorSchedule,
    setStreetFoodVendorManualOverride,
    deleteStreetFoodVendor,
    importStreetFoodMenuBatch,
    upsertBreakfastProduct,
    toggleBreakfastStock,
    deleteBreakfastProduct,
    upsertBreakfastVendor,
    saveBreakfastVendorSchedule,
    setBreakfastVendorManualOverride,
    deleteBreakfastVendor,
    upsertRestaurant,
    toggleRestaurantOpen,
    setRestaurantManualOverride,
    updateRestaurantSchedule,
    deleteRestaurant,
    upsertRestaurantFood,
    toggleFoodStock,
    deleteRestaurantFood,
    setFoodVegClassification,
    runBatchFoodVegClassificationAI,
    upsertFoodAddon,
    deleteFoodAddon,
    setRestaurantAddonAvailability,
    upsertCategory,
    deleteCategory,
    updateStoreSettings,
    updateOrderStatus,
    clearLegacyFoodDisplayPrices,
  });
  actionsRef.current = {
    updateGroceryProduct,
    upsertGroceryProduct,
    deleteGroceryProduct,
    resetGroceryProduct,
    upsertLooseGroceryProduct,
    toggleLooseGroceryStock,
    deleteLooseGroceryProduct,
    resetLooseGroceryProduct,
    upsertStreetFoodMasterProduct,
    deleteStreetFoodMasterProduct,
    assignMasterProductsToVendor,
    unassignStreetFoodVendorProduct,
    upsertStreetFoodProduct,
    toggleStreetFoodStock,
    deleteStreetFoodProduct,
    upsertStreetFoodVendor,
    saveStreetFoodVendorSchedule,
    setStreetFoodVendorManualOverride,
    deleteStreetFoodVendor,
    importStreetFoodMenuBatch,
    upsertBreakfastProduct,
    toggleBreakfastStock,
    deleteBreakfastProduct,
    upsertBreakfastVendor,
    saveBreakfastVendorSchedule,
    setBreakfastVendorManualOverride,
    deleteBreakfastVendor,
    upsertRestaurant,
    toggleRestaurantOpen,
    setRestaurantManualOverride,
    updateRestaurantSchedule,
    deleteRestaurant,
    upsertRestaurantFood,
    toggleFoodStock,
    deleteRestaurantFood,
    setFoodVegClassification,
    runBatchFoodVegClassificationAI,
    upsertFoodAddon,
    deleteFoodAddon,
    setRestaurantAddonAvailability,
    upsertCategory,
    deleteCategory,
    updateStoreSettings,
    updateOrderStatus,
    clearLegacyFoodDisplayPrices,
  };

  const stableActions = useMemo(
    () => ({
      updateGroceryProduct: ((...args) =>
        actionsRef.current.updateGroceryProduct(...args)) as StoreConfigContextValue['updateGroceryProduct'],
      upsertGroceryProduct: ((...args) =>
        actionsRef.current.upsertGroceryProduct(...args)) as StoreConfigContextValue['upsertGroceryProduct'],
      deleteGroceryProduct: ((...args) =>
        actionsRef.current.deleteGroceryProduct(...args)) as StoreConfigContextValue['deleteGroceryProduct'],
      resetGroceryProduct: ((...args) =>
        actionsRef.current.resetGroceryProduct(...args)) as StoreConfigContextValue['resetGroceryProduct'],
      upsertLooseGroceryProduct: ((...args) =>
        actionsRef.current.upsertLooseGroceryProduct(...args)) as StoreConfigContextValue['upsertLooseGroceryProduct'],
      toggleLooseGroceryStock: ((...args) =>
        actionsRef.current.toggleLooseGroceryStock(...args)) as StoreConfigContextValue['toggleLooseGroceryStock'],
      deleteLooseGroceryProduct: ((...args) =>
        actionsRef.current.deleteLooseGroceryProduct(...args)) as StoreConfigContextValue['deleteLooseGroceryProduct'],
      resetLooseGroceryProduct: ((...args) =>
        actionsRef.current.resetLooseGroceryProduct(...args)) as StoreConfigContextValue['resetLooseGroceryProduct'],
      upsertStreetFoodMasterProduct: ((...args) =>
        actionsRef.current.upsertStreetFoodMasterProduct(...args)) as StoreConfigContextValue['upsertStreetFoodMasterProduct'],
      deleteStreetFoodMasterProduct: ((...args) =>
        actionsRef.current.deleteStreetFoodMasterProduct(...args)) as StoreConfigContextValue['deleteStreetFoodMasterProduct'],
      assignMasterProductsToVendor: ((...args) =>
        actionsRef.current.assignMasterProductsToVendor(...args)) as StoreConfigContextValue['assignMasterProductsToVendor'],
      unassignStreetFoodVendorProduct: ((...args) =>
        actionsRef.current.unassignStreetFoodVendorProduct(...args)) as StoreConfigContextValue['unassignStreetFoodVendorProduct'],
      upsertStreetFoodProduct: ((...args) =>
        actionsRef.current.upsertStreetFoodProduct(...args)) as StoreConfigContextValue['upsertStreetFoodProduct'],
      toggleStreetFoodStock: ((...args) =>
        actionsRef.current.toggleStreetFoodStock(...args)) as StoreConfigContextValue['toggleStreetFoodStock'],
      deleteStreetFoodProduct: ((...args) =>
        actionsRef.current.deleteStreetFoodProduct(...args)) as StoreConfigContextValue['deleteStreetFoodProduct'],
      upsertStreetFoodVendor: ((...args) =>
        actionsRef.current.upsertStreetFoodVendor(...args)) as StoreConfigContextValue['upsertStreetFoodVendor'],
      saveStreetFoodVendorSchedule: ((...args) =>
        actionsRef.current.saveStreetFoodVendorSchedule(...args)) as StoreConfigContextValue['saveStreetFoodVendorSchedule'],
      setStreetFoodVendorManualOverride: ((...args) =>
        actionsRef.current.setStreetFoodVendorManualOverride(...args)) as StoreConfigContextValue['setStreetFoodVendorManualOverride'],
      deleteStreetFoodVendor: ((...args) =>
        actionsRef.current.deleteStreetFoodVendor(...args)) as StoreConfigContextValue['deleteStreetFoodVendor'],
      importStreetFoodMenuBatch: ((...args) =>
        actionsRef.current.importStreetFoodMenuBatch(...args)) as StoreConfigContextValue['importStreetFoodMenuBatch'],
      upsertBreakfastProduct: ((...args) =>
        actionsRef.current.upsertBreakfastProduct(...args)) as StoreConfigContextValue['upsertBreakfastProduct'],
      toggleBreakfastStock: ((...args) =>
        actionsRef.current.toggleBreakfastStock(...args)) as StoreConfigContextValue['toggleBreakfastStock'],
      deleteBreakfastProduct: ((...args) =>
        actionsRef.current.deleteBreakfastProduct(...args)) as StoreConfigContextValue['deleteBreakfastProduct'],
      upsertBreakfastVendor: ((...args) =>
        actionsRef.current.upsertBreakfastVendor(...args)) as StoreConfigContextValue['upsertBreakfastVendor'],
      saveBreakfastVendorSchedule: ((...args) =>
        actionsRef.current.saveBreakfastVendorSchedule(...args)) as StoreConfigContextValue['saveBreakfastVendorSchedule'],
      setBreakfastVendorManualOverride: ((...args) =>
        actionsRef.current.setBreakfastVendorManualOverride(...args)) as StoreConfigContextValue['setBreakfastVendorManualOverride'],
      deleteBreakfastVendor: ((...args) =>
        actionsRef.current.deleteBreakfastVendor(...args)) as StoreConfigContextValue['deleteBreakfastVendor'],
      upsertRestaurant: ((...args) =>
        actionsRef.current.upsertRestaurant(...args)) as StoreConfigContextValue['upsertRestaurant'],
      toggleRestaurantOpen: ((...args) =>
        actionsRef.current.toggleRestaurantOpen(...args)) as StoreConfigContextValue['toggleRestaurantOpen'],
      setRestaurantManualOverride: ((...args) =>
        actionsRef.current.setRestaurantManualOverride(...args)) as StoreConfigContextValue['setRestaurantManualOverride'],
      updateRestaurantSchedule: ((...args) =>
        actionsRef.current.updateRestaurantSchedule(...args)) as StoreConfigContextValue['updateRestaurantSchedule'],
      deleteRestaurant: ((...args) =>
        actionsRef.current.deleteRestaurant(...args)) as StoreConfigContextValue['deleteRestaurant'],
      upsertRestaurantFood: ((...args) =>
        actionsRef.current.upsertRestaurantFood(...args)) as StoreConfigContextValue['upsertRestaurantFood'],
      toggleFoodStock: ((...args) =>
        actionsRef.current.toggleFoodStock(...args)) as StoreConfigContextValue['toggleFoodStock'],
      deleteRestaurantFood: ((...args) =>
        actionsRef.current.deleteRestaurantFood(...args)) as StoreConfigContextValue['deleteRestaurantFood'],
      setFoodVegClassification: ((...args) =>
        actionsRef.current.setFoodVegClassification(...args)) as StoreConfigContextValue['setFoodVegClassification'],
      runBatchFoodVegClassificationAI: ((...args) =>
        actionsRef.current.runBatchFoodVegClassificationAI(...args)) as StoreConfigContextValue['runBatchFoodVegClassificationAI'],
      upsertFoodAddon: ((...args) =>
        actionsRef.current.upsertFoodAddon(...args)) as StoreConfigContextValue['upsertFoodAddon'],
      deleteFoodAddon: ((...args) =>
        actionsRef.current.deleteFoodAddon(...args)) as StoreConfigContextValue['deleteFoodAddon'],
      setRestaurantAddonAvailability: ((...args) =>
        actionsRef.current.setRestaurantAddonAvailability(...args)) as StoreConfigContextValue['setRestaurantAddonAvailability'],
      upsertCategory: ((...args) =>
        actionsRef.current.upsertCategory(...args)) as StoreConfigContextValue['upsertCategory'],
      deleteCategory: ((...args) =>
        actionsRef.current.deleteCategory(...args)) as StoreConfigContextValue['deleteCategory'],
      updateStoreSettings: ((...args) =>
        actionsRef.current.updateStoreSettings(...args)) as StoreConfigContextValue['updateStoreSettings'],
      updateOrderStatus: ((...args) =>
        actionsRef.current.updateOrderStatus(...args)) as StoreConfigContextValue['updateOrderStatus'],
      clearLegacyFoodDisplayPrices: ((...args) =>
        actionsRef.current.clearLegacyFoodDisplayPrices(...args)) as StoreConfigContextValue['clearLegacyFoodDisplayPrices'],
    }),
    []
  );

  const contextValue = useMemo<StoreConfigContextValue>(
    () => ({
      allGroceryItems,
      groceryCatalog,
      groceryOverrides: groceryDocs,
      allLooseGroceryItems,
      looseGroceryCatalog,
      looseGroceryOverrides: looseGroceryDocs,
      looseGroceryCategories,
      allStreetFoodMasterProducts,
      streetFoodMasterProducts,
      allStreetFoodItems,
      streetFoodCatalog,
      streetFoodOverrides: streetFoodDocs,
      allStreetFoodVendors,
      streetFoodVendors,
      allBreakfastItems,
      breakfastCatalog,
      breakfastOverrides: breakfastDocs,
      allBreakfastVendors,
      breakfastVendors,
      breakfastScheduleStatus,
      allRestaurants,
      liveRestaurants,
      allCategories,
      groceryCategories,
      streetFoodCategories,
      allFoodAddons,
      restaurantAddonStates: restaurantAddonStateDocs,
      storeSettings,
      catalogLoading,
      getGroceryItemState,
      getLooseGroceryItemState,
      getStreetFoodItemState,
      getStreetFoodVendor,
      getBreakfastItemState,
      getBreakfastVendor,
      getFoodItemState,
      getAddonsForRestaurant,
      getAddonStateForRestaurant,
      ...stableActions,
    }),
    [
      allGroceryItems,
      groceryCatalog,
      groceryDocs,
      allLooseGroceryItems,
      looseGroceryCatalog,
      looseGroceryDocs,
      looseGroceryCategories,
      allStreetFoodMasterProducts,
      streetFoodMasterProducts,
      allStreetFoodItems,
      streetFoodCatalog,
      streetFoodDocs,
      allStreetFoodVendors,
      streetFoodVendors,
      allBreakfastItems,
      breakfastCatalog,
      breakfastDocs,
      allBreakfastVendors,
      breakfastVendors,
      breakfastScheduleStatus,
      allRestaurants,
      liveRestaurants,
      allCategories,
      groceryCategories,
      streetFoodCategories,
      allFoodAddons,
      restaurantAddonStateDocs,
      storeSettings,
      catalogLoading,
      getGroceryItemState,
      getLooseGroceryItemState,
      getStreetFoodItemState,
      getStreetFoodVendor,
      getBreakfastItemState,
      getBreakfastVendor,
      getFoodItemState,
      getAddonsForRestaurant,
      getAddonStateForRestaurant,
      stableActions,
    ]
  );

  return (
    <StoreConfigContext.Provider value={contextValue}>
      {children}
    </StoreConfigContext.Provider>
  );
}

export function useStoreConfig() {
  const ctx = useContext(StoreConfigContext);
  if (!ctx) {
    throw new Error('useStoreConfig must be used inside StoreConfigProvider');
  }
  return ctx;
}
