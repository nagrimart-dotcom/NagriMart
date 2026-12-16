import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_RESTAURANT_CLOSE_MINUTES,
  DEFAULT_RESTAURANT_CLOSE_TIME,
  DEFAULT_RESTAURANT_OPEN_MINUTES,
  DEFAULT_RESTAURANT_OPEN_TIME,
  IST_TIMEZONE,
} from '../utils/businessHours';
import { useAuth } from './AuthContext';
import { SubscriptionPlanTier, useStoreConfig } from './StoreConfigContext';
import {
  computeComboSavingsMetrics,
  EvaluatedSmartCombo,
  evaluateSmartCombo,
  SmartComboComponent,
  SmartComboRecord,
} from '../data/smartComboData';

export type AdPlacement =
  | 'featured_products'
  | 'top_food'
  | 'featured_restaurant'
  | 'homepage_banner';

export type AdApprovalStatus = 'pending' | 'approved' | 'rejected';
export type AdPaymentStatus = 'pending' | 'paid' | 'waived';
export type EffectiveAdStatus =
  | 'pending'
  | 'rejected'
  | 'scheduled'
  | 'active'
  | 'expired'
  | 'inactive';

export type OfferDiscountType = 'percentage' | 'fixed';
export type OfferScope =
  | 'all_orders'
  | 'all_restaurants'
  | 'selected_restaurants'
  | 'selected_products'
  | 'grocery_only';

export type EffectiveOfferStatus =
  | 'active'
  | 'scheduled'
  | 'expired'
  | 'exhausted'
  | 'inactive';

export type SubscriptionStatus = 'active' | 'expired' | 'deactivated' | 'cancelled';
export type EffectiveSubscriptionStatus =
  | 'active'
  | 'expired'
  | 'deactivated'
  | 'cancelled'
  | 'none';

export type SubscriptionPaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Bank Transfer'
  | 'Other'
  | 'Free Trial';

export type SubscriptionHistoryAction =
  | 'assigned'
  | 'trial_activated'
  | 'renewed'
  | 'upgraded'
  | 'downgraded'
  | 'extended'
  | 'deactivated'
  | 'reactivated'
  | 'cancelled';

