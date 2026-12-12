import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Clock,
  DollarSign,
  Edit3,
  Eye,
  Megaphone,
  MousePointerClick,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  AdApprovalStatus,
  AdPaymentStatus,
  AdPlacement,
  AdPricingPlan,
  adHasPlacement,
  EffectiveAdStatus,
  getEffectiveAdStatus,
  SponsoredAd,
  useMarketing,
} from '../../contexts/MarketingContext';
import {
  LiveRestaurant,
  LiveRestaurantFood,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { ImageUploadField } from './ImageUploadField';

interface AdminAdsManagerProps {
  lang: LangCode;
}

type AdsSubTab = 'ads' | 'create' | 'pricing' | 'analytics';
type AdFilterStatus = 'all' | EffectiveAdStatus;

function toLocalDateTimeInput(ms: number): string {
  const d = new Date(ms || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(val: string, fallbackMs: number): number {
  const parsed = Date.parse(val);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

export function AdminAdsManager({ lang }: AdminAdsManagerProps) {
  const { allRestaurants } = useStoreConfig();
  const {
    predefinedSubscriptionPlans,
    adminSponsoredAds,
    adBillingMap,
    adMetricsMap,
    nowMs,
    saveAdPricingPlan,
    createManualSponsoredAd,
    updateSponsoredAdAdmin,
    deleteSponsoredAdAdmin,
  } = useMarketing();

  const [subTab, setSubTab] = useState<AdsSubTab>('ads');
  const [statusFilter, setStatusFilter] = useState<AdFilterStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Reject reason inline modal/input state
  const [rejectingAdId, setRejectingAdId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Confirm delete inline
  const [confirmDeleteAdId, setConfirmDeleteAdId] = useState<string | null>(null);

  // Edit Ad modal state
  const [editingAd, setEditingAd] = useState<SponsoredAd | null>(null);
  const [editPlacement, setEditPlacement] = useState<AdPlacement>('featured_products');
  const [editShowFeaturedProducts, setEditShowFeaturedProducts] = useState(false);
  const [editShowTopFood, setEditShowTopFood] = useState(false);
  const [editShowFeaturedRestaurant, setEditShowFeaturedRestaurant] = useState(false);
  const [editShowHomepageBanner, setEditShowHomepageBanner] = useState(false);
  const [editStartStr, setEditStartStr] = useState('');
  const [editEndStr, setEditEndStr] = useState('');
  const [editPrice, setEditPrice] = useState('0');
  const [editPaymentStatus, setEditPaymentStatus] = useState<AdPaymentStatus>('pending');
  const [editPaymentNote, setEditPaymentNote] = useState('');
  const [editHeadline, setEditHeadline] = useState('');
  const [editSubcopy, setEditSubcopy] = useState('');
  const [editBannerImage, setEditBannerImage] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editApprovalStatus, setEditApprovalStatus] = useState<AdApprovalStatus>('approved');
  const [editSlotIndex, setEditSlotIndex] = useState<string>('');
  const [editSource, setEditSource] = useState<'subscription_slot' | 'manual_ad' | 'request_ad'>('manual_ad');

  // Create Manual Ad Form state
  const [manualRestId, setManualRestId] = useState<string>(() => allRestaurants[0]?.id || '');
  const [manualFoodId, setManualFoodId] = useState<string>('');
  const [manualPlacement, setManualPlacement] = useState<AdPlacement>('featured_products');
  const [manualShowFP, setManualShowFP] = useState(true);
  const [manualShowTF, setManualShowTF] = useState(false);
  const [manualShowFR, setManualShowFR] = useState(false);
  const [manualShowHB, setManualShowHB] = useState(false);
  const [manualSlotIndex, setManualSlotIndex] = useState<string>('');
  const [manualSource, setManualSource] = useState<'subscription_slot' | 'manual_ad'>('manual_ad');
  const [manualHeadline, setManualHeadline] = useState('');
  const [manualSubcopy, setManualSubcopy] = useState('');
  const [manualBannerUrl, setManualBannerUrl] = useState('');
  const [manualPrice, setManualPrice] = useState('199');
  const [manualPaymentStatus, setManualPaymentStatus] = useState<AdPaymentStatus>('paid');
  const [manualPaymentNote, setManualPaymentNote] = useState('');
  const [manualDurationDays, setManualDurationDays] = useState('7');
  const [manualStartStr, setManualStartStr] = useState(() => toLocalDateTimeInput(Date.now()));
  const [manualEndStr, setManualEndStr] = useState(() =>
    toLocalDateTimeInput(Date.now() + 7 * 86_400_000)
  );
  const [manualActiveNow, setManualActiveNow] = useState(true);

  // Pricing plan edit state (strictly limited to the 4 predefined plans)
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editingPlanRef, setEditingPlanRef] = useState<AdPricingPlan | null>(null);
  const [planDays, setPlanDays] = useState('7');
  const [planSlots, setPlanSlots] = useState('1');
  const [planPrice, setPlanPrice] = useState('199');
  const [planActive, setPlanActive] = useState(true);

  const selectedManualRestaurant: LiveRestaurant | undefined = useMemo(
    () => allRestaurants.find((r) => r.id === manualRestId) || allRestaurants[0],
    [allRestaurants, manualRestId]
  );

  const manualRestaurantMenu: LiveRestaurantFood[] = useMemo(
    () => selectedManualRestaurant?.allMenu || [],
    [selectedManualRestaurant]
  );

  const selectedManualFood: LiveRestaurantFood | undefined = useMemo(
    () => manualRestaurantMenu.find((f) => String(f.id) === manualFoodId),
    [manualRestaurantMenu, manualFoodId]
  );

  const adsWithStatus = useMemo(
    () =>
      adminSponsoredAds.map((ad) => ({
        ad,
        effectiveStatus: getEffectiveAdStatus(ad, nowMs),
        billing: adBillingMap[ad.adId],
        metrics: adMetricsMap[ad.adId],
      })),
    [adminSponsoredAds, adBillingMap, adMetricsMap, nowMs]
  );

  const filteredAds = useMemo(() => {
    if (statusFilter === 'all') return adsWithStatus;
    return adsWithStatus.filter((row) => row.effectiveStatus === statusFilter);
  }, [adsWithStatus, statusFilter]);

  const analytics = useMemo(() => {
    let activeCount = 0;
    let pendingCount = 0;
    let expiredCount = 0;
    let scheduledCount = 0;
    let paidRevenue = 0;
    let pendingRevenue = 0;
    let totalImpressions = 0;
    let totalClicks = 0;
    let totalOrders = 0;
    let totalAttributedRevenue = 0;

    adsWithStatus.forEach(({ effectiveStatus, billing, metrics }) => {
      if (effectiveStatus === 'active') activeCount += 1;
      if (effectiveStatus === 'pending') pendingCount += 1;
      if (effectiveStatus === 'expired') expiredCount += 1;
      if (effectiveStatus === 'scheduled') scheduledCount += 1;

      if (billing) {
        if (billing.paymentStatus === 'paid') paidRevenue += billing.price;
        else if (billing.paymentStatus === 'pending') pendingRevenue += billing.price;
      }
      if (metrics) {
        totalImpressions += metrics.impressions;
        totalClicks += metrics.clicks;
        totalOrders += metrics.ordersCount;
        totalAttributedRevenue += metrics.attributedRevenue;
      }
    });

    return {
      total: adsWithStatus.length,
      activeCount,
      pendingCount,
      expiredCount,
      scheduledCount,
      paidRevenue: Math.round(paidRevenue * 100) / 100,
      pendingRevenue: Math.round(pendingRevenue * 100) / 100,
      totalImpressions,
      totalClicks,
      totalOrders,
      totalAttributedRevenue: Math.round(totalAttributedRevenue * 100) / 100,
    };
  }, [adsWithStatus]);

  const statusBadge = (status: EffectiveAdStatus) => {
    const map: Record<EffectiveAdStatus, { cls: string; en: string; hi: string }> = {
      active: {
        cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-700/50',
        en: 'Active',
        hi: 'सक्रिय',
      },
      pending: {
        cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700/50',
        en: 'Pending Approval',
        hi: 'अनुमोदन लंबित',
      },
      scheduled: {
        cls: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-700/50',
        en: 'Scheduled',
        hi: 'निर्धारित',
      },
      expired: {
        cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
        en: 'Expired',
        hi: 'समाप्त',
      },
      rejected: {
        cls: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 border-red-200 dark:border-red-700/50',
        en: 'Rejected',
        hi: 'अस्वीकृत',
      },
      inactive: {
        cls: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-700/50',
        en: 'Paused',
        hi: 'रुका हुआ',
      },
    };
    const item = map[status];
    return (
      <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${item.cls}`}>
        {lang === 'hi' ? item.hi : item.en}
      </span>
    );
  };

  const placementLabel = (p: AdPlacement) => {
    switch (p) {
      case 'featured_products':
        return lang === 'hi' ? 'फीचर्ड उत्पाद' : 'Featured Products';
      case 'top_food':
        return lang === 'hi' ? 'फ़ूड लिस्ट में टॉप' : 'Top of Food';
      case 'featured_restaurant':
        return lang === 'hi' ? 'फीचर्ड रेस्टोरेंट' : 'Featured Restaurant';
      case 'homepage_banner':
        return lang === 'hi' ? 'होमपेज बैनर' : 'Homepage Banner';
    }
  };

  const handleApproveAndActivate = async (ad: SponsoredAd) => {
    setBusyId(ad.adId);
    setFeedback(null);
    try {
      const now = Date.now();
      const durationMs = Math.max(1, ad.durationDays || 1) * 86_400_000;
      const shouldResetWindow = ad.expiresAtMs <= now;
      await updateSponsoredAdAdmin({
        adId: ad.adId,
        approvalStatus: 'approved',
        isActive: true,
        rejectionReason: '',
        ...(shouldResetWindow ? { startAtMs: now, expiresAtMs: now + durationMs } : {}),
      });
      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? 'प्रायोजन स्वीकृत और सक्रिय किया गया ✓' : 'Sponsorship approved and activated ✓',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'अपडेट करने में त्रुटि।' : 'Failed to approve sponsorship.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async (adId: string) => {
    setBusyId(adId);
    setFeedback(null);
    try {
      await updateSponsoredAdAdmin({
        adId,
        approvalStatus: 'rejected',
        isActive: false,
        rejectionReason: rejectionReason.trim() || 'Rejected by administrator',
      });
      setRejectingAdId(null);
      setRejectionReason('');
      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? 'अनुरोध अस्वीकृत किया गया।' : 'Sponsorship request rejected.',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'अस्वीकृत करने में त्रुटि।' : 'Failed to reject request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickExtend = async (ad: SponsoredAd, addDays: number) => {
    setBusyId(ad.adId);
    setFeedback(null);
    try {
      const base = Math.max(Date.now(), ad.expiresAtMs);
      await updateSponsoredAdAdmin({
        adId: ad.adId,
        approvalStatus: 'approved',
        expiresAtMs: base + addDays * 86_400_000,
      });
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `विज्ञापन अवधि ${addDays} दिन बढ़ाई गई ✓`
            : `Extended ad duration by ${addDays} day(s) ✓`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'अवधि बढ़ाने में त्रुटि।' : 'Failed to extend ad duration.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (ad: SponsoredAd) => {
    const billing = adBillingMap[ad.adId];
    setEditingAd(ad);
    setEditPlacement(ad.placement);
    setEditShowFeaturedProducts(adHasPlacement(ad, 'featured_products'));
    setEditShowTopFood(adHasPlacement(ad, 'top_food'));
    setEditShowFeaturedRestaurant(adHasPlacement(ad, 'featured_restaurant'));
    setEditShowHomepageBanner(adHasPlacement(ad, 'homepage_banner'));
    setEditStartStr(toLocalDateTimeInput(ad.startAtMs || Date.now()));
    setEditEndStr(toLocalDateTimeInput(ad.expiresAtMs || Date.now() + 86_400_000));
    setEditPrice(String(billing?.price ?? 0));
    setEditPaymentStatus(billing?.paymentStatus ?? 'pending');
    setEditPaymentNote(billing?.paymentNote || '');
    setEditHeadline(ad.bannerHeadline || '');
    setEditSubcopy(ad.bannerSubcopy || '');
    setEditBannerImage(ad.bannerImageUrl || '');
    setEditIsActive(ad.isActive);
    setEditApprovalStatus(ad.approvalStatus);
    setEditSlotIndex(ad.slotIndex ? String(ad.slotIndex) : '');
    setEditSource(ad.source || 'manual_ad');
  };

  const handleSaveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAd) return;
    setBusyId(editingAd.adId);
    setFeedback(null);
    try {
      const startMs = fromLocalDateTimeInput(editStartStr, editingAd.startAtMs || Date.now());
      const endMs = Math.max(
        startMs + 3600_000,
        fromLocalDateTimeInput(editEndStr, editingAd.expiresAtMs || startMs + 86_400_000)
      );
      const parsedSlot = editSlotIndex ? Math.max(1, Math.min(50, Math.round(Number(editSlotIndex)))) : null;
      await updateSponsoredAdAdmin({
        adId: editingAd.adId,
        placement: editPlacement,
        showInFeaturedProducts: editShowFeaturedProducts || editPlacement === 'featured_products',
        showInTopFood: editShowTopFood || editPlacement === 'top_food',
        showInFeaturedRestaurant:
          editShowFeaturedRestaurant || editPlacement === 'featured_restaurant',
        showInHomepageBanner: editShowHomepageBanner || editPlacement === 'homepage_banner',
        slotIndex: parsedSlot,
        source: editSource,
        approvalStatus: editApprovalStatus,
        isActive: editIsActive,
        startAtMs: startMs,
        expiresAtMs: endMs,
        price: Number(editPrice) || 0,
        paymentStatus: editPaymentStatus,
        paymentNote: editPaymentNote,
        bannerHeadline: editHeadline,
        bannerSubcopy: editSubcopy,
        bannerImageUrl: editBannerImage,
      });
      setEditingAd(null);
      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? 'विज्ञापन अपडेट किया गया ✓' : 'Sponsored ad updated ✓',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'अपडेट करने में त्रुटि।' : 'Could not update ad.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateManualAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedManualRestaurant) return;
    if (
      (manualPlacement === 'featured_products' || manualPlacement === 'top_food') &&
      !selectedManualFood
    ) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया उत्पाद-आधारित विज्ञापन के लिए एक डिश चुनें।'
            : 'Please select a menu item for product placement.',
      });
      return;
    }

    setBusyId('create_manual');
    setFeedback(null);
    try {
      const startMs = fromLocalDateTimeInput(manualStartStr, Date.now());
      const endMs = Math.max(
        startMs + 3600_000,
        fromLocalDateTimeInput(manualEndStr, startMs + (Number(manualDurationDays) || 7) * 86_400_000)
      );
      const days = Math.max(1, Math.round((endMs - startMs) / 86_400_000));

      const parsedManualSlot = manualSlotIndex
        ? Math.max(1, Math.min(50, Math.round(Number(manualSlotIndex))))
        : undefined;

      await createManualSponsoredAd({
        restaurantId: selectedManualRestaurant.id,
        restaurantName: selectedManualRestaurant.name,
        restaurantNameHi: selectedManualRestaurant.nameHi,
        foodDocId: selectedManualFood?.foodDocId,
        itemId: selectedManualFood ? String(selectedManualFood.id) : undefined,
        itemName: selectedManualFood?.n,
        itemNameHi: selectedManualFood?.nh,
        itemPrice: selectedManualFood?.f ?? undefined,
        itemHalfPrice: selectedManualFood?.h ?? undefined,
        itemDiscountPrice: selectedManualFood?.discountPrice,
        itemImageUrl:
          selectedManualFood?.imageUrl ||
          (selectedManualFood
            ? selectedManualRestaurant.photos[String(selectedManualFood.id)]
            : undefined),
        bannerHeadline: manualHeadline,
        bannerSubcopy: manualSubcopy,
        bannerImageUrl: manualBannerUrl,
        placement: manualPlacement,
        showInFeaturedProducts: manualShowFP || manualPlacement === 'featured_products',
        showInTopFood: manualShowTF || manualPlacement === 'top_food',
        showInFeaturedRestaurant: manualShowFR || manualPlacement === 'featured_restaurant',
        showInHomepageBanner: manualShowHB || manualPlacement === 'homepage_banner',
        slotIndex: parsedManualSlot,
        source: manualSource === 'subscription_slot' && parsedManualSlot ? 'subscription_slot' : 'manual_ad',
        durationDays: days,
        price: Number(manualPrice) || 0,
        paymentStatus: manualPaymentStatus,
        paymentNote: manualPaymentNote,
        startAtMs: startMs,
        expiresAtMs: endMs,
        isActive: manualActiveNow,
      });

      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? 'प्रायोजित विज्ञापन बनाया गया ✓' : 'Sponsored advertisement created ✓',
      });
      setManualHeadline('');
      setManualSubcopy('');
      setManualBannerUrl('');
      setManualPaymentNote('');
      setManualSlotIndex('');
      setManualSource('manual_ad');
      setSubTab('ads');
    } catch {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'विज्ञापन बनाने में त्रुटि।' : 'Could not create advertisement.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const applyPresetDurationToManual = (days: number, price?: number) => {
    setManualDurationDays(String(days));
    const startMs = fromLocalDateTimeInput(manualStartStr, Date.now());
    setManualEndStr(toLocalDateTimeInput(startMs + days * 86_400_000));
    if (price !== undefined) setManualPrice(String(price));
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlanRef) return;
    const days = Math.max(1, Math.min(365, Math.round(Number(planDays) || 1)));
    const slots = Math.max(1, Math.min(50, Math.round(Number(planSlots) || 1)));
    const priceNum = editingPlanRef.isTrial
      ? 0
      : Math.max(0, Math.min(100000, Number(planPrice) || 0));
    setBusyId('save_plan');
    setFeedback(null);
    try {
      await saveAdPricingPlan({
        planId: editingPlanRef.planId,
        planTier: editingPlanRef.planTier,
        durationDays: days,
        productSlots: slots,
        label: editingPlanRef.label,
        labelHi: editingPlanRef.labelHi,
        description: editingPlanRef.description,
        descriptionHi: editingPlanRef.descriptionHi,
        price: priceNum,
        isTrial: editingPlanRef.isTrial,
        isActive: planActive,
        sortOrder: editingPlanRef.sortOrder,
      });
      setEditingPlanId(null);
      setEditingPlanRef(null);
      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? 'प्लान सेटिंग्स अपडेट की गईं ✓' : 'Plan settings updated ✓',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'प्लान सेव करने में त्रुटि।' : 'Failed to save plan settings.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const loadPlanForEdit = (plan: AdPricingPlan) => {
    setEditingPlanId(plan.planId);
    setEditingPlanRef(plan);
    setPlanDays(String(plan.durationDays));
    setPlanSlots(String(plan.productSlots));
    setPlanPrice(plan.isTrial ? '0' : String(plan.price));
    setPlanActive(plan.isActive);
  };

  return (
    <div className="space-y-5">
      {/* Header + Sub-tabs */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#FF8500]" />
              <span>
                {lang === 'hi'
                  ? 'विज्ञापन और प्रायोजन प्रबंधन'
                  : 'Advertisements & Sponsorships'}
              </span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
              {lang === 'hi'
                ? 'रेस्टोरेंट के अनुरोध स्वीकृत करें, मैन्युअल विज्ञापन बनाएँ, प्लान की कीमतें बदलें और एनालिटिक्स देखें।'
                : 'Approve restaurant ad requests, create manual placements, configure subscription plans, and track performance.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['ads', lang === 'hi' ? `विज्ञापन व अनुरोध (${analytics.total})` : `All Ads & Requests (${analytics.total})`],
              ['create', lang === 'hi' ? '+ नया विज्ञापन बनाएँ' : '+ Create Ad Manually'],
              ['pricing', lang === 'hi' ? `सब्सक्रिप्शन प्लान (${predefinedSubscriptionPlans.length})` : `Subscription Plans (${predefinedSubscriptionPlans.length})`],
              ['analytics', lang === 'hi' ? 'एनालिटिक्स और राजस्व' : 'Analytics & Revenue'],
            ] as Array<[AdsSubTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-4 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
                subTab === id
                  ? 'bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A] text-white shadow-sm'
                  : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 hover:bg-[#F7E8CC] dark:hover:bg-[#22304A] border border-[#EAE4D8] dark:border-[#22304A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* TAB 1: ALL ADS & APPROVAL QUEUE */}
      {subTab === 'ads' && (
        <div className="space-y-4">
          {/* Status filter chips */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', lang === 'hi' ? `सभी (${analytics.total})` : `All (${analytics.total})`],
                ['pending', lang === 'hi' ? `लंबित (${analytics.pendingCount})` : `Pending (${analytics.pendingCount})`],
                ['active', lang === 'hi' ? `सक्रिय (${analytics.activeCount})` : `Active (${analytics.activeCount})`],
                ['scheduled', lang === 'hi' ? `निर्धारित (${analytics.scheduledCount})` : `Scheduled (${analytics.scheduledCount})`],
                ['expired', lang === 'hi' ? `समाप्त (${analytics.expiredCount})` : `Expired (${analytics.expiredCount})`],
                ['rejected', lang === 'hi' ? 'अस्वीकृत' : 'Rejected'],
                ['inactive', lang === 'hi' ? 'रुके हुए' : 'Paused'],
              ] as Array<[AdFilterStatus, string]>
            ).map(([key, text]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer border transition-colors ${
                  statusFilter === key
                    ? 'bg-[#FF8500] text-white border-[#FF8500]'
                    : 'bg-white dark:bg-[#131C2E] text-[#092558] dark:text-slate-200 border-[#EAE4D8] dark:border-[#22304A] hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
                }`}
              >
                {text}
              </button>
            ))}
          </div>

          {filteredAds.length === 0 ? (
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center space-y-3">
              <Megaphone className="w-8 h-8 text-[#FF8500] mx-auto" />
              <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                {lang === 'hi' ? 'इस श्रेणी में कोई विज्ञापन नहीं मिला।' : 'No sponsored ads in this filter.'}
              </div>
              <button
                type="button"
                onClick={() => setSubTab('create')}
                className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                {lang === 'hi' ? '+ नया विज्ञापन बनाएँ' : '+ Create Sponsored Ad'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAds.map(({ ad, effectiveStatus, billing, metrics }) => {
                const isBusy = busyId === ad.adId;
                const thumb = ad.bannerImageUrl || ad.itemImageUrl;
                const placements = (
                  ['featured_products', 'top_food', 'featured_restaurant', 'homepage_banner'] as AdPlacement[]
                ).filter((p) => adHasPlacement(ad, p));

                return (
                  <div
                    key={ad.adId}
                    className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-4 space-y-3 transition-colors ${
                      effectiveStatus === 'pending'
                        ? 'border-amber-400 dark:border-amber-500/70 shadow-sm'
                        : effectiveStatus === 'active'
                        ? 'border-emerald-300 dark:border-emerald-700/60'
                        : 'border-[#EAE4D8] dark:border-[#22304A]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-16 h-16 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shrink-0 flex items-center justify-center">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={ad.itemName || ad.restaurantName}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Sparkles className="w-6 h-6 text-[#FF8500]" />
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {statusBadge(effectiveStatus)}
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-bold text-[#092558] dark:text-slate-200">
                              {ad.source === 'subscription_slot'
                                ? lang === 'hi'
                                  ? `सदस्यता स्लॉट #${ad.slotIndex ?? 1}`
                                  : `Subscription Slot #${ad.slotIndex ?? 1}`
                                : ad.createdByRole === 'restaurant'
                                ? lang === 'hi'
                                  ? 'रेस्टोरेंट अनुरोध'
                                  : 'Restaurant Request'
                                : lang === 'hi'
                                ? 'एडमिन विज्ञापन'
                                : 'Admin Created'}
                            </span>
                            {ad.source !== 'subscription_slot' && typeof ad.slotIndex === 'number' && (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/60 text-white text-[10px] font-extrabold tabular-nums">
                                {lang === 'hi' ? `स्लॉट #${ad.slotIndex}` : `Slot #${ad.slotIndex}`}
                              </span>
                            )}
                            {billing && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                                  billing.paymentStatus === 'paid'
                                    ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/50'
                                    : billing.paymentStatus === 'waived'
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                    : 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700/50'
                                }`}
                              >
                                ₹{billing.price} · {billing.paymentStatus.toUpperCase()}
                              </span>
                            )}
                          </div>

                          <div className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
                            {ad.itemName ? `${ad.itemName} — ` : ''}
                            {ad.restaurantName}
                          </div>

                          {ad.bannerHeadline && (
                            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                              “{ad.bannerHeadline}”
                            </div>
                          )}

                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {placements.map((p) => (
                              <span
                                key={p}
                                className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-[#092558] dark:text-blue-200 border border-blue-100 dark:border-blue-800/40 text-[10px] font-bold"
                              >
                                {placementLabel(p)}
                              </span>
                            ))}
                          </div>

                          <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                            <span>
                              {lang === 'hi' ? 'अवधि:' : 'Duration:'} {ad.durationDays}{' '}
                              {lang === 'hi' ? 'दिन' : 'days'}
                            </span>
                            <span>
                              {lang === 'hi' ? 'शुरू:' : 'Start:'}{' '}
                              {ad.startAtMs ? new Date(ad.startAtMs).toLocaleString() : '—'}
                            </span>
                            <span>
                              {lang === 'hi' ? 'समाप्ति:' : 'Expires:'}{' '}
                              {ad.expiresAtMs ? new Date(ad.expiresAtMs).toLocaleString() : '—'}
                            </span>
                          </div>

                          {ad.rejectionReason && effectiveStatus === 'rejected' && (
                            <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700/50 rounded-xl px-2.5 py-1">
                              {lang === 'hi' ? 'कारण:' : 'Reason:'} {ad.rejectionReason}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Metrics Summary */}
                      <div className="grid grid-cols-4 sm:grid-cols-2 gap-2 shrink-0 text-center bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-2.5 text-[11px] tabular-nums">
                        <div>
                          <div className="text-slate-600 dark:text-[#94A3B8]">{lang === 'hi' ? 'व्यू' : 'Views'}</div>
                          <div className="font-extrabold text-[#092558] dark:text-white">{metrics?.impressions ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-slate-600 dark:text-[#94A3B8]">{lang === 'hi' ? 'क्लिक' : 'Clicks'}</div>
                          <div className="font-extrabold text-[#092558] dark:text-white">{metrics?.clicks ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-slate-600 dark:text-[#94A3B8]">{lang === 'hi' ? 'ऑर्डर' : 'Orders'}</div>
                          <div className="font-extrabold text-emerald-700 dark:text-emerald-400">{metrics?.ordersCount ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-slate-600 dark:text-[#94A3B8]">{lang === 'hi' ? 'सेल' : 'Sales'}</div>
                          <div className="font-extrabold text-emerald-700 dark:text-emerald-400">₹{metrics?.attributedRevenue ?? 0}</div>
                        </div>
                      </div>
                    </div>

                    {/* Reject Reason Inline Prompt */}
                    {rejectingAdId === ad.adId && (
                      <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700/50 space-y-2">
                        <label className="block text-xs font-bold text-red-900 dark:text-red-200">
                          {lang === 'hi' ? 'अस्वीकृति कारण (वैकल्पिक)' : 'Rejection Reason (shown to restaurant)'}
                        </label>
                        <input
                          type="text"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder={lang === 'hi' ? 'जैसे: भुगतान सत्यापित नहीं हुआ' : 'e.g. Payment pending or product unavailable'}
                          className="w-full px-3 py-2 rounded-xl border border-red-300 dark:border-red-700/60 bg-white dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingAdId(null);
                              setRejectionReason('');
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                          >
                            {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRejectSubmit(ad.adId)}
                            className="px-3.5 py-1.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {lang === 'hi' ? 'अस्वीकृत करें' : 'Confirm Reject'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#EAE4D8] dark:border-[#22304A]">
                      <div className="flex flex-wrap items-center gap-2">
                        {ad.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApproveAndActivate(ad)}
                            className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'स्वीकृत और सक्रिय करें' : 'Approve & Activate'}</span>
                          </button>
                        )}

                        {ad.approvalStatus === 'pending' && rejectingAdId !== ad.adId && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingAdId(ad.adId);
                              setRejectionReason('');
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#182235] border border-red-200 dark:border-red-800/60 hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'अस्वीकृत करें' : 'Reject'}</span>
                          </button>
                        )}

                        {ad.approvalStatus === 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void updateSponsoredAdAdmin({
                                adId: ad.adId,
                                isActive: !ad.isActive,
                              })
                            }
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer border disabled:opacity-50 transition-colors ${
                              ad.isActive
                                ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                                : 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                            }`}
                          >
                            {ad.isActive
                              ? lang === 'hi'
                                ? 'विज्ञापन रोकें'
                                : 'Deactivate'
                              : lang === 'hi'
                              ? 'सक्रिय करें'
                              : 'Activate'}
                          </button>
                        )}

                        <select
                          aria-label="Payment Status"
                          disabled={isBusy}
                          value={billing?.paymentStatus || 'pending'}
                          onChange={(e) =>
                            void updateSponsoredAdAdmin({
                              adId: ad.adId,
                              paymentStatus: e.target.value as AdPaymentStatus,
                            })
                          }
                          className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none cursor-pointer"
                        >
                          <option value="pending">{lang === 'hi' ? 'भुगतान लंबित' : 'Payment: Pending'}</option>
                          <option value="paid">{lang === 'hi' ? 'भुगतान पूर्ण' : 'Payment: Paid'}</option>
                          <option value="waived">{lang === 'hi' ? 'निःशुल्क / माफ़' : 'Payment: Waived'}</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleQuickExtend(ad, 3)}
                          className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                        >
                          +3d
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleQuickExtend(ad, 7)}
                          className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                        >
                          +7d
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEditModal(ad)}
                          className="px-3.5 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'संपादित करें' : 'Edit'}</span>
                        </button>

                        {confirmDeleteAdId === ad.adId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(ad.adId);
                                try {
                                  await deleteSponsoredAdAdmin(ad.adId);
                                  setConfirmDeleteAdId(null);
                                } catch {
                                  setFeedback({
                                    type: 'err',
                                    text:
                                      lang === 'hi'
                                        ? 'विज्ञापन हटाने में त्रुटि।'
                                        : 'Failed to delete sponsored ad.',
                                  });
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer"
                            >
                              {lang === 'hi' ? 'पुष्टि करें' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdId(null)}
                              className="px-2.5 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                            >
                              {lang === 'hi' ? 'रद्द' : 'No'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteAdId(ad.adId)}
                            className="p-2 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CREATE SPONSORED AD MANUALLY */}
      {subTab === 'create' && (
        <form
          onSubmit={handleCreateManualAd}
          className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-6 space-y-4 max-w-4xl"
        >
          <div>
            <h4 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
              {lang === 'hi' ? 'मैन्युअल प्रायोजित विज्ञापन बनाएँ' : 'Create Sponsored Advertisement Manually'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
              {lang === 'hi'
                ? 'बिना रेस्टोरेंट अनुरोध के सीधे कोई भी डिश, रेस्टोरेंट या होमपेज बैनर प्रमोट करें।'
                : 'Promote any restaurant dish, kitchen card, or homepage banner directly with custom dates and pricing.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'रेस्टोरेंट चुनें' : 'Select Restaurant'}
              </label>
              <select
                value={selectedManualRestaurant?.id || ''}
                onChange={(e) => {
                  setManualRestId(e.target.value);
                  setManualFoodId('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-semibold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                {allRestaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {lang === 'hi' ? r.nameHi || r.name : r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'डिश चुनें' : 'Select Dish / Menu Item'}
              </label>
              <select
                value={manualFoodId}
                onChange={(e) => setManualFoodId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-semibold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                <option value="">
                  {manualPlacement === 'featured_restaurant' || manualPlacement === 'homepage_banner'
                    ? lang === 'hi'
                      ? '-- पूरा रेस्टोरेंट (वैकल्पिक डिश) --'
                      : '-- Entire Restaurant (Dish optional) --'
                    : lang === 'hi'
                    ? '-- डिश चुनें --'
                    : '-- Select a Dish --'}
                </option>
                {manualRestaurantMenu.map((item) => (
                  <option key={String(item.id)} value={String(item.id)}>
                    {lang === 'hi' ? item.nh || item.n : item.n} (₹
                    {item.h ? `${item.h}/${item.f}` : item.f ?? '--'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Slot / Position Assignment (Super Admin Exclusive) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'प्रायोजन प्रकार' : 'Sponsorship Mode'}
              </label>
              <select
                value={manualSource}
                onChange={(e) => {
                  const nextSrc = e.target.value as 'subscription_slot' | 'manual_ad';
                  setManualSource(nextSrc);
                  if (nextSrc === 'subscription_slot' && !manualSlotIndex) {
                    setManualSlotIndex('1');
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                <option value="manual_ad">
                  {lang === 'hi' ? 'मैन्युअल प्रायोजित उत्पाद' : 'Manual Sponsored Placement'}
                </option>
                <option value="subscription_slot">
                  {lang === 'hi' ? 'रेस्टोरेंट सदस्यता स्लॉट असाइन करें' : 'Assign Restaurant Subscription Slot'}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'स्लॉट / पोजीशन (वैकल्पिक)' : 'Slot / Position'}
              </label>
              <select
                value={manualSlotIndex}
                onChange={(e) => setManualSlotIndex(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                {manualSource !== 'subscription_slot' && (
                  <option value="">{lang === 'hi' ? '-- कोई स्लॉट नंबर नहीं --' : '-- No Specific Slot --'}</option>
                )}
                {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                  <option key={n} value={String(n)}>
                    {lang === 'hi' ? `स्लॉट #${n}` : `Slot #${n}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Primary Placement + Multi-placement */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200">
              {lang === 'hi' ? 'विज्ञापन स्थान (Placements)' : 'Ad Placements'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <select
                  value={manualPlacement}
                  onChange={(e) => {
                    const p = e.target.value as AdPlacement;
                    setManualPlacement(p);
                    if (p === 'featured_products') setManualShowFP(true);
                    if (p === 'top_food') setManualShowTF(true);
                    if (p === 'featured_restaurant') setManualShowFR(true);
                    if (p === 'homepage_banner') setManualShowHB(true);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                >
                  <option value="featured_products">{placementLabel('featured_products')}</option>
                  <option value="top_food">{placementLabel('top_food')}</option>
                  <option value="featured_restaurant">{placementLabel('featured_restaurant')}</option>
                  <option value="homepage_banner">{placementLabel('homepage_banner')}</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#092558] dark:text-slate-200">
                <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualShowFP || manualPlacement === 'featured_products'}
                    onChange={(e) => setManualShowFP(e.target.checked)}
                    className="accent-[#092558] dark:accent-[#D4A44A]"
                  />
                  <span>{placementLabel('featured_products')}</span>
                </label>
                <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualShowTF || manualPlacement === 'top_food'}
                    onChange={(e) => setManualShowTF(e.target.checked)}
                    className="accent-[#092558] dark:accent-[#D4A44A]"
                  />
                  <span>{placementLabel('top_food')}</span>
                </label>
                <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualShowFR || manualPlacement === 'featured_restaurant'}
                    onChange={(e) => setManualShowFR(e.target.checked)}
                    className="accent-[#092558] dark:accent-[#D4A44A]"
                  />
                  <span>{placementLabel('featured_restaurant')}</span>
                </label>
                <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualShowHB || manualPlacement === 'homepage_banner'}
                    onChange={(e) => setManualShowHB(e.target.checked)}
                    className="accent-[#092558] dark:accent-[#D4A44A]"
                  />
                  <span>{placementLabel('homepage_banner')}</span>
                </label>
              </div>
            </div>
          </div>

          {/* Optional Promo Copy & Banner Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'प्रमोशनल शीर्षक (वैकल्पिक)' : 'Promo Headline (optional)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={manualHeadline}
                onChange={(e) => setManualHeadline(e.target.value)}
                placeholder={lang === 'hi' ? 'जैसे: स्पेशल थाली कॉम्बो ऑफर' : 'e.g. Chef Special Biryani — Fresh Today'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'सब-टेक्स्ट (वैकल्पिक)' : 'Promo Subtitle (optional)'}
              </label>
              <input
                type="text"
                maxLength={200}
                value={manualSubcopy}
                onChange={(e) => setManualSubcopy(e.target.value)}
                placeholder={lang === 'hi' ? 'ताज़ा और स्वादिष्ट डिलीवरी' : 'Hot & fresh local favorite'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
          </div>

          {(manualShowHB || manualPlacement === 'homepage_banner') && (
            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'होमपेज बैनर इमेज (वैकल्पिक)' : 'Homepage Banner Image (optional)'}
              folder="offers"
              entityKey={`ad_banner_${selectedManualRestaurant?.id || 'manual'}`}
              value={manualBannerUrl}
              onChange={setManualBannerUrl}
            />
          )}

          {/* Quick Duration Presets from Live Plans */}
          {predefinedSubscriptionPlans.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#092558] dark:text-slate-200">
                {lang === 'hi' ? 'प्लान से अवधि व कीमत चुनें:' : 'Quick Fill from Subscription Plans:'}
              </div>
              <div className="flex flex-wrap gap-2">
                {predefinedSubscriptionPlans.map((p) => (
                  <button
                    key={p.planId}
                    type="button"
                    onClick={() => applyPresetDurationToManual(p.durationDays, p.price)}
                    className="px-3.5 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#22304A] text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    {lang === 'hi' ? p.labelHi || p.label : p.label} · ₹{p.price}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Custom Dates & Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'प्रारंभ तिथि व समय' : 'Start Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={manualStartStr}
                onChange={(e) => setManualStartStr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'समाप्ति तिथि व समय' : 'Expiry Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={manualEndStr}
                onChange={(e) => setManualEndStr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कस्टम विज्ञापन शुल्क (₹)' : 'Custom Ad Price (₹)'}
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={manualPrice}
                onChange={(e) => setManualPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'भुगतान स्थिति' : 'Payment Status'}
              </label>
              <select
                value={manualPaymentStatus}
                onChange={(e) => setManualPaymentStatus(e.target.value as AdPaymentStatus)}
                className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                <option value="paid">{lang === 'hi' ? 'भुगतान पूर्ण (Paid)' : 'Paid'}</option>
                <option value="pending">{lang === 'hi' ? 'लंबित (Pending)' : 'Pending'}</option>
                <option value="waived">{lang === 'hi' ? 'माफ़ / फ्री (Waived)' : 'Waived / Free'}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={manualActiveNow}
                onChange={(e) => setManualActiveNow(e.target.checked)}
                className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
              />
              <span>
                {lang === 'hi'
                  ? 'तुरंत सक्रिय करें (ग्राहक वेबसाइट पर दिखाएँ)'
                  : 'Activate immediately on customer website'}
              </span>
            </label>

            <button
              type="submit"
              disabled={busyId === 'create_manual'}
              className="px-5 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>
                {busyId === 'create_manual'
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Creating...'
                  : lang === 'hi'
                  ? 'विज्ञापन लाइव करें'
                  : 'Publish Sponsored Ad'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: FIXED 4 SUBSCRIPTION PLAN SETTINGS */}
      {subTab === 'pricing' && (
        <div className="space-y-4">
          <div className="bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] rounded-2xl p-4 text-xs text-[#092558] dark:text-[#F7E8CC]">
            <strong>
              {lang === 'hi'
                ? '4 मानक प्लान: Basic, Standard, Premium और Free Trial'
                : 'Predefined Plans Only: Basic, Standard, Premium & Free Trial'}
            </strong>
            <span className="text-slate-700 dark:text-amber-200/80 ml-1.5">
              {lang === 'hi'
                ? 'किसी भी प्लान की कीमत, अवधि, उत्पाद स्लॉट या सक्रिय स्थिति बदलने के लिए नीचे Edit पर क्लिक करें।'
                : 'Click Edit on any plan card below to update price, duration, sponsored product slots, or availability.'}
            </span>
          </div>

          {editingPlanId && editingPlanRef && (
            <form
              onSubmit={handleSavePlan}
              className="bg-white dark:bg-[#131C2E] border-2 border-[#092558] dark:border-[#D4A44A] rounded-[20px] p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display font-bold text-sm text-[#092558] dark:text-white">
                  {lang === 'hi' ? 'प्लान संपादित करें:' : 'Edit Plan Settings:'}{' '}
                  {lang === 'hi'
                    ? editingPlanRef.labelHi || editingPlanRef.label
                    : editingPlanRef.label}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlanId(null);
                    setEditingPlanRef(null);
                  }}
                  className="text-xs font-bold text-slate-600 dark:text-[#94A3B8] underline cursor-pointer"
                >
                  {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'कीमत (₹)' : 'Price (₹)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000}
                    disabled={editingPlanRef.isTrial}
                    value={editingPlanRef.isTrial ? '0' : planPrice}
                    onChange={(e) => setPlanPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] disabled:opacity-60 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'अवधि (दिन)' : 'Duration (Days)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={planDays}
                    onChange={(e) => setPlanDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'उत्पाद स्लॉट' : 'Allowed Product Slots'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={50}
                    value={planSlots}
                    onChange={(e) => setPlanSlots(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planActive}
                    onChange={(e) => setPlanActive(e.target.checked)}
                    className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                  />
                  <span>{lang === 'hi' ? 'प्लान सक्रिय है' : 'Active Plan'}</span>
                </label>

                <button
                  type="submit"
                  disabled={busyId === 'save_plan'}
                  className="px-4 py-2 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
                >
                  {lang === 'hi' ? 'प्लान अपडेट करें' : 'Save Plan Settings'}
                </button>
              </div>
            </form>
          )}

          {/* Fixed 4 Predefined Plans Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {predefinedSubscriptionPlans.map((plan) => (
              <div
                key={plan.planId}
                className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-4 flex flex-col justify-between gap-3 ${
                  plan.isActive ? 'border-[#EAE4D8] dark:border-[#22304A]' : 'border-slate-200 dark:border-[#22304A] opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                      {lang === 'hi' ? plan.labelHi || plan.label : plan.label}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
                      {plan.durationDays} {lang === 'hi' ? 'दिन' : plan.durationDays === 1 ? 'Day' : 'Days'} ·{' '}
                      <strong className="text-[#092558] dark:text-slate-200">{plan.productSlots}</strong> {plan.productSlots === 1 ? 'Slot' : 'Slots'}
                    </div>
                  </div>
                  <div className="font-display font-extrabold text-xl text-[#FF8500] tabular-nums">
                    ₹{plan.price}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                  <button
                    type="button"
                    onClick={() =>
                      void saveAdPricingPlan({
                        ...plan,
                        isActive: !plan.isActive,
                      })
                    }
                    className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      plan.isActive
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {plan.isActive
                      ? lang === 'hi'
                        ? 'सक्रिय'
                        : 'Active'
                      : lang === 'hi'
                      ? 'निष्क्रिय'
                      : 'Inactive'}
                  </button>

                  <button
                    type="button"
                    onClick={() => loadPlanForEdit(plan)}
                    className="px-3 py-1 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{lang === 'hi' ? 'बदलें' : 'Edit'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ADVERTISING ANALYTICS */}
      {subTab === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4">
              <div className="text-xs font-semibold text-slate-600 dark:text-[#94A3B8] flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-[#092558] dark:text-[#D4A44A]" />
                <span>{lang === 'hi' ? 'कुल प्रायोजन' : 'Total Sponsorships'}</span>
              </div>
              <div className="font-display font-extrabold text-2xl text-[#092558] dark:text-white tabular-nums mt-1">
                {analytics.total}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] mt-0.5 tabular-nums">
                {analytics.activeCount} {lang === 'hi' ? 'सक्रिय' : 'active'} · {analytics.pendingCount}{' '}
                {lang === 'hi' ? 'लंबित' : 'pending'}
              </div>
            </div>

            <div className="bg-white dark:bg-[#131C2E] border border-emerald-200 dark:border-emerald-900/50 rounded-[20px] p-4">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'विज्ञापन राजस्व (Paid)' : 'Paid Ad Revenue'}</span>
              </div>
              <div className="font-display font-extrabold text-2xl text-emerald-700 dark:text-emerald-300 tabular-nums mt-1">
                ₹{analytics.paidRevenue}
              </div>
              <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5 tabular-nums">
                + ₹{analytics.pendingRevenue} {lang === 'hi' ? 'लंबित' : 'pending'}
              </div>
            </div>

            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4">
              <div className="text-xs font-semibold text-slate-600 dark:text-[#94A3B8] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#1685E8] dark:text-sky-400" />
                <span>{lang === 'hi' ? 'इम्प्रेशन व क्लिक' : 'Impressions & Clicks'}</span>
              </div>
              <div className="font-display font-extrabold text-2xl text-[#092558] dark:text-white tabular-nums mt-1">
                {analytics.totalImpressions}
              </div>
              <div className="text-[11px] text-[#1685E8] dark:text-sky-400 mt-0.5 flex items-center gap-1 tabular-nums">
                <MousePointerClick className="w-3 h-3" />
                <span>
                  {analytics.totalClicks} {lang === 'hi' ? 'क्लिक' : 'clicks'} (
                  {analytics.totalImpressions > 0
                    ? `${((analytics.totalClicks / analytics.totalImpressions) * 100).toFixed(1)}% CTR`
                    : '0% CTR'}
                  )
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-[#131C2E] border border-[#FFD9AE] dark:border-amber-800/50 rounded-[20px] p-4">
              <div className="text-xs font-semibold text-[#FF8500] flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'प्रायोजित ऑर्डर' : 'Sponsored Orders'}</span>
              </div>
              <div className="font-display font-extrabold text-2xl text-[#092558] dark:text-white tabular-nums mt-1">
                {analytics.totalOrders}
              </div>
              <div className="text-[11px] text-[#218838] dark:text-emerald-400 font-bold mt-0.5 tabular-nums">
                ₹{analytics.totalAttributedRevenue} {lang === 'hi' ? 'बिक्री' : 'attributed sales'}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 overflow-x-auto">
            <h4 className="font-display font-bold text-sm text-[#092558] dark:text-white mb-3 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#FF8500]" />
              <span>{lang === 'hi' ? 'प्रत्येक विज्ञापन का प्रदर्शन' : 'Campaign Performance Breakdown'}</span>
            </h4>
            {adsWithStatus.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] py-4">
                {lang === 'hi' ? 'अभी कोई विज्ञापन डेटा उपलब्ध नहीं है।' : 'No campaign data yet.'}
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EAE4D8] dark:border-[#22304A] text-slate-600 dark:text-[#94A3B8]">
                    <th className="py-2 pr-3 font-bold">{lang === 'hi' ? 'रेस्टोरेंट / डिश' : 'Restaurant / Dish'}</th>
                    <th className="py-2 pr-3 font-bold">{lang === 'hi' ? 'स्थिति' : 'Status'}</th>
                    <th className="py-2 pr-3 font-bold tabular-nums">{lang === 'hi' ? 'शुल्क' : 'Fee'}</th>
                    <th className="py-2 pr-3 font-bold tabular-nums">{lang === 'hi' ? 'इम्प्रेशन' : 'Views'}</th>
                    <th className="py-2 pr-3 font-bold tabular-nums">{lang === 'hi' ? 'क्लिक' : 'Clicks'}</th>
                    <th className="py-2 pr-3 font-bold tabular-nums">{lang === 'hi' ? 'ऑर्डर' : 'Orders'}</th>
                    <th className="py-2 font-bold tabular-nums">{lang === 'hi' ? 'बिक्री' : 'Revenue'}</th>
                  </tr>
                </thead>
                <tbody>
                  {adsWithStatus.map(({ ad, effectiveStatus, billing, metrics }) => (
                    <tr key={ad.adId} className="border-b border-[#EAE4D8]/60 dark:border-[#22304A]/70 last:border-0 text-[#092558] dark:text-slate-200">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-[#092558] dark:text-white">
                          {ad.itemName || ad.bannerHeadline || ad.restaurantName}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">{ad.restaurantName}</div>
                      </td>
                      <td className="py-2.5 pr-3">{statusBadge(effectiveStatus)}</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        ₹{billing?.price ?? 0} ({billing?.paymentStatus || 'pending'})
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums font-semibold">
                        {metrics?.impressions ?? 0}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums font-semibold">
                        {metrics?.clicks ?? 0}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        {metrics?.ordersCount ?? 0}
                      </td>
                      <td className="py-2.5 tabular-nums font-bold text-[#092558] dark:text-white">
                        ₹{metrics?.attributedRevenue ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* EDIT AD MODAL */}
      {editingAd && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingAd(null);
          }}
        >
          <form
            onSubmit={handleSaveEditModal}
            className="bg-white dark:bg-[#131C2E] w-full sm:max-w-xl max-h-[88dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EAE4D8] dark:border-[#22304A]">
              <h4 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                {lang === 'hi' ? 'प्रायोजन संपादित करें' : 'Edit Sponsorship'} —{' '}
                {editingAd.itemName || editingAd.restaurantName}
              </h4>
              <button
                type="button"
                onClick={() => setEditingAd(null)}
                className="w-8 h-8 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center cursor-pointer text-[#092558] dark:text-slate-200 hover:bg-[#F7E8CC] dark:hover:bg-[#22304A] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'स्वीकृति स्थिति' : 'Approval Status'}
                </label>
                <select
                  value={editApprovalStatus}
                  onChange={(e) => setEditApprovalStatus(e.target.value as AdApprovalStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'स्लॉट / पोजीशन' : 'Slot / Position'}
                </label>
                <select
                  value={editSlotIndex}
                  onChange={(e) => setEditSlotIndex(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                >
                  <option value="">{lang === 'hi' ? 'कोई स्लॉट नहीं' : 'Unassigned'}</option>
                  {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                    <option key={n} value={String(n)}>
                      Slot #{n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'स्रोत प्रकार' : 'Ad Source'}
                </label>
                <select
                  value={editSource}
                  onChange={(e) =>
                    setEditSource(
                      e.target.value as 'subscription_slot' | 'manual_ad' | 'request_ad'
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                >
                  <option value="manual_ad">Manual Ad</option>
                  <option value="subscription_slot">Subscription Slot</option>
                  <option value="request_ad">Request Ad</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                  />
                  <span>{lang === 'hi' ? 'विज्ञापन सक्रिय' : 'Ad Active'}</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#092558] dark:text-slate-200">
              <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editShowFeaturedProducts}
                  onChange={(e) => setEditShowFeaturedProducts(e.target.checked)}
                  className="accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{placementLabel('featured_products')}</span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editShowTopFood}
                  onChange={(e) => setEditShowTopFood(e.target.checked)}
                  className="accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{placementLabel('top_food')}</span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editShowFeaturedRestaurant}
                  onChange={(e) => setEditShowFeaturedRestaurant(e.target.checked)}
                  className="accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{placementLabel('featured_restaurant')}</span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editShowHomepageBanner}
                  onChange={(e) => setEditShowHomepageBanner(e.target.checked)}
                  className="accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{placementLabel('homepage_banner')}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'प्रारंभ तिथि' : 'Start Date & Time'}
                </label>
                <input
                  type="datetime-local"
                  value={editStartStr}
                  onChange={(e) => setEditStartStr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'समाप्ति तिथि' : 'Expiry Date & Time'}
                </label>
                <input
                  type="datetime-local"
                  value={editEndStr}
                  onChange={(e) => setEditEndStr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'शुल्क (₹)' : 'Price (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'भुगतान स्थिति' : 'Payment Status'}
                </label>
                <select
                  value={editPaymentStatus}
                  onChange={(e) => setEditPaymentStatus(e.target.value as AdPaymentStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="waived">Waived</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'बैनर शीर्षक' : 'Banner Headline'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={editHeadline}
                  onChange={(e) => setEditHeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'सब-टेक्स्ट' : 'Banner Subcopy'}
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={editSubcopy}
                  onChange={(e) => setEditSubcopy(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'बैनर इमेज (वैकल्पिक)' : 'Banner Image (optional)'}
              folder="offers"
              entityKey={`ad_edit_${editingAd.adId}`}
              value={editBannerImage}
              onChange={setEditBannerImage}
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingAd(null)}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] cursor-pointer whitespace-nowrap transition-colors"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busyId === editingAd.adId}
                className="px-5 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                {lang === 'hi' ? 'बदलाव सेव करें' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
