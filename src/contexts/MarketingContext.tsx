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
  doc,
  getDoc,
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
import { useAuth } from './AuthContext';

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

export interface AdPricingPlan {
  planId: string;
  durationDays: number;
  label: string;
  labelHi?: string;
  price: number;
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

export const DEFAULT_AD_PRICING_PLANS: AdPricingPlan[] = [
  { planId: 'plan_1d', durationDays: 1, label: '1 Day', labelHi: '1 दिन', price: 49, isActive: true, sortOrder: 1 },
  { planId: 'plan_3d', durationDays: 3, label: '3 Days', labelHi: '3 दिन', price: 99, isActive: true, sortOrder: 2 },
  { planId: 'plan_7d', durationDays: 7, label: '7 Days', labelHi: '7 दिन', price: 199, isActive: true, sortOrder: 3 },
  { planId: 'plan_15d', durationDays: 15, label: '15 Days', labelHi: '15 दिन', price: 349, isActive: true, sortOrder: 4 },
  { planId: 'plan_30d', durationDays: 30, label: '30 Days', labelHi: '30 दिन', price: 599, isActive: true, sortOrder: 5 },
];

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
    couponCode: typeof d.couponCode === 'string' && d.couponCode.trim() ? d.couponCode.trim().toUpperCase() : undefined,
    maxUsageLimit: Number(d.maxUsageLimit || 0),
    perCustomerLimit: Number(d.perCustomerLimit || 0),
    usedCount: Number(d.usedCount || 0),
    startAtMs: toMs(d.startAt),
    expiresAtMs: toMs(d.expiresAt),
    isActive: Boolean(d.isActive),
  };
}

interface MarketingContextValue {
  adPricingPlans: AdPricingPlan[];
  activePricingPlans: AdPricingPlan[];
  publicApprovedAds: SponsoredAd[];
  liveSponsoredAds: SponsoredAd[];
  adminSponsoredAds: SponsoredAd[];
  myRestaurantAds: SponsoredAd[];
  adBillingMap: Record<string, SponsoredAdBilling>;
  adMetricsMap: Record<string, AdMetrics>;
  allOffers: PromotionalOffer[];
  activeCustomerOffers: PromotionalOffer[];
  myOfferUsageCounts: Record<string, number>;
  nowMs: number;
  // Pricing plans mutations (Super Admin)
  initializeDefaultAdPricingPlans: () => Promise<void>;
  saveAdPricingPlan: (plan: {
    planId?: string;
    durationDays: number;
    label: string;
    labelHi?: string;
    price: number;
    isActive: boolean;
    sortOrder?: number;
  }) => Promise<void>;
  deleteAdPricingPlan: (planId: string) => Promise<void>;
  // Restaurant Sponsorship Request & Withdraw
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
  // Super Admin Sponsorship CRUD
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
}

const MarketingContext = createContext<MarketingContextValue | null>(null);