export interface AdPricingPlan {
  planId: string;
  planTier: SubscriptionPlanTier;
  durationDays: number;
  productSlots: number;
  label: string;
  labelHi?: string;
  description?: string;
  descriptionHi?: string;
  price: number;
  isTrial: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface SponsoredAd {
  adId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantNameHi?: string;
  foodDocId?: string;
  itemId?: string;
  itemName?: string;
  itemNameHi?: string;
  itemPrice?: number;
  itemHalfPrice?: number;
  itemDiscountPrice?: number;
  itemImageUrl?: string;
  bannerHeadline?: string;
  bannerSubcopy?: string;
  bannerImageUrl?: string;
  placement: AdPlacement;
  showInFeaturedProducts?: boolean;
  showInTopFood?: boolean;
  showInFeaturedRestaurant?: boolean;
  showInHomepageBanner?: boolean;
  planId?: string;
  slotIndex?: number;
  source?: 'subscription_slot' | 'manual_ad' | 'request_ad';
  durationDays: number;
  approvalStatus: AdApprovalStatus;
  isActive: boolean;
  startAtMs: number;
  expiresAtMs: number;
  requestedByUid?: string;
  requestedByEmail?: string;
  rejectionReason?: string;
  createdByRole: 'super_admin' | 'restaurant';
  createdAtMs: number;
}

export interface RestaurantSubscription {
  restaurantId: string;
  restaurantName: string;
  planId?: string;
  planName: string;
  planNameHi?: string;
  planTier: SubscriptionPlanTier;
  status: SubscriptionStatus;
  startAtMs: number;
  expiresAtMs: number;
  durationDays: number;
  allowedSlots: number;
  isTrial: boolean;
  freeTrialUsed: boolean;
  freeTrialUsedAtMs?: number;
  paymentAmount: number;
  paymentMethod: SubscriptionPaymentMethod;
  transactionId?: string;
  adminNotes?: string;
  assignedByUid: string;
  assignedByEmail?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SubscriptionHistoryEntry {
  historyId: string;
  restaurantId: string;
  restaurantName: string;
  action: SubscriptionHistoryAction;
  planId?: string;
  planName: string;
  planTier: SubscriptionPlanTier;
  isTrial: boolean;
  durationDays: number;
  allowedSlots: number;
  startAtMs: number;
  expiresAtMs: number;
  paymentAmount: number;
  paymentMethod: SubscriptionPaymentMethod;
  transactionId?: string;
  adminNotes?: string;
  performedByUid: string;
  performedByEmail?: string;
  createdAtMs: number;
}

export interface SponsoredAdBilling {
  adId: string;
  restaurantId: string;
  planId?: string;
  planLabel?: string;
  durationDays: number;
  price: number;
  paymentStatus: AdPaymentStatus;
  paymentNote?: string;
}

export interface AdMetrics {
  adId: string;
  restaurantId: string;
  impressions: number;
  clicks: number;
  ordersCount: number;
  attributedRevenue: number;
}

export interface PromotionalOffer {
  offerId: string;
  title: string;
  titleHi?: string;
  description?: string;
  descriptionHi?: string;
  bannerUrl?: string;
  discountType: OfferDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderAmount: number;
  scope: OfferScope;
  applicableRestaurantIds: string[];
  applicableProductKeys: string[];
  couponCode?: string;
  maxUsageLimit: number;
  perCustomerLimit: number;
  usedCount: number;
  startAtMs: number;
  expiresAtMs: number;
  isActive: boolean;
}

export interface CartEvaluationEntry {
  shopId: string;
  itemId: string;
  lineTotal: number;
}

export interface OfferEligibilityResult {
  eligible: boolean;
  reasonEn?: string;
  reasonHi?: string;
  applicableSubtotal: number;
  discountAmount: number;
}

export const PREDEFINED_PLAN_IDS = [
  'plan_basic',
  'plan_standard',
  'plan_premium',
  'plan_trial',
] as const;

export type PredefinedPlanId = (typeof PREDEFINED_PLAN_IDS)[number];

export const DEFAULT_AD_PRICING_PLANS: AdPricingPlan[] = [
  {
    planId: 'plan_basic',
    planTier: 'basic',
    durationDays: 7,
    productSlots: 1,
    label: 'Basic Plan',
    labelHi: 'बेसिक प्लान',
    description: '1 sponsored product slot for 7 days.',
    descriptionHi: '7 दिनों के लिए 1 प्रायोजित उत्पाद स्लॉट।',
    price: 199,
    isTrial: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    planId: 'plan_standard',
    planTier: 'standard',
    durationDays: 7,
    productSlots: 3,
    label: 'Standard Plan',
    labelHi: 'स्टैंडर्ड प्लान',
    description: '3 sponsored product slots for 7 days.',
    descriptionHi: '7 दिनों के लिए 3 प्रायोजित उत्पाद स्लॉट।',
    price: 349,
    isTrial: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    planId: 'plan_premium',
    planTier: 'premium',
    durationDays: 7,
    productSlots: 5,
    label: 'Premium Plan',
    labelHi: 'प्रीमियम प्लान',
    description: '5 sponsored product slots for 7 days.',
    descriptionHi: '7 दिनों के लिए 5 प्रायोजित उत्पाद स्लॉट।',
    price: 599,
    isTrial: false,
    isActive: true,
    sortOrder: 3,
  },
  {
    planId: 'plan_trial',
    planTier: 'trial',
    durationDays: 7,
    productSlots: 1,
    label: 'Free Trial',
    labelHi: 'फ्री ट्रायल',
    description: '1 sponsored product slot for 7 days (once per restaurant).',
    descriptionHi: '7 दिनों के लिए 1 प्रायोजित उत्पाद स्लॉट (प्रति रेस्टोरेंट केवल एक बार)।',
    price: 0,
    isTrial: true,
    isActive: true,
    sortOrder: 4,
  },
];

export function mapLegacyTierToPredefined(
  tier: unknown,
  isTrial: boolean,
  slots: number,
  price: number
): 'trial' | 'basic' | 'standard' | 'premium' {
  if (isTrial || tier === 'trial' || price === 0) return 'trial';
  if (tier === 'basic' || tier === 'standard' || tier === 'premium') return tier;
  if (slots >= 5) return 'premium';
  if (slots >= 3) return 'standard';
  return 'basic';
}

export function adHasPlacement(ad: SponsoredAd, placement: AdPlacement): boolean {
  if (ad.placement === placement) return true;
  if (placement === 'featured_products' && ad.showInFeaturedProducts) return true;
  if (placement === 'top_food' && ad.showInTopFood) return true;
  if (placement === 'featured_restaurant' && ad.showInFeaturedRestaurant) return true;
  if (placement === 'homepage_banner' && ad.showInHomepageBanner) return true;
  return false;
}

export function getEffectiveAdStatus(ad: SponsoredAd, nowMs = Date.now()): EffectiveAdStatus {
  if (ad.approvalStatus === 'rejected') return 'rejected';
  if (ad.approvalStatus === 'pending') return 'pending';
  if (nowMs >= ad.expiresAtMs) return 'expired';
  if (!ad.isActive) return 'inactive';
  if (nowMs < ad.startAtMs) return 'scheduled';
  return 'active';
}

export function getEffectiveOfferStatus(
  offer: PromotionalOffer,
  nowMs = Date.now()
): EffectiveOfferStatus {
  if (nowMs >= offer.expiresAtMs) return 'expired';
  if (!offer.isActive) return 'inactive';
  if (offer.maxUsageLimit > 0 && offer.usedCount >= offer.maxUsageLimit) return 'exhausted';
  if (nowMs < offer.startAtMs) return 'scheduled';
  return 'active';
}

export function getEffectiveSubscriptionStatus(
  sub: RestaurantSubscription | null | undefined,
  nowMs = Date.now()
): EffectiveSubscriptionStatus {
  if (!sub) return 'none';
  if (sub.status === 'cancelled') return 'cancelled';
  if (sub.status === 'deactivated') return 'deactivated';
  if (sub.status === 'expired' || nowMs >= sub.expiresAtMs) return 'expired';
  return 'active';
}

export function getSubscriptionRemainingDays(
  sub: RestaurantSubscription | null | undefined,
  nowMs = Date.now()
): number {
  if (!sub || getEffectiveSubscriptionStatus(sub, nowMs) !== 'active') return 0;
  return Math.max(0, Math.ceil((sub.expiresAtMs - nowMs) / 86_400_000));
}

export function getUsedSlotsForRestaurant(
  ads: SponsoredAd[],
  sub: RestaurantSubscription | null | undefined,
  nowMs = Date.now()
): SponsoredAd[] {
  if (!sub || getEffectiveSubscriptionStatus(sub, nowMs) !== 'active') return [];
  return ads.filter(
    (ad) =>
      ad.restaurantId === sub.restaurantId &&
      ad.source === 'subscription_slot' &&
      typeof ad.slotIndex === 'number' &&
      ad.slotIndex >= 1 &&
      ad.slotIndex <= sub.allowedSlots &&
      ad.approvalStatus === 'approved' &&
      ad.isActive &&
      nowMs < ad.expiresAtMs
  );
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function inferTier(raw: unknown, isTrial: boolean, slots: number, price: number): SubscriptionPlanTier {
  if (
    raw === 'trial' ||
    raw === 'basic' ||
    raw === 'standard' ||
    raw === 'premium' ||
    raw === 'custom'
  ) {
    return raw;
  }
  if (isTrial || price === 0) return 'trial';
  if (slots >= 5) return 'premium';
  if (slots >= 3) return 'standard';
  return 'basic';
}

function mapAdDoc(id: string, d: Record<string, unknown>): SponsoredAd {
  const placementRaw = String(d.placement || 'featured_products');
  const placement: AdPlacement =
    placementRaw === 'top_food' ||
    placementRaw === 'featured_restaurant' ||
    placementRaw === 'homepage_banner'
      ? placementRaw
      : 'featured_products';

  const approvalRaw = String(d.approvalStatus || 'pending');
  const approvalStatus: AdApprovalStatus =
    approvalRaw === 'approved' || approvalRaw === 'rejected' ? approvalRaw : 'pending';

  const sourceRaw = String(d.source || '');
  const source: SponsoredAd['source'] =
    sourceRaw === 'subscription_slot' || sourceRaw === 'manual_ad' || sourceRaw === 'request_ad'
      ? sourceRaw
      : undefined;

  return {
    adId: String(d.adId || id),
    restaurantId: String(d.restaurantId || ''),
    restaurantName: String(d.restaurantName || ''),
    restaurantNameHi: typeof d.restaurantNameHi === 'string' ? d.restaurantNameHi : undefined,
    foodDocId: typeof d.foodDocId === 'string' ? d.foodDocId : undefined,
    itemId: typeof d.itemId === 'string' ? d.itemId : undefined,
    itemName: typeof d.itemName === 'string' ? d.itemName : undefined,
    itemNameHi: typeof d.itemNameHi === 'string' ? d.itemNameHi : undefined,
    itemPrice: typeof d.itemPrice === 'number' ? d.itemPrice : undefined,
    itemHalfPrice: typeof d.itemHalfPrice === 'number' ? d.itemHalfPrice : undefined,
    itemDiscountPrice: typeof d.itemDiscountPrice === 'number' ? d.itemDiscountPrice : undefined,
    itemImageUrl: typeof d.itemImageUrl === 'string' ? d.itemImageUrl : undefined,
    bannerHeadline: typeof d.bannerHeadline === 'string' ? d.bannerHeadline : undefined,
    bannerSubcopy: typeof d.bannerSubcopy === 'string' ? d.bannerSubcopy : undefined,
    bannerImageUrl: typeof d.bannerImageUrl === 'string' ? d.bannerImageUrl : undefined,
    placement,
    showInFeaturedProducts: Boolean(d.showInFeaturedProducts),
    showInTopFood: Boolean(d.showInTopFood),
    showInFeaturedRestaurant: Boolean(d.showInFeaturedRestaurant),
    showInHomepageBanner: Boolean(d.showInHomepageBanner),
    planId: typeof d.planId === 'string' ? d.planId : undefined,
    slotIndex: typeof d.slotIndex === 'number' ? d.slotIndex : undefined,
    source,
    durationDays: Number(d.durationDays || 1),
    approvalStatus,
    isActive: Boolean(d.isActive),
    startAtMs: toMs(d.startAt),
    expiresAtMs: toMs(d.expiresAt),
    requestedByUid: typeof d.requestedByUid === 'string' ? d.requestedByUid : undefined,
    requestedByEmail: typeof d.requestedByEmail === 'string' ? d.requestedByEmail : undefined,
    rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined,
    createdByRole: d.createdByRole === 'restaurant' ? 'restaurant' : 'super_admin',
    createdAtMs: toMs(d.createdAt),
  };
}

function mapSubscriptionDoc(id: string, d: Record<string, unknown>): RestaurantSubscription {
  const statusRaw = String(d.status || 'active');
  const status: SubscriptionStatus =
    statusRaw === 'expired' || statusRaw === 'deactivated' || statusRaw === 'cancelled'
      ? statusRaw
      : 'active';

  const methodRaw = String(d.paymentMethod || 'UPI');
  const paymentMethod: SubscriptionPaymentMethod =
    methodRaw === 'Cash' ||
    methodRaw === 'UPI' ||
    methodRaw === 'Bank Transfer' ||
    methodRaw === 'Other' ||
    methodRaw === 'Free Trial'
      ? methodRaw
      : 'Other';

  const isTrial = Boolean(d.isTrial);
  const allowedSlots = Math.max(1, Math.min(50, Math.round(Number(d.allowedSlots || 1))));
  const paymentAmount = Math.max(0, Number(d.paymentAmount || 0));

  return {
    restaurantId: String(d.restaurantId || id),
    restaurantName: String(d.restaurantName || id),
    planId: typeof d.planId === 'string' ? d.planId : undefined,
    planName: String(d.planName || 'Subscription'),
    planNameHi: typeof d.planNameHi === 'string' ? d.planNameHi : undefined,
    planTier: inferTier(d.planTier, isTrial, allowedSlots, paymentAmount),
    status,
    startAtMs: toMs(d.startAt),
    expiresAtMs: toMs(d.expiresAt),
    durationDays: Math.max(1, Math.round(Number(d.durationDays || 7))),
    allowedSlots,
    isTrial,
    freeTrialUsed: Boolean(d.freeTrialUsed),
    freeTrialUsedAtMs: d.freeTrialUsedAt ? toMs(d.freeTrialUsedAt) : undefined,
    paymentAmount,
    paymentMethod,
    transactionId: typeof d.transactionId === 'string' ? d.transactionId : undefined,
    adminNotes: typeof d.adminNotes === 'string' ? d.adminNotes : undefined,
    assignedByUid: String(d.assignedByUid || ''),
    assignedByEmail: typeof d.assignedByEmail === 'string' ? d.assignedByEmail : undefined,
    createdAtMs: toMs(d.createdAt),
    updatedAtMs: toMs(d.updatedAt),
  };
}

function mapSubscriptionHistoryDoc(id: string, d: Record<string, unknown>): SubscriptionHistoryEntry {
  const actionRaw = String(d.action || 'assigned');
  const action: SubscriptionHistoryAction =
    actionRaw === 'trial_activated' ||
    actionRaw === 'renewed' ||
    actionRaw === 'upgraded' ||
    actionRaw === 'downgraded' ||
    actionRaw === 'extended' ||
    actionRaw === 'deactivated' ||
    actionRaw === 'reactivated' ||
    actionRaw === 'cancelled'
      ? actionRaw
      : 'assigned';

  const methodRaw = String(d.paymentMethod || 'UPI');
  const paymentMethod: SubscriptionPaymentMethod =
    methodRaw === 'Cash' ||
    methodRaw === 'UPI' ||
    methodRaw === 'Bank Transfer' ||
    methodRaw === 'Other' ||
    methodRaw === 'Free Trial'
      ? methodRaw
      : 'Other';

  const isTrial = Boolean(d.isTrial);
  const allowedSlots = Math.max(1, Math.min(50, Math.round(Number(d.allowedSlots || 1))));
  const paymentAmount = Math.max(0, Number(d.paymentAmount || 0));

  return {
    historyId: String(d.historyId || id),
    restaurantId: String(d.restaurantId || ''),
    restaurantName: String(d.restaurantName || ''),
    action,
    planId: typeof d.planId === 'string' ? d.planId : undefined,
    planName: String(d.planName || 'Subscription'),
    planTier: inferTier(d.planTier, isTrial, allowedSlots, paymentAmount),
    isTrial,
    durationDays: Math.max(1, Math.round(Number(d.durationDays || 7))),
    allowedSlots,
    startAtMs: toMs(d.startAt),
    expiresAtMs: toMs(d.expiresAt),
    paymentAmount,
    paymentMethod,
    transactionId: typeof d.transactionId === 'string' ? d.transactionId : undefined,
    adminNotes: typeof d.adminNotes === 'string' ? d.adminNotes : undefined,
    performedByUid: String(d.performedByUid || ''),
    performedByEmail: typeof d.performedByEmail === 'string' ? d.performedByEmail : undefined,
    createdAtMs: toMs(d.createdAt),
  };
}

function mapOfferDoc(id: string, d: Record<string, unknown>): PromotionalOffer {
  const scopeRaw = String(d.scope || 'all_orders');
  const scope: OfferScope =
    scopeRaw === 'all_restaurants' ||
    scopeRaw === 'selected_restaurants' ||
    scopeRaw === 'selected_products' ||
    scopeRaw === 'grocery_only'
      ? scopeRaw
      : 'all_orders';

  return {
    offerId: String(d.offerId || id),
    title: String(d.title || 'Special Offer'),
    titleHi: typeof d.titleHi === 'string' ? d.titleHi : undefined,
    description: typeof d.description === 'string' ? d.description : undefined,
    descriptionHi: typeof d.descriptionHi === 'string' ? d.descriptionHi : undefined,
    bannerUrl: typeof d.bannerUrl === 'string' ? d.bannerUrl : undefined,
    discountType: d.discountType === 'fixed' ? 'fixed' : 'percentage',
    discountValue: Number(d.discountValue || 0),
    maxDiscountAmount: typeof d.maxDiscountAmount === 'number' ? d.maxDiscountAmount : undefined,
    minOrderAmount: Number(d.minOrderAmount || 0),
    scope,
    applicableRestaurantIds: Array.isArray(d.applicableRestaurantIds)
      ? d.applicableRestaurantIds.map((x) => String(x))
      : [],
    applicableProductKeys: Array.isArray(d.applicableProductKeys)
      ? d.applicableProductKeys.map((x) => String(x))
      : [],
    couponCode:
      typeof d.couponCode === 'string' && d.couponCode.trim()
        ? d.couponCode.trim().toUpperCase()
        : undefined,
    maxUsageLimit: Number(d.maxUsageLimit || 0),
    perCustomerLimit: Number(d.perCustomerLimit || 0),
    usedCount: Number(d.usedCount || 0),
    startAtMs: toMs(d.startAt),
    expiresAtMs: toMs(d.expiresAt),
    isActive: Boolean(d.isActive),
  };
}

function mapSmartComboDoc(id: string, d: Record<string, unknown>): SmartComboRecord {
  const rawItems = Array.isArray(d.items) ? d.items : [];
  const items: SmartComboComponent[] = rawItems
    .map((entry): SmartComboComponent | null => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const sourceRaw = String(item.sourceType || 'restaurant');
      const sourceType: SmartComboComponent['sourceType'] =
        sourceRaw === 'grocery' || sourceRaw === 'loose_grocery' ? sourceRaw : 'restaurant';
      const shopId = String(item.shopId || '').trim();
      const productId = String(item.productId || '').trim();
      const name = String(item.name || '').trim();
      if (!shopId || !productId || !name) return null;
      return {
        sourceType,
        shopId,
        shopName: String(item.shopName || shopId),
        ...(typeof item.shopNameHi === 'string' && item.shopNameHi ? { shopNameHi: item.shopNameHi } : {}),
        productId,
        ...(typeof item.foodDocId === 'string' && item.foodDocId ? { foodDocId: item.foodDocId } : {}),
        name,
        ...(typeof item.nameHi === 'string' && item.nameHi ? { nameHi: item.nameHi } : {}),
        ...(typeof item.imageUrl === 'string' && item.imageUrl ? { imageUrl: item.imageUrl } : {}),
        unitPrice: Math.max(0, Number(item.unitPrice || 0)),
        qty: Math.max(1, Math.round(Number(item.qty || 1))),
        ...(typeof item.unitLabel === 'string' && item.unitLabel ? { unitLabel: item.unitLabel } : {}),
      };
    })
    .filter((x): x is SmartComboComponent => x !== null);

  return {
    comboId: String(d.comboId || id),
    title: String(d.title || 'Smart Combo'),
    titleHi: typeof d.titleHi === 'string' ? d.titleHi : undefined,
    description: typeof d.description === 'string' ? d.description : undefined,
    descriptionHi: typeof d.descriptionHi === 'string' ? d.descriptionHi : undefined,
    imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
    items,
    originalTotalPrice: Number(d.originalTotalPrice || 0),
    comboPrice: Number(d.comboPrice || 0),
    savingsAmount: Number(d.savingsAmount || 0),
    discountPercent: Number(d.discountPercent || 0),
    commissionRateOverride:
      typeof d.commissionRateOverride === 'number' && Number.isFinite(d.commissionRateOverride)
        ? d.commissionRateOverride
        : undefined,
    isPublished: Boolean(d.isPublished),
    isActive: Boolean(d.isActive),
    sortOrder: typeof d.sortOrder === 'number' && Number.isFinite(d.sortOrder) ? d.sortOrder : 10,
    createdByUid: typeof d.createdByUid === 'string' ? d.createdByUid : undefined,
    updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : undefined,
    createdAtMs: toMs(d.createdAt),
    updatedAtMs: toMs(d.updatedAt),
  };
}

export interface AssignSubscriptionPayload {
  restaurantId: string;
  mode: SubscriptionHistoryAction;
  plan?: AdPricingPlan | null;
  durationDays?: number;
  allowedSlots?: number;
  startAtMs?: number;
  expiresAtMs?: number;
  paymentAmount?: number;
  paymentMethod?: SubscriptionPaymentMethod;
  transactionId?: string;
  adminNotes?: string;
}

interface MarketingContextValue {
  adPricingPlans: AdPricingPlan[];
  predefinedSubscriptionPlans: AdPricingPlan[];
  activePricingPlans: AdPricingPlan[];
  publicApprovedAds: SponsoredAd[];
  liveSponsoredAds: SponsoredAd[];
  adminSponsoredAds: SponsoredAd[];
  myRestaurantAds: SponsoredAd[];
  adBillingMap: Record<string, SponsoredAdBilling>;
  adMetricsMap: Record<string, AdMetrics>;
  allSubscriptionsMap: Record<string, RestaurantSubscription>;
  myRestaurantSubscription: RestaurantSubscription | null;
  subscriptionHistory: SubscriptionHistoryEntry[];
  allOffers: PromotionalOffer[];
  activeCustomerOffers: PromotionalOffer[];
  myOfferUsageCounts: Record<string, number>;
  smartCombos: SmartComboRecord[];
  evaluatedAllCombos: EvaluatedSmartCombo[];
  availableCustomerCombos: EvaluatedSmartCombo[];
  nowMs: number;
  // Pricing & Subscription Plans mutations (Super Admin)
  initializeDefaultAdPricingPlans: () => Promise<void>;
  saveAdPricingPlan: (plan: {
    planId?: string;
    planTier?: SubscriptionPlanTier;
    durationDays: number;
    productSlots?: number;
    label: string;
    labelHi?: string;
    description?: string;
    descriptionHi?: string;
    price: number;
    isTrial?: boolean;
    isActive: boolean;
    sortOrder?: number;
  }) => Promise<void>;
  deleteAdPricingPlan: (planId: string) => Promise<void>;
  // Super Admin Manual Subscription Management
  assignOrUpdateSubscription: (payload: AssignSubscriptionPayload) => Promise<void>;
  // Restaurant Owner Sponsored Product Slot Management
  saveRestaurantSponsoredSlot: (payload: {
    restaurantId: string;
    slotIndex: number;
    foodDocId: string;
    itemId: string;
    itemName: string;
    itemNameHi?: string;
    itemPrice?: number;
    itemHalfPrice?: number;
    itemDiscountPrice?: number;
    itemImageUrl?: string;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    bannerHeadline?: string;
    bannerSubcopy?: string;
  }) => Promise<string>;
  toggleRestaurantSponsoredSlotActive: (
    restaurantId: string,
    slotIndex: number,
    isActive: boolean
  ) => Promise<void>;
  // Legacy / Request Sponsorship Support
  submitRestaurantSponsorshipRequest: (payload: {
    restaurantId: string;
    restaurantName: string;
    restaurantNameHi?: string;
    foodDocId?: string;
    itemId?: string;
    itemName?: string;
    itemNameHi?: string;
    itemPrice?: number;
    itemHalfPrice?: number;
    itemDiscountPrice?: number;
    itemImageUrl?: string;
    bannerHeadline?: string;
    bannerSubcopy?: string;
    bannerImageUrl?: string;
    placement: AdPlacement;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    showInFeaturedRestaurant?: boolean;
    showInHomepageBanner?: boolean;
    plan: AdPricingPlan;
  }) => Promise<string>;
  cancelPendingRestaurantAd: (adId: string) => Promise<void>;
  // Super Admin Manual Sponsorship CRUD
  createManualSponsoredAd: (payload: {
    restaurantId: string;
    restaurantName: string;
    restaurantNameHi?: string;
    foodDocId?: string;
    itemId?: string;
    itemName?: string;
    itemNameHi?: string;
    itemPrice?: number;
    itemHalfPrice?: number;
    itemDiscountPrice?: number;
    itemImageUrl?: string;
    bannerHeadline?: string;
    bannerSubcopy?: string;
    bannerImageUrl?: string;
    placement: AdPlacement;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    showInFeaturedRestaurant?: boolean;
    showInHomepageBanner?: boolean;
    slotIndex?: number;
    source?: 'subscription_slot' | 'manual_ad';
    durationDays: number;
    price: number;
    paymentStatus: AdPaymentStatus;
    paymentNote?: string;
    startAtMs: number;
    expiresAtMs: number;
    isActive: boolean;
  }) => Promise<string>;
  updateSponsoredAdAdmin: (payload: {
    adId: string;
    placement?: AdPlacement;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    showInFeaturedRestaurant?: boolean;
    showInHomepageBanner?: boolean;
    slotIndex?: number | null;
    source?: 'subscription_slot' | 'manual_ad' | 'request_ad';
    approvalStatus?: AdApprovalStatus;
    isActive?: boolean;
    startAtMs?: number;
    expiresAtMs?: number;
    rejectionReason?: string;
    bannerHeadline?: string;
    bannerSubcopy?: string;
    bannerImageUrl?: string;
    price?: number;
    paymentStatus?: AdPaymentStatus;
    paymentNote?: string;
  }) => Promise<void>;
  deleteSponsoredAdAdmin: (adId: string) => Promise<void>;
  // Analytics tracking
  trackAdImpression: (adId: string) => void;
  trackAdClick: (adId: string) => void;
  recordSponsoredOrderAttribution: (
    items: Array<{ shopId: string; itemId: string; lineTotal: number }>
  ) => Promise<void>;
  // Offers CRUD & Redemption
  saveOfferAdmin: (payload: {
    offerId?: string;
    title: string;
    titleHi?: string;
    description?: string;
    descriptionHi?: string;
    bannerUrl?: string;
    discountType: OfferDiscountType;
    discountValue: number;
    maxDiscountAmount?: number;
    minOrderAmount: number;
    scope: OfferScope;
    applicableRestaurantIds: string[];
    applicableProductKeys: string[];
    couponCode?: string;
    maxUsageLimit: number;
    perCustomerLimit: number;
    startAtMs: number;
    expiresAtMs: number;
    isActive: boolean;
  }) => Promise<string>;
  toggleOfferActiveAdmin: (offerId: string, nextActive: boolean) => Promise<void>;
  deleteOfferAdmin: (offerId: string) => Promise<void>;
  evaluateOfferForCart: (
    offer: PromotionalOffer,
    entries: CartEvaluationEntry[]
  ) => OfferEligibilityResult;
  redeemOfferForOrder: (payload: {
    offerId: string;
    orderId?: string;
    couponCode?: string;
    discountAmount: number;
    orderSubtotal: number;
  }) => Promise<void>;
  // Smart Combos CRUD (Super Admin Only)
  saveSmartComboAdmin: (payload: {
    comboId?: string;
    title: string;
    titleHi?: string;
    description?: string;
    descriptionHi?: string;
    imageUrl?: string;
    items: SmartComboComponent[];
    comboPrice: number;
    commissionRateOverride?: number;
    isPublished: boolean;
    isActive: boolean;
    sortOrder?: number;
  }) => Promise<string>;
  toggleSmartComboPublishAdmin: (comboId: string, nextPublished: boolean) => Promise<void>;
  toggleSmartComboActiveAdmin: (comboId: string, nextActive: boolean) => Promise<void>;
  deleteSmartComboAdmin: (comboId: string) => Promise<void>;
}

const MarketingContext = createContext<MarketingContextValue | null>(null);

export function MarketingProvider({ children }: { children: React.ReactNode }) {
  const { user, isSuperAdmin, isRestaurantAdmin, adminRestaurantId, authReady } = useAuth();
  const { allGroceryItems, allLooseGroceryItems, allRestaurants } = useStoreConfig();

  const [adPricingPlans, setAdPricingPlans] = useState<AdPricingPlan[]>([]);
  const [publicApprovedAds, setPublicApprovedAds] = useState<SponsoredAd[]>([]);
  const [adminSponsoredAds, setAdminSponsoredAds] = useState<SponsoredAd[]>([]);
  const [myRestaurantAds, setMyRestaurantAds] = useState<SponsoredAd[]>([]);
  const [adBillingMap, setAdBillingMap] = useState<Record<string, SponsoredAdBilling>>({});
  const [adMetricsMap, setAdMetricsMap] = useState<Record<string, AdMetrics>>({});
  const [allSubscriptionsMap, setAllSubscriptionsMap] = useState<
    Record<string, RestaurantSubscription>
  >({});
  const [myRestaurantSubscription, setMyRestaurantSubscription] =
    useState<RestaurantSubscription | null>(null);
  const [subscriptionHistory, setSubscriptionHistory] = useState<SubscriptionHistoryEntry[]>([]);
  const [allOffers, setAllOffers] = useState<PromotionalOffer[]>([]);
  const [myOfferUsageCounts, setMyOfferUsageCounts] = useState<Record<string, number>>({});
  const [smartCombos, setSmartCombos] = useState<SmartComboRecord[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Math.floor(Date.now() / 60_000) * 60_000);

  const impressedSessionRef = useRef<Set<string>>(new Set());

  const hasScheduledMarketingItems =
    publicApprovedAds.length > 0 ||
    allOffers.length > 0 ||
    smartCombos.length > 0 ||
    Object.keys(allSubscriptionsMap).length > 0;

  // Refresh clock at minute boundaries when ads/offers/subscriptions exist so expired items vanish automatically
  useEffect(() => {
    const syncNow = () => {
      const bucket = Math.floor(Date.now() / 60_000) * 60_000;
      setNowMs((prev) => (prev === bucket ? prev : bucket));
    };
    const onFocus = () => syncNow();
    window.addEventListener('focus', onFocus);
    if (!hasScheduledMarketingItems) {
      return () => {
        window.removeEventListener('focus', onFocus);
      };
    }
    const id = window.setInterval(syncNow, 30_000);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [hasScheduledMarketingItems]);

  // 1. Dynamic Subscription & Ad Pricing Plans (public read)
  useEffect(() => {
    const q = query(collection(db, 'adPricingPlans'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AdPricingPlan[] = snap.docs
          .map((d) => {
            const data = d.data();
            const price = Number(data.price || 0);
            const productSlots =
              typeof data.productSlots === 'number' && data.productSlots >= 1
                ? Math.round(data.productSlots)
                : price >= 500
                ? 5
                : price >= 300
                ? 3
                : 1;
            const isTrial = Boolean(data.isTrial || data.planTier === 'trial');
            return {
              planId: String(data.planId || d.id),
              planTier: inferTier(data.planTier, isTrial, productSlots, price),
              durationDays: Math.max(1, Math.round(Number(data.durationDays || 7))),
              productSlots,
              label: String(data.label || ''),
              labelHi: typeof data.labelHi === 'string' ? data.labelHi : undefined,
              description: typeof data.description === 'string' ? data.description : undefined,
              descriptionHi:
                typeof data.descriptionHi === 'string' ? data.descriptionHi : undefined,
              price,
              isTrial,
              isActive: Boolean(data.isActive),
              sortOrder: Number(data.sortOrder ?? 10),
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.price - b.price || a.durationDays - b.durationDays);
        setAdPricingPlans(list);
      },
      (err) => {
        console.warn('Could not load adPricingPlans:', err);
      }
    );
    return () => unsub();
  }, []);

  // 2. Public Approved & Active Sponsored Ads (Storefront)
  useEffect(() => {
    const q = query(
      collection(db, 'sponsoredAds'),
      where('approvalStatus', '==', 'approved'),
      where('isActive', '==', true),
      limit(150)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => mapAdDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setPublicApprovedAds(list);
      },
      (err) => {
        console.warn('Could not load active sponsoredAds:', err);
      }
    );
    return () => unsub();
  }, []);

  // 3. Super Admin Full Sponsored Ads
  useEffect(() => {
    if (!authReady || !user || !isSuperAdmin) {
      setAdminSponsoredAds([]);
      return;
    }
    const q = query(collection(db, 'sponsoredAds'), limit(250));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => mapAdDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAdminSponsoredAds(list);
      },
      (err) => {
        console.warn('Failed to listen admin sponsoredAds:', err);
      }
    );
    return () => unsub();
  }, [authReady, user, isSuperAdmin]);

  // 4. Restaurant Partner Own Sponsored Ads (strictly scoped to own restaurantId)
  useEffect(() => {
    if (!authReady || !user || isSuperAdmin || !isRestaurantAdmin || !adminRestaurantId) {
      setMyRestaurantAds([]);
      return;
    }
    const q = query(
      collection(db, 'sponsoredAds'),
      where('restaurantId', '==', adminRestaurantId),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => mapAdDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => (a.slotIndex ?? 99) - (b.slotIndex ?? 99) || b.createdAtMs - a.createdAtMs);
        setMyRestaurantAds(list);
      },
      (err) => {
        console.warn('Failed to listen restaurant ads:', err);
      }
    );
    return () => unsub();
  }, [authReady, user, isSuperAdmin, isRestaurantAdmin, adminRestaurantId]);

