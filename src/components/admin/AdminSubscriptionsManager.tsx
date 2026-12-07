import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Edit3,
  Gift,
  History,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  AdPricingPlan,
  EffectiveSubscriptionStatus,
  getEffectiveSubscriptionStatus,
  getSubscriptionRemainingDays,
  getUsedSlotsForRestaurant,
  RestaurantSubscription,
  SubscriptionHistoryAction,
  SubscriptionPaymentMethod,
  useMarketing,
} from '../../contexts/MarketingContext';
import {
  LiveRestaurant,
  SubscriptionPlanTier,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';

interface AdminSubscriptionsManagerProps {
  lang: LangCode;
}

type SubAdminTab = 'restaurants' | 'plans' | 'history';
type RestaurantFilter =
  | 'all'
  | 'active'
  | 'expired'
  | 'inactive'
  | 'none'
  | 'trial'
  | 'basic'
  | 'standard'
  | 'premium';

function toDateInputValue(ms: number): string {
  const d = new Date(ms || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fromDateInputValue(val: string, fallbackMs: number): number {
  if (!val) return fallbackMs;
  const parts = val.split('-').map(Number);
  if (parts.length !== 3 || parts.some((x) => !Number.isFinite(x))) return fallbackMs;
  const d = new Date();
  d.setFullYear(parts[0], parts[1] - 1, parts[2]);
  return d.getTime();
}

export function AdminSubscriptionsManager({ lang }: AdminSubscriptionsManagerProps) {
  const { allRestaurants } = useStoreConfig();
  const {
    adPricingPlans,
    adminSponsoredAds,
    allSubscriptionsMap,
    subscriptionHistory,
    nowMs,
    initializeDefaultAdPricingPlans,
    saveAdPricingPlan,
    deleteAdPricingPlan,
    assignOrUpdateSubscription,
  } = useMarketing();

  const [subTab, setSubTab] = useState<SubAdminTab>('restaurants');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RestaurantFilter>('all');
  const [historyRestFilter, setHistoryRestFilter] = useState<string>('all');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Assign / Manage modal state
  const [managingRest, setManagingRest] = useState<LiveRestaurant | null>(null);
  const [assignMode, setAssignMode] = useState<SubscriptionHistoryAction>('assigned');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('plan_basic');
  const [customName, setCustomName] = useState('Custom Plan');
  const [customTier, setCustomTier] = useState<SubscriptionPlanTier>('custom');
  const [durationDays, setDurationDays] = useState('7');
  const [allowedSlots, setAllowedSlots] = useState('1');
  const [startDateStr, setStartDateStr] = useState(() => toDateInputValue(Date.now()));
  const [paymentAmount, setPaymentAmount] = useState('199');
  const [paymentMethod, setPaymentMethod] = useState<SubscriptionPaymentMethod>('UPI');
  const [transactionId, setTransactionId] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [allowTrialOverride, setAllowTrialOverride] = useState(false);

  // Plan editor state
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planTier, setPlanTier] = useState<SubscriptionPlanTier>('basic');
  const [planLabel, setPlanLabel] = useState('');
  const [planLabelHi, setPlanLabelHi] = useState('');
  const [planPrice, setPlanPrice] = useState('199');
  const [planDays, setPlanDays] = useState('7');
  const [planSlots, setPlanSlots] = useState('1');
  const [planDesc, setPlanDesc] = useState('');
  const [planDescHi, setPlanDescHi] = useState('');
  const [planIsTrial, setPlanIsTrial] = useState(false);
  const [planIsActive, setPlanIsActive] = useState(true);
  const [planSortOrder, setPlanSortOrder] = useState('5');

  // Overview KPI metrics & reports
  const overview = useMemo(() => {
    let subscribedCount = 0;
    let activeCount = 0;
    let expiredCount = 0;
    let inactiveCount = 0;
    let trialCount = 0;
    let basicCount = 0;
    let standardCount = 0;
    let premiumCount = 0;
    const expiringSoon: Array<{ rest: LiveRestaurant; sub: RestaurantSubscription; daysLeft: number }> = [];

    allRestaurants.forEach((rest) => {
      const sub = allSubscriptionsMap[rest.id];
      if (!sub) return;
      subscribedCount += 1;
      const eff = getEffectiveSubscriptionStatus(sub, nowMs);
      if (eff === 'active') {
        activeCount += 1;
        const daysLeft = getSubscriptionRemainingDays(sub, nowMs);
        if (daysLeft <= 3) {
          expiringSoon.push({ rest, sub, daysLeft });
        }
        if (sub.isTrial || sub.planTier === 'trial') trialCount += 1;
        else if (sub.planTier === 'basic') basicCount += 1;
        else if (sub.planTier === 'standard') standardCount += 1;
        else if (sub.planTier === 'premium') premiumCount += 1;
      } else if (eff === 'expired') {
        expiredCount += 1;
      } else if (eff === 'deactivated' || eff === 'cancelled') {
        inactiveCount += 1;
      }
    });

    const totalRevenue = Math.round(
      subscriptionHistory.reduce((sum, h) => sum + (h.paymentAmount || 0), 0) * 100
    ) / 100;

    return {
      subscribedCount,
      activeCount,
      expiredCount,
      inactiveCount,
      trialCount,
      basicCount,
      standardCount,
      premiumCount,
      totalRevenue,
      expiringSoon: expiringSoon.sort((a, b) => a.daysLeft - b.daysLeft),
    };
  }, [allRestaurants, allSubscriptionsMap, subscriptionHistory, nowMs]);

  const filteredRestaurants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRestaurants.filter((rest) => {
      const sub = allSubscriptionsMap[rest.id];
      const eff = getEffectiveSubscriptionStatus(sub, nowMs);

      if (filter === 'active' && eff !== 'active') return false;
      if (filter === 'expired' && eff !== 'expired') return false;
      if (filter === 'inactive' && eff !== 'deactivated' && eff !== 'cancelled') return false;
      if (filter === 'none' && eff !== 'none') return false;
      if (filter === 'trial' && !(eff === 'active' && (sub?.isTrial || sub?.planTier === 'trial'))) {
        return false;
      }
      if (filter === 'basic' && !(eff === 'active' && sub?.planTier === 'basic')) return false;
      if (filter === 'standard' && !(eff === 'active' && sub?.planTier === 'standard')) return false;
      if (filter === 'premium' && !(eff === 'active' && sub?.planTier === 'premium')) return false;

      if (!q) return true;
      return `${rest.name} ${rest.nameHi || ''} ${rest.id} ${rest.ownerEmail || ''} ${
        sub?.planName || ''
      }`
        .toLowerCase()
        .includes(q);
    });
  }, [allRestaurants, allSubscriptionsMap, nowMs, filter, search]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptionHistory.filter((h) => {
      if (historyRestFilter !== 'all' && h.restaurantId !== historyRestFilter) return false;
      if (!q) return true;
      return `${h.restaurantName} ${h.planName} ${h.paymentMethod} ${h.transactionId || ''} ${
        h.adminNotes || ''
      }`
        .toLowerCase()
        .includes(q);
    });
  }, [subscriptionHistory, historyRestFilter, search]);

  const applyPlanToAssignForm = (plan: AdPricingPlan) => {
    setSelectedPlanId(plan.planId);
    setDurationDays(String(plan.durationDays));
    setAllowedSlots(String(plan.productSlots));
    setPaymentAmount(String(plan.price));
    setCustomTier(plan.planTier);
    if (plan.isTrial || plan.planTier === 'trial') {
      setAssignMode('trial_activated');
      setPaymentMethod('Free Trial');
    } else if (assignMode === 'trial_activated') {
      setAssignMode('assigned');
      setPaymentMethod('UPI');
    }
  };

  const openManageModal = (rest: LiveRestaurant, presetMode?: SubscriptionHistoryAction) => {
    const sub = allSubscriptionsMap[rest.id];
    const eff = getEffectiveSubscriptionStatus(sub, nowMs);
    const defaultPaidPlan =
      adPricingPlans.find((p) => p.planTier === 'basic') ||
      adPricingPlans.find((p) => !p.isTrial) ||
      adPricingPlans[0];

    const mode: SubscriptionHistoryAction =
      presetMode || (eff === 'active' || eff === 'expired' ? 'renewed' : 'assigned');

    setManagingRest(rest);
    setAssignMode(mode);
    setAllowTrialOverride(false);
    setTransactionId('');
    setAdminNotes('');

    if (mode === 'trial_activated') {
      const trialPlan = adPricingPlans.find((p) => p.isTrial || p.planTier === 'trial');
      setSelectedPlanId(trialPlan?.planId || '__custom__');
      setDurationDays(String(trialPlan?.durationDays || 7));
      setAllowedSlots(String(trialPlan?.productSlots || 1));
      setPaymentAmount('0');
      setPaymentMethod('Free Trial');
      setCustomName(trialPlan?.label || 'Free Trial');
      setCustomTier('trial');
      setStartDateStr(toDateInputValue(Date.now()));
    } else if (sub && (mode === 'renewed' || mode === 'extended')) {
      const matched = adPricingPlans.find((p) => p.planId === sub.planId);
      setSelectedPlanId(matched?.planId || '__custom__');
      setCustomName(sub.planName);
      setCustomTier(sub.planTier);
      setDurationDays(String(matched?.durationDays || sub.durationDays || 7));
      setAllowedSlots(String(matched?.productSlots || sub.allowedSlots || 1));
      setPaymentAmount(String(matched?.price ?? sub.paymentAmount ?? 199));
      setPaymentMethod(sub.paymentMethod === 'Free Trial' ? 'UPI' : sub.paymentMethod);
      const baseStart =
        mode === 'extended' && eff === 'active' ? sub.expiresAtMs : Date.now();
      setStartDateStr(toDateInputValue(baseStart));
    } else if (defaultPaidPlan) {
      setSelectedPlanId(defaultPaidPlan.planId);
      setCustomName(defaultPaidPlan.label);
      setCustomTier(defaultPaidPlan.planTier);
      setDurationDays(String(defaultPaidPlan.durationDays));
      setAllowedSlots(String(defaultPaidPlan.productSlots));
      setPaymentAmount(String(defaultPaidPlan.price));
      setPaymentMethod(defaultPaidPlan.isTrial ? 'Free Trial' : 'UPI');
      setStartDateStr(toDateInputValue(Date.now()));
    } else {
      setSelectedPlanId('__custom__');
      setCustomName('Basic Plan');
      setCustomTier('basic');
      setDurationDays('7');
      setAllowedSlots('1');
      setPaymentAmount('199');
      setPaymentMethod('UPI');
      setStartDateStr(toDateInputValue(Date.now()));
    }
  };

  const calculatedStartMs = useMemo(
    () => fromDateInputValue(startDateStr, Date.now()),
    [startDateStr]
  );

  const calculatedExpiryMs = useMemo(() => {
    const days = Math.max(1, Math.min(365, Math.round(Number(durationDays) || 7)));
    return calculatedStartMs + days * 86_400_000;
  }, [calculatedStartMs, durationDays]);

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingRest) return;
    setBusy(true);
    setFeedback(null);

    const chosenPlan =
      selectedPlanId !== '__custom__'
        ? adPricingPlans.find((p) => p.planId === selectedPlanId) || null
        : null;

    const managingSub = allSubscriptionsMap[managingRest.id];
    const startMs =
      assignMode === 'extended' &&
      managingSub &&
      getEffectiveSubscriptionStatus(managingSub, nowMs) === 'active'
        ? managingSub.startAtMs
        : calculatedStartMs;

    const expMs =
      assignMode === 'extended' &&
      managingSub &&
      getEffectiveSubscriptionStatus(managingSub, nowMs) === 'active'
        ? Math.max(managingSub.expiresAtMs, nowMs) +
          Math.max(1, Math.round(Number(durationDays) || 7)) * 86_400_000
        : calculatedExpiryMs;

    try {
      await assignOrUpdateSubscription({
        restaurantId: managingRest.id,
        mode: assignMode,
        plan: chosenPlan,
        customPlanName: chosenPlan ? chosenPlan.label : customName,
        customPlanNameHi: chosenPlan ? chosenPlan.labelHi : undefined,
        customPlanTier: chosenPlan ? chosenPlan.planTier : customTier,
        durationDays: Math.max(1, Math.round(Number(durationDays) || 7)),
        allowedSlots: Math.max(1, Math.round(Number(allowedSlots) || 1)),
        startAtMs: startMs,
        expiresAtMs: expMs,
        paymentAmount: Number(paymentAmount) || 0,
        paymentMethod,
        transactionId,
        adminNotes,
        allowTrialOverride,
      });

      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${managingRest.name} की सदस्यता सफलतापूर्वक अपडेट की गई ✓`
            : `Subscription updated for ${managingRest.name} ✓`,
      });
      setManagingRest(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : lang === 'hi'
            ? 'सदस्यता सेव करने में त्रुटि।'
            : 'Could not save subscription.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickLifecycleAction = async (
    rest: LiveRestaurant,
    mode: 'deactivated' | 'reactivated' | 'cancelled',
    note?: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      await assignOrUpdateSubscription({
        restaurantId: rest.id,
        mode,
        adminNotes: note,
      });
      setFeedback({
        type: 'ok',
        text:
          mode === 'deactivated'
            ? lang === 'hi'
              ? `${rest.name} की सदस्यता रोकी गई और प्रायोजित उत्पाद हटा दिए गए ✓`
              : `${rest.name} subscription deactivated & sponsored products hidden ✓`
            : mode === 'cancelled'
            ? lang === 'hi'
              ? `${rest.name} की सदस्यता रद्द की गई ✓`
              : `${rest.name} subscription cancelled ✓`
            : lang === 'hi'
            ? `${rest.name} की सदस्यता पुनः सक्रिय की गई ✓`
            : `${rest.name} subscription reactivated ✓`,
      });
      if (managingRest?.id === rest.id) {
        setManagingRest(null);
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Subscription action failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const days = Math.max(1, Math.min(365, Math.round(Number(planDays) || 7)));
      const slots = Math.max(1, Math.min(50, Math.round(Number(planSlots) || 1)));
      const priceNum = Math.max(0, Number(planPrice) || 0);
      await saveAdPricingPlan({
        planId: editingPlanId || undefined,
        planTier: planIsTrial ? 'trial' : planTier,
        durationDays: days,
        productSlots: slots,
        label: planLabel.trim() || `${days} Days Plan`,
        labelHi: planLabelHi.trim() || undefined,
        description: planDesc.trim() || undefined,
        descriptionHi: planDescHi.trim() || undefined,
        price: priceNum,
        isTrial: planIsTrial || planTier === 'trial',
        isActive: planIsActive,
        sortOrder: Number(planSortOrder) || 10,
      });
      setEditingPlanId(null);
      setPlanLabel('');
      setPlanLabelHi('');
      setPlanDesc('');
      setPlanDescHi('');
      setPlanPrice('199');
      setPlanDays('7');
      setPlanSlots('1');
      setPlanIsTrial(false);
      setPlanTier('basic');
      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? 'सदस्यता प्लान सेव किया गया ✓' : 'Subscription plan saved ✓',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save plan.',
      });
    } finally {
      setBusy(false);
    }
  };

  const loadPlanToEdit = (plan: AdPricingPlan) => {
    setEditingPlanId(plan.planId);
    setPlanTier(plan.planTier);
    setPlanLabel(plan.label);
    setPlanLabelHi(plan.labelHi || '');
    setPlanPrice(String(plan.price));
    setPlanDays(String(plan.durationDays));
    setPlanSlots(String(plan.productSlots));
    setPlanDesc(plan.description || '');
    setPlanDescHi(plan.descriptionHi || '');
    setPlanIsTrial(plan.isTrial);
    setPlanIsActive(plan.isActive);
    setPlanSortOrder(String(plan.sortOrder));
  };

  const statusBadge = (eff: EffectiveSubscriptionStatus) => {
    const map: Record<EffectiveSubscriptionStatus, { cls: string; en: string; hi: string }> = {
      active: { cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', en: 'Active', hi: 'सक्रिय' },
      expired: { cls: 'bg-red-100 text-red-800 border-red-200', en: 'Expired', hi: 'समाप्त' },
      deactivated: { cls: 'bg-orange-100 text-orange-800 border-orange-200', en: 'Deactivated', hi: 'निष्क्रिय' },
      cancelled: { cls: 'bg-slate-200 text-slate-800 border-slate-300', en: 'Cancelled', hi: 'रद्द' },
      none: { cls: 'bg-amber-50 text-amber-900 border-amber-200', en: 'No Subscription', hi: 'कोई प्लान नहीं' },
    };
    const item = map[eff];
    return (
      <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold ${item.cls}`}>
        {lang === 'hi' ? item.hi : item.en}
      </span>
    );
  };

  const managingSub = managingRest ? allSubscriptionsMap[managingRest.id] : undefined;
  const managingTrialAlreadyUsed = Boolean(
    managingRest && (managingSub?.freeTrialUsed || managingRest.freeTrialUsed)
  );
  const managingHistory = useMemo(
    () =>
      managingRest
        ? subscriptionHistory.filter((h) => h.restaurantId === managingRest.id)
        : [],
    [managingRest, subscriptionHistory]
  );

  return (
    <div className="space-y-5">
      {/* Header & Navigation */}
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092C68] flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#FF8500]" />
              <span>
                {lang === 'hi'
                  ? 'रेस्टोरेंट सदस्यता और प्रायोजित स्लॉट प्रबंधन'
                  : 'Subscription & Sponsored Access Management'}
              </span>
            </h3>
            <p className="text-xs text-[#666666] mt-0.5">
              {lang === 'hi'
                ? 'WhatsApp/फ़ोन द्वारा ऑफ़लाइन पुष्टि के बाद रेस्टोरेंट्स को प्लान, फ्री ट्रायल और प्रायोजित उत्पाद स्लॉट असाइन करें।'
                : 'Manually assign Basic, Standard, Premium, Custom or one-time Free Trial plans after offline WhatsApp/phone confirmation.'}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void initializeDefaultAdPricingPlans()}
            className="px-3.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] hover:bg-[#FFEAD0] text-xs font-bold text-[#092C68] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#FF8500]" />
            <span>
              {lang === 'hi'
                ? 'डिफ़ॉल्ट प्लान लोड करें (Trial/Basic/Std/Premium)'
                : 'Sync Default Plans (Trial / Basic / Std / Premium)'}
            </span>
          </button>
        </div>

        {/* Overview KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#666666]">
              {lang === 'hi' ? 'सक्रिय सदस्यताएँ' : 'Active Subscriptions'}
            </div>
            <div className="font-display font-extrabold text-xl text-emerald-700 tabular-nums mt-0.5">
              {overview.activeCount}
              <span className="text-xs font-semibold text-[#666666]">
                {' '}
                / {allRestaurants.length}
              </span>
            </div>
          </div>

          <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#666666]">
              {lang === 'hi' ? 'समाप्त / रुकी हुई' : 'Expired / Inactive'}
            </div>
            <div className="font-display font-extrabold text-xl text-red-700 tabular-nums mt-0.5">
              {overview.expiredCount + overview.inactiveCount}
            </div>
          </div>

          <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#666666]">
              {lang === 'hi' ? 'फ्री ट्रायल सक्रिय' : 'Active Free Trials'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#1685E8] tabular-nums mt-0.5">
              {overview.trialCount}
            </div>
          </div>

          <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#666666]">
              {lang === 'hi' ? 'प्लान वितरण (B / S / P)' : 'Basic / Std / Prem'}
            </div>
            <div className="font-display font-extrabold text-lg text-[#092C68] tabular-nums mt-0.5">
              {overview.basicCount} / {overview.standardCount} / {overview.premiumCount}
            </div>
          </div>

          <div className="bg-[#FFF7E9] border border-emerald-200 rounded-xl p-3 col-span-2 sm:col-span-1">
            <div className="text-[11px] font-bold text-emerald-700">
              {lang === 'hi' ? 'कुल सदस्यता राजस्व' : 'Total Subscription Revenue'}
            </div>
            <div className="font-display font-extrabold text-xl text-emerald-700 tabular-nums mt-0.5">
              ₹{overview.totalRevenue}
            </div>
          </div>
        </div>

        {/* Upcoming Expirations Notice */}
        {overview.expiringSoon.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 text-[#FF8500] shrink-0 mt-0.5" />
              <div>
                <strong>
                  {lang === 'hi' ? 'शीघ्र समाप्त होने वाली सदस्यताएँ:' : 'Upcoming Expirations:'}
                </strong>{' '}
                {overview.expiringSoon
                  .map((e) => `${e.rest.name} (${e.daysLeft}d left)`)
                  .join(', ')}
              </div>
            </div>
          </div>
        )}

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('restaurants')}
            className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'restaurants'
                ? 'bg-[#092C68] text-white'
                : 'bg-[#FFF7E9] border border-[#EADFCB] text-[#092C68] hover:bg-[#FFEAD0]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi'
                ? `रेस्टोरेंट सदस्यताएँ (${allRestaurants.length})`
                : `Restaurant Subscriptions (${allRestaurants.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('plans')}
            className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'plans'
                ? 'bg-[#092C68] text-white'
                : 'bg-[#FFF7E9] border border-[#EADFCB] text-[#092C68] hover:bg-[#FFEAD0]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi'
                ? `प्लान व कीमतें (${adPricingPlans.length})`
                : `Subscription Plans (${adPricingPlans.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'history'
                ? 'bg-[#092C68] text-white'
                : 'bg-[#FFF7E9] border border-[#EADFCB] text-[#092C68] hover:bg-[#FFEAD0]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi'
                ? `भुगतान व इतिहास (${subscriptionHistory.length})`
                : `Payment & History (${subscriptionHistory.length})`}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: RESTAURANTS SUBSCRIPTION LIST */}
      {subTab === 'restaurants' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#EADFCB] rounded-2xl p-3.5 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'रेस्टोरेंट नाम, ईमेल या प्लान खोजें...'
                    : 'Search restaurant name, owner email, or plan...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as RestaurantFilter)}
              className="px-3.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs sm:text-sm font-bold text-[#092C68] outline-none"
            >
              <option value="all">{lang === 'hi' ? 'सभी रेस्टोरेंट' : 'All Restaurants'}</option>
              <option value="active">{lang === 'hi' ? 'सक्रिय सदस्यता' : 'Active Subscriptions'}</option>
              <option value="expired">{lang === 'hi' ? 'समाप्त सदस्यता' : 'Expired'}</option>
              <option value="inactive">{lang === 'hi' ? 'निष्क्रिय / रद्द' : 'Deactivated / Cancelled'}</option>
              <option value="none">{lang === 'hi' ? 'बिना प्लान वाले' : 'No Subscription'}</option>
              <option value="trial">{lang === 'hi' ? 'फ्री ट्रायल' : 'Free Trial (Active)'}</option>
              <option value="basic">{lang === 'hi' ? 'बेसिक प्लान' : 'Basic Plan (Active)'}</option>
              <option value="standard">{lang === 'hi' ? 'स्टैंडर्ड प्लान' : 'Standard Plan (Active)'}</option>
              <option value="premium">{lang === 'hi' ? 'प्रीमियम प्लान' : 'Premium Plan (Active)'}</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredRestaurants.map((rest) => {
              const sub = allSubscriptionsMap[rest.id];
              const eff = getEffectiveSubscriptionStatus(sub, nowMs);
              const daysLeft = getSubscriptionRemainingDays(sub, nowMs);
              const usedSlots = getUsedSlotsForRestaurant(adminSponsoredAds, sub, nowMs).length;
              const trialUsed = Boolean(sub?.freeTrialUsed || rest.freeTrialUsed);

              return (
                <div
                  key={rest.id}
                  className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-extrabold text-base text-[#092C68]">
                        {lang === 'hi' ? rest.nameHi || rest.name : rest.name}
                      </span>
                      {statusBadge(eff)}
                      {sub && (
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-[#FFD9AE] text-[11px] font-extrabold text-[#092C68]">
                          {lang === 'hi' ? sub.planNameHi || sub.planName : sub.planName} ·{' '}
                          {sub.allowedSlots} {sub.allowedSlots === 1 ? 'Slot' : 'Slots'}
                        </span>
                      )}
                      {trialUsed ? (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          {lang === 'hi' ? 'ट्रायल प्रयुक्त' : 'Trial Used'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold inline-flex items-center gap-1">
                          <Gift className="w-3 h-3" />
                          {lang === 'hi' ? 'फ्री ट्रायल उपलब्ध' : 'Trial Eligible'}
                        </span>
                      )}
                    </div>

                    {sub ? (
                      <div className="text-xs text-[#555555] flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#092C68]" />
                          {new Date(sub.startAtMs).toLocaleDateString()} →{' '}
                          <strong>{new Date(sub.expiresAtMs).toLocaleDateString()}</strong>
                        </span>
                        {eff === 'active' && (
                          <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {daysLeft} {lang === 'hi' ? 'दिन शेष' : 'day(s) left'}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-[#FF8500]" />
                          {lang === 'hi' ? 'स्लॉट:' : 'Slots:'}{' '}
                          <strong>
                            {usedSlots} / {sub.allowedSlots}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CreditCard className="w-3.5 h-3.5 text-[#092C68]" />₹{sub.paymentAmount} (
                          {sub.paymentMethod})
                          {sub.transactionId ? ` · #${sub.transactionId}` : ''}
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-[#666666]">
                        {lang === 'hi'
                          ? 'अभी तक कोई सदस्यता असाइन नहीं की गई है।'
                          : 'No advertising subscription assigned yet.'}
                      </div>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openManageModal(rest)}
                      className="px-3.5 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>
                        {sub
                          ? lang === 'hi'
                            ? 'प्रबंधित / नवीनीकरण'
                            : 'Manage / Renew'
                          : lang === 'hi'
                          ? 'प्लान असाइन करें'
                          : 'Assign Subscription'}
                      </span>
                    </button>

                    {!trialUsed && (
                      <button
                        type="button"
                        onClick={() => openManageModal(rest, 'trial_activated')}
                        className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'फ्री ट्रायल दें' : 'Start Free Trial'}</span>
                      </button>
                    )}

                    {sub && eff === 'active' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleQuickLifecycleAction(rest, 'deactivated', 'Deactivated by Super Admin')
                        }
                        className="px-3 py-2 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'निष्क्रिय करें' : 'Deactivate'}</span>
                      </button>
                    )}

                    {sub && (eff === 'deactivated' || eff === 'cancelled') && sub.expiresAtMs > nowMs && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleQuickLifecycleAction(rest, 'reactivated', 'Reactivated by Super Admin')
                        }
                        className="px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'पुनः सक्रिय करें' : 'Reactivate'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setHistoryRestFilter(rest.id);
                        setSubTab('history');
                      }}
                      className="px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] hover:bg-[#FFEAD0] text-xs font-bold text-[#092C68] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'इतिहास' : 'History'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: DATABASE-BACKED SUBSCRIPTION PLANS EDITOR */}
      {subTab === 'plans' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSavePlan}
            className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display font-bold text-sm sm:text-base text-[#092C68]">
                {editingPlanId
                  ? lang === 'hi'
                    ? 'सदस्यता प्लान संपादित करें'
                    : 'Edit Subscription Plan'
                  : lang === 'hi'
                  ? 'नया सदस्यता प्लान जोड़ें'
                  : 'Create New Subscription Plan'}
              </h4>
              {editingPlanId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlanId(null);
                    setPlanLabel('');
                    setPlanLabelHi('');
                    setPlanDesc('');
                    setPlanDescHi('');
                    setPlanIsTrial(false);
                  }}
                  className="text-xs font-bold text-[#666666] underline cursor-pointer"
                >
                  {lang === 'hi' ? 'रद्द करें' : 'Cancel Edit'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <div className="col-span-2 sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'प्लान नाम (English) *' : 'Plan Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={planLabel}
                  onChange={(e) => setPlanLabel(e.target.value)}
                  placeholder="Basic Plan"
                  className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'प्लान टियर' : 'Tier'}
                </label>
                <select
                  value={planTier}
                  onChange={(e) => {
                    const t = e.target.value as SubscriptionPlanTier;
                    setPlanTier(t);
                    setPlanIsTrial(t === 'trial');
                    if (t === 'trial') setPlanPrice('0');
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                >
                  <option value="basic">Basic</option>
                  <option value="standard">Standard</option>
                  <option value="premium">Premium</option>
                  <option value="trial">Free Trial</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'कीमत (₹) *' : 'Price (₹) *'}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  value={planPrice}
                  onChange={(e) => setPlanPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'अवधि (दिन) *' : 'Duration (Days) *'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={365}
                  value={planDays}
                  onChange={(e) => setPlanDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'प्रायोजित स्लॉट *' : 'Product Slots *'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={50}
                  value={planSlots}
                  onChange={(e) => setPlanSlots(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                maxLength={60}
                value={planLabelHi}
                onChange={(e) => setPlanLabelHi(e.target.value)}
                placeholder={lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (optional)'}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68] outline-none"
              />
              <input
                type="text"
                maxLength={200}
                value={planDesc}
                onChange={(e) => setPlanDesc(e.target.value)}
                placeholder={lang === 'hi' ? 'विवरण (English)' : 'Short description (English)'}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68] outline-none"
              />
              <input
                type="text"
                maxLength={200}
                value={planDescHi}
                onChange={(e) => setPlanDescHi(e.target.value)}
                placeholder={lang === 'hi' ? 'विवरण (हिन्दी)' : 'Short description (Hindi)'}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#092C68]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planIsActive}
                    onChange={(e) => setPlanIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#092C68]"
                  />
                  <span>{lang === 'hi' ? 'प्लान उपलब्ध / सक्रिय है' : 'Plan Available / Active'}</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planIsTrial}
                    onChange={(e) => setPlanIsTrial(e.target.checked)}
                    className="w-4 h-4 accent-[#092C68]"
                  />
                  <span>{lang === 'hi' ? 'एक-बार फ्री ट्रायल प्लान' : 'One-Time Free Trial Plan'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {editingPlanId
                    ? lang === 'hi'
                      ? 'प्लान अपडेट करें'
                      : 'Update Plan'
                    : lang === 'hi'
                    ? 'प्लान सेव करें'
                    : 'Save Plan'}
                </span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {adPricingPlans.map((plan) => (
              <div
                key={plan.planId}
                className={`bg-white border rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                  plan.isActive ? 'border-[#EADFCB]' : 'border-slate-200 opacity-75'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-[#FFD9AE] text-[10px] font-extrabold uppercase text-[#FF8500] mb-1">
                        {plan.isTrial ? 'Free Trial' : plan.planTier}
                      </span>
                      <div className="font-display font-extrabold text-base text-[#092C68]">
                        {lang === 'hi' ? plan.labelHi || plan.label : plan.label}
                      </div>
                    </div>
                    <div className="font-display font-extrabold text-xl text-[#FF8500] tabular-nums">
                      ₹{plan.price}
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-[#092C68] tabular-nums">
                    {plan.durationDays} {lang === 'hi' ? 'दिन' : 'Days'} ·{' '}
                    <strong>{plan.productSlots}</strong>{' '}
                    {lang === 'hi'
                      ? 'प्रायोजित उत्पाद स्लॉट'
                      : plan.productSlots === 1
                      ? 'Sponsored Product Slot'
                      : 'Sponsored Product Slots'}
                  </div>
                  {(plan.description || plan.descriptionHi) && (
                    <p className="text-[11px] text-[#666666]">
                      {lang === 'hi'
                        ? plan.descriptionHi || plan.description
                        : plan.description || plan.descriptionHi}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EADFCB]">
                  <button
                    type="button"
                    onClick={() =>
                      void saveAdPricingPlan({
                        ...plan,
                        isActive: !plan.isActive,
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      plan.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {plan.isActive
                      ? lang === 'hi'
                        ? 'सक्रिय'
                        : 'Active'
                      : lang === 'hi'
                      ? 'निष्क्रिय'
                      : 'Disabled'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => loadPlanToEdit(plan)}
                      className="px-2.5 py-1 rounded-lg border border-[#EADFCB] text-xs font-bold text-[#092C68] hover:bg-[#FFF7E9] cursor-pointer"
                    >
                      {lang === 'hi' ? 'बदलें' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteAdPricingPlan(plan.planId)}
                      className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                      aria-label="Delete plan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SUBSCRIPTION & PAYMENT HISTORY LEDGER */}
      {subTab === 'history' && (
        <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'रेस्टोरेंट, ट्रांज़ैक्शन ID या नोट खोजें...'
                    : 'Search restaurant, transaction ID, or notes...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>

            <select
              value={historyRestFilter}
              onChange={(e) => setHistoryRestFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs sm:text-sm font-bold text-[#092C68] outline-none"
            >
              <option value="all">{lang === 'hi' ? 'सभी रेस्टोरेंट' : 'All Restaurants'}</option>
              {allRestaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          {filteredHistory.length === 0 ? (
            <p className="text-xs text-[#666666] py-6 text-center">
              {lang === 'hi'
                ? 'अभी तक कोई सदस्यता इतिहास दर्ज नहीं है।'
                : 'No subscription history records logged yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EADFCB] text-[#666666]">
                    <th className="py-2 pr-3 font-bold">{lang === 'hi' ? 'तिथि' : 'Date'}</th>
                    <th className="py-2 pr-3 font-bold">{lang === 'hi' ? 'रेस्टोरेंट' : 'Restaurant'}</th>
                    <th className="py-2 pr-3 font-bold">{lang === 'hi' ? 'कार्य' : 'Action'}</th>
                    <th className="py-2 pr-3 font-bold">{lang === 'hi' ? 'प्लान व स्लॉट' : 'Plan & Slots'}</th>
                    <th className="py-2 pr-3 font-bold">{lang === 'hi' ? 'वैधता' : 'Validity'}</th>
                    <th className="py-2 pr-3 font-bold tabular-nums">{lang === 'hi' ? 'भुगतान' : 'Payment'}</th>
                    <th className="py-2 font-bold">{lang === 'hi' ? 'नोट्स / संदर्भ' : 'Ref / Notes'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.map((h) => (
                    <tr key={h.historyId} className="border-b border-[#EADFCB]/60 last:border-0">
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-[#555555]">
                        {h.createdAtMs ? new Date(h.createdAtMs).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-[#092C68]">{h.restaurantName}</td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-[#EADFCB] text-[10px] font-extrabold uppercase text-[#092C68]">
                          {h.action.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-semibold text-[#092C68]">{h.planName}</span> ·{' '}
                        {h.allowedSlots} slots ({h.durationDays}d)
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-[#555555]">
                        {new Date(h.startAtMs).toLocaleDateString()} –{' '}
                        {new Date(h.expiresAtMs).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums font-bold text-emerald-700">
                        ₹{h.paymentAmount} ({h.paymentMethod})
                      </td>
                      <td className="py-2.5 text-[#555555]">
                        {h.transactionId ? `#${h.transactionId} ` : ''}
                        {h.adminNotes || ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ASSIGN / MANAGE SUBSCRIPTION MODAL */}
      {managingRest && (
        <div
          className="fixed inset-0 z-[75] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setManagingRest(null);
          }}
        >
          <div className="bg-white w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-3xl border border-[#EADFCB] p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EADFCB]">
              <div>
                <h4 className="font-display font-extrabold text-base sm:text-lg text-[#092C68]">
                  {lang === 'hi' ? 'सदस्यता असाइन / प्रबंधित करें' : 'Assign / Manage Subscription'} —{' '}
                  {managingRest.name}
                </h4>
                <p className="text-xs text-[#666666] mt-0.5">
                  {managingRest.ownerEmail || managingRest.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingRest(null)}
                className="w-8 h-8 rounded-lg bg-[#FFF7E9] flex items-center justify-center cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4 text-[#092C68]" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              {/* Action Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#092C68] mb-1">
                    {lang === 'hi' ? 'कार्रवाई का प्रकार' : 'Subscription Action'}
                  </label>
                  <select
                    value={assignMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as SubscriptionHistoryAction;
                      setAssignMode(nextMode);
                      if (nextMode === 'trial_activated') {
                        const trial = adPricingPlans.find(
                          (p) => p.isTrial || p.planTier === 'trial'
                        );
                        if (trial) applyPlanToAssignForm(trial);
                        else {
                          setPaymentAmount('0');
                          setPaymentMethod('Free Trial');
                          setAllowedSlots('1');
                          setDurationDays('7');
                          setCustomTier('trial');
                        }
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                  >
                    <option value="assigned">
                      {lang === 'hi' ? 'नया प्लान असाइन करें' : 'Assign Subscription Plan'}
                    </option>
                    <option value="trial_activated">
                      {lang === 'hi'
                        ? 'फ्री ट्रायल सक्रिय करें (7 दिन / 1 स्लॉट)'
                        : 'Activate Free Trial (One-Time)'}
                    </option>
                    <option value="renewed">
                      {lang === 'hi' ? 'सदस्यता नवीनीकृत करें (Renew)' : 'Renew Subscription'}
                    </option>
                    <option value="upgraded">
                      {lang === 'hi' ? 'प्लान अपग्रेड करें' : 'Upgrade Plan'}
                    </option>
                    <option value="downgraded">
                      {lang === 'hi' ? 'प्लान डाउनग्रेड करें' : 'Downgrade Plan'}
                    </option>
                    <option value="extended">
                      {lang === 'hi' ? 'अवधि बढ़ाएँ (+ दिन जोड़ें)' : 'Extend Duration (+ Days)'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#092C68] mb-1">
                    {lang === 'hi' ? 'प्लान चुनें' : 'Select Plan'}
                  </label>
                  <select
                    value={selectedPlanId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedPlanId(val);
                      const found = adPricingPlans.find((p) => p.planId === val);
                      if (found) applyPlanToAssignForm(found);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                  >
                    {adPricingPlans.map((p) => (
                      <option key={p.planId} value={p.planId}>
                        {p.label} — ₹{p.price} / {p.durationDays}d / {p.productSlots}{' '}
                        {p.productSlots === 1 ? 'slot' : 'slots'}
                      </option>
                    ))}
                    <option value="__custom__">
                      {lang === 'hi' ? 'कस्टम प्लान (Custom)' : 'Custom Plan'}
                    </option>
                  </select>
                </div>
              </div>

              {selectedPlanId === '__custom__' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#092C68] mb-1">
                      {lang === 'hi' ? 'कस्टम प्लान नाम' : 'Custom Plan Name'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#092C68] mb-1">
                      {lang === 'hi' ? 'प्लान टियर' : 'Plan Tier'}
                    </label>
                    <select
                      value={customTier}
                      onChange={(e) => setCustomTier(e.target.value as SubscriptionPlanTier)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68]"
                    >
                      <option value="custom">Custom</option>
                      <option value="basic">Basic</option>
                      <option value="standard">Standard</option>
                      <option value="premium">Premium</option>
                      <option value="trial">Trial</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Free Trial Duplicate Warning */}
              {(assignMode === 'trial_activated' ||
                adPricingPlans.find((p) => p.planId === selectedPlanId)?.isTrial ||
                customTier === 'trial') &&
                managingTrialAlreadyUsed && (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2 text-xs text-amber-950">
                    <div className="font-bold flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-[#FF8500]" />
                      <span>
                        {lang === 'hi'
                          ? 'इस रेस्टोरेंट ने अपना एक-बार फ्री ट्रायल पहले ही उपयोग कर लिया है।'
                          : 'This restaurant has already used its one-time Free Trial.'}
                      </span>
                    </div>
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowTrialOverride}
                        onChange={(e) => setAllowTrialOverride(e.target.checked)}
                        className="accent-[#092C68]"
                      />
                      <span>
                        {lang === 'hi'
                          ? 'सुपर एडमिन ओवरराइड: फिर भी ट्रायल अनुमति दें'
                          : 'Super Admin Override: Grant another trial anyway'}
                      </span>
                    </label>
                  </div>
                )}

              {/* Duration, Slots & Auto Expiry */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                    {assignMode === 'extended'
                      ? lang === 'hi'
                        ? 'अतिरिक्त दिन (+)'
                        : 'Add Extra Days'
                      : lang === 'hi'
                      ? 'प्रारंभ तिथि'
                      : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    disabled={assignMode === 'extended'}
                    value={startDateStr}
                    onChange={(e) => setStartDateStr(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68] disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                    {lang === 'hi' ? 'अवधि (दिन)' : 'Duration (Days)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                    {lang === 'hi' ? 'प्रायोजित उत्पाद स्लॉट' : 'Sponsored Slots'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={50}
                    value={allowedSlots}
                    onChange={(e) => setAllowedSlots(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68]"
                  />
                </div>

                <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl px-3 py-2">
                  <div className="text-[10px] font-bold text-[#666666] uppercase">
                    {lang === 'hi' ? 'ऑटो समाप्ति' : 'Auto Expiry Date'}
                  </div>
                  <div className="font-display font-extrabold text-xs text-[#092C68] mt-0.5 tabular-nums">
                    {new Date(
                      assignMode === 'extended' &&
                        managingSub &&
                        getEffectiveSubscriptionStatus(managingSub, nowMs) === 'active'
                        ? Math.max(managingSub.expiresAtMs, nowMs) +
                            Math.max(1, Math.round(Number(durationDays) || 7)) * 86_400_000
                        : calculatedExpiryMs
                    ).toLocaleDateString()}
                  </div>
                </div>
              </div>

              {/* Payment Logging */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                    {lang === 'hi' ? 'भुगतान राशि (₹)' : 'Payment Amount (₹)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={1000000}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                    {lang === 'hi' ? 'भुगतान माध्यम' : 'Payment Method'}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as SubscriptionPaymentMethod)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68]"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Other">Other</option>
                    <option value="Free Trial">Free Trial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                    {lang === 'hi' ? 'ट्रांज़ैक्शन ID (वैकल्पिक)' : 'Transaction ID (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="UTR / Cash receipt #"
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'एडमिन नोट्स (वैकल्पिक)' : 'Admin Notes (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={
                    lang === 'hi'
                      ? 'WhatsApp बातचीत, विशेष छूट आदि...'
                      : 'WhatsApp confirmation details, custom remarks...'
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EADFCB]">
                <div className="flex items-center gap-2">
                  {managingSub && getEffectiveSubscriptionStatus(managingSub, nowMs) === 'active' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleQuickLifecycleAction(managingRest, 'deactivated', adminNotes)
                      }
                      className="px-3 py-2 rounded-xl border border-orange-300 bg-orange-50 text-orange-900 text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'निष्क्रिय करें' : 'Deactivate'}
                    </button>
                  )}
                  {managingSub && managingSub.status !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleQuickLifecycleAction(managingRest, 'cancelled', adminNotes)
                      }
                      className="px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'सदस्यता रद्द करें' : 'Cancel Subscription'}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setManagingRest(null)}
                    className="px-4 py-2 rounded-xl border border-[#EADFCB] text-xs font-bold text-[#092C68] cursor-pointer"
                  >
                    {lang === 'hi' ? 'बंद करें' : 'Close'}
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs sm:text-sm font-display font-bold cursor-pointer disabled:opacity-50"
                  >
                    {busy
                      ? lang === 'hi'
                        ? 'सेव हो रहा है...'
                        : 'Saving...'
                      : lang === 'hi'
                      ? 'सदस्यता सक्रिय करें'
                      : 'Save & Activate Subscription'}
                  </button>
                </div>
              </div>
            </form>

            {/* Per-Restaurant Subscription History */}
            {managingHistory.length > 0 && (
              <div className="pt-3 border-t border-[#EADFCB] space-y-2">
                <h5 className="font-display font-bold text-xs text-[#092C68] uppercase tracking-wide">
                  {lang === 'hi'
                    ? 'इस रेस्टोरेंट का पिछला इतिहास'
                    : 'Recent History for This Restaurant'}
                </h5>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {managingHistory.slice(0, 10).map((h) => (
                    <div
                      key={h.historyId}
                      className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <strong className="text-[#092C68] uppercase">{h.action}</strong> ·{' '}
                        {h.planName} ({h.allowedSlots} slots, {h.durationDays}d)
                      </div>
                      <div className="tabular-nums font-bold text-emerald-700">
                        ₹{h.paymentAmount} ({h.paymentMethod}) ·{' '}
                        {h.createdAtMs ? new Date(h.createdAtMs).toLocaleDateString() : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
