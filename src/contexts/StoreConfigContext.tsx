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
import {
  BUILTIN_DEFAULT_DELIVERY_AREAS,
  DEFAULT_NAGRI_AREA_ID,
  DeliveryAreaDoc,
  DeliveryAreaStatus,
  getDefaultDeliveryChargeForDistance,
  LiveDeliveryArea,
  slugifyDeliveryAreaId,
} from '../data/deliveryAreasData';
export type {
  DeliveryAreaDoc,
  DeliveryAreaStatus,
  FoodAddonDoc,
  LiveDeliveryArea,
  LiveFoodAddon,
  RestaurantAddonStateDoc,
  RestaurantResolvedAddon,
};
export { getDefaultDeliveryChargeForDistance };
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_RESTAURANT_CLOSE_MINUTES,
  DEFAULT_RESTAURANT_CLOSE_TIME,
  DEFAULT_RESTAURANT_OPEN_MINUTES,
  DEFAULT_RESTAURANT_OPEN_TIME,
  IST_TIMEZONE,
  ManualOverrideMode,
  normalizeHHMM,
  normalizeManualOverride,
  parseTimeToMinutes,
  resolveRestaurantScheduleStatus,
  RestaurantScheduleResolution,
  validateRestaurantSchedule,
} from '../utils/businessHours';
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
  scope: 'grocery' | 'restaurant';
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
  scope: 'grocery' | 'restaurant';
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
  scope: 'grocery' | 'restaurant',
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
  selectedArea?: LiveDeliveryArea | null;
  settings: StoreSettingsState;
}): DeliveryCalculation {
  const { subtotal, hasItems, hasGrocery, hasRestaurant, selectedArea, settings } = params;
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

  // Strictly use only the explicitly selected Active DeliveryArea — NEVER search words inside customer street/address text.
  const activeArea =
    selectedArea && !selectedArea.deleted && selectedArea.status === 'active'
      ? selectedArea
      : null;

  const matchedAreaRule: AreaDeliveryRule | null = activeArea
    ? { area: activeArea.name, charge: activeArea.deliveryCharge }
    : null;

  const groceryChargeApplied = hasGrocery ? settings.groceryDeliveryCharge : 0;
  const restaurantChargeApplied = hasRestaurant ? settings.restaurantDeliveryCharge : 0;

  let deliveryCharge = activeArea
    ? activeArea.deliveryCharge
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
  nonVegSectionEnabled: false,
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
  scope: 'grocery' | 'restaurant';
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

interface UpsertDeliveryAreaPayload {
  areaId?: string;
  name: string;
  distanceKm: number;
  deliveryCharge: number;
  status: DeliveryAreaStatus;
  rejectionReason?: string;
  isDefault?: boolean;
}

interface StoreConfigContextValue {
  allGroceryItems: GroceryCatalogItem[];
  groceryCatalog: GroceryCatalogItem[];
  groceryOverrides: Record<string, GroceryProductDoc>;
  allLooseGroceryItems: LooseGroceryItem[];
  looseGroceryCatalog: LooseGroceryItem[];
  looseGroceryOverrides: Record<string, LooseGroceryProductDoc>;
  looseGroceryCategories: LooseCategorySummary[];
  allRestaurants: LiveRestaurant[];
  liveRestaurants: LiveRestaurant[];
  allCategories: LiveCategoryItem[];
  groceryCategories: LiveCategoryItem[];
  allFoodAddons: LiveFoodAddon[];
  restaurantAddonStates: Record<string, RestaurantAddonStateDoc>;
  allDeliveryAreas: LiveDeliveryArea[];
  activeDeliveryAreas: LiveDeliveryArea[];
  deliveryAreasLoading: boolean;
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
  // Delivery Area Management (Super Admin only writes)
  getDeliveryAreaById: (areaId: string) => LiveDeliveryArea | null;
  findActiveDeliveryAreaByName: (name: string) => LiveDeliveryArea | null;
  upsertDeliveryArea: (payload: UpsertDeliveryAreaPayload) => Promise<string>;
  setDeliveryAreaStatus: (
    areaId: string,
    status: DeliveryAreaStatus,
    rejectionReason?: string
  ) => Promise<void>;
  deleteDeliveryArea: (areaId: string) => Promise<void>;
  seedDefaultDeliveryArea: () => Promise<void>;
}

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
  const [restaurantDocs, setRestaurantDocs] = useState<Record<string, RestaurantDoc>>({});
  const [foodDocs, setFoodDocs] = useState<Record<string, RestaurantFoodDoc>>({});
  const [categoryDocs, setCategoryDocs] = useState<Record<string, CategoryDoc>>({});
  const [foodAddonDocs, setFoodAddonDocs] = useState<Record<string, FoodAddonDoc>>({});
  const [restaurantAddonStateDocs, setRestaurantAddonStateDocs] = useState<
    Record<string, RestaurantAddonStateDoc>
  >({});
  const [deliveryAreaDocs, setDeliveryAreaDocs] = useState<Record<string, DeliveryAreaDoc>>({});
  const [nagriOverrideExists, setNagriOverrideExists] = useState(false);
  const [deliveryAreasLoading, setDeliveryAreasLoading] = useState(true);
  const [storeSettings, setStoreSettings] =
    useState<StoreSettingsState>(DEFAULT_STORE_SETTINGS);
  const [catalogLoading, setCatalogLoading] = useState(true);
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
      },
      (err) => {
        console.error('Failed to sync restaurants:', err);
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
      },
      (err) => {
        console.error('Failed to sync restaurant foods:', err);
      }
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), limit(250)),
      (snapshot) => {
        const next: Record<string, CategoryDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            (d.scope === 'grocery' || d.scope === 'restaurant') &&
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
          return;
        }
        const data = docSnap.data();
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
            typeof data.nonVegSectionEnabled === 'boolean' ? data.nonVegSectionEnabled : false,
        });
      },
      (err) => {
        console.error('Failed to sync live store settings:', err);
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

    return () => {
      unsubProducts();
      unsubLooseProducts();
      unsubRestaurants();
      unsubFoods();
      unsubCategories();
      unsubSettings();
      unsubFoodAddons();
      unsubRestaurantAddonStates();
    };
  }, []);

  useEffect(() => {
    let active = true;
    setDeliveryAreasLoading(true);
    const areasQuery = isSuperAdmin
      ? query(collection(db, 'deliveryAreas'), limit(300))
      : query(collection(db, 'deliveryAreas'), where('status', '==', 'active'), limit(300));

    const parseAreaStatus = (raw: unknown): DeliveryAreaStatus => {
      if (raw === 'active' || raw === 'inactive' || raw === 'pending' || raw === 'rejected') {
        return raw;
      }
      return 'pending';
    };

    const unsubAreas = onSnapshot(
      areasQuery,
      async (snapshot) => {
        const next: Record<string, DeliveryAreaDoc> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (
            typeof d.name === 'string' &&
            typeof d.distanceKm === 'number' &&
            Number.isFinite(d.distanceKm) &&
            d.distanceKm > 0 &&
            typeof d.deliveryCharge === 'number' &&
            Number.isFinite(d.deliveryCharge) &&
            d.deliveryCharge >= 0
          ) {
            next[docSnap.id] = {
              areaId: docSnap.id,
              name: d.name.trim(),
              distanceKm: d.distanceKm,
              deliveryCharge: d.deliveryCharge,
              status: parseAreaStatus(d.status),
              rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined,
              isDefault: typeof d.isDefault === 'boolean' ? d.isDefault : docSnap.id === DEFAULT_NAGRI_AREA_ID,
              deleted: typeof d.deleted === 'boolean' ? d.deleted : false,
              createdByUid: typeof d.createdByUid === 'string' ? d.createdByUid : undefined,
              updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : '',
              createdAtMs: d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : 0,
              updatedAtMs: d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : 0,
            };
          }
        });

        let hasNagriOverride = Boolean(next[DEFAULT_NAGRI_AREA_ID]);
        if (!isSuperAdmin && !hasNagriOverride) {
          try {
            const nagriSnap = await getDoc(doc(db, 'deliveryAreas', DEFAULT_NAGRI_AREA_ID));
            if (!active) return;
            if (nagriSnap.exists()) {
              hasNagriOverride = true;
              const d = nagriSnap.data();
              if (
                typeof d.name === 'string' &&
                typeof d.distanceKm === 'number' &&
                typeof d.deliveryCharge === 'number'
              ) {
                next[nagriSnap.id] = {
                  areaId: nagriSnap.id,
                  name: d.name.trim(),
                  distanceKm: d.distanceKm,
                  deliveryCharge: d.deliveryCharge,
                  status: parseAreaStatus(d.status),
                  rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined,
                  isDefault: typeof d.isDefault === 'boolean' ? d.isDefault : true,
                  deleted: typeof d.deleted === 'boolean' ? d.deleted : false,
                  createdByUid: typeof d.createdByUid === 'string' ? d.createdByUid : undefined,
                  updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : '',
                  createdAtMs: d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : 0,
                  updatedAtMs: d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : 0,
                };
              }
            }
          } catch {
            // Non-fatal fallback
          }
        }

        if (!active) return;
        setDeliveryAreaDocs(next);
        setNagriOverrideExists(hasNagriOverride);
        setDeliveryAreasLoading(false);
      },
      (err) => {
        console.error('Failed to sync delivery areas:', err);
        if (active) setDeliveryAreasLoading(false);
      }
    );

    return () => {
      active = false;
      unsubAreas();
    };
  }, [isSuperAdmin]);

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

  // Pre-build static restaurant configs & food menus independently of the 1-minute schedule clock
  const baseRestaurantEntries = useMemo(() => {
    const baseRestaurants: Array<{
      id: string;
      name: string;
      nameHi: string;
      logo: string;
      menu: MenuItem[];
      photos: Record<string, string>;
      catImg: Record<string, string>;
      sortOrder: number;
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

        const resolvedPhoto =
          ov && ov.imageUrl !== undefined
            ? ov.imageUrl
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
          description: ov?.description,
          u: ov?.unit !== undefined ? ov.unit : m.u,
          h: halfPrice,
          f: effectiveFull,
          regularPrice,
          discountPrice,
          displayPrice: undefined,
          rawDisplayPrice,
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
          h: ov.halfPrice && ov.halfPrice > 0 ? ov.halfPrice : null,
          f: effectiveFull,
          regularPrice,
          discountPrice,
          displayPrice: undefined,
          rawDisplayPrice,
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
        description: ov?.description,
        logo:
          ov && ov.logoUrl !== undefined && ov.logoUrl !== '/assets/sw/sw_logo.jpg'
            ? ov.logoUrl
            : base.logo,
        coverImageUrl: ov?.coverImageUrl,
        phone: ov?.phone,
        address: ov?.address,
        openTime: ov?.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
        closeTime: ov?.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
        manualOverride: ov?.manualOverride || 'auto',
        timezone: ov?.timezone || IST_TIMEZONE,
        scheduleEnabled: ov?.scheduleEnabled ?? true,
        enabled: ov ? ov.enabled : true,
        isCustom: false,
        sortOrder: ov?.sortOrder ?? base.sortOrder,
        foodType: ov?.foodType || 'veg',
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
  }, [restaurantDocs, foodDocs, categoryDocs]);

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

  const allDeliveryAreas = useMemo<LiveDeliveryArea[]>(() => {
    const merged: LiveDeliveryArea[] = [];
    const seen = new Set<string>();

    const nagriDoc = deliveryAreaDocs[DEFAULT_NAGRI_AREA_ID];
    if (nagriDoc) {
      seen.add(DEFAULT_NAGRI_AREA_ID);
      if (!nagriDoc.deleted) {
        merged.push({
          areaId: nagriDoc.areaId,
          name: nagriDoc.name,
          distanceKm: nagriDoc.distanceKm,
          deliveryCharge: nagriDoc.deliveryCharge,
          status: nagriDoc.status,
          rejectionReason: nagriDoc.rejectionReason,
          isDefault: Boolean(nagriDoc.isDefault),
          deleted: false,
          isBuiltin: true,
          createdAtMs: nagriDoc.createdAtMs ?? 0,
          updatedAtMs: nagriDoc.updatedAtMs ?? 0,
        });
      }
    } else if (!nagriOverrideExists) {
      for (const seed of BUILTIN_DEFAULT_DELIVERY_AREAS) {
        seen.add(seed.areaId);
        merged.push(seed);
      }
    }

    for (const d of Object.values(deliveryAreaDocs)) {
      if (seen.has(d.areaId) || d.deleted) continue;
      merged.push({
        areaId: d.areaId,
        name: d.name,
        distanceKm: d.distanceKm,
        deliveryCharge: d.deliveryCharge,
        status: d.status,
        rejectionReason: d.rejectionReason,
        isDefault: Boolean(d.isDefault),
        deleted: false,
        isBuiltin: false,
        createdAtMs: d.createdAtMs ?? 0,
        updatedAtMs: d.updatedAtMs ?? 0,
      });
    }

    merged.sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      return a.name.localeCompare(b.name);
    });
    return merged;
  }, [deliveryAreaDocs, nagriOverrideExists]);

  const activeDeliveryAreas = useMemo<LiveDeliveryArea[]>(
    () => allDeliveryAreas.filter((a) => !a.deleted && a.status === 'active'),
    [allDeliveryAreas]
  );

  const getDeliveryAreaById = useCallback(
    (areaId: string): LiveDeliveryArea | null => {
      const clean = areaId.trim();
      if (!clean) return null;
      return allDeliveryAreas.find((a) => a.areaId === clean && !a.deleted) || null;
    },
    [allDeliveryAreas]
  );

  const findActiveDeliveryAreaByName = useCallback(
    (name: string): LiveDeliveryArea | null => {
      const normalized = name.trim().toLowerCase();
      if (!normalized) return null;
      return (
        activeDeliveryAreas.find(
          (a) => a.name.trim().toLowerCase() === normalized || a.areaId.toLowerCase() === normalized
        ) || null
      );
    },
    [activeDeliveryAreas]
  );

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
      const baseCats =
        rest.id === 'fv'
          ? [...new Set(FV_MENU.map((m) => m.c))]
          : rest.id === 'sw'
          ? [...new Set(SW_MENU.map((m) => m.c))]
          : [];
      const itemCats = rest.built.allMenu.map((m) => m.rawCategory);
      const uniqueSourceCats = [...new Set([...baseCats, ...itemCats])];
      const baseCatImgs =
        rest.id === 'fv' ? SHOPS.fv.catImg || {} : rest.id === 'sw' ? SW_CAT_IMG : {};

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
  }, [allGroceryItems, baseRestaurantEntries, categoryDocs]);

  const groceryCategories = useMemo<LiveCategoryItem[]>(() => {
    return allCategories.filter((c) => c.scope === 'grocery' && c.enabled && !c.deleted);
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
      foodType: payload.foodType || existingOv?.foodType || 'veg',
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
    const restDisplayName =
      restMeta?.name ||
      (cleanRestId === 'fv' ? 'Foodyvilla' : cleanRestId === 'sw' ? 'Second Wife' : cleanRestId);
    const restFoodType = restMeta?.foodType || 'veg';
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
        if (!seedItem || seedItem.isCustom || !['fv', 'sw'].includes(cleanRestId)) {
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
        if (!isSuperAdmin && (item.isCustom || !['fv', 'sw'].includes(item.restaurantId))) {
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
        updatedByUid: user!.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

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

  const upsertDeliveryArea = async (payload: UpsertDeliveryAreaPayload): Promise<string> => {
    requireSuperAdmin();
    const cleanName = payload.name.trim().slice(0, 100);
    if (!cleanName) {
      throw new Error('Village / Area name is required.');
    }
    const rawDist = Number(payload.distanceKm);
    if (!Number.isFinite(rawDist) || rawDist <= 0 || rawDist > 100) {
      throw new Error('Distance must be greater than 0 and up to 100 km.');
    }
    const cleanDist = Math.round(rawDist * 100) / 100;
    const rawCharge = Number(payload.deliveryCharge);
    if (!Number.isFinite(rawCharge) || rawCharge < 0 || rawCharge > 10000) {
      throw new Error('Delivery charge must be between ₹0 and ₹10,000.');
    }
    const cleanCharge = Math.round(rawCharge * 100) / 100;
    const cleanStatus: DeliveryAreaStatus =
      payload.status === 'active' ||
      payload.status === 'inactive' ||
      payload.status === 'pending' ||
      payload.status === 'rejected'
        ? payload.status
        : 'pending';
    const cleanRejection =
      cleanStatus === 'rejected' && payload.rejectionReason
        ? payload.rejectionReason.trim().slice(0, 240)
        : '';

    let areaId = payload.areaId ? sanitizeFirestoreId(payload.areaId, 64) : '';
    const isEditing = Boolean(areaId && (deliveryAreaDocs[areaId] || areaId === DEFAULT_NAGRI_AREA_ID));
    if (!areaId) {
      const baseSlug = slugifyDeliveryAreaId(cleanName);
      areaId = deliveryAreaDocs[baseSlug]
        ? sanitizeFirestoreId(`${baseSlug}_${Date.now().toString(36)}`, 64)
        : baseSlug;
    }

    const docPath = `deliveryAreas/${areaId}`;
    const existingSnap = await getDoc(doc(db, 'deliveryAreas', areaId));
    const existingData = existingSnap.exists() ? existingSnap.data() : null;

    const record: Record<string, unknown> = {
      areaId,
      name: cleanName,
      distanceKm: cleanDist,
      deliveryCharge: cleanCharge,
      status: cleanStatus,
      isDefault:
        payload.isDefault !== undefined
          ? Boolean(payload.isDefault)
          : areaId === DEFAULT_NAGRI_AREA_ID,
      deleted: false,
      updatedByUid: user!.uid,
      updatedAt: serverTimestamp(),
    };
    if (cleanRejection) {
      record.rejectionReason = cleanRejection;
    }
    if (existingData?.createdByUid) {
      record.createdByUid = existingData.createdByUid;
    } else {
      record.createdByUid = user!.uid;
    }
    if (existingData?.createdAt) {
      record.createdAt = existingData.createdAt;
    } else {
      record.createdAt = serverTimestamp();
    }

    try {
      await setDoc(doc(db, 'deliveryAreas', areaId), record);
      return areaId;
    } catch (err) {
      handleFirestoreError(err, isEditing ? OperationType.UPDATE : OperationType.CREATE, docPath);
    }
  };

  const setDeliveryAreaStatus = async (
    areaId: string,
    status: DeliveryAreaStatus,
    rejectionReason?: string
  ): Promise<void> => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(areaId, 64);
    const existing = allDeliveryAreas.find((a) => a.areaId === cleanId);
    if (!existing) {
      throw new Error('Delivery area not found.');
    }
    await upsertDeliveryArea({
      areaId: cleanId,
      name: existing.name,
      distanceKm: existing.distanceKm,
      deliveryCharge: existing.deliveryCharge,
      status,
      rejectionReason: status === 'rejected' ? rejectionReason : undefined,
      isDefault: existing.isDefault,
    });
  };

  const deleteDeliveryArea = async (areaId: string): Promise<void> => {
    requireSuperAdmin();
    const cleanId = sanitizeFirestoreId(areaId, 64);
    const docPath = `deliveryAreas/${cleanId}`;
    const isNagriBuiltin = cleanId === DEFAULT_NAGRI_AREA_ID;
    try {
      if (isNagriBuiltin) {
        const existingSnap = await getDoc(doc(db, 'deliveryAreas', cleanId));
        const existingData = existingSnap.exists() ? existingSnap.data() : null;
        await setDoc(doc(db, 'deliveryAreas', cleanId), {
          areaId: cleanId,
          name: String(existingData?.name || 'Nagri').slice(0, 100),
          distanceKm:
            typeof existingData?.distanceKm === 'number' && existingData.distanceKm > 0
              ? existingData.distanceKm
              : 1,
          deliveryCharge:
            typeof existingData?.deliveryCharge === 'number' && existingData.deliveryCharge >= 0
              ? existingData.deliveryCharge
              : 20,
          status: 'inactive',
          isDefault: true,
          deleted: true,
          createdByUid: existingData?.createdByUid || user!.uid,
          createdAt: existingData?.createdAt || serverTimestamp(),
          updatedByUid: user!.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'deliveryAreas', cleanId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const seedDefaultDeliveryArea = async (): Promise<void> => {
    requireSuperAdmin();
    const nagriRef = doc(db, 'deliveryAreas', DEFAULT_NAGRI_AREA_ID);
    const existingSnap = await getDoc(nagriRef);
    if (existingSnap.exists()) return;
    try {
      await setDoc(nagriRef, {
        areaId: DEFAULT_NAGRI_AREA_ID,
        name: 'Nagri',
        distanceKm: 1,
        deliveryCharge: 20,
        status: 'active',
        isDefault: true,
        deleted: false,
        createdByUid: user!.uid,
        createdAt: serverTimestamp(),
        updatedByUid: user!.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `deliveryAreas/${DEFAULT_NAGRI_AREA_ID}`);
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
    upsertDeliveryArea,
    setDeliveryAreaStatus,
    deleteDeliveryArea,
    seedDefaultDeliveryArea,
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
    upsertDeliveryArea,
    setDeliveryAreaStatus,
    deleteDeliveryArea,
    seedDefaultDeliveryArea,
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
      upsertDeliveryArea: ((...args) =>
        actionsRef.current.upsertDeliveryArea(...args)) as StoreConfigContextValue['upsertDeliveryArea'],
      setDeliveryAreaStatus: ((...args) =>
        actionsRef.current.setDeliveryAreaStatus(...args)) as StoreConfigContextValue['setDeliveryAreaStatus'],
      deleteDeliveryArea: ((...args) =>
        actionsRef.current.deleteDeliveryArea(...args)) as StoreConfigContextValue['deleteDeliveryArea'],
      seedDefaultDeliveryArea: ((...args) =>
        actionsRef.current.seedDefaultDeliveryArea(...args)) as StoreConfigContextValue['seedDefaultDeliveryArea'],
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
      allRestaurants,
      liveRestaurants,
      allCategories,
      groceryCategories,
      allFoodAddons,
      restaurantAddonStates: restaurantAddonStateDocs,
      allDeliveryAreas,
      activeDeliveryAreas,
      deliveryAreasLoading,
      storeSettings,
      catalogLoading,
      getGroceryItemState,
      getLooseGroceryItemState,
      getFoodItemState,
      getAddonsForRestaurant,
      getAddonStateForRestaurant,
      getDeliveryAreaById,
      findActiveDeliveryAreaByName,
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
      allRestaurants,
      liveRestaurants,
      allCategories,
      groceryCategories,
      allFoodAddons,
      restaurantAddonStateDocs,
      allDeliveryAreas,
      activeDeliveryAreas,
      deliveryAreasLoading,
      storeSettings,
      catalogLoading,
      getGroceryItemState,
      getLooseGroceryItemState,
      getFoodItemState,
      getAddonsForRestaurant,
      getAddonStateForRestaurant,
      getDeliveryAreaById,
      findActiveDeliveryAreaByName,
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