  // 5. Private Billing & Ad Metrics (ONLY for Super Admin or owning Restaurant Partner)
  useEffect(() => {
    if (!authReady || !user || (!isSuperAdmin && !(isRestaurantAdmin && adminRestaurantId))) {
      setAdBillingMap({});
      setAdMetricsMap({});
      return;
    }

    const billingQ = isSuperAdmin
      ? query(collection(db, 'sponsoredAdBilling'), limit(200))
      : query(
          collection(db, 'sponsoredAdBilling'),
          where('restaurantId', '==', adminRestaurantId),
          limit(100)
        );

    const metricsQ = isSuperAdmin
      ? query(collection(db, 'adMetrics'), limit(200))
      : query(
          collection(db, 'adMetrics'),
          where('restaurantId', '==', adminRestaurantId),
          limit(100)
        );

    const unsubBilling = onSnapshot(
      billingQ,
      (snap) => {
        const map: Record<string, SponsoredAdBilling> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          const paymentStatus: AdPaymentStatus =
            data.paymentStatus === 'paid' || data.paymentStatus === 'waived'
              ? data.paymentStatus
              : 'pending';
          map[d.id] = {
            adId: String(data.adId || d.id),
            restaurantId: String(data.restaurantId || ''),
            planId: typeof data.planId === 'string' ? data.planId : undefined,
            planLabel: typeof data.planLabel === 'string' ? data.planLabel : undefined,
            durationDays: Number(data.durationDays || 1),
            price: Number(data.price || 0),
            paymentStatus,
            paymentNote: typeof data.paymentNote === 'string' ? data.paymentNote : undefined,
          };
        });
        setAdBillingMap(map);
      },
      (err) => {
        console.warn('Failed to listen ad billing:', err);
      }
    );