export function MarketingProvider({ children }: { children: React.ReactNode }) {
  const { user, isSuperAdmin, isRestaurantAdmin, adminRestaurantId, authReady } = useAuth();

  const [adPricingPlans, setAdPricingPlans] = useState<AdPricingPlan[]>([]);
  const [publicApprovedAds, setPublicApprovedAds] = useState<SponsoredAd[]>([]);
  const [adminSponsoredAds, setAdminSponsoredAds] = useState<SponsoredAd[]>([]);
  const [myRestaurantAds, setMyRestaurantAds] = useState<SponsoredAd[]>([]);
  const [adBillingMap, setAdBillingMap] = useState<Record<string, SponsoredAdBilling>>({});
  const [adMetricsMap, setAdMetricsMap] = useState<Record<string, AdMetrics>>({});
  const [allOffers, setAllOffers] = useState<PromotionalOffer[]>([]);
  const [myOfferUsageCounts, setMyOfferUsageCounts] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const impressedSessionRef = useRef<Set<string>>(new Set());

  // Refresh clock every 60 seconds so expired ads & offers vanish automatically without page reload
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    const onFocus = () => setNowMs(Date.now());
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // 1. Dynamic Advertising Pricing Plans (public read)
  useEffect(() => {
    const q = query(collection(db, 'adPricingPlans'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AdPricingPlan[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              planId: String(data.planId || d.id),
              durationDays: Number(data.durationDays || 1),
              label: String(data.label || ''),
              labelHi: typeof data.labelHi === 'string' ? data.labelHi : undefined,
              price: Number(data.price || 0),
              isActive: Boolean(data.isActive),
              sortOrder: Number(data.sortOrder ?? 10),
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.durationDays - b.durationDays);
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
      limit(100)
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

  // 3. Super Admin Full Sponsored Ads + Billing + Metrics
  useEffect(() => {
    if (!authReady || !user || !isSuperAdmin) {
      setAdminSponsoredAds([]);
      return;
    }
    const q = query(collection(db, 'sponsoredAds'), limit(200));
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
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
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

  const activePricingPlans = useMemo(
    () => adPricingPlans.filter((p) => p.isActive),
    [adPricingPlans]
  );

  const liveSponsoredAds = useMemo(
    () =>
      publicApprovedAds.filter((ad) => getEffectiveAdStatus(ad, nowMs) === 'active'),
    [publicApprovedAds, nowMs]
  );

  const activeCustomerOffers = useMemo(
    () => allOffers.filter((offer) => getEffectiveOfferStatus(offer, nowMs) === 'active'),
    [allOffers, nowMs]
  );

  // Mutations: Pricing Plans
  const initializeDefaultAdPricingPlans = async () => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const batch = writeBatch(db);
    for (const plan of DEFAULT_AD_PRICING_PLANS) {
      batch.set(doc(db, 'adPricingPlans', plan.planId), {
        planId: plan.planId,
        durationDays: plan.durationDays,
        label: plan.label,
        labelHi: plan.labelHi || plan.label,
        price: plan.price,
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
    durationDays: number;
    label: string;
    labelHi?: string;
    price: number;
    isActive: boolean;
    sortOrder?: number;
  }) => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const planId = plan.planId ? plan.planId.trim() : makeCleanId(`plan_${plan.durationDays}d`);
    const payload = {
      planId,
      durationDays: Math.min(365, Math.max(1, Math.round(plan.durationDays))),
      label: plan.label.trim().slice(0, 60) || `${plan.durationDays} Days`,
      ...(plan.labelHi?.trim() ? { labelHi: plan.labelHi.trim().slice(0, 60) } : {}),
      price: Math.min(100000, Math.max(0, Number(plan.price) || 0)),
      isActive: Boolean(plan.isActive),
      sortOrder: Math.min(100, Math.max(0, Math.round(plan.sortOrder ?? 10))),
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
    try {
      await deleteDoc(doc(db, 'adPricingPlans', planId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `adPricingPlans/${planId}`);
    }
  };

  // Restaurant Partner Request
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
    if (!user) throw new Error('Please sign in first.');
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
    durationDays: number;
    price: number;
    paymentStatus: AdPaymentStatus;
    paymentNote?: string;
    startAtMs: number;
    expiresAtMs: number;
    isActive: boolean;
  }): Promise<string> => {
    if (!user || !isSuperAdmin) throw new Error('Super Admin access required.');
    const adId = makeCleanId('ad');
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
        batch.update(doc(db, 'sponsoredAdBilling', payload.adId), billingPatch);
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
      if (line.shopId === 'grocery') return;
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
        if (offer.scope === 'all_restaurants') return entry.shopId !== 'grocery';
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

  return (
    <MarketingContext.Provider
      value={{
        adPricingPlans,
        activePricingPlans,
        publicApprovedAds,
        liveSponsoredAds,
        adminSponsoredAds,
        myRestaurantAds,
        adBillingMap,
        adMetricsMap,
        allOffers,
        activeCustomerOffers,
        myOfferUsageCounts,
        nowMs,
        initializeDefaultAdPricingPlans,
        saveAdPricingPlan,
        deleteAdPricingPlan,
        submitRestaurantSponsorshipRequest,
        cancelPendingRestaurantAd,
        createManualSponsoredAd,
        updateSponsoredAdAdmin,
        deleteSponsoredAdAdmin,
        trackAdImpression,
        trackAdClick,
        recordSponsoredOrderAttribution,
        saveOfferAdmin,
        toggleOfferActiveAdmin,
        deleteOfferAdmin,
        evaluateOfferForCart,
        redeemOfferForOrder,
      }}
    >
      {children}
    </MarketingContext.Provider>
  );
}

export function useMarketing() {
  const ctx = useContext(MarketingContext);
  if (!ctx) throw new Error('useMarketing must be used inside MarketingProvider');
  return ctx;
}
