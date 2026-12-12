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
  RefreshCw,
  Search,
  Sparkles,
  Store,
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
  mapLegacyTierToPredefined,
  RestaurantSubscription,
  SubscriptionHistoryAction,
  SubscriptionPaymentMethod,
  useMarketing,
} from '../../contexts/MarketingContext';
import {
  LiveRestaurant,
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
    predefinedSubscriptionPlans,
    adminSponsoredAds,
    allSubscriptionsMap,
    subscriptionHistory,
    nowMs,
    initializeDefaultAdPricingPlans,
    saveAdPricingPlan,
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
  const [startDateStr, setStartDateStr] = useState(() => toDateInputValue(Date.now()));
  const [paymentMethod, setPaymentMethod] = useState<SubscriptionPaymentMethod>('UPI');
  const [transactionId, setTransactionId] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  // Plan editor state (strictly editing one of the 4 predefined plans)
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planPrice, setPlanPrice] = useState('199');
  const [planDays, setPlanDays] = useState('7');
  const [planSlots, setPlanSlots] = useState('1');
  const [planDesc, setPlanDesc] = useState('');
  const [planDescHi, setPlanDescHi] = useState('');
  const [planIsActive, setPlanIsActive] = useState(true);

  const editingPlan = useMemo(
    () => predefinedSubscriptionPlans.find((p) => p.planId === editingPlanId) || null,
    [predefinedSubscriptionPlans, editingPlanId]
  );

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
        const mappedTier = mapLegacyTierToPredefined(
          sub.planTier,
          sub.isTrial,
          sub.allowedSlots,
          sub.paymentAmount
        );
        if (mappedTier === 'trial') trialCount += 1;
        else if (mappedTier === 'basic') basicCount += 1;
        else if (mappedTier === 'standard') standardCount += 1;
        else if (mappedTier === 'premium') premiumCount += 1;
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
      const mappedTier = sub
        ? mapLegacyTierToPredefined(sub.planTier, sub.isTrial, sub.allowedSlots, sub.paymentAmount)
        : null;

      if (filter === 'active' && eff !== 'active') return false;
      if (filter === 'expired' && eff !== 'expired') return false;
      if (filter === 'inactive' && eff !== 'deactivated' && eff !== 'cancelled') return false;
      if (filter === 'none' && eff !== 'none') return false;
      if (filter === 'trial' && !(eff === 'active' && mappedTier === 'trial')) return false;
      if (filter === 'basic' && !(eff === 'active' && mappedTier === 'basic')) return false;
      if (filter === 'standard' && !(eff === 'active' && mappedTier === 'standard')) return false;
      if (filter === 'premium' && !(eff === 'active' && mappedTier === 'premium')) return false;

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

  const selectedAssignPlan = useMemo(
    () =>
      predefinedSubscriptionPlans.find((p) => p.planId === selectedPlanId) ||
      predefinedSubscriptionPlans[0],
    [predefinedSubscriptionPlans, selectedPlanId]
  );

  const applyPlanToAssignForm = (plan: AdPricingPlan) => {
    setSelectedPlanId(plan.planId);
    if (plan.isTrial || plan.planTier === 'trial') {
      setAssignMode('trial_activated');
      setPaymentMethod('Free Trial');
    } else {
      if (assignMode === 'trial_activated') {
        setAssignMode('assigned');
      }
      if (paymentMethod === 'Free Trial') {
        setPaymentMethod('UPI');
      }
    }
  };

  const openManageModal = (rest: LiveRestaurant, presetMode?: SubscriptionHistoryAction) => {
    const sub = allSubscriptionsMap[rest.id];
    const eff = getEffectiveSubscriptionStatus(sub, nowMs);
    const defaultPaidPlan =
      predefinedSubscriptionPlans.find((p) => p.planId === 'plan_basic' && p.isActive) ||
      predefinedSubscriptionPlans.find((p) => !p.isTrial && p.isActive) ||
      predefinedSubscriptionPlans[0];

    const mode: SubscriptionHistoryAction =
      presetMode || (eff === 'active' || eff === 'expired' ? 'renewed' : 'assigned');

    setManagingRest(rest);
    setAssignMode(mode);
    setTransactionId('');
    setAdminNotes('');
    setStartDateStr(toDateInputValue(Date.now()));

    if (mode === 'trial_activated') {
      const trialPlan = predefinedSubscriptionPlans.find((p) => p.isTrial);
      setSelectedPlanId(trialPlan?.planId || 'plan_trial');
      setPaymentMethod('Free Trial');
    } else if (sub && (mode === 'renewed' || mode === 'upgraded' || mode === 'downgraded')) {
      const mappedTier = mapLegacyTierToPredefined(
        sub.planTier,
        sub.isTrial,
        sub.allowedSlots,
        sub.paymentAmount
      );
      const matched =
        predefinedSubscriptionPlans.find((p) => p.planId === sub.planId) ||
        predefinedSubscriptionPlans.find((p) => p.planTier === mappedTier) ||
        defaultPaidPlan;
      const chosen =
        matched.isTrial && (sub.freeTrialUsed || rest.freeTrialUsed) ? defaultPaidPlan : matched;
      setSelectedPlanId(chosen.planId);
      setPaymentMethod(
        chosen.isTrial ? 'Free Trial' : sub.paymentMethod === 'Free Trial' ? 'UPI' : sub.paymentMethod
      );
    } else {
      setSelectedPlanId(defaultPaidPlan.planId);
      setPaymentMethod(defaultPaidPlan.isTrial ? 'Free Trial' : 'UPI');
    }
  };

  const calculatedStartMs = useMemo(
    () => fromDateInputValue(startDateStr, Date.now()),
    [startDateStr]
  );

  const calculatedExpiryMs = useMemo(() => {
    const days = Math.max(1, Math.min(365, Math.round(selectedAssignPlan?.durationDays || 7)));
    return calculatedStartMs + days * 86_400_000;
  }, [calculatedStartMs, selectedAssignPlan]);

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingRest || !selectedAssignPlan) return;
    setBusy(true);
    setFeedback(null);

    try {
      await assignOrUpdateSubscription({
        restaurantId: managingRest.id,
        mode: selectedAssignPlan.isTrial ? 'trial_activated' : assignMode,
        plan: selectedAssignPlan,
        startAtMs: calculatedStartMs,
        expiresAtMs: calculatedExpiryMs,
        paymentMethod: selectedAssignPlan.isTrial ? 'Free Trial' : paymentMethod,
        transactionId,
        adminNotes,
      });

      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${managingRest.name} की सदस्यता (${selectedAssignPlan.label}) सक्रिय की गई ✓`
            : `Subscription (${selectedAssignPlan.label}) activated for ${managingRest.name} ✓`,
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
    if (!editingPlan) return;
    setBusy(true);
    setFeedback(null);
    try {
      const days = Math.max(1, Math.min(365, Math.round(Number(planDays) || 7)));
      const slots = Math.max(1, Math.min(50, Math.round(Number(planSlots) || 1)));
      const priceNum = editingPlan.isTrial ? 0 : Math.max(0, Number(planPrice) || 0);
      await saveAdPricingPlan({
        planId: editingPlan.planId,
        planTier: editingPlan.planTier,
        durationDays: days,
        productSlots: slots,
        label: editingPlan.label,
        labelHi: editingPlan.labelHi,
        description: planDesc.trim() || undefined,
        descriptionHi: planDescHi.trim() || undefined,
        price: priceNum,
        isTrial: editingPlan.isTrial,
        isActive: planIsActive,
        sortOrder: editingPlan.sortOrder,
      });
      setEditingPlanId(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${editingPlan.label} अपडेट किया गया ✓`
            : `${editingPlan.label} settings saved ✓`,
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
    setPlanPrice(String(plan.price));
    setPlanDays(String(plan.durationDays));
    setPlanSlots(String(plan.productSlots));
    setPlanDesc(plan.description || '');
    setPlanDescHi(plan.descriptionHi || '');
    setPlanIsActive(plan.isActive);
  };

  const statusBadge = (eff: EffectiveSubscriptionStatus) => {
    const map: Record<EffectiveSubscriptionStatus, { cls: string; en: string; hi: string }> = {
      active: {
        cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700/50',
        en: 'Active',
        hi: 'सक्रिय',
      },
      expired: {
        cls: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 border-red-200 dark:border-red-700/50',
        en: 'Expired',
        hi: 'समाप्त',
      },
      deactivated: {
        cls: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-700/50',
        en: 'Deactivated',
        hi: 'निष्क्रिय',
      },
      cancelled: {
        cls: 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700',
        en: 'Cancelled',
        hi: 'रद्द',
      },
      none: {
        cls: 'bg-amber-50 dark:bg-amber-900/30 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-700/50',
        en: 'No Subscription',
        hi: 'कोई प्लान नहीं',
      },
    };
    const item = map[eff];
    return (
      <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${item.cls}`}>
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
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#FF8500]" />
              <span>
                {lang === 'hi'
                  ? 'रेस्टोरेंट सदस्यता और प्रायोजित स्लॉट प्रबंधन'
                  : 'Subscription & Sponsored Access Management'}
              </span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
              {lang === 'hi'
                ? 'WhatsApp/फ़ोन द्वारा ऑफ़लाइन पुष्टि के बाद रेस्टोरेंट्स को Basic, Standard, Premium या एक-बार Free Trial प्लान असाइन करें।'
                : 'Manually assign Basic, Standard, Premium, or one-time Free Trial plans after offline WhatsApp/phone confirmation.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {allRestaurants.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => openManageModal(allRestaurants[0], 'assigned')}
                className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Crown className="w-3.5 h-3.5 text-[#FF8500]" />
                <span>{lang === 'hi' ? 'सदस्यता असाइन करें' : 'Assign Subscription'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void initializeDefaultAdPricingPlans()}
              className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#22304A] text-xs font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#FF8500]" />
              <span>
                {lang === 'hi'
                  ? 'डिफ़ॉल्ट प्लान सिंक करें'
                  : 'Sync Default Plan Settings'}
              </span>
            </button>
          </div>
        </div>

        {/* Overview KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'सक्रिय सदस्यताएँ' : 'Active Subscriptions'}
            </div>
            <div className="font-display font-extrabold text-xl text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              {overview.activeCount}
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {' '}
                / {allRestaurants.length}
              </span>
            </div>
          </div>

          <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'समाप्त / रुकी हुई' : 'Expired / Inactive'}
            </div>
            <div className="font-display font-extrabold text-xl text-red-700 dark:text-red-400 tabular-nums mt-0.5">
              {overview.expiredCount + overview.inactiveCount}
            </div>
          </div>

          <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'फ्री ट्रायल सक्रिय' : 'Active Free Trials'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#1685E8] dark:text-sky-400 tabular-nums mt-0.5">
              {overview.trialCount}
            </div>
          </div>

          <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'प्लान वितरण (B / S / P)' : 'Basic / Std / Prem'}
            </div>
            <div className="font-display font-extrabold text-lg text-[#092558] dark:text-white tabular-nums mt-0.5">
              {overview.basicCount} / {overview.standardCount} / {overview.premiumCount}
            </div>
          </div>

          <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-emerald-200 dark:border-emerald-700/50 rounded-2xl p-3.5 col-span-2 sm:col-span-1">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {lang === 'hi' ? 'कुल सदस्यता राजस्व' : 'Total Subscription Revenue'}
            </div>
            <div className="font-display font-extrabold text-xl text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              ₹{overview.totalRevenue}
            </div>
          </div>
        </div>

        {/* Upcoming Expirations Notice */}
        {overview.expiringSoon.length > 0 && (
          <div className="bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2 text-xs text-[#092558] dark:text-amber-100">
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
            className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'restaurants'
                ? 'bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A] text-white'
                : 'bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#F7E8CC] dark:hover:bg-[#22304A]'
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
            className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'plans'
                ? 'bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A] text-white'
                : 'bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#F7E8CC] dark:hover:bg-[#22304A]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi'
                ? `प्लान सेटिंग्स (4)`
                : `Plan Settings (4)`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'history'
                ? 'bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A] text-white'
                : 'bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#F7E8CC] dark:hover:bg-[#22304A]'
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
          className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: RESTAURANTS SUBSCRIPTION LIST */}
      {subTab === 'restaurants' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5 flex flex-col sm:flex-row gap-2.5 transition-colors">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'रेस्टोरेंट नाम, ईमेल या प्लान खोजें...'
                    : 'Search restaurant name, owner email, or plan...'
                }
                className="w-full pl-9 pr-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as RestaurantFilter)}
              className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs sm:text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                  className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                        {lang === 'hi' ? rest.nameHi || rest.name : rest.name}
                      </span>
                      {statusBadge(eff)}
                      {sub && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[11px] font-extrabold text-[#092558] dark:text-slate-200">
                          {lang === 'hi' ? sub.planNameHi || sub.planName : sub.planName} ·{' '}
                          {sub.allowedSlots} {sub.allowedSlots === 1 ? 'Slot' : 'Slots'}
                        </span>
                      )}
                      {trialUsed ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          {lang === 'hi' ? 'ट्रायल प्रयुक्त' : 'Trial Used'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-700/50 text-[11px] font-bold inline-flex items-center gap-1">
                          <Gift className="w-3 h-3" />
                          {lang === 'hi' ? 'फ्री ट्रायल उपलब्ध' : 'Trial Eligible'}
                        </span>
                      )}
                    </div>

                    {sub ? (
                      <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#092558] dark:text-[#D4A44A]" />
                          {new Date(sub.startAtMs).toLocaleDateString()} →{' '}
                          <strong className="text-[#092558] dark:text-white">{new Date(sub.expiresAtMs).toLocaleDateString()}</strong>
                        </span>
                        {eff === 'active' && (
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {daysLeft} {lang === 'hi' ? 'दिन शेष' : 'day(s) left'}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-[#FF8500]" />
                          {lang === 'hi' ? 'स्लॉट:' : 'Slots:'}{' '}
                          <strong className="text-[#092558] dark:text-white">
                            {usedSlots} / {sub.allowedSlots}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CreditCard className="w-3.5 h-3.5 text-[#092558] dark:text-[#D4A44A]" />₹{sub.paymentAmount} (
                          {sub.paymentMethod})
                          {sub.transactionId ? ` · #${sub.transactionId}` : ''}
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-600 dark:text-[#94A3B8]">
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
                      className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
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
                        className="px-3.5 py-2 rounded-full border border-blue-200 dark:border-blue-700/50 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-900 dark:text-blue-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                        className="px-3.5 py-2 rounded-full border border-orange-300 dark:border-orange-700/60 bg-orange-50 dark:bg-orange-900/30 hover:bg-orange-100 dark:hover:bg-orange-900/50 text-orange-900 dark:text-orange-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                        className="px-3.5 py-2 rounded-full border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                      className="px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#22304A] text-xs font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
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

      {/* TAB 2: PREDEFINED 4 SUBSCRIPTION PLAN SETTINGS */}
      {subTab === 'plans' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 transition-colors">
            <h4 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
              {lang === 'hi'
                ? 'मानक सदस्यता प्लान सेटिंग्स (Basic, Standard, Premium, Free Trial)'
                : 'Subscription Plan Settings (Basic, Standard, Premium & Free Trial)'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
              {lang === 'hi'
                ? 'इन चार पूर्व-निर्धारित प्लान की कीमत, अवधि, स्लॉट सीमा, विवरण और सक्रिय स्थिति संपादित करें।'
                : 'Edit price, duration in days, allowed sponsored product slots, description, and active status for the four predefined plans.'}
            </p>
          </div>

          {editingPlan && (
            <form
              onSubmit={handleSavePlan}
              className="bg-white dark:bg-[#131C2E] border-2 border-[#FF8500] rounded-[20px] p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white">
                  {lang === 'hi' ? 'प्लान संपादित करें:' : 'Edit Plan Settings:'}{' '}
                  <span className="text-[#FF8500]">
                    {lang === 'hi' ? editingPlan.labelHi || editingPlan.label : editingPlan.label}
                  </span>
                </h4>
                <button
                  type="button"
                  onClick={() => setEditingPlanId(null)}
                  className="text-xs font-bold text-slate-600 dark:text-[#94A3B8] underline cursor-pointer"
                >
                  {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'प्लान कीमत (₹) *' : 'Plan Price (₹) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000}
                    disabled={editingPlan.isTrial}
                    value={editingPlan.isTrial ? '0' : planPrice}
                    onChange={(e) => setPlanPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'अवधि (दिन) *' : 'Duration (Days) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={planDays}
                    onChange={(e) => setPlanDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'अनुमत प्रायोजित स्लॉट *' : 'Allowed Product Slots *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={50}
                    value={planSlots}
                    onChange={(e) => setPlanSlots(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'विवरण (English)' : 'Plan Description (English)'}
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={planDesc}
                    onChange={(e) => setPlanDesc(e.target.value)}
                    placeholder="Short plan description..."
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'विवरण (हिन्दी)' : 'Plan Description (Hindi)'}
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={planDescHi}
                    onChange={(e) => setPlanDescHi(e.target.value)}
                    placeholder="संक्षिप्त विवरण..."
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planIsActive}
                    onChange={(e) => setPlanIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#0A2558] dark:accent-[#D4A44A]"
                  />
                  <span>{lang === 'hi' ? 'प्लान सक्रिय / उपलब्ध है' : 'Plan Active / Available'}</span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'प्लान सेव करें' : 'Save Plan Changes'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {predefinedSubscriptionPlans.map((plan) => (
              <div
                key={plan.planId}
                className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-4 flex flex-col justify-between gap-3 transition-colors ${
                  editingPlanId === plan.planId
                    ? 'border-[#FF8500] ring-2 ring-[#FF8500]/20'
                    : plan.isActive
                    ? 'border-[#EAE4D8] dark:border-[#22304A]'
                    : 'border-slate-200 dark:border-[#22304A] opacity-75'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-extrabold uppercase text-[#FF8500] mb-1">
                        {plan.isTrial ? 'One-Time Free Trial' : plan.planTier}
                      </span>
                      <div className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                        {lang === 'hi' ? plan.labelHi || plan.label : plan.label}
                      </div>
                    </div>
                    <div className="font-display font-extrabold text-xl text-[#FF8500] tabular-nums">
                      ₹{plan.price}
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-[#092558] dark:text-slate-200 tabular-nums">
                    {plan.durationDays} {lang === 'hi' ? 'दिन' : 'Days'} ·{' '}
                    <strong>{plan.productSlots}</strong>{' '}
                    {lang === 'hi'
                      ? 'प्रायोजित उत्पाद स्लॉट'
                      : plan.productSlots === 1
                      ? 'Sponsored Product Slot'
                      : 'Sponsored Product Slots'}
                  </div>
                  {(plan.description || plan.descriptionHi) && (
                    <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi'
                        ? plan.descriptionHi || plan.description
                        : plan.description || plan.descriptionHi}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void saveAdPricingPlan({
                        ...plan,
                        isActive: !plan.isActive,
                      })
                    }
                    className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                      plan.isActive
                        ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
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
                    onClick={() => loadPlanToEdit(plan)}
                    className="px-3.5 py-1 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] cursor-pointer inline-flex items-center gap-1 transition-colors"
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

      {/* TAB 3: SUBSCRIPTION & PAYMENT HISTORY LEDGER */}
      {subTab === 'history' && (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-4 transition-colors">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'रेस्टोरेंट, ट्रांज़ैक्शन ID या नोट खोजें...'
                    : 'Search restaurant, transaction ID, or notes...'
                }
                className="w-full pl-9 pr-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <select
              value={historyRestFilter}
              onChange={(e) => setHistoryRestFilter(e.target.value)}
              className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs sm:text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] py-6 text-center">
              {lang === 'hi'
                ? 'अभी तक कोई सदस्यता इतिहास दर्ज नहीं है।'
                : 'No subscription history records logged yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EAE4D8] dark:border-[#22304A] text-slate-600 dark:text-[#94A3B8]">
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
                    <tr key={h.historyId} className="border-b border-[#EAE4D8]/60 dark:border-[#22304A]/60 last:border-0">
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-slate-600 dark:text-[#94A3B8]">
                        {h.createdAtMs ? new Date(h.createdAtMs).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-[#092558] dark:text-white">{h.restaurantName}</td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-extrabold uppercase text-[#092558] dark:text-slate-200">
                          {h.action.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-[#94A3B8]">
                        <span className="font-semibold text-[#092558] dark:text-white">{h.planName}</span> ·{' '}
                        {h.allowedSlots} slots ({h.durationDays}d)
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-slate-600 dark:text-[#94A3B8]">
                        {new Date(h.startAtMs).toLocaleDateString()} –{' '}
                        {new Date(h.expiresAtMs).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        ₹{h.paymentAmount} ({h.paymentMethod})
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-[#94A3B8]">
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
          className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setManagingRest(null);
          }}
        >
          <div className="bg-white dark:bg-[#131C2E] w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EAE4D8] dark:border-[#22304A]">
              <div>
                <h4 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
                  {lang === 'hi' ? 'सदस्यता असाइन / प्रबंधित करें' : 'Assign / Manage Subscription'} —{' '}
                  {managingRest.name}
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                  {managingRest.ownerEmail || managingRest.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingRest(null)}
                className="w-8 h-8 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4 text-[#092558] dark:text-slate-200" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              {/* 1. Select Restaurant & Action */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'रेस्टोरेंट चुनें' : 'Select Restaurant'}
                  </label>
                  <select
                    value={managingRest.id}
                    onChange={(e) => {
                      const nextRest = allRestaurants.find((r) => r.id === e.target.value);
                      if (nextRest) openManageModal(nextRest);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                    {lang === 'hi' ? 'कार्रवाई' : 'Action'}
                  </label>
                  <select
                    value={assignMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as SubscriptionHistoryAction;
                      setAssignMode(nextMode);
                      if (nextMode === 'trial_activated') {
                        const trial = predefinedSubscriptionPlans.find((p) => p.isTrial);
                        if (trial) applyPlanToAssignForm(trial);
                      } else if (selectedAssignPlan?.isTrial) {
                        const basic = predefinedSubscriptionPlans.find((p) => p.planId === 'plan_basic');
                        if (basic) {
                          setSelectedPlanId(basic.planId);
                          setPaymentMethod('UPI');
                        }
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  >
                    <option value="assigned">
                      {lang === 'hi' ? 'नया प्लान असाइन करें' : 'Assign Subscription'}
                    </option>
                    <option value="renewed">
                      {lang === 'hi' ? 'सदस्यता नवीनीकृत करें' : 'Renew Subscription'}
                    </option>
                    <option value="upgraded">
                      {lang === 'hi' ? 'प्लान अपग्रेड करें' : 'Upgrade Plan'}
                    </option>
                    <option value="downgraded">
                      {lang === 'hi' ? 'प्लान डाउनग्रेड करें' : 'Downgrade Plan'}
                    </option>
                    {!managingTrialAlreadyUsed && (
                      <option value="trial_activated">
                        {lang === 'hi'
                          ? 'फ्री ट्रायल सक्रिय करें (एक बार)'
                          : 'Activate Free Trial (One-Time)'}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              {/* 2. Select Plan (4 Predefined Plans Only) */}
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'प्लान चुनें' : 'Select Plan'}
                </label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => {
                    const found = predefinedSubscriptionPlans.find(
                      (p) => p.planId === e.target.value
                    );
                    if (found) applyPlanToAssignForm(found);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                >
                  {predefinedSubscriptionPlans.map((p) => {
                    const disabledTrial = p.isTrial && managingTrialAlreadyUsed;
                    const disabledInactive = !p.isActive;
                    return (
                      <option
                        key={p.planId}
                        value={p.planId}
                        disabled={disabledTrial || disabledInactive}
                      >
                        {lang === 'hi' ? p.labelHi || p.label : p.label} — ₹{p.price} /{' '}
                        {p.durationDays}d / {p.productSlots}{' '}
                        {p.productSlots === 1 ? 'slot' : 'slots'}
                        {disabledTrial ? ' (Already Used)' : disabledInactive ? ' (Inactive)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* 3. Read-Only Plan Summary from Selected Plan Settings */}
              {selectedAssignPlan && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] rounded-2xl p-3.5 tabular-nums">
                  <div>
                    <div className="text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] uppercase">
                      {lang === 'hi' ? 'प्लान कीमत' : 'Plan Price'}
                    </div>
                    <div className="font-display font-extrabold text-base text-[#FF8500]">
                      ₹{selectedAssignPlan.price}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] uppercase">
                      {lang === 'hi' ? 'अवधि' : 'Duration'}
                    </div>
                    <div className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                      {selectedAssignPlan.durationDays} {lang === 'hi' ? 'दिन' : 'days'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] uppercase">
                      {lang === 'hi' ? 'प्रायोजित स्लॉट' : 'Product Slots'}
                    </div>
                    <div className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                      {selectedAssignPlan.productSlots}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] uppercase">
                      {lang === 'hi' ? 'समाप्ति तिथि' : 'Auto Expiry Date'}
                    </div>
                    <div className="font-display font-extrabold text-sm text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {new Date(calculatedExpiryMs).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              )}

              {/* Free Trial Duplicate Notice */}
              {selectedAssignPlan?.isTrial && managingTrialAlreadyUsed && (
                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700/50 rounded-2xl p-3 text-xs font-bold text-red-800 dark:text-red-200 flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'hi'
                      ? 'यह रेस्टोरेंट अपना एक-बार फ्री ट्रायल पहले ही उपयोग कर चुका है। कृपया कोई सशुल्क प्लान चुनें।'
                      : 'This restaurant has already used its one-time Free Trial. Please select Basic, Standard, or Premium.'}
                  </span>
                </div>
              )}

              {/* 4. Start Date, Payment Method & Optional Reference */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'प्रारंभ तिथि' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={startDateStr}
                    onChange={(e) => setStartDateStr(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'भुगतान माध्यम' : 'Payment Method'}
                  </label>
                  <select
                    disabled={Boolean(selectedAssignPlan?.isTrial)}
                    value={selectedAssignPlan?.isTrial ? 'Free Trial' : paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as SubscriptionPaymentMethod)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] disabled:opacity-70"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Other">Other</option>
                    {selectedAssignPlan?.isTrial && <option value="Free Trial">Free Trial</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'भुगतान संदर्भ (वैकल्पिक)' : 'Payment Reference (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="UTR / Cash receipt #"
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'नोट्स (वैकल्पिक)' : 'Admin Notes (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={
                    lang === 'hi'
                      ? 'WhatsApp पुष्टि विवरण...'
                      : 'WhatsApp confirmation details...'
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                <div className="flex items-center gap-2">
                  {managingSub && getEffectiveSubscriptionStatus(managingSub, nowMs) === 'active' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleQuickLifecycleAction(managingRest, 'deactivated', adminNotes)
                      }
                      className="px-3.5 py-2 rounded-full border border-orange-300 dark:border-orange-700/60 bg-orange-50 dark:bg-orange-900/30 text-orange-900 dark:text-orange-200 text-xs font-bold cursor-pointer"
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
                      className="px-3.5 py-2 rounded-full border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-900/30 text-red-800 dark:text-red-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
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
                    className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                  >
                    {lang === 'hi' ? 'बंद करें' : 'Close'}
                  </button>
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      !selectedAssignPlan ||
                      (selectedAssignPlan.isTrial && managingTrialAlreadyUsed) ||
                      !selectedAssignPlan.isActive
                    }
                    className="px-5 py-2.5 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs sm:text-sm font-display font-bold cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {busy
                      ? lang === 'hi'
                        ? 'सक्रिय हो रहा है...'
                        : 'Activating...'
                      : lang === 'hi'
                      ? 'सदस्यता सक्रिय करें'
                      : 'Activate Subscription'}
                  </button>
                </div>
              </div>
            </form>

            {/* Per-Restaurant Subscription History */}
            {managingHistory.length > 0 && (
              <div className="pt-3 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-2">
                <h5 className="font-display font-bold text-xs text-[#092558] dark:text-white uppercase tracking-wide">
                  {lang === 'hi'
                    ? 'इस रेस्टोरेंट का पिछला इतिहास'
                    : 'Recent History for This Restaurant'}
                </h5>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {managingHistory.slice(0, 10).map((h) => (
                    <div
                      key={h.historyId}
                      className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl px-3.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-[#94A3B8]"
                    >
                      <div>
                        <strong className="text-[#092558] dark:text-white uppercase">{h.action}</strong> ·{' '}
                        {h.planName} ({h.allowedSlots} slots, {h.durationDays}d)
                      </div>
                      <div className="tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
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