    const unsubMetrics = onSnapshot(
      metricsQ,
      (snap) => {
        const map: Record<string, AdMetrics> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          map[d.id] = {
            adId: String(data.adId || d.id),
            restaurantId: String(data.restaurantId || ''),
            impressions: Number(data.impressions || 0),
            clicks: Number(data.clicks || 0),
            ordersCount: Number(data.ordersCount || 0),
            attributedRevenue: Number(data.attributedRevenue || 0),
          };
        });
        setAdMetricsMap(map);
      },
      (err) => {
        console.warn('Failed to listen ad metrics:', err);
      }
    );

    return () => {
      unsubBilling();
      unsubMetrics();
    };
  }, [authReady, user, isSuperAdmin, isRestaurantAdmin, adminRestaurantId]);

  // 5B. Restaurant Subscriptions & History (Strictly Super Admin or Own Restaurant Partner)
  useEffect(() => {
    if (!authReady || !user || (!isSuperAdmin && !(isRestaurantAdmin && adminRestaurantId))) {
      setAllSubscriptionsMap({});
      setMyRestaurantSubscription(null);
      setSubscriptionHistory([]);
      return;
    }

    if (isSuperAdmin) {
      const unsubSubs = onSnapshot(
        query(collection(db, 'restaurantSubscriptions'), limit(150)),
        (snap) => {
          const next: Record<string, RestaurantSubscription> = {};
          snap.docs.forEach((d) => {
            next[d.id] = mapSubscriptionDoc(d.id, d.data() as Record<string, unknown>);
          });
          setAllSubscriptionsMap(next);
          if (adminRestaurantId && next[adminRestaurantId]) {
            setMyRestaurantSubscription(next[adminRestaurantId]);
          } else {
            setMyRestaurantSubscription(null);
          }
        },
        (err) => {
          console.warn('Failed to listen restaurantSubscriptions:', err);
        }
      );

      const unsubHistory = onSnapshot(
        query(collection(db, 'subscriptionHistory'), limit(300)),
        (snap) => {
          const list = snap.docs.map((d) =>
            mapSubscriptionHistoryDoc(d.id, d.data() as Record<string, unknown>)
          );
          list.sort((a, b) => b.createdAtMs - a.createdAtMs);
          setSubscriptionHistory(list);
        },
        (err) => {
          console.warn('Failed to listen subscriptionHistory:', err);
        }
      );

      return () => {
        unsubSubs();
        unsubHistory();
      };
    }

    // Restaurant Owner: strictly scoped to own restaurantId doc & history
    const restId = adminRestaurantId!;
    const unsubMySub = onSnapshot(
      doc(db, 'restaurantSubscriptions', restId),
      (snap) => {
        if (!snap.exists()) {
          setMyRestaurantSubscription(null);
          setAllSubscriptionsMap({});
          return;
        }
        const mapped = mapSubscriptionDoc(snap.id, snap.data() as Record<string, unknown>);
        setMyRestaurantSubscription(mapped);
        setAllSubscriptionsMap({ [restId]: mapped });
      },
      (err) => {
        console.warn('Failed to listen own restaurantSubscription:', err);
      }
    );

    const unsubMyHist = onSnapshot(
      query(
        collection(db, 'subscriptionHistory'),
        where('restaurantId', '==', restId),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs.map((d) =>
          mapSubscriptionHistoryDoc(d.id, d.data() as Record<string, unknown>)
        );
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setSubscriptionHistory(list);
      },
      (err) => {
        console.warn('Failed to listen own subscriptionHistory:', err);
      }
    );

    return () => {
      unsubMySub();
      unsubMyHist();
    };
  }, [authReady, user, isSuperAdmin, isRestaurantAdmin, adminRestaurantId]);

  // 6. Promotional Offers
  useEffect(() => {
    const q = query(collection(db, 'offers'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => mapOfferDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => b.startAtMs - a.startAtMs);
        setAllOffers(list);
      },
      (err) => {
        console.warn('Could not load offers:', err);
      }
    );
    return () => unsub();
  }, []);

  // 7. Customer's Own Offer Usage Counts (from offerRedemptions)
  useEffect(() => {
    if (!authReady || !user) {
      setMyOfferUsageCounts({});
      return;
    }
    const q = query(
      collection(db, 'offerRedemptions'),
      where('userId', '==', user.uid),
      limit(200)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const counts: Record<string, number> = {};
        snap.docs.forEach((d) => {
          const oid = String(d.data()?.offerId || '');
          if (oid) counts[oid] = (counts[oid] || 0) + 1;
        });
        setMyOfferUsageCounts(counts);
      },
      (err) => {
        console.warn('Could not load user offer redemptions:', err);
      }
    );
    return () => unsub();
  }, [authReady, user]);

  // 8. Smart Combos (All for Super Admin, Published+Active for Storefront)
  useEffect(() => {
    const q = isSuperAdmin
      ? query(collection(db, 'smartCombos'), limit(100))
      : query(
          collection(db, 'smartCombos'),
          where('isPublished', '==', true),
          where('isActive', '==', true),
          limit(100)
        );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => mapSmartComboDoc(d.id, d.data() as Record<string, unknown>));
        list.sort(
          (a, b) => (a.sortOrder ?? 10) - (b.sortOrder ?? 10) || (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
        );
        setSmartCombos(list);
      },
      (err) => {
        console.warn('Could not load smartCombos:', err);
      }
    );
    return () => unsub();
  }, [isSuperAdmin]);

  // Fixed 4 predefined subscription plans (Basic, Standard, Premium, Free Trial), hydrated with Firestore overrides
  const predefinedSubscriptionPlans = useMemo<AdPricingPlan[]>(() => {
    return DEFAULT_AD_PRICING_PLANS.map((def) => {
      const fromDb =
        adPricingPlans.find((p) => p.planId === def.planId) ||
        adPricingPlans.find((p) => p.planTier === def.planTier);
      if (!fromDb) return def;
      return {
        ...def,
        durationDays: fromDb.durationDays,
        productSlots: fromDb.productSlots,
        price: fromDb.price,
        description: fromDb.description !== undefined ? fromDb.description : def.description,
        descriptionHi: fromDb.descriptionHi !== undefined ? fromDb.descriptionHi : def.descriptionHi,
        isActive: fromDb.isActive,
      };
    });
  }, [adPricingPlans]);

  const activePricingPlans = useMemo(
    () => predefinedSubscriptionPlans.filter((p) => p.isActive),
    [predefinedSubscriptionPlans]
  );

  // Storefront live sponsored ads gated by both ad dates AND restaurant subscription state
  const liveSponsoredAds = useMemo(() => {
    return publicApprovedAds.filter((ad) => {
      if (getEffectiveAdStatus(ad, nowMs) !== 'active') return false;
      const rest = allRestaurants.find((r) => r.id === ad.restaurantId);
      if (!rest || !rest.enabled || rest.deleted) return false;

      const subStatus = rest.subscriptionStatus;
      const subExpMs = rest.subscriptionExpiresAtMs ?? 0;
      const allowedSlots = rest.subscriptionAllowedSlots ?? 0;
      const isSubSlot = ad.source === 'subscription_slot' || ad.slotIndex !== undefined;

      if (
        subStatus === 'deactivated' ||
        subStatus === 'cancelled' ||
        subStatus === 'expired'
      ) {
        return false;
      }

      if (subStatus === 'active') {
        if (subExpMs > 0 && nowMs >= subExpMs) return false;
        if (
          isSubSlot &&
          ad.slotIndex !== undefined &&
          allowedSlots > 0 &&
          ad.slotIndex > allowedSlots
        ) {
          return false;
        }
        return true;
      }

      if (isSubSlot) return false;
      return true;
    });
  }, [publicApprovedAds, nowMs, allRestaurants]);

  const activeCustomerOffers = useMemo(
    () => allOffers.filter((offer) => getEffectiveOfferStatus(offer, nowMs) === 'active'),
    [allOffers, nowMs]
  );

  const evaluatedAllCombos = useMemo<EvaluatedSmartCombo[]>(() => {
    void nowMs; // re-evaluate on minute boundaries
    return smartCombos.map((combo) =>
      evaluateSmartCombo(combo, allGroceryItems, allLooseGroceryItems, allRestaurants)
    );
  }, [smartCombos, allGroceryItems, allLooseGroceryItems, allRestaurants, nowMs]);

  const availableCustomerCombos = useMemo<EvaluatedSmartCombo[]>(
    () => evaluatedAllCombos.filter((c) => c.isLiveAvailable),
    [evaluatedAllCombos]
  );

  // Mutations: Subscription & Pricing Plans
  const initializeDefaultAdPricingPlans = async () => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const batch = writeBatch(db);
    for (const plan of DEFAULT_AD_PRICING_PLANS) {
      batch.set(doc(db, 'adPricingPlans', plan.planId), {
        planId: plan.planId,
        planTier: plan.planTier,
        durationDays: plan.durationDays,
        productSlots: plan.productSlots,
        label: plan.label,
        labelHi: plan.labelHi || plan.label,
        description: plan.description || '',
        descriptionHi: plan.descriptionHi || '',
        price: plan.price,
        isTrial: plan.isTrial,
        isActive: plan.isActive,
        sortOrder: plan.sortOrder,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'adPricingPlans');
    }
  };

  const saveAdPricingPlan = async (plan: {
    planId?: string;
    planTier?: SubscriptionPlanTier;
    durationDays: number;
    productSlots?: number;
    label: string;
    labelHi?: string;
    description?: string;
    descriptionHi?: string;
    price: number;
    isTrial?: boolean;
    isActive: boolean;
    sortOrder?: number;
  }) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const resolvedDef =
      DEFAULT_AD_PRICING_PLANS.find((d) => d.planId === plan.planId) ||
      DEFAULT_AD_PRICING_PLANS.find((d) => d.planTier === plan.planTier);
    if (!resolvedDef) {
      throw new Error('Only Basic, Standard, Premium, and Free Trial plans are supported.');
    }

    const planId = resolvedDef.planId;
    const cleanSlots = Math.min(50, Math.max(1, Math.round(plan.productSlots ?? resolvedDef.productSlots)));
    const cleanPrice = resolvedDef.isTrial
      ? 0
      : Math.min(100000, Math.max(0, Number(plan.price) || 0));

    const payload: Record<string, unknown> = {
      planId,
      planTier: resolvedDef.planTier,
      durationDays: Math.min(365, Math.max(1, Math.round(plan.durationDays))),
      productSlots: cleanSlots,
      label: resolvedDef.label,
      labelHi: resolvedDef.labelHi || resolvedDef.label,
      ...(plan.description?.trim() ? { description: plan.description.trim().slice(0, 200) } : {}),
      ...(plan.descriptionHi?.trim()
        ? { descriptionHi: plan.descriptionHi.trim().slice(0, 200) }
        : {}),
      price: cleanPrice,
      isTrial: resolvedDef.isTrial,
      isActive: Boolean(plan.isActive),
      sortOrder: resolvedDef.sortOrder,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'adPricingPlans', planId), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `adPricingPlans/${planId}`);
    }
  };

  const deleteAdPricingPlan = async (planId: string) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    if ((PREDEFINED_PLAN_IDS as readonly string[]).includes(planId)) {
      throw new Error('Predefined subscription plans cannot be deleted. You can disable them instead.');
    }
    try {
      await deleteDoc(doc(db, 'adPricingPlans', planId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `adPricingPlans/${planId}`);
    }
  };

  // Super Admin Manual Subscription Assignment, Renewal, Upgrade, Trial & Cancellation
  const assignOrUpdateSubscription = async (payload: AssignSubscriptionPayload) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const rest = allRestaurants.find((r) => r.id === payload.restaurantId);
    if (!rest) throw new Error('Restaurant not found.');

    const subRef = doc(db, 'restaurantSubscriptions', rest.id);
    const restRef = doc(db, 'restaurants', rest.id);
    const existingSubSnap = await getDoc(subRef);
    const existingSub = existingSubSnap.exists()
      ? mapSubscriptionDoc(existingSubSnap.id, existingSubSnap.data() as Record<string, unknown>)
      : null;

    const alreadyUsedTrial = Boolean(existingSub?.freeTrialUsed || rest.freeTrialUsed);
    const isLifecycleOnly =
      payload.mode === 'deactivated' ||
      payload.mode === 'reactivated' ||
      payload.mode === 'cancelled';

    // Resolve chosen predefined plan strictly from predefinedSubscriptionPlans when assigning/renewing/upgrading/downgrading
    let resolvedPlan: AdPricingPlan | null = null;
    if (!isLifecycleOnly) {
      if (payload.plan) {
        resolvedPlan =
          predefinedSubscriptionPlans.find((p) => p.planId === payload.plan?.planId) ||
          predefinedSubscriptionPlans.find((p) => p.planTier === payload.plan?.planTier) ||
          null;
      } else if (payload.mode === 'trial_activated') {
        resolvedPlan = predefinedSubscriptionPlans.find((p) => p.isTrial) || null;
      } else if (existingSub) {
        const mappedTier = mapLegacyTierToPredefined(
          existingSub.planTier,
          existingSub.isTrial,
          existingSub.allowedSlots,
          existingSub.paymentAmount
        );
        resolvedPlan = predefinedSubscriptionPlans.find((p) => p.planTier === mappedTier) || null;
      }
      if (!resolvedPlan) {
        resolvedPlan = predefinedSubscriptionPlans.find((p) => p.planTier === 'basic') || null;
      }
    }

    const requestedTrial = Boolean(
      !isLifecycleOnly && (payload.mode === 'trial_activated' || resolvedPlan?.isTrial)
    );

    if (requestedTrial && alreadyUsedTrial) {
      throw new Error('This restaurant has already used its one-time Free Trial.');
    }

    const now = Date.now();
    let nextStatus: SubscriptionStatus = 'active';
    if (payload.mode === 'deactivated') nextStatus = 'deactivated';
    if (payload.mode === 'cancelled') nextStatus = 'cancelled';

    const nextDuration = Math.min(
      365,
      Math.max(
        1,
        Math.round(
          isLifecycleOnly
            ? existingSub?.durationDays ?? 7
            : resolvedPlan?.durationDays ?? existingSub?.durationDays ?? 7
        )
      )
    );
    const nextSlots = Math.min(
      50,
      Math.max(
        1,
        Math.round(
          isLifecycleOnly
            ? existingSub?.allowedSlots ?? 1
            : resolvedPlan?.productSlots ?? existingSub?.allowedSlots ?? 1
        )
      )
    );
    const nextIsTrial = isLifecycleOnly
      ? Boolean(existingSub?.isTrial)
      : Boolean(resolvedPlan?.isTrial);

    const nextPlanName = (
      isLifecycleOnly
        ? existingSub?.planName || 'Subscription'
        : resolvedPlan?.label || existingSub?.planName || 'Basic Plan'
    ).slice(0, 80);
    const nextPlanNameHi = (
      isLifecycleOnly
        ? existingSub?.planNameHi || ''
        : resolvedPlan?.labelHi || existingSub?.planNameHi || ''
    ).slice(0, 80);

    const nextAmount = isLifecycleOnly
      ? 0
      : nextIsTrial
      ? 0
      : Math.min(1000000, Math.max(0, Number(resolvedPlan?.price ?? existingSub?.paymentAmount ?? 0)));

    const nextTier = isLifecycleOnly
      ? existingSub?.planTier || 'basic'
      : resolvedPlan?.planTier ||
        mapLegacyTierToPredefined(existingSub?.planTier, nextIsTrial, nextSlots, nextAmount);

    const nextStartMs =
      payload.startAtMs !== undefined
        ? payload.startAtMs
        : payload.mode === 'deactivated' ||
          payload.mode === 'reactivated' ||
          payload.mode === 'cancelled' ||
          payload.mode === 'extended'
        ? existingSub?.startAtMs || now
        : now;

    let nextExpiresMs =
      payload.expiresAtMs !== undefined
        ? payload.expiresAtMs
        : nextStartMs + nextDuration * 86_400_000;

    if (
      (payload.mode === 'deactivated' ||
        payload.mode === 'reactivated' ||
        payload.mode === 'cancelled') &&
      payload.expiresAtMs === undefined &&
      existingSub
    ) {
      nextExpiresMs = existingSub.expiresAtMs;
    }

    if (nextExpiresMs <= nextStartMs) {
      nextExpiresMs = nextStartMs + Math.max(1, nextDuration) * 86_400_000;
    }

    const effectiveDuration = Math.min(
      365,
      Math.max(1, Math.round((nextExpiresMs - nextStartMs) / 86_400_000))
    );

    const nextPaymentMethod: SubscriptionPaymentMethod = nextIsTrial
      ? 'Free Trial'
      : payload.paymentMethod || existingSub?.paymentMethod || 'UPI';

    const finalFreeTrialUsed = alreadyUsedTrial || nextIsTrial;
    const startTs = Timestamp.fromMillis(nextStartMs);
    const expiresTs = Timestamp.fromMillis(nextExpiresMs);

    const resolvedPlanId = isLifecycleOnly
      ? existingSub?.planId
      : resolvedPlan?.planId || existingSub?.planId;

    const subDoc: Record<string, unknown> = {
      restaurantId: rest.id,
      restaurantName: rest.name.slice(0, 100),
      ...(resolvedPlanId ? { planId: resolvedPlanId } : {}),
      planName: nextPlanName,
      ...(nextPlanNameHi ? { planNameHi: nextPlanNameHi } : {}),
      planTier: nextTier,
      status: nextStatus,
      startAt: startTs,
      expiresAt: expiresTs,
      durationDays: effectiveDuration,
      allowedSlots: nextSlots,
      isTrial: nextIsTrial,
      freeTrialUsed: finalFreeTrialUsed,
      ...(nextIsTrial && !existingSub?.freeTrialUsedAtMs
        ? { freeTrialUsedAt: serverTimestamp() }
        : existingSub?.freeTrialUsedAtMs
        ? { freeTrialUsedAt: Timestamp.fromMillis(existingSub.freeTrialUsedAtMs) }
        : {}),
      paymentAmount: nextAmount,
      paymentMethod: nextPaymentMethod,
      ...(payload.transactionId?.trim()
        ? { transactionId: payload.transactionId.trim().slice(0, 100) }
        : {}),
      ...(payload.adminNotes?.trim()
        ? { adminNotes: payload.adminNotes.trim().slice(0, 300) }
        : {}),
      assignedByUid: user.uid,
      assignedByEmail: (user.email || '').toLowerCase().slice(0, 160),
      createdAt: existingSubSnap.exists()
        ? existingSubSnap.data().createdAt || serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const historyId = makeCleanId('subh');
    const historyDoc: Record<string, unknown> = {
      historyId,
      restaurantId: rest.id,
      restaurantName: rest.name.slice(0, 100),
      action: payload.mode,
      ...(resolvedPlanId ? { planId: resolvedPlanId } : {}),
      planName: nextPlanName,
      planTier: nextTier,
      isTrial: nextIsTrial,
      durationDays: effectiveDuration,
      allowedSlots: nextSlots,
      startAt: startTs,
      expiresAt: expiresTs,
      paymentAmount: nextAmount,
      paymentMethod: nextPaymentMethod,
      ...(payload.transactionId?.trim()
        ? { transactionId: payload.transactionId.trim().slice(0, 100) }
        : {}),
      ...(payload.adminNotes?.trim()
        ? { adminNotes: payload.adminNotes.trim().slice(0, 300) }
        : {}),
      performedByUid: user.uid,
      performedByEmail: (user.email || '').toLowerCase().slice(0, 160),
      createdAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(subRef, subDoc);
    batch.set(doc(db, 'subscriptionHistory', historyId), historyDoc);

    // Sync public non-PII subscription display gate on /restaurants/{restaurantId}
    const existingRestSnap = await getDoc(restRef);
    const gateFields = {
      subscriptionStatus: nextStatus,
      subscriptionExpiresAt: expiresTs,
      subscriptionPlanTier: nextTier,
      subscriptionAllowedSlots: nextSlots,
      freeTrialUsed: finalFreeTrialUsed,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (existingRestSnap.exists()) {
      batch.update(restRef, gateFields);
    } else {
      batch.set(restRef, {
        restaurantId: rest.id,
        name: rest.name.slice(0, 100),
        ...(rest.nameHi ? { nameHi: rest.nameHi.slice(0, 100) } : {}),
        ...(rest.description ? { description: rest.description.slice(0, 300) } : {}),
        ...(rest.phone ? { phone: rest.phone.slice(0, 25) } : {}),
        ...(rest.address ? { address: rest.address.slice(0, 200) } : {}),
        isOpen: rest.isOpen,
        openTime: rest.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
        closeTime: rest.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
        openMinutes: rest.openMinutes ?? DEFAULT_RESTAURANT_OPEN_MINUTES,
        closeMinutes: rest.closeMinutes ?? DEFAULT_RESTAURANT_CLOSE_MINUTES,
        timezone: IST_TIMEZONE,
        scheduleEnabled: true,
        manualOverride: rest.manualOverride || 'auto',
        enabled: rest.enabled,
        deleted: false,
        isCustom: rest.isCustom,
        sortOrder: rest.sortOrder,
        ...(rest.ownerEmail ? { ownerEmail: rest.ownerEmail } : {}),
        ...(rest.ownerUserId ? { ownerUserId: rest.ownerUserId } : {}),
        ...gateFields,
      });
    }

    // Keep existing subscription_slot docs aligned without deleting history
    try {
      const slotAdsSnap = await getDocs(
        query(collection(db, 'sponsoredAds'), where('restaurantId', '==', rest.id), limit(60))
      );
      slotAdsSnap.docs.forEach((slotDoc) => {
        const sd = slotDoc.data();
        if (sd.source !== 'subscription_slot') return;
        const slotIdx = typeof sd.slotIndex === 'number' ? sd.slotIndex : 99;
        if (nextStatus !== 'active' || slotIdx > nextSlots) {
          batch.update(slotDoc.ref, {
            isActive: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(slotDoc.ref, {
            expiresAt: expiresTs,
            durationDays: effectiveDuration,
            ...(payload.mode === 'reactivated' ? { isActive: true } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch {
      // Non-blocking fallback; liveSponsoredAds also gates directly via restaurant subscription status
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `restaurantSubscriptions/${rest.id}`);
    }
  };

  // Super Admin Sponsored Product Slot Management
  const saveRestaurantSponsoredSlot = async (payload: {
    restaurantId: string;
    slotIndex: number;
    foodDocId: string;
    itemId: string;
    itemName: string;
    itemNameHi?: string;
    itemPrice?: number;
    itemHalfPrice?: number;
    itemDiscountPrice?: number;
    itemImageUrl?: string;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    bannerHeadline?: string;
    bannerSubcopy?: string;
  }): Promise<string> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Unauthorized: Only Nagri Mart Super Admin can manage sponsored products and slots.');
    }

    const rest = allRestaurants.find((r) => r.id === payload.restaurantId);
    if (!rest) throw new Error('Restaurant not found.');

    const subSnap = await getDoc(doc(db, 'restaurantSubscriptions', payload.restaurantId));
    if (!subSnap.exists()) {
      throw new Error('No active subscription assigned for this restaurant.');
    }
    const sub = mapSubscriptionDoc(subSnap.id, subSnap.data() as Record<string, unknown>);
    if (getEffectiveSubscriptionStatus(sub, Date.now()) !== 'active') {
      throw new Error('Restaurant subscription is expired or deactivated.');
    }

    const slotIdx = Math.round(payload.slotIndex);
    if (slotIdx < 1 || slotIdx > sub.allowedSlots) {
      throw new Error(
        `Slot ${slotIdx} exceeds the restaurant's plan limit (${sub.allowedSlots} sponsored product slots).`
      );
    }

    if (!payload.foodDocId.startsWith(`${payload.restaurantId}_`)) {
      throw new Error('You can only sponsor dishes from your own restaurant menu.');
    }

    const menuDish = rest.allMenu.find(
      (item) =>
        String(item.id) === String(payload.itemId) ||
        (item.foodDocId && item.foodDocId === payload.foodDocId)
    );
    if (!menuDish) {
      throw new Error('Selected dish was not found in your restaurant menu.');
    }

    const adId = `sub_${payload.restaurantId}_slot_${slotIdx}`;
    const adRef = doc(db, 'sponsoredAds', adId);
    const metricsRef = doc(db, 'adMetrics', adId);

    let existingAdSnap;
    let existingMetricsSnap;
    try {
      [existingAdSnap, existingMetricsSnap] = await Promise.all([
        getDoc(adRef),
        getDoc(metricsRef),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `sponsoredAds/${adId}`);
    }

    // Crucial: keep subscription expiry date unchanged when swapping or adding dishes!
    const exactExpiresTs = subSnap.data().expiresAt as Timestamp;
    const rawStartTs = existingAdSnap.exists()
      ? (existingAdSnap.data().startAt as Timestamp) || Timestamp.fromMillis(sub.startAtMs)
      : Timestamp.fromMillis(Math.min(Date.now(), sub.expiresAtMs - 60_000));
    const startTs =
      rawStartTs.toMillis() < exactExpiresTs.toMillis()
        ? rawStartTs
        : Timestamp.fromMillis(Math.min(sub.startAtMs, exactExpiresTs.toMillis() - 1000));

    const showFP = payload.showInFeaturedProducts !== false;
    const showTF = payload.showInTopFood !== false;
    const safePlanId =
      sub.planId && /^[a-zA-Z0-9_-]{1,64}$/.test(sub.planId) ? sub.planId : undefined;

    const adDoc: Record<string, unknown> = {
      adId,
      restaurantId: rest.id,
      restaurantName: rest.name.trim().slice(0, 100),
      ...(rest.nameHi?.trim() ? { restaurantNameHi: rest.nameHi.trim().slice(0, 100) } : {}),
      foodDocId: payload.foodDocId,
      itemId: String(payload.itemId),
      itemName: payload.itemName.trim().slice(0, 120),
      ...(payload.itemNameHi?.trim() ? { itemNameHi: payload.itemNameHi.trim().slice(0, 120) } : {}),
      ...(typeof payload.itemPrice === 'number' &&
      Number.isFinite(payload.itemPrice) &&
      payload.itemPrice >= 0
        ? { itemPrice: Number(payload.itemPrice) }
        : {}),
      ...(typeof payload.itemHalfPrice === 'number' &&
      Number.isFinite(payload.itemHalfPrice) &&
      payload.itemHalfPrice >= 0
        ? { itemHalfPrice: Number(payload.itemHalfPrice) }
        : {}),
      ...(typeof payload.itemDiscountPrice === 'number' &&
      Number.isFinite(payload.itemDiscountPrice) &&
      payload.itemDiscountPrice >= 0
        ? { itemDiscountPrice: Number(payload.itemDiscountPrice) }
        : {}),
      ...(payload.itemImageUrl?.trim()
        ? { itemImageUrl: payload.itemImageUrl.trim().slice(0, 1000) }
        : {}),
      ...(payload.bannerHeadline?.trim()
        ? { bannerHeadline: payload.bannerHeadline.trim().slice(0, 120) }
        : {}),
      ...(payload.bannerSubcopy?.trim()
        ? { bannerSubcopy: payload.bannerSubcopy.trim().slice(0, 200) }
        : {}),
      placement: showFP ? 'featured_products' : 'top_food',
      showInFeaturedProducts: showFP,
      showInTopFood: showTF,
      showInFeaturedRestaurant: false,
      showInHomepageBanner: false,
      ...(safePlanId ? { planId: safePlanId } : {}),
      slotIndex: slotIdx,
      source: 'subscription_slot',
      durationDays: sub.durationDays,
      approvalStatus: 'approved',
      isActive: true,
      startAt: startTs,
      expiresAt: exactExpiresTs,
      requestedByUid: user.uid,
      requestedByEmail: (user.email || '').toLowerCase().slice(0, 160),
      createdByRole: existingAdSnap.exists()
        ? existingAdSnap.data().createdByRole || 'restaurant'
        : isSuperAdmin
        ? 'super_admin'
        : 'restaurant',
      createdAt: existingAdSnap.exists()
        ? existingAdSnap.data().createdAt || serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(adRef, adDoc);
    if (!existingMetricsSnap.exists()) {
      batch.set(metricsRef, {
        adId,
        restaurantId: rest.id,
        impressions: 0,
        clicks: 0,
        ordersCount: 0,
        attributedRevenue: 0,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      return adId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sponsoredAds/${adId}`);
    }
  };

  const toggleRestaurantSponsoredSlotActive = async (
    restaurantId: string,
    slotIndex: number,
    isActive: boolean
  ) => {
    if (!user || !isSuperAdmin) {
      throw new Error('Unauthorized: Only Nagri Mart Super Admin can manage sponsored products.');
    }

    const adId = `sub_${restaurantId}_slot_${slotIndex}`;
    const adRef = doc(db, 'sponsoredAds', adId);
    let subSnap;
    let existingAdSnap;
    try {
      [subSnap, existingAdSnap] = await Promise.all([
        getDoc(doc(db, 'restaurantSubscriptions', restaurantId)),
        getDoc(adRef),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `sponsoredAds/${adId}`);
    }
    if (!existingAdSnap.exists() || !subSnap.exists()) return;

    try {
      await updateDoc(adRef, {
        isActive: Boolean(isActive),
        expiresAt: subSnap.data().expiresAt,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sponsoredAds/${adId}`);
    }
  };

  // Super-Admin-only guard for legacy request creation
  const submitRestaurantSponsorshipRequest = async (payload: {
    restaurantId: string;
    restaurantName: string;
    restaurantNameHi?: string;
    foodDocId?: string;
    itemId?: string;
    itemName?: string;
    itemNameHi?: string;
    itemPrice?: number;
    itemHalfPrice?: number;
    itemDiscountPrice?: number;
    itemImageUrl?: string;
    bannerHeadline?: string;
    bannerSubcopy?: string;
    bannerImageUrl?: string;
    placement: AdPlacement;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    showInFeaturedRestaurant?: boolean;
    showInHomepageBanner?: boolean;
    plan: AdPricingPlan;
  }): Promise<string> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Unauthorized: Sponsored products are managed exclusively by Super Admin.');
    }
    const adId = makeCleanId('ad');
    const now = Date.now();
    const startAt = Timestamp.fromMillis(now);
    const expiresAt = Timestamp.fromMillis(now + payload.plan.durationDays * 86_400_000);

    const adDoc: Record<string, unknown> = {
      adId,
      restaurantId: payload.restaurantId,
      restaurantName: payload.restaurantName.trim().slice(0, 100),
      ...(payload.restaurantNameHi?.trim()
        ? { restaurantNameHi: payload.restaurantNameHi.trim().slice(0, 100) }
        : {}),
      ...(payload.foodDocId ? { foodDocId: payload.foodDocId } : {}),
      ...(payload.itemId ? { itemId: String(payload.itemId) } : {}),
      ...(payload.itemName?.trim() ? { itemName: payload.itemName.trim().slice(0, 120) } : {}),
      ...(payload.itemNameHi?.trim() ? { itemNameHi: payload.itemNameHi.trim().slice(0, 120) } : {}),
      ...(payload.itemPrice !== undefined ? { itemPrice: Number(payload.itemPrice) } : {}),
      ...(payload.itemHalfPrice !== undefined ? { itemHalfPrice: Number(payload.itemHalfPrice) } : {}),
      ...(payload.itemDiscountPrice !== undefined
        ? { itemDiscountPrice: Number(payload.itemDiscountPrice) }
        : {}),
      ...(payload.itemImageUrl?.trim() ? { itemImageUrl: payload.itemImageUrl.trim().slice(0, 1000) } : {}),
      ...(payload.bannerHeadline?.trim()
        ? { bannerHeadline: payload.bannerHeadline.trim().slice(0, 120) }
        : {}),
      ...(payload.bannerSubcopy?.trim()
        ? { bannerSubcopy: payload.bannerSubcopy.trim().slice(0, 200) }
        : {}),
      ...(payload.bannerImageUrl?.trim()
        ? { bannerImageUrl: payload.bannerImageUrl.trim().slice(0, 1000) }
        : {}),
      placement: payload.placement,
      showInFeaturedProducts:
        Boolean(payload.showInFeaturedProducts) || payload.placement === 'featured_products',
      showInTopFood: Boolean(payload.showInTopFood) || payload.placement === 'top_food',
      showInFeaturedRestaurant:
        Boolean(payload.showInFeaturedRestaurant) || payload.placement === 'featured_restaurant',
      showInHomepageBanner:
        Boolean(payload.showInHomepageBanner) || payload.placement === 'homepage_banner',
      planId: payload.plan.planId,
      source: 'request_ad',
      durationDays: payload.plan.durationDays,
      approvalStatus: 'pending',
      isActive: false,
      startAt,
      expiresAt,
      requestedByUid: user.uid,
      requestedByEmail: (user.email || '').toLowerCase().slice(0, 160),
      createdByRole: 'restaurant',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const billingDoc = {
      adId,
      restaurantId: payload.restaurantId,
      planId: payload.plan.planId,
      planLabel: payload.plan.label.slice(0, 80),
      durationDays: payload.plan.durationDays,
      price: payload.plan.price,
      paymentStatus: 'pending',
      createdByUid: user.uid,
      updatedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const metricsDoc = {
      adId,
      restaurantId: payload.restaurantId,
      impressions: 0,
      clicks: 0,
      ordersCount: 0,
      attributedRevenue: 0,
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'sponsoredAds', adId), adDoc);
    batch.set(doc(db, 'sponsoredAdBilling', adId), billingDoc);
    batch.set(doc(db, 'adMetrics', adId), metricsDoc);

    try {
      await batch.commit();
      return adId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sponsoredAds/${adId}`);
    }
  };

  const cancelPendingRestaurantAd = async (adId: string) => {
    if (!user || !isSuperAdmin) {
      throw new Error('Unauthorized: Super Admin access required.');
    }
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'sponsoredAdBilling', adId));
      batch.delete(doc(db, 'sponsoredAds', adId));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sponsoredAds/${adId}`);
    }
  };

  // Super Admin Manual Creation & Management
  const createManualSponsoredAd = async (payload: {
    restaurantId: string;
    restaurantName: string;
    restaurantNameHi?: string;
    foodDocId?: string;
    itemId?: string;
    itemName?: string;
    itemNameHi?: string;
    itemPrice?: number;
    itemHalfPrice?: number;
    itemDiscountPrice?: number;
    itemImageUrl?: string;
    bannerHeadline?: string;
    bannerSubcopy?: string;
    bannerImageUrl?: string;
    placement: AdPlacement;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    showInFeaturedRestaurant?: boolean;
    showInHomepageBanner?: boolean;
    slotIndex?: number;
    source?: 'subscription_slot' | 'manual_ad';
    durationDays: number;
    price: number;
    paymentStatus: AdPaymentStatus;
    paymentNote?: string;
    startAtMs: number;
    expiresAtMs: number;
    isActive: boolean;
  }): Promise<string> => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const cleanSlot =
      payload.slotIndex !== undefined && Number.isFinite(payload.slotIndex) && payload.slotIndex >= 1
        ? Math.min(50, Math.round(payload.slotIndex))
        : undefined;
    const adSource: 'subscription_slot' | 'manual_ad' =
      payload.source === 'subscription_slot' && cleanSlot ? 'subscription_slot' : 'manual_ad';
    const adId =
      adSource === 'subscription_slot' && cleanSlot
        ? `sub_${payload.restaurantId}_slot_${cleanSlot}`
        : makeCleanId('ad');
    const safeStart = Math.max(0, payload.startAtMs);
    const safeExpires = Math.max(safeStart + 3600_000, payload.expiresAtMs);

    const adDoc: Record<string, unknown> = {
      adId,
      restaurantId: payload.restaurantId,
      restaurantName: payload.restaurantName.trim().slice(0, 100),
      ...(payload.restaurantNameHi?.trim()
        ? { restaurantNameHi: payload.restaurantNameHi.trim().slice(0, 100) }
        : {}),
      ...(payload.foodDocId ? { foodDocId: payload.foodDocId } : {}),
      ...(payload.itemId ? { itemId: String(payload.itemId) } : {}),
      ...(payload.itemName?.trim() ? { itemName: payload.itemName.trim().slice(0, 120) } : {}),
      ...(payload.itemNameHi?.trim() ? { itemNameHi: payload.itemNameHi.trim().slice(0, 120) } : {}),
      ...(payload.itemPrice !== undefined ? { itemPrice: Number(payload.itemPrice) } : {}),
      ...(payload.itemHalfPrice !== undefined ? { itemHalfPrice: Number(payload.itemHalfPrice) } : {}),
      ...(payload.itemDiscountPrice !== undefined
        ? { itemDiscountPrice: Number(payload.itemDiscountPrice) }
        : {}),
      ...(payload.itemImageUrl?.trim() ? { itemImageUrl: payload.itemImageUrl.trim().slice(0, 1000) } : {}),
      ...(payload.bannerHeadline?.trim()
        ? { bannerHeadline: payload.bannerHeadline.trim().slice(0, 120) }
        : {}),
      ...(payload.bannerSubcopy?.trim()
        ? { bannerSubcopy: payload.bannerSubcopy.trim().slice(0, 200) }
        : {}),
      ...(payload.bannerImageUrl?.trim()
        ? { bannerImageUrl: payload.bannerImageUrl.trim().slice(0, 1000) }
        : {}),
      placement: payload.placement,
      showInFeaturedProducts:
        Boolean(payload.showInFeaturedProducts) || payload.placement === 'featured_products',
      showInTopFood: Boolean(payload.showInTopFood) || payload.placement === 'top_food',
      showInFeaturedRestaurant:
        Boolean(payload.showInFeaturedRestaurant) || payload.placement === 'featured_restaurant',
      showInHomepageBanner:
        Boolean(payload.showInHomepageBanner) || payload.placement === 'homepage_banner',
      ...(cleanSlot ? { slotIndex: cleanSlot } : {}),
      source: adSource,
      durationDays: Math.min(365, Math.max(1, Math.round(payload.durationDays))),
      approvalStatus: 'approved',
      isActive: Boolean(payload.isActive),
      startAt: Timestamp.fromMillis(safeStart),
      expiresAt: Timestamp.fromMillis(safeExpires),
      requestedByUid: user.uid,
      requestedByEmail: (user.email || '').toLowerCase().slice(0, 160),
      createdByRole: 'super_admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const billingDoc = {
      adId,
      restaurantId: payload.restaurantId,
      planLabel: `${Math.round(payload.durationDays)} Days (Admin)`,
      durationDays: Math.min(365, Math.max(1, Math.round(payload.durationDays))),
      price: Math.min(100000, Math.max(0, Number(payload.price) || 0)),
      paymentStatus: payload.paymentStatus,
      ...(payload.paymentNote?.trim()
        ? { paymentNote: payload.paymentNote.trim().slice(0, 200) }
        : {}),
      createdByUid: user.uid,
      updatedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const metricsDoc = {
      adId,
      restaurantId: payload.restaurantId,
      impressions: 0,
      clicks: 0,
      ordersCount: 0,
      attributedRevenue: 0,
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'sponsoredAds', adId), adDoc);
    batch.set(doc(db, 'sponsoredAdBilling', adId), billingDoc);
    batch.set(doc(db, 'adMetrics', adId), metricsDoc);

    try {
      await batch.commit();
      return adId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sponsoredAds/${adId}`);
    }
  };

  const updateSponsoredAdAdmin = async (payload: {
    adId: string;
    placement?: AdPlacement;
    showInFeaturedProducts?: boolean;
    showInTopFood?: boolean;
    showInFeaturedRestaurant?: boolean;
    showInHomepageBanner?: boolean;
    slotIndex?: number | null;
    source?: 'subscription_slot' | 'manual_ad' | 'request_ad';
    approvalStatus?: AdApprovalStatus;
    isActive?: boolean;
    startAtMs?: number;
    expiresAtMs?: number;
    rejectionReason?: string;
    bannerHeadline?: string;
    bannerSubcopy?: string;
    bannerImageUrl?: string;
    price?: number;
    paymentStatus?: AdPaymentStatus;
    paymentNote?: string;
  }) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');

    const adPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (payload.placement !== undefined) adPatch.placement = payload.placement;
    if (payload.showInFeaturedProducts !== undefined)
      adPatch.showInFeaturedProducts = payload.showInFeaturedProducts;
    if (payload.showInTopFood !== undefined) adPatch.showInTopFood = payload.showInTopFood;
    if (payload.showInFeaturedRestaurant !== undefined)
      adPatch.showInFeaturedRestaurant = payload.showInFeaturedRestaurant;
    if (payload.showInHomepageBanner !== undefined)
      adPatch.showInHomepageBanner = payload.showInHomepageBanner;
    if (payload.slotIndex === null) {
      adPatch.slotIndex = deleteField();
    } else if (
      payload.slotIndex !== undefined &&
      Number.isFinite(payload.slotIndex) &&
      payload.slotIndex >= 1
    ) {
      adPatch.slotIndex = Math.min(50, Math.round(payload.slotIndex));
    }
    if (payload.source !== undefined) adPatch.source = payload.source;
    if (payload.approvalStatus !== undefined) adPatch.approvalStatus = payload.approvalStatus;
    if (payload.isActive !== undefined) adPatch.isActive = payload.isActive;
    if (payload.startAtMs !== undefined) adPatch.startAt = Timestamp.fromMillis(payload.startAtMs);
    if (payload.expiresAtMs !== undefined)
      adPatch.expiresAt = Timestamp.fromMillis(payload.expiresAtMs);
    if (payload.startAtMs !== undefined && payload.expiresAtMs !== undefined) {
      const days = Math.max(1, Math.round((payload.expiresAtMs - payload.startAtMs) / 86_400_000));
      adPatch.durationDays = Math.min(365, days);
    }
    if (payload.rejectionReason !== undefined)
      adPatch.rejectionReason = payload.rejectionReason.trim().slice(0, 240);
    if (payload.bannerHeadline !== undefined)
      adPatch.bannerHeadline = payload.bannerHeadline.trim().slice(0, 120);
    if (payload.bannerSubcopy !== undefined)
      adPatch.bannerSubcopy = payload.bannerSubcopy.trim().slice(0, 200);
    if (payload.bannerImageUrl !== undefined)
      adPatch.bannerImageUrl = payload.bannerImageUrl.trim().slice(0, 1000);

    const hasBillingPatch =
      payload.price !== undefined ||
      payload.paymentStatus !== undefined ||
      payload.paymentNote !== undefined;

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'sponsoredAds', payload.adId), adPatch);

      if (hasBillingPatch) {
        const billingRef = doc(db, 'sponsoredAdBilling', payload.adId);
        const billingSnap = await getDoc(billingRef);
        if (billingSnap.exists()) {
          const billingPatch: Record<string, unknown> = {
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          };
          if (payload.price !== undefined)
            billingPatch.price = Math.min(100000, Math.max(0, Number(payload.price) || 0));
          if (payload.paymentStatus !== undefined)
            billingPatch.paymentStatus = payload.paymentStatus;
          if (payload.paymentNote !== undefined)
            billingPatch.paymentNote = payload.paymentNote.trim().slice(0, 200);
          if (adPatch.durationDays !== undefined) billingPatch.durationDays = adPatch.durationDays;
          batch.update(billingRef, billingPatch);
        }
      }

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sponsoredAds/${payload.adId}`);
    }
  };

  const deleteSponsoredAdAdmin = async (adId: string) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'sponsoredAds', adId));
      batch.delete(doc(db, 'sponsoredAdBilling', adId));
      batch.delete(doc(db, 'adMetrics', adId));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sponsoredAds/${adId}`);
    }
  };

  // Analytics tracking helpers
  const trackAdImpression = useCallback(
    (adId: string) => {
      if (!user || !user.emailVerified || !adId) return;
      if (impressedSessionRef.current.has(adId)) return;
      impressedSessionRef.current.add(adId);
      void updateDoc(doc(db, 'adMetrics', adId), {
        impressions: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking metrics update
      });
    },
    [user]
  );

  const trackAdClick = useCallback(
    (adId: string) => {
      if (!user || !user.emailVerified || !adId) return;
      void updateDoc(doc(db, 'adMetrics', adId), {
        clicks: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking metrics update
      });
    },
    [user]
  );

  const recordSponsoredOrderAttribution = async (
    items: Array<{ shopId: string; itemId: string; lineTotal: number }>
  ) => {
    if (!user || !user.emailVerified || items.length === 0) return;
    const revenueByAd: Record<string, { count: number; revenue: number }> = {};

    items.forEach((line) => {
      if (line.shopId === 'grocery' || line.shopId === 'street_food') return;
      const matchedAd = liveSponsoredAds.find((ad) => {
        if (ad.restaurantId !== line.shopId) return false;
        if (ad.itemId && String(ad.itemId) === String(line.itemId)) return true;
        if (!ad.itemId && adHasPlacement(ad, 'featured_restaurant')) return true;
        return false;
      });
      if (!matchedAd) return;
      if (!revenueByAd[matchedAd.adId]) {
        revenueByAd[matchedAd.adId] = { count: 0, revenue: 0 };
      }
      revenueByAd[matchedAd.adId].count = Math.min(5, revenueByAd[matchedAd.adId].count + 1);
      revenueByAd[matchedAd.adId].revenue = Math.min(
        100000,
        revenueByAd[matchedAd.adId].revenue + Math.max(0, line.lineTotal)
      );
    });

    const adIds = Object.keys(revenueByAd);
    if (adIds.length === 0) return;

    await Promise.all(
      adIds.map((adId) =>
        updateDoc(doc(db, 'adMetrics', adId), {
          ordersCount: increment(revenueByAd[adId].count),
          attributedRevenue: increment(Math.round(revenueByAd[adId].revenue * 100) / 100),
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Non-blocking metrics attribution
        })
      )
    );
  };

  // Offers CRUD
  const saveOfferAdmin = async (payload: {
    offerId?: string;
    title: string;
    titleHi?: string;
    description?: string;
    descriptionHi?: string;
    bannerUrl?: string;
    discountType: OfferDiscountType;
    discountValue: number;
    maxDiscountAmount?: number;
    minOrderAmount: number;
    scope: OfferScope;
    applicableRestaurantIds: string[];
    applicableProductKeys: string[];
    couponCode?: string;
    maxUsageLimit: number;
    perCustomerLimit: number;
    startAtMs: number;
    expiresAtMs: number;
    isActive: boolean;
  }): Promise<string> => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const offerId = payload.offerId?.trim() || makeCleanId('offer');
    const cleanCode = (payload.couponCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 30);
    const safeStart = Math.max(0, payload.startAtMs);
    const safeExpires = Math.max(safeStart + 3600_000, payload.expiresAtMs);

    const docData: Record<string, unknown> = {
      offerId,
      title: payload.title.trim().slice(0, 120),
      ...(payload.titleHi?.trim() ? { titleHi: payload.titleHi.trim().slice(0, 120) } : {}),
      ...(payload.description?.trim()
        ? { description: payload.description.trim().slice(0, 300) }
        : {}),
      ...(payload.descriptionHi?.trim()
        ? { descriptionHi: payload.descriptionHi.trim().slice(0, 300) }
        : {}),
      ...(payload.bannerUrl?.trim() ? { bannerUrl: payload.bannerUrl.trim().slice(0, 1000) } : {}),
      discountType: payload.discountType,
      discountValue:
        payload.discountType === 'percentage'
          ? Math.min(100, Math.max(1, Number(payload.discountValue) || 0))
          : Math.min(100000, Math.max(1, Number(payload.discountValue) || 0)),
      ...(payload.maxDiscountAmount !== undefined && payload.maxDiscountAmount > 0
        ? { maxDiscountAmount: Math.min(100000, Number(payload.maxDiscountAmount)) }
        : {}),
      minOrderAmount: Math.min(100000, Math.max(0, Number(payload.minOrderAmount) || 0)),
      scope: payload.scope,
      applicableRestaurantIds: payload.applicableRestaurantIds.slice(0, 50),
      applicableProductKeys: payload.applicableProductKeys.slice(0, 50),
      ...(cleanCode ? { couponCode: cleanCode } : {}),
      maxUsageLimit: Math.min(1000000, Math.max(0, Math.round(payload.maxUsageLimit || 0))),
      perCustomerLimit: Math.min(1000, Math.max(0, Math.round(payload.perCustomerLimit || 0))),
      startAt: Timestamp.fromMillis(safeStart),
      expiresAt: Timestamp.fromMillis(safeExpires),
      isActive: Boolean(payload.isActive),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    };

    try {
      if (payload.offerId) {
        await updateDoc(doc(db, 'offers', offerId), docData);
      } else {
        await setDoc(doc(db, 'offers', offerId), {
          ...docData,
          usedCount: 0,
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
        });
      }
      return offerId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `offers/${offerId}`);
    }
  };

  const toggleOfferActiveAdmin = async (offerId: string, nextActive: boolean) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    try {
      await updateDoc(doc(db, 'offers', offerId), {
        isActive: nextActive,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offerId}`);
    }
  };

  const deleteOfferAdmin = async (offerId: string) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    try {
      await deleteDoc(doc(db, 'offers', offerId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `offers/${offerId}`);
    }
  };

  const evaluateOfferForCart = useCallback(
    (offer: PromotionalOffer, entries: CartEvaluationEntry[]): OfferEligibilityResult => {
      const status = getEffectiveOfferStatus(offer, nowMs);
      if (status !== 'active') {
        return {
          eligible: false,
          reasonEn:
            status === 'expired'
              ? 'This offer has expired.'
              : status === 'exhausted'
              ? 'Offer redemption limit has been reached.'
              : status === 'scheduled'
              ? 'This offer has not started yet.'
              : 'This offer is currently inactive.',
          reasonHi:
            status === 'expired'
              ? 'यह ऑफ़र समाप्त हो चुका है।'
              : status === 'exhausted'
              ? 'इस ऑफ़र की कुल उपयोग सीमा पूरी हो चुकी है।'
              : status === 'scheduled'
              ? 'यह ऑफ़र अभी शुरू नहीं हुआ है।'
              : 'यह ऑफ़र अभी निष्क्रिय है।',
          applicableSubtotal: 0,
          discountAmount: 0,
        };
      }

      if (offer.perCustomerLimit > 0) {
        const usedByMe = myOfferUsageCounts[offer.offerId] || 0;
        if (usedByMe >= offer.perCustomerLimit) {
          return {
            eligible: false,
            reasonEn: `You have already used this offer (${usedByMe}/${offer.perCustomerLimit} max).`,
            reasonHi: `आप इस ऑफ़र का उपयोग पहले ही कर चुके हैं (${usedByMe}/${offer.perCustomerLimit})।`,
            applicableSubtotal: 0,
            discountAmount: 0,
          };
        }
      }

      const matchingEntries = entries.filter((entry) => {
        if (entry.lineTotal <= 0) return false;
        if (offer.scope === 'all_orders') return true;
        if (offer.scope === 'grocery_only') return entry.shopId === 'grocery';
        if (offer.scope === 'all_restaurants') return entry.shopId !== 'grocery' && entry.shopId !== 'street_food';
        if (offer.scope === 'selected_restaurants') {
          return offer.applicableRestaurantIds.includes(entry.shopId);
        }
        if (offer.scope === 'selected_products') {
          return (
            offer.applicableProductKeys.includes(`${entry.shopId}|${entry.itemId}`) ||
            offer.applicableProductKeys.includes(`${entry.shopId}:${entry.itemId}`)
          );
        }
        return false;
      });

      const applicableSubtotal =
        Math.round(matchingEntries.reduce((sum, x) => sum + x.lineTotal, 0) * 100) / 100;

      if (matchingEntries.length === 0 || applicableSubtotal <= 0) {
        return {
          eligible: false,
          reasonEn:
            offer.scope === 'grocery_only'
              ? 'Valid only on Grocery items.'
              : offer.scope === 'all_restaurants'
              ? 'Valid only on Restaurant food items.'
              : offer.scope === 'selected_restaurants'
              ? 'Add items from eligible participating restaurants to use this offer.'
              : 'Add eligible items to your cart to apply this offer.',
          reasonHi:
            offer.scope === 'grocery_only'
              ? 'यह ऑफ़र केवल किराना आइटम्स पर मान्य है।'
              : offer.scope === 'all_restaurants'
              ? 'यह ऑफ़र केवल रेस्टोरेंट डिश पर मान्य है।'
              : 'इस ऑफ़र के लिए मान्य रेस्टोरेंट या आइटम कार्ट में जोड़ें।',
          applicableSubtotal: 0,
          discountAmount: 0,
        };
      }

      if (applicableSubtotal < offer.minOrderAmount) {
        const diff = Math.ceil(offer.minOrderAmount - applicableSubtotal);
        return {
          eligible: false,
          reasonEn: `Minimum eligible order is ₹${offer.minOrderAmount}. Add ₹${diff} more.`,
          reasonHi: `न्यूनतम योग्य ऑर्डर ₹${offer.minOrderAmount} है। ₹${diff} का सामान और जोड़ें।`,
          applicableSubtotal,
          discountAmount: 0,
        };
      }

      let rawDiscount =
        offer.discountType === 'percentage'
          ? (applicableSubtotal * offer.discountValue) / 100
          : offer.discountValue;

      if (
        offer.discountType === 'percentage' &&
        offer.maxDiscountAmount !== undefined &&
        offer.maxDiscountAmount > 0
      ) {
        rawDiscount = Math.min(rawDiscount, offer.maxDiscountAmount);
      }

      const discountAmount = Math.max(
        0,
        Math.min(applicableSubtotal, Math.round(rawDiscount * 100) / 100)
      );

      return {
        eligible: discountAmount > 0,
        applicableSubtotal,
        discountAmount,
      };
    },
    [nowMs, myOfferUsageCounts]
  );

  const redeemOfferForOrder = async (payload: {
    offerId: string;
    orderId?: string;
    couponCode?: string;
    discountAmount: number;
    orderSubtotal: number;
  }) => {
    if (!user || !user.emailVerified) return;
    const redemptionId = makeCleanId('red');
    const offerRef = doc(db, 'offers', payload.offerId);
    const usageRef = doc(db, 'offers', payload.offerId, 'userUsages', user.uid);
    const redemptionRef = doc(db, 'offerRedemptions', redemptionId);

    try {
      const existingUsageSnap = await getDoc(usageRef);
      const batch = writeBatch(db);
      batch.update(offerRef, {
        usedCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      if (existingUsageSnap.exists()) {
        batch.update(usageRef, {
          count: increment(1),
          lastUsedAt: serverTimestamp(),
        });
      } else {
        batch.set(usageRef, {
          offerId: payload.offerId,
          userId: user.uid,
          count: 1,
          lastUsedAt: serverTimestamp(),
        });
      }
      batch.set(redemptionRef, {
        redemptionId,
        offerId: payload.offerId,
        userId: user.uid,
        ...(payload.orderId ? { orderId: payload.orderId } : {}),
        ...(payload.couponCode ? { couponCode: payload.couponCode.slice(0, 30) } : {}),
        discountAmount: Math.max(0, Number(payload.discountAmount) || 0),
        orderSubtotal: Math.max(0, Number(payload.orderSubtotal) || 0),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      console.warn('Offer redemption write failed:', err);
    }
  };

  const saveSmartComboAdmin = async (payload: {
    comboId?: string;
    title: string;
    titleHi?: string;
    description?: string;
    descriptionHi?: string;
    imageUrl?: string;
    items: SmartComboComponent[];
    comboPrice: number;
    commissionRateOverride?: number;
    isPublished: boolean;
    isActive: boolean;
    sortOrder?: number;
  }): Promise<string> => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const cleanItems = payload.items
      .filter((x) => x.shopId && x.productId && x.name && x.qty >= 1)
      .slice(0, 20)
      .map((x) => ({
        sourceType: x.sourceType,
        shopId: String(x.shopId).trim().slice(0, 64),
        shopName: String(x.shopName || x.shopId).trim().slice(0, 120),
        ...(x.shopNameHi?.trim() ? { shopNameHi: x.shopNameHi.trim().slice(0, 120) } : {}),
        productId: String(x.productId).trim().slice(0, 80),
        ...(x.foodDocId?.trim() ? { foodDocId: x.foodDocId.trim().slice(0, 80) } : {}),
        name: String(x.name).trim().slice(0, 120),
        ...(x.nameHi?.trim() ? { nameHi: x.nameHi.trim().slice(0, 120) } : {}),
        ...(x.imageUrl?.trim() ? { imageUrl: x.imageUrl.trim().slice(0, 1000) } : {}),
        unitPrice: Math.max(0, Math.round(Number(x.unitPrice || 0) * 100) / 100),
        qty: Math.max(1, Math.min(50, Math.round(Number(x.qty || 1)))),
        ...(x.unitLabel?.trim() ? { unitLabel: x.unitLabel.trim().slice(0, 40) } : {}),
      }));

    if (cleanItems.length === 0) {
      throw new Error('Select at least one product for the Smart Combo.');
    }

    const distinctRestCount = new Set(
      cleanItems.filter((x) => x.sourceType === 'restaurant').map((x) => x.shopId)
    ).size;
    if (distinctRestCount > 4) {
      throw new Error('A Smart Combo can combine products from at most 4 restaurants at once.');
    }

    const rawOriginalTotal = cleanItems.reduce(
      (sum, item) => sum + item.unitPrice * item.qty,
      0
    );
    const safeComboPrice = Math.max(1, Math.round(Number(payload.comboPrice || 0) * 100) / 100);
    if (rawOriginalTotal <= 0) {
      throw new Error('Selected items must have valid selling prices.');
    }
    if (safeComboPrice >= rawOriginalTotal) {
      throw new Error('Combo Price must be lower than the Original Total Price.');
    }

    const metrics = computeComboSavingsMetrics(rawOriginalTotal, safeComboPrice);
    const comboId = payload.comboId?.trim() || makeCleanId('combo');

    const baseData: Record<string, unknown> = {
      comboId,
      title: payload.title.trim().slice(0, 120),
      ...(payload.titleHi?.trim() ? { titleHi: payload.titleHi.trim().slice(0, 120) } : {}),
      ...(payload.description?.trim()
        ? { description: payload.description.trim().slice(0, 300) }
        : {}),
      ...(payload.descriptionHi?.trim()
        ? { descriptionHi: payload.descriptionHi.trim().slice(0, 300) }
        : {}),
      ...(payload.imageUrl?.trim() ? { imageUrl: payload.imageUrl.trim().slice(0, 1000) } : {}),
      items: cleanItems,
      originalTotalPrice: metrics.originalTotalPrice,
      comboPrice: metrics.comboPrice,
      savingsAmount: metrics.savingsAmount,
      discountPercent: metrics.discountPercent,
      ...(typeof payload.commissionRateOverride === 'number' &&
      Number.isFinite(payload.commissionRateOverride) &&
      payload.commissionRateOverride >= 0
        ? {
            commissionRateOverride: Math.min(
              100,
              Math.max(0, Math.round(payload.commissionRateOverride * 100) / 100)
            ),
          }
        : {}),
      isPublished: Boolean(payload.isPublished),
      isActive: Boolean(payload.isActive),
      sortOrder: Math.max(0, Math.min(1000, Math.round(payload.sortOrder ?? 10))),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    };

    try {
      if (payload.comboId) {
        const updateData: Record<string, unknown> = {
          ...baseData,
          ...(!payload.titleHi?.trim() ? { titleHi: deleteField() } : {}),
          ...(!payload.description?.trim() ? { description: deleteField() } : {}),
          ...(!payload.descriptionHi?.trim() ? { descriptionHi: deleteField() } : {}),
          ...(!payload.imageUrl?.trim() ? { imageUrl: deleteField() } : {}),
          ...(payload.commissionRateOverride === undefined || !Number.isFinite(payload.commissionRateOverride)
            ? { commissionRateOverride: deleteField() }
            : {}),
        };
        await updateDoc(doc(db, 'smartCombos', comboId), updateData);
      } else {
        await setDoc(doc(db, 'smartCombos', comboId), {
          ...baseData,
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
        });
      }
      return comboId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `smartCombos/${comboId}`);
    }
  };

  const toggleSmartComboPublishAdmin = async (comboId: string, nextPublished: boolean) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    try {
      await updateDoc(doc(db, 'smartCombos', comboId), {
        isPublished: nextPublished,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `smartCombos/${comboId}`);
    }
  };

  const toggleSmartComboActiveAdmin = async (comboId: string, nextActive: boolean) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    try {
      await updateDoc(doc(db, 'smartCombos', comboId), {
        isActive: nextActive,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `smartCombos/${comboId}`);
    }
  };

  const deleteSmartComboAdmin = async (comboId: string) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    try {
      await deleteDoc(doc(db, 'smartCombos', comboId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `smartCombos/${comboId}`);
    }
  };

  const marketingActionsRef = useRef({
    initializeDefaultAdPricingPlans,
    saveAdPricingPlan,
    deleteAdPricingPlan,
    assignOrUpdateSubscription,
    saveRestaurantSponsoredSlot,
    toggleRestaurantSponsoredSlotActive,
    submitRestaurantSponsorshipRequest,
    cancelPendingRestaurantAd,
    createManualSponsoredAd,
    updateSponsoredAdAdmin,
    deleteSponsoredAdAdmin,
    recordSponsoredOrderAttribution,
    saveOfferAdmin,
    toggleOfferActiveAdmin,
    deleteOfferAdmin,
    redeemOfferForOrder,
    saveSmartComboAdmin,
    toggleSmartComboPublishAdmin,
    toggleSmartComboActiveAdmin,
    deleteSmartComboAdmin,
  });
  marketingActionsRef.current = {
    initializeDefaultAdPricingPlans,
    saveAdPricingPlan,
    deleteAdPricingPlan,
    assignOrUpdateSubscription,
    saveRestaurantSponsoredSlot,
    toggleRestaurantSponsoredSlotActive,
    submitRestaurantSponsorshipRequest,
    cancelPendingRestaurantAd,
    createManualSponsoredAd,
    updateSponsoredAdAdmin,
    deleteSponsoredAdAdmin,
    recordSponsoredOrderAttribution,
    saveOfferAdmin,
    toggleOfferActiveAdmin,
    deleteOfferAdmin,
    redeemOfferForOrder,
    saveSmartComboAdmin,
    toggleSmartComboPublishAdmin,
    toggleSmartComboActiveAdmin,
    deleteSmartComboAdmin,
  };

  const stableMarketingActions = useMemo(
    () => ({
      initializeDefaultAdPricingPlans: ((...args) =>
        marketingActionsRef.current.initializeDefaultAdPricingPlans(...args)) as MarketingContextValue['initializeDefaultAdPricingPlans'],
      saveAdPricingPlan: ((...args) =>
        marketingActionsRef.current.saveAdPricingPlan(...args)) as MarketingContextValue['saveAdPricingPlan'],
      deleteAdPricingPlan: ((...args) =>
        marketingActionsRef.current.deleteAdPricingPlan(...args)) as MarketingContextValue['deleteAdPricingPlan'],
      assignOrUpdateSubscription: ((...args) =>
        marketingActionsRef.current.assignOrUpdateSubscription(...args)) as MarketingContextValue['assignOrUpdateSubscription'],
      saveRestaurantSponsoredSlot: ((...args) =>
        marketingActionsRef.current.saveRestaurantSponsoredSlot(...args)) as MarketingContextValue['saveRestaurantSponsoredSlot'],
      toggleRestaurantSponsoredSlotActive: ((...args) =>
        marketingActionsRef.current.toggleRestaurantSponsoredSlotActive(...args)) as MarketingContextValue['toggleRestaurantSponsoredSlotActive'],
      submitRestaurantSponsorshipRequest: ((...args) =>
        marketingActionsRef.current.submitRestaurantSponsorshipRequest(...args)) as MarketingContextValue['submitRestaurantSponsorshipRequest'],
      cancelPendingRestaurantAd: ((...args) =>
        marketingActionsRef.current.cancelPendingRestaurantAd(...args)) as MarketingContextValue['cancelPendingRestaurantAd'],
      createManualSponsoredAd: ((...args) =>
        marketingActionsRef.current.createManualSponsoredAd(...args)) as MarketingContextValue['createManualSponsoredAd'],
      updateSponsoredAdAdmin: ((...args) =>
        marketingActionsRef.current.updateSponsoredAdAdmin(...args)) as MarketingContextValue['updateSponsoredAdAdmin'],
      deleteSponsoredAdAdmin: ((...args) =>
        marketingActionsRef.current.deleteSponsoredAdAdmin(...args)) as MarketingContextValue['deleteSponsoredAdAdmin'],
      recordSponsoredOrderAttribution: ((...args) =>
        marketingActionsRef.current.recordSponsoredOrderAttribution(...args)) as MarketingContextValue['recordSponsoredOrderAttribution'],
      saveOfferAdmin: ((...args) =>
        marketingActionsRef.current.saveOfferAdmin(...args)) as MarketingContextValue['saveOfferAdmin'],
      toggleOfferActiveAdmin: ((...args) =>
        marketingActionsRef.current.toggleOfferActiveAdmin(...args)) as MarketingContextValue['toggleOfferActiveAdmin'],
      deleteOfferAdmin: ((...args) =>
        marketingActionsRef.current.deleteOfferAdmin(...args)) as MarketingContextValue['deleteOfferAdmin'],
      redeemOfferForOrder: ((...args) =>
        marketingActionsRef.current.redeemOfferForOrder(...args)) as MarketingContextValue['redeemOfferForOrder'],
      saveSmartComboAdmin: ((...args) =>
        marketingActionsRef.current.saveSmartComboAdmin(...args)) as MarketingContextValue['saveSmartComboAdmin'],
      toggleSmartComboPublishAdmin: ((...args) =>
        marketingActionsRef.current.toggleSmartComboPublishAdmin(...args)) as MarketingContextValue['toggleSmartComboPublishAdmin'],
      toggleSmartComboActiveAdmin: ((...args) =>
        marketingActionsRef.current.toggleSmartComboActiveAdmin(...args)) as MarketingContextValue['toggleSmartComboActiveAdmin'],
      deleteSmartComboAdmin: ((...args) =>
        marketingActionsRef.current.deleteSmartComboAdmin(...args)) as MarketingContextValue['deleteSmartComboAdmin'],
    }),
    []
  );

  const marketingValue = useMemo<MarketingContextValue>(
    () => ({
      adPricingPlans,
      predefinedSubscriptionPlans,
      activePricingPlans,
      publicApprovedAds,
      liveSponsoredAds,
      adminSponsoredAds,
      myRestaurantAds,
      adBillingMap,
      adMetricsMap,
      allSubscriptionsMap,
      myRestaurantSubscription,
      subscriptionHistory,
      allOffers,
      activeCustomerOffers,
      myOfferUsageCounts,
      smartCombos,
      evaluatedAllCombos,
      availableCustomerCombos,
      nowMs,
      trackAdImpression,
      trackAdClick,
      evaluateOfferForCart,
      ...stableMarketingActions,
    }),
    [
      adPricingPlans,
      predefinedSubscriptionPlans,
      activePricingPlans,
      publicApprovedAds,
      liveSponsoredAds,
      adminSponsoredAds,
      myRestaurantAds,
      adBillingMap,
      adMetricsMap,
      allSubscriptionsMap,
      myRestaurantSubscription,
      subscriptionHistory,
      allOffers,
      activeCustomerOffers,
      myOfferUsageCounts,
      smartCombos,
      evaluatedAllCombos,
      availableCustomerCombos,
      nowMs,
      trackAdImpression,
      trackAdClick,
      evaluateOfferForCart,
      stableMarketingActions,
    ]
  );

  return (
    <MarketingContext.Provider value={marketingValue}>
      {children}
    </MarketingContext.Provider>
  );
}

export function useMarketing() {
  const ctx = useContext(MarketingContext);
  if (!ctx) throw new Error('useMarketing must be used inside MarketingProvider');
  return ctx;
}
