import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  Droplets,
  Eye,
  Gift,
  History,
  LayoutDashboard,
  Lock,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Utensils,
  XCircle,
} from 'lucide-react';
import { LangCode, useAuth } from '../../contexts/AuthContext';
import {
  AdPlacement,
  adHasPlacement,
  EffectiveAdStatus,
  EffectiveSubscriptionStatus,
  getEffectiveAdStatus,
  getEffectiveOfferStatus,
  getEffectiveSubscriptionStatus,
  getSubscriptionRemainingDays,
  getUsedSlotsForRestaurant,
  useMarketing,
} from '../../contexts/MarketingContext';
import {
  OrderLifecycleStatus,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { db } from '../../firebase';
import { formatHHMM12h, getIstClockParts } from '../../utils/businessHours';
import { AdminFoodManager } from './AdminFoodManager';
import { AdminFoodAddonsManager } from './AdminFoodAddonsManager';
import { ImageUploadField } from './ImageUploadField';

interface RestaurantPartnerPortalProps {
  lang: LangCode;
}

type OwnerTab =
  | 'dashboard'
  | 'timings'
  | 'subscription'
  | 'sponsorships'
  | 'foods'
  | 'addons'
  | 'profile'
  | 'orders'
  | 'offers';

interface OwnerOrderRow {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  deliveryCharge: number;
  total: number;
  restaurantIds: string[];
  status: OrderLifecycleStatus;
  createdAtMs: number;
  createdAtText: string;
}

export function RestaurantPartnerPortal({ lang }: RestaurantPartnerPortalProps) {
  const {
    user,
    adminRestaurantId,
    ownerCanViewOrders,
  } = useAuth();
  const {
    allRestaurants,
    storeSettings,
    upsertRestaurant,
    updateOrderStatus,
  } = useStoreConfig();
  const {
    activePricingPlans,
    myRestaurantAds,
    myRestaurantSubscription,
    subscriptionHistory,
    adBillingMap,
    adMetricsMap,
    allOffers,
    nowMs,
  } = useMarketing();

  const [tab, setTab] = useState<OwnerTab>('dashboard');

  // Profile editor state
  const [profileName, setProfileName] = useState('');
  const [profileNameHi, setProfileNameHi] = useState('');
  const [profileDescription, setProfileDescription] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileLogoUrl, setProfileLogoUrl] = useState('');
  const [profileLogoChanged, setProfileLogoChanged] = useState(false);
  const [profileCoverUrl, setProfileCoverUrl] = useState('');
  const [profileCoverChanged, setProfileCoverChanged] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Restaurant-scoped orders state (active only when ownerCanViewOrders is true)
  const [orders, setOrders] = useState<OwnerOrderRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderLifecycleStatus>('all');
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);
  const [orderErr, setOrderErr] = useState<string | null>(null);

  const myRestaurant = useMemo(
    () => allRestaurants.find((r) => r.id === adminRestaurantId),
    [allRestaurants, adminRestaurantId]
  );

  // Sync profile form when restaurant updates
  useEffect(() => {
    if (!myRestaurant) return;
    setProfileName(myRestaurant.name);
    setProfileNameHi(myRestaurant.nameHi || '');
    setProfileDescription(myRestaurant.description || '');
    setProfilePhone(myRestaurant.phone || '');
    setProfileAddress(myRestaurant.address || '');
    setProfileLogoUrl(myRestaurant.logo || '');
    setProfileLogoChanged(false);
    setProfileCoverUrl(myRestaurant.coverImageUrl || '');
    setProfileCoverChanged(false);
  }, [myRestaurant]);

  // If permission to view orders is revoked live, jump away from orders tab safely
  useEffect(() => {
    if (!ownerCanViewOrders && tab === 'orders') {
      setTab('dashboard');
    }
  }, [ownerCanViewOrders, tab]);

  // Subscribe to orders containing this restaurant ONLY when permitted
  useEffect(() => {
    if (!ownerCanViewOrders || !adminRestaurantId) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    setOrderErr(null);
    const q = query(
      collection(db, 'orders'),
      where('restaurantIds', 'array-contains', adminRestaurantId),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: OwnerOrderRow[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : 0;
          const dateText = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : '';
          const rawStatus = String(data.status || 'sent_to_whatsapp');
          const status: OrderLifecycleStatus =
            rawStatus === 'confirmed' ||
            rawStatus === 'preparing' ||
            rawStatus === 'delivered' ||
            rawStatus === 'cancelled'
              ? rawStatus
              : 'sent_to_whatsapp';
          return {
            id: d.id,
            customerName: String(data.customerName || 'Customer'),
            phone: String(data.phone || ''),
            address: String(data.address || ''),
            itemsSummary: String(data.itemsSummary || ''),
            itemCount: Number(data.itemCount || 0),
            subtotal: Number(data.subtotal || 0),
            deliveryCharge: Number(data.deliveryCharge || 0),
            total: Number(data.total || 0),
            restaurantIds: Array.isArray(data.restaurantIds)
              ? data.restaurantIds.filter((x): x is string => typeof x === 'string')
              : [],
            status,
            createdAtMs: ts,
            createdAtText: dateText,
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        console.error('Failed to load restaurant orders:', err);
        setOrderErr(
          lang === 'hi'
            ? 'रेस्टोरेंट ऑर्डर लोड नहीं हो सके।'
            : 'Could not load orders for this restaurant.'
        );
        setOrdersLoading(false);
      }
    );
    return () => unsub();
  }, [ownerCanViewOrders, adminRestaurantId, lang]);

  const dishStats = useMemo(() => {
    const items = myRestaurant?.allMenu || [];
    const available = items.filter((i) => i.available && i.enabled).length;
    const outOfStock = items.filter((i) => !i.available || !i.enabled).length;
    return { total: items.length, available, outOfStock };
  }, [myRestaurant]);

  const effSubStatus: EffectiveSubscriptionStatus = useMemo(
    () => getEffectiveSubscriptionStatus(myRestaurantSubscription, nowMs),
    [myRestaurantSubscription, nowMs]
  );

  const remainingDays = useMemo(
    () => getSubscriptionRemainingDays(myRestaurantSubscription, nowMs),
    [myRestaurantSubscription, nowMs]
  );

  const allowedSlots =
    effSubStatus === 'active' ? myRestaurantSubscription?.allowedSlots ?? 0 : 0;

  const usedSlotAds = useMemo(
    () => getUsedSlotsForRestaurant(myRestaurantAds, myRestaurantSubscription, nowMs),
    [myRestaurantAds, myRestaurantSubscription, nowMs]
  );

  const usedSlotCount = usedSlotAds.length;
  const availableSlotCount = Math.max(0, allowedSlots - usedSlotCount);
  const trialAlreadyUsed = Boolean(
    myRestaurantSubscription?.freeTrialUsed || myRestaurant?.freeTrialUsed
  );

  const matchedPlanDetails = useMemo(() => {
    if (!myRestaurantSubscription) return undefined;
    return (
      activePricingPlans.find((p) => p.planId === myRestaurantSubscription.planId) ||
      activePricingPlans.find((p) => p.planTier === myRestaurantSubscription.planTier)
    );
  }, [activePricingPlans, myRestaurantSubscription]);

  const partnerMetrics = useMemo(() => {
    let active = 0;
    let pending = 0;
    let impressions = 0;
    let clicks = 0;
    let ordersCount = 0;
    let revenue = 0;
    myRestaurantAds.forEach((ad) => {
      const st = getEffectiveAdStatus(ad, nowMs);
      if (st === 'active') active += 1;
      if (st === 'pending') pending += 1;
      const m = adMetricsMap[ad.adId];
      if (m) {
        impressions += m.impressions;
        clicks += m.clicks;
        ordersCount += m.ordersCount;
        revenue += m.attributedRevenue;
      }
    });
    return {
      active,
      pending,
      impressions,
      clicks,
      orders: ordersCount,
      revenue: Math.round(revenue * 100) / 100,
    };
  }, [myRestaurantAds, adMetricsMap, nowMs]);

  const applicableStoreOffers = useMemo(() => {
    if (!adminRestaurantId) return [];
    return allOffers.filter((offer) => {
      if (offer.scope === 'all_orders' || offer.scope === 'all_restaurants') return true;
      if (offer.scope === 'selected_restaurants') {
        return offer.applicableRestaurantIds.includes(adminRestaurantId);
      }
      if (offer.scope === 'selected_products') {
        return offer.applicableProductKeys.some(
          (k) => k.startsWith(`${adminRestaurantId}|`) || k.startsWith(`${adminRestaurantId}:`)
        );
      }
      return false;
    });
  }, [allOffers, adminRestaurantId]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return `${o.customerName} ${o.phone} ${o.address} ${o.itemsSummary}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, orderSearch, orderStatusFilter]);

  if (!adminRestaurantId || !myRestaurant) {
    return (
      <div className="bg-white dark:bg-[#131C2E] border border-amber-300 dark:border-amber-700/60 rounded-[20px] p-6 text-center space-y-2">
        <AlertTriangle className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
        <h3 className="font-display font-bold text-base text-[#092558] dark:text-white">
          {lang === 'hi'
            ? 'आपका अकाउंट किसी सक्रिय रेस्टोरेंट से जुड़ा नहीं है'
            : 'Restaurant Account Not Linked'}
        </h3>
        <p className="text-xs text-slate-600 dark:text-[#94A3B8] max-w-md mx-auto">
          {lang === 'hi'
            ? 'कृपया सुपर एडमिन से अपने रेस्टोरेंट ID को जोड़ने के लिए संपर्क करें।'
            : 'Please ask the NagriMart Super Admin to assign your Restaurant Owner account to a restaurant.'}
        </p>
      </div>
    );
  }

  const displayRestName = lang === 'hi' ? myRestaurant.nameHi || myRestaurant.name : myRestaurant.name;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      setProfileFeedback({
        type: 'err',
        text: lang === 'hi' ? 'रेस्टोरेंट का नाम आवश्यक है।' : 'Restaurant name is required.',
      });
      return;
    }
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await upsertRestaurant({
        restaurantId: myRestaurant.id,
        isCustom: myRestaurant.isCustom,
        name: profileName,
        nameHi: profileNameHi,
        description: profileDescription,
        phone: profilePhone,
        address: profileAddress,
        logoUrl: profileLogoUrl,
        hasExplicitLogoUrl: profileLogoChanged,
        coverImageUrl: profileCoverUrl,
        hasExplicitCoverUrl: profileCoverChanged,
        isOpen: myRestaurant.isOpen,
        enabled: myRestaurant.enabled,
        sortOrder: myRestaurant.sortOrder,
      });
      setProfileLogoChanged(false);
      setProfileCoverChanged(false);
      setProfileFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? 'रेस्टोरेंट प्रोफ़ाइल अपडेट हो गई ✓'
            : 'Restaurant profile updated successfully ✓',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save restaurant profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const subStatusChip = (st: EffectiveSubscriptionStatus) => {
    const map: Record<EffectiveSubscriptionStatus, { cls: string; en: string; hi: string }> = {
      active: {
        cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60',
        en: 'Active',
        hi: 'सक्रिय',
      },
      expired: {
        cls: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800/60',
        en: 'Expired',
        hi: 'समाप्त',
      },
      deactivated: {
        cls: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800/60',
        en: 'Deactivated',
        hi: 'निष्क्रिय',
      },
      cancelled: {
        cls: 'bg-slate-200 dark:bg-[#182235] text-slate-800 dark:text-slate-300 border-slate-300 dark:border-[#22304A]',
        en: 'Cancelled',
        hi: 'रद्द',
      },
      none: {
        cls: 'bg-amber-50 dark:bg-amber-900/30 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-700/50',
        en: 'No Active Plan',
        hi: 'कोई प्लान नहीं',
      },
    };
    const item = map[st];
    return (
      <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${item.cls}`}>
        {lang === 'hi' ? item.hi : item.en}
      </span>
    );
  };

  const cleanWaDigits = (storeSettings.whatsappNumber || '').replace(/[^0-9]/g, '');
  const waContactHref = cleanWaDigits
    ? `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(
        `Hello NagriMart, I would like to subscribe/renew advertising slots for my restaurant "${myRestaurant.name}" (${myRestaurant.id}).`
      )}`
    : undefined;

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderLifecycleStatus) => {
    setOrderBusyId(orderId);
    setOrderErr(null);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } catch (err) {
      setOrderErr(err instanceof Error ? err.message : 'Could not update order status.');
    } finally {
      setOrderBusyId(null);
    }
  };

  const adStatusChip = (status: EffectiveAdStatus) => {
    const map: Record<EffectiveAdStatus, { cls: string; en: string; hi: string }> = {
      pending: {
        cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700/60',
        en: 'Pending Approval',
        hi: 'समीक्षा में',
      },
      active: {
        cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/60',
        en: 'Active',
        hi: 'सक्रिय',
      },
      scheduled: {
        cls: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
        en: 'Approved / Scheduled',
        hi: 'स्वीकृत',
      },
      expired: {
        cls: 'bg-slate-100 dark:bg-[#182235] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-[#22304A]',
        en: 'Expired',
        hi: 'समाप्त',
      },
      rejected: {
        cls: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800/60',
        en: 'Rejected',
        hi: 'अस्वीकृत',
      },
      inactive: {
        cls: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800/60',
        en: 'Paused',
        hi: 'रुका हुआ',
      },
    };
    const s = map[status];
    return (
      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${s.cls}`}>
        {lang === 'hi' ? s.hi : s.en}
      </span>
    );
  };

  const navTabs: Array<{
    id: OwnerTab;
    label: string;
    icon: React.ReactNode;
    badge?: number | string;
  }> = [
    {
      id: 'dashboard',
      label: lang === 'hi' ? 'डैशबोर्ड' : 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'timings',
      label: lang === 'hi' ? 'रेस्टोरेंट समय' : 'Restaurant Timings',
      icon: <Clock className="w-4 h-4 shrink-0" />,
      badge: myRestaurant.isOpen ? 'OPEN' : 'CLOSED',
    },
    {
      id: 'subscription',
      label: lang === 'hi' ? 'मेरी सदस्यता' : 'My Subscription',
      icon: <Crown className="w-4 h-4 shrink-0" />,
      badge: effSubStatus === 'active' ? `${remainingDays}d` : undefined,
    },
    {
      id: 'sponsorships',
      label: lang === 'hi' ? 'मेरे प्रायोजित उत्पाद' : 'My Sponsored Products',
      icon: <Megaphone className="w-4 h-4 shrink-0" />,
      badge: myRestaurantAds.length || undefined,
    },
    {
      id: 'foods',
      label: lang === 'hi' ? 'मेनू व डिश' : 'Food Management',
      icon: <Utensils className="w-4 h-4 shrink-0" />,
      badge: dishStats.total,
    },
    {
      id: 'addons',
      label: lang === 'hi' ? 'पानी ऐड-ऑन' : 'Water Add-ons',
      icon: <Droplets className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'profile',
      label: lang === 'hi' ? 'प्रोफ़ाइल' : 'Restaurant Profile',
      icon: <Store className="w-4 h-4 shrink-0" />,
    },
    ...(ownerCanViewOrders
      ? [
          {
            id: 'orders' as OwnerTab,
            label: lang === 'hi' ? 'ऑर्डर' : 'Orders',
            icon: <ClipboardList className="w-4 h-4 shrink-0" />,
            badge: orders.length || undefined,
          },
        ]
      : []),
    {
      id: 'offers',
      label: lang === 'hi' ? 'स्टोर ऑफ़र' : 'Store Offers',
      icon: <Tag className="w-4 h-4 shrink-0" />,
      badge: applicableStoreOffers.length || undefined,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Restaurant Owner Welcome Header */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[#FF8500] flex items-center justify-center shrink-0 overflow-hidden">
            {myRestaurant.logo &&
            (myRestaurant.logo.startsWith('http') || myRestaurant.logo.startsWith('/')) ? (
              <img
                src={myRestaurant.logo}
                alt={displayRestName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Store className="w-6 h-6" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display font-extrabold text-base sm:text-xl text-[#092558] dark:text-white truncate">
                {lang === 'hi'
                  ? `${displayRestName} एडमिन में आपका स्वागत है`
                  : `Welcome to ${displayRestName} Admin`}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] text-[#D97706] dark:text-[#D4A44A] text-[10px] font-extrabold uppercase">
                {lang === 'hi' ? 'रेस्टोरेंट ओनर' : 'Restaurant Owner Admin'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5 truncate">
              {user?.email || ''} ·{' '}
              {lang === 'hi'
                ? 'सिर्फ़ आपके रेस्टोरेंट के मेनू स्टॉक, कीमत और प्रोफ़ाइल तक सीमित'
                : 'Scoped strictly to your restaurant menu stock, prices & profile'}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border ${
              myRestaurant.isOpen
                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60'
                : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800/60'
            }`}
            title={
              lang === 'hi'
                ? 'रेस्टोरेंट खुलने/बंद होने का समय सुपर एडमिन द्वारा प्रबंधित है'
                : 'Opening & closing timings are managed centrally by Super Admin'
            }
          >
            {myRestaurant.isOpen ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            <span>
              {myRestaurant.isOpen
                ? lang === 'hi'
                  ? 'रेस्टोरेंट: OPEN'
                  : 'Status: OPEN'
                : lang === 'hi'
                ? 'रेस्टोरेंट: CLOSED'
                : 'Status: CLOSED'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setTab('timings')}
            className="text-[11px] font-bold text-[#092558] dark:text-slate-200 hover:text-[#FF8500] inline-flex items-center gap-1 cursor-pointer tabular-nums"
          >
            <Clock className="w-3 h-3 text-[#FF8500]" />
            <span>
              {lang === 'hi'
                ? myRestaurant.scheduleStatus.scheduleLabelHi
                : myRestaurant.scheduleStatus.scheduleLabelEn}
              {myRestaurant.scheduleStatus.isManualOverride
                ? ` · ${lang === 'hi' ? 'मैनुअल' : 'Override'}`
                : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Owner Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {navTabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                active
                  ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border-[#0A2558] dark:border-[#D4A44A] shadow-sm'
                  : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 1. RESTAURANT DASHBOARD OVERVIEW */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setTab('foods')}
              className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FF8500] dark:hover:border-[#D4A44A] rounded-[20px] p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                {lang === 'hi' ? 'कुल डिश' : 'Total Menu Dishes'}
              </div>
              <div className="font-display font-extrabold text-2xl text-[#092558] dark:text-white tabular-nums mt-1">
                {dishStats.total}
              </div>
              <div className="text-[11px] font-semibold text-[#FF8500] mt-1">
                {lang === 'hi' ? 'मेनू जोड़ें/बदलें →' : 'Manage dishes →'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('foods')}
              className="bg-white dark:bg-[#131C2E] border border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-500 rounded-[20px] p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {lang === 'hi' ? 'उपलब्ध डिश' : 'Available Dishes'}
              </div>
              <div className="font-display font-extrabold text-2xl text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                {dishStats.available}
              </div>
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                {lang === 'hi' ? 'लाइव मेनू पर' : 'Live to customers'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('foods')}
              className="bg-white dark:bg-[#131C2E] border border-red-200 dark:border-red-800/60 hover:border-red-500 rounded-[20px] p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                {lang === 'hi' ? 'स्टॉक से बाहर' : 'Out of Stock'}
              </div>
              <div className="font-display font-extrabold text-2xl text-red-700 dark:text-red-400 tabular-nums mt-1">
                {dishStats.outOfStock}
              </div>
              <div className="text-[11px] font-semibold text-red-700 dark:text-red-400 mt-1">
                {lang === 'hi' ? 'स्टॉक बदलें →' : 'Update stock →'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('sponsorships')}
              className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#D4A44A] rounded-[20px] p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                {lang === 'hi' ? 'प्रायोजित उत्पाद' : 'Sponsored Products'}
              </div>
              <div className="font-display font-extrabold text-2xl text-[#092558] dark:text-white tabular-nums mt-1">
                {partnerMetrics.active}
              </div>
              <div className="text-[11px] font-semibold text-[#1685E8] dark:text-sky-400 mt-1">
                {lang === 'hi' ? 'केवल देखने के लिए →' : 'View only →'}
              </div>
            </button>
          </div>

          {/* Subscription Overview Card */}
          <div className="bg-white dark:bg-[#131C2E] border-2 border-[#EADFCB] dark:border-[#63502A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Crown className="w-4 h-4 text-[#FF8500]" />
                <span className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
                  {myRestaurantSubscription
                    ? lang === 'hi'
                      ? myRestaurantSubscription.planNameHi || myRestaurantSubscription.planName
                      : myRestaurantSubscription.planName
                    : lang === 'hi'
                    ? 'कोई सक्रिय सदस्यता नहीं'
                    : 'No Advertising Subscription'}
                </span>
                {subStatusChip(effSubStatus)}
              </div>
              {myRestaurantSubscription && effSubStatus === 'active' ? (
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
                  {lang === 'hi' ? 'प्रायोजित उत्पाद स्लॉट:' : 'Sponsored Product Slots:'}{' '}
                  <strong className="text-[#092558] dark:text-white">
                    {usedSlotCount} / {allowedSlots}
                  </strong>{' '}
                  · {remainingDays} {lang === 'hi' ? 'दिन शेष' : 'day(s) remaining'} (
                  {lang === 'hi' ? 'समाप्ति:' : 'Ends'}{' '}
                  {new Date(myRestaurantSubscription.expiresAtMs).toLocaleDateString()})
                </p>
              ) : (
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  {lang === 'hi'
                    ? 'सदस्यता प्लान और प्रायोजित उत्पाद नागरी मार्ट सुपर एडमिन द्वारा प्रबंधित किए जाते हैं।'
                    : 'Subscription plans and sponsored products are assigned and managed by Nagri Mart Super Admin.'}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTab('subscription')}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#1E2B45] text-xs font-bold text-[#092558] dark:text-slate-100 cursor-pointer"
              >
                {lang === 'hi' ? 'सदस्यता विवरण' : 'My Subscription'}
              </button>
              <button
                type="button"
                onClick={() => setTab('sponsorships')}
                className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer"
              >
                {lang === 'hi' ? 'मेरे प्रायोजित उत्पाद' : 'My Sponsored Products'}
              </button>
            </div>
          </div>

          {/* Live Restaurant Timings & Automatic Schedule Summary */}
          <div
            className={`bg-white dark:bg-[#131C2E] border-2 rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              myRestaurant.isOpen
                ? 'border-emerald-200 dark:border-emerald-800/60'
                : 'border-red-200 dark:border-red-800/60'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Clock className="w-4 h-4 text-[#FF8500]" />
                <span className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
                  {lang === 'hi' ? 'रेस्टोरेंट खुलने-बंद होने का समय' : 'Restaurant Timings'}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                    myRestaurant.isOpen
                      ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60'
                      : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800/60'
                  }`}
                >
                  {myRestaurant.isOpen ? 'OPEN' : 'CLOSED'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] font-semibold tabular-nums">
                {lang === 'hi' ? 'समय-सारणी:' : 'Schedule:'}{' '}
                <strong className="text-[#092558] dark:text-white">
                  {lang === 'hi'
                    ? myRestaurant.scheduleStatus.scheduleLabelHi
                    : myRestaurant.scheduleStatus.scheduleLabelEn}
                </strong>{' '}
                ·{' '}
                {lang === 'hi'
                  ? myRestaurant.scheduleStatus.nextActionHi
                  : myRestaurant.scheduleStatus.nextActionEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('timings')}
              className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-display font-bold shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'समय देखें →' : 'View Timings →'}
            </button>
          </div>

          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-3">
            <h4 className="font-display font-bold text-sm text-[#092558] dark:text-white">
              {lang === 'hi' ? 'त्वरित प्रबंधन' : 'Quick Actions'}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setTab('timings')}
                className="p-3 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#1E2B45] border border-[#EAE4D8] dark:border-[#22304A] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092558] dark:text-slate-100 cursor-pointer"
              >
                <Clock className="w-4 h-4 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'खुलने/बंद होने का समय' : 'Restaurant Timings'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('foods')}
                className="p-3 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#1E2B45] border border-[#EAE4D8] dark:border-[#22304A] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092558] dark:text-slate-100 cursor-pointer"
              >
                <Utensils className="w-4 h-4 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'मेनू, स्टॉक व कीमत' : 'Menu, Stock & Prices'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('subscription')}
                className="p-3 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#1E2B45] border border-[#EAE4D8] dark:border-[#22304A] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092558] dark:text-slate-100 cursor-pointer"
              >
                <Crown className="w-4 h-4 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'मेरी सदस्यता' : 'My Subscription'}</span>
              </button>
              {ownerCanViewOrders ? (
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="p-3 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#1E2B45] border border-[#EAE4D8] dark:border-[#22304A] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092558] dark:text-slate-100 cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4 text-[#FF8500] shrink-0" />
                  <span>{lang === 'hi' ? 'मेरे ऑर्डर देखें' : 'Restaurant Orders'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="p-3 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#1E2B45] border border-[#EAE4D8] dark:border-[#22304A] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092558] dark:text-slate-100 cursor-pointer"
                >
                  <Store className="w-4 h-4 text-[#FF8500] shrink-0" />
                  <span>{lang === 'hi' ? 'प्रोफ़ाइल' : 'Restaurant Profile'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1A. RESTAURANT TIMINGS (STRICTLY READ-ONLY FOR RESTAURANT OWNERS) */}
      {tab === 'timings' && (
        <section className="bg-white dark:bg-[#131C2E] border-2 border-[#EADFCB] dark:border-[#63502A] rounded-[20px] p-4 sm:p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EAE4D8] dark:border-[#22304A]">
            <div>
              <h4 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[#FF8500] shrink-0" />
                <span>
                  {lang === 'hi'
                    ? 'रेस्टोरेंट समय व लाइव स्थिति (केवल देखने के लिए)'
                    : 'Restaurant Timings & Live Status (View Only)'}
                </span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                {lang === 'hi'
                  ? 'आपका रेस्टोरेंट भारतीय मानक समय (IST) के अनुसार स्वचालित रूप से खुलता और बंद होता है।'
                  : 'Your restaurant opens and closes automatically based on the saved India Standard Time (IST) schedule.'}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-[#092558] dark:text-slate-100 shrink-0 self-start sm:self-auto tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#FF8500]" />
              <span>
                {lang === 'hi'
                  ? `IST समय: ${getIstClockParts(Date.now()).formattedTime12h}`
                  : `IST Now: ${getIstClockParts(Date.now()).formattedTime12h}`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5 space-y-1">
              <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                {lang === 'hi' ? 'वर्तमान लाइव स्थिति' : 'Current Status'}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                    myRestaurant.isOpen
                      ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60'
                      : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800/60'
                  }`}
                >
                  {myRestaurant.isOpen ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>{myRestaurant.isOpen ? 'OPEN' : 'CLOSED'}</span>
                </span>
                <span className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                  {myRestaurant.scheduleStatus.isManualOverride
                    ? lang === 'hi'
                      ? `मैनुअल ओवरराइड (${myRestaurant.scheduleStatus.manualOverride.toUpperCase()})`
                      : `Manual Override (${myRestaurant.scheduleStatus.manualOverride.toUpperCase()})`
                    : lang === 'hi'
                    ? 'ऑटो IST शेड्यूल'
                    : 'Auto IST Schedule'}
                </span>
              </div>
            </div>

            <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5 space-y-1">
              <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                {lang === 'hi' ? 'खुलने का समय (Opening Time)' : 'Opening Time (IST)'}
              </div>
              <div className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                {formatHHMM12h(myRestaurant.openTime, lang)}
              </div>
            </div>

            <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5 space-y-1">
              <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                {lang === 'hi' ? 'बंद होने का समय (Closing Time)' : 'Closing Time (IST)'}
              </div>
              <div className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                {formatHHMM12h(myRestaurant.closeTime, lang)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] px-3.5 py-3 text-xs space-y-1">
            <div className="font-bold text-[#092558] dark:text-white flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FF8500] shrink-0" />
              <span>{lang === 'hi' ? 'अगली निर्धारित क्रिया:' : 'Next Scheduled Action:'}</span>
            </div>
            <p className="text-slate-600 dark:text-[#94A3B8] font-semibold tabular-nums">
              {lang === 'hi'
                ? myRestaurant.scheduleStatus.nextActionHi
                : myRestaurant.scheduleStatus.nextActionEn}
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] px-3.5 py-3 text-xs font-semibold text-amber-900 dark:text-amber-300">
            <Lock className="w-4 h-4 text-amber-700 dark:text-[#D4A44A] shrink-0 mt-0.5" />
            <span>
              {lang === 'hi'
                ? 'रेस्टोरेंट खुलने व बंद होने का समय और मैनुअल स्थिति बदलाव केवल नागरी मार्ट सुपर एडमिन द्वारा प्रबंधित किए जाते हैं। समय में बदलाव के लिए कृपया सुपर एडमिन से संपर्क करें।'
                : 'Restaurant opening/closing timings and manual status overrides are managed centrally by Nagri Mart Super Admin. Please contact Super Admin if you need to request a schedule change.'}
            </span>
          </div>
        </section>
      )}

      {/* 1B. MY SUBSCRIPTION (STRICTLY READ-ONLY FOR RESTAURANT OWNERS) */}
      {tab === 'subscription' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#131C2E] border-2 border-[#EADFCB] dark:border-[#63502A] rounded-[20px] p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EAE4D8] dark:border-[#22304A]">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Crown className="w-5 h-5 text-[#FF8500]" />
                  <h4 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
                    {myRestaurantSubscription
                      ? lang === 'hi'
                        ? myRestaurantSubscription.planNameHi || myRestaurantSubscription.planName
                        : myRestaurantSubscription.planName
                      : lang === 'hi'
                      ? 'कोई सदस्यता प्लान सक्रिय नहीं है'
                      : 'No Subscription Assigned'}
                  </h4>
                  {subStatusChip(effSubStatus)}
                  {trialAlreadyUsed ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#182235] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#22304A] text-[10px] font-bold inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {lang === 'hi' ? 'फ्री ट्रायल प्रयुक्त' : 'Free Trial Used'}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50 text-[10px] font-bold inline-flex items-center gap-1">
                      <Gift className="w-3 h-3" />
                      {lang === 'hi' ? 'एक-बार फ्री ट्रायल पात्र' : 'Free Trial Eligible'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1">
                  {lang === 'hi'
                    ? 'सदस्यता प्लान, नवीनीकरण और स्लॉट सीमा नागरी मार्ट सुपर एडमिन द्वारा प्रबंधित की जाती है।'
                    : 'Your plan, billing, and sponsored product limits are managed by NagriMart Super Admin.'}
                </p>
              </div>

              {waContactHref && (
                <a
                  href={waContactHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {lang === 'hi' ? 'WhatsApp पर संपर्क करें' : 'Contact NagriMart on WhatsApp'}
                  </span>
                </a>
              )}
            </div>

            {myRestaurantSubscription ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
                  <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'वर्तमान प्लान' : 'Plan'}
                    </div>
                    <div className="font-display font-extrabold text-sm text-[#092558] dark:text-white mt-0.5">
                      {myRestaurantSubscription.planName}
                    </div>
                  </div>

                  <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'प्रारंभ तिथि' : 'Start Date'}
                    </div>
                    <div className="font-display font-extrabold text-sm text-[#092558] dark:text-white mt-0.5">
                      {new Date(myRestaurantSubscription.startAtMs).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'समाप्ति तिथि' : 'Expiry Date'}
                    </div>
                    <div className="font-display font-extrabold text-sm text-[#092558] dark:text-white mt-0.5">
                      {new Date(myRestaurantSubscription.expiresAtMs).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'शेष दिन' : 'Remaining Days'}
                    </div>
                    <div className="font-display font-extrabold text-lg text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {effSubStatus === 'active' ? `${remainingDays}d` : '0d'}
                    </div>
                  </div>

                  <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'अनुमत / प्रयुक्त स्लॉट' : 'Used / Allowed Slots'}
                    </div>
                    <div className="font-display font-extrabold text-lg text-[#092558] dark:text-white mt-0.5">
                      {usedSlotCount} / {allowedSlots}
                    </div>
                  </div>

                  <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'उपलब्ध स्लॉट' : 'Available Slots'}
                    </div>
                    <div className="font-display font-extrabold text-lg text-[#FF8500] mt-0.5">
                      {availableSlotCount}
                    </div>
                  </div>
                </div>

                <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs font-display font-extrabold text-[#092558] dark:text-white flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {lang === 'hi' ? 'आपके प्लान में शामिल सुविधाएँ (View Only)' : 'Features Included in Your Plan (View Only)'}
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {lang === 'hi' ? 'सुपर एडमिन द्वारा प्रबंधित' : 'Managed by Super Admin'}
                    </span>
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        {lang === 'hi'
                          ? `${myRestaurantSubscription.allowedSlots} प्रायोजित उत्पाद स्लॉट शामिल`
                          : `Up to ${myRestaurantSubscription.allowedSlots} Sponsored Product Slot(s)`}
                      </span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        {lang === 'hi'
                          ? `${myRestaurantSubscription.durationDays} दिन की सक्रिय अवधि`
                          : `${myRestaurantSubscription.durationDays}-day plan validity window`}
                      </span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        {lang === 'hi'
                          ? 'Featured Products व Top of Food में प्रायोजित स्थान'
                          : 'Featured Products & Top of Food List placements'}
                      </span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        {matchedPlanDetails
                          ? lang === 'hi'
                            ? matchedPlanDetails.descriptionHi || matchedPlanDetails.description || 'रीयल-टाइम व्यू, क्लिक और ऑर्डर रिपोर्ट'
                            : matchedPlanDetails.description || 'Real-time impression, click & order tracking'
                          : lang === 'hi'
                          ? 'रीयल-टाइम व्यू, क्लिक और ऑर्डर रिपोर्ट'
                          : 'Real-time impression, click & order tracking'}
                      </span>
                    </li>
                  </ul>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {lang === 'hi'
                      ? 'प्लान बदलने, अपग्रेड करने या प्रायोजित उत्पाद चुनने के लिए नागरी मार्ट सुपर एडमिन से संपर्क करें।'
                      : 'Subscription plans, renewals, and sponsored product selections are managed exclusively by Nagri Mart Super Admin.'}
                  </p>
                </div>
              </>
            ) : (
              <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-4 text-xs text-[#092558] dark:text-white space-y-1.5">
                <div className="font-bold">
                  {lang === 'hi'
                    ? 'अभी तक कोई प्रायोजन प्लान सक्रिय नहीं है'
                    : 'No Advertising Plan Active Yet'}
                </div>
                <p className="text-slate-600 dark:text-[#94A3B8]">
                  {lang === 'hi'
                    ? 'ग्राहक वेबसाइट पर अपनी डिश प्रमोट करने के लिए कृपया WhatsApp या फ़ोन पर नागरी मार्ट टीम से संपर्क करें।'
                    : 'To promote your dishes on the NagriMart customer storefront, please contact the NagriMart team via WhatsApp or phone. Once confirmed, Super Admin will activate your plan.'}
                </p>
              </div>
            )}
          </div>

          {/* Available NagriMart Plans Preview (Read-only Reference) */}
          {activePricingPlans.length > 0 && (
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-3">
              <div>
                <h4 className="font-display font-extrabold text-sm text-[#092558] dark:text-white">
                  {lang === 'hi'
                    ? 'नागरी मार्ट उपलब्ध विज्ञापन प्लान (संदर्भ के लिए)'
                    : 'Available NagriMart Subscription Plans'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                  {lang === 'hi'
                    ? 'प्लान सक्रिय करने या अपग्रेड करने के लिए WhatsApp/फ़ोन द्वारा संपर्क करें (वेबसाइट से सीधे भुगतान नहीं है)।'
                    : 'Contact NagriMart Super Admin via WhatsApp or phone to activate, renew, or upgrade any plan.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {activePricingPlans.map((plan) => (
                  <div
                    key={plan.planId}
                    className="rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-extrabold text-sm text-[#092558] dark:text-white">
                        {lang === 'hi' ? plan.labelHi || plan.label : plan.label}
                      </span>
                      <span className="font-display font-extrabold text-lg text-[#FF8500] tabular-nums">
                        ₹{plan.price}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#092558] dark:text-slate-200 tabular-nums">
                      {plan.durationDays} {lang === 'hi' ? 'दिन' : 'Days'} · {plan.productSlots}{' '}
                      {lang === 'hi'
                        ? 'प्रायोजित स्लॉट'
                        : plan.productSlots === 1
                        ? 'Sponsored Slot'
                        : 'Sponsored Slots'}
                    </div>
                    {(plan.description || plan.descriptionHi) && (
                      <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                        {lang === 'hi'
                          ? plan.descriptionHi || plan.description
                          : plan.description || plan.descriptionHi}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Read-only Subscription & Payment History */}
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-3">
            <h4 className="font-display font-extrabold text-sm text-[#092558] dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#FF8500]" />
              <span>
                {lang === 'hi' ? 'मेरा सदस्यता और भुगतान इतिहास' : 'My Subscription & Payment History'}
              </span>
            </h4>
            {subscriptionHistory.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] py-3">
                {lang === 'hi'
                  ? 'अभी तक कोई सदस्यता इतिहास दर्ज नहीं है।'
                  : 'No subscription history records yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {subscriptionHistory.map((h) => (
                  <div
                    key={h.historyId}
                    className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-extrabold uppercase text-[#092558] dark:text-slate-200">
                          {h.action.replace('_', ' ')}
                        </span>
                        <strong className="text-[#092558] dark:text-white">{h.planName}</strong>
                        <span className="text-slate-600 dark:text-[#94A3B8] tabular-nums">
                          ({h.allowedSlots} slots · {h.durationDays}d)
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] tabular-nums">
                        <Calendar className="w-3 h-3 inline mr-1" />
                        {new Date(h.startAtMs).toLocaleDateString()} →{' '}
                        {new Date(h.expiresAtMs).toLocaleDateString()}
                        {h.transactionId ? ` · Ref #${h.transactionId}` : ''}
                      </div>
                    </div>
                    <div className="font-display font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      ₹{h.paymentAmount} ({h.paymentMethod})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. FOOD MANAGEMENT (STRICTLY LOCKED TO OWN RESTAURANT — VIEW, STOCK, PRICE, NAME & DESCRIPTION ONLY) */}
      {tab === 'foods' && (
        <AdminFoodManager
          lang={lang}
          isSuperAdmin={false}
          lockedRestaurantId={myRestaurant.id}
          canManageFoods={true}
        />
      )}

      {/* 4. RESTAURANT PROFILE EDITOR */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-6 space-y-4 max-w-3xl"
        >
          <div>
            <h4 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
              {lang === 'hi' ? 'रेस्टोरेंट प्रोफ़ाइल सेटिंग्स' : 'Restaurant Profile'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
              {lang === 'hi'
                ? 'अपने रेस्टोरेंट का नाम, विवरण, संपर्क जानकारी, लोगो और कवर फ़ोटो अपडेट करें।'
                : 'Update your restaurant display name, description, phone, address, logo, and cover image.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'रेस्टोरेंट नाम (English) *' : 'Restaurant Name (English) *'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
              </label>
              <input
                type="text"
                maxLength={100}
                value={profileNameHi}
                onChange={(e) => setProfileNameHi(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'फ़ोन नंबर' : 'Contact Phone'}
              </label>
              <input
                type="text"
                maxLength={25}
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'पता / लोकेशन' : 'Address'}
              </label>
              <input
                type="text"
                maxLength={200}
                value={profileAddress}
                onChange={(e) => setProfileAddress(e.target.value)}
                placeholder="Nagri Market..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'विवरण (Description)' : 'Description'}
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={profileDescription}
              onChange={(e) => setProfileDescription(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'आपके रेस्टोरेंट की विशेषता, व्यंजन आदि...'
                  : 'Cuisines, specialties, or timing notes...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'रेस्टोरेंट लोगो / फ़ोटो' : 'Restaurant Logo / Display Photo'}
              folder="restaurants"
              entityKey={`${myRestaurant.id}_logo`}
              value={profileLogoUrl}
              onChange={(url) => {
                setProfileLogoUrl(url);
                setProfileLogoChanged(true);
              }}
            />
            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'कवर बैनर इमेज' : 'Cover Banner Photo'}
              folder="restaurants"
              entityKey={`${myRestaurant.id}_cover`}
              value={profileCoverUrl}
              onChange={(url) => {
                setProfileCoverUrl(url);
                setProfileCoverChanged(true);
              }}
            />
          </div>

          {profileFeedback && (
            <p
              className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                profileFeedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
              }`}
            >
              {profileFeedback.text}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingProfile
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'प्रोफ़ाइल सेव करें'
                  : 'Save Profile'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* 5. RESTAURANT ORDERS (ONLY IF ENABLED BY SUPER ADMIN) */}
      {tab === 'orders' && ownerCanViewOrders && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="relative sm:col-span-7">
              <Search className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'ग्राहक, फ़ोन या डिश खोजें...'
                    : 'Search customer, phone, or dish...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
              />
            </div>
            <div className="sm:col-span-5">
              <select
                value={orderStatusFilter}
                onChange={(e) =>
                  setOrderStatusFilter(e.target.value as 'all' | OrderLifecycleStatus)
                }
                className="w-full px-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
              >
                <option value="all">
                  {lang === 'hi' ? 'सभी ऑर्डर' : 'All Orders'} ({orders.length})
                </option>
                <option value="sent_to_whatsapp">Sent to WhatsApp</option>
                <option value="confirmed">Confirmed</option>
                <option value="preparing">Preparing</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {orderErr && (
            <p className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2">
              {orderErr}
            </p>
          )}

          {ordersLoading ? (
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'ऑर्डर लोड हो रहे हैं...' : 'Loading restaurant orders...'}
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi'
                ? 'आपके रेस्टोरेंट के लिए कोई ऑर्डर नहीं मिला।'
                : 'No orders found for your restaurant yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((o) => {
                const isSingleRestOrder = o.restaurantIds.length <= 1;
                return (
                  <div
                    key={o.id}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                          {o.customerName}{' '}
                          <span className="font-normal text-xs text-slate-600 dark:text-[#94A3B8]">{o.phone}</span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-[#94A3B8]">
                          {o.address}
                          {o.createdAtText ? ` · ${o.createdAtText}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-display font-extrabold text-sm text-[#FF8500] tabular-nums">
                          ₹{o.total}
                        </span>
                        <select
                          disabled={!isSingleRestOrder || orderBusyId === o.id}
                          value={o.status}
                          onChange={(e) =>
                            void handleOrderStatusChange(
                              o.id,
                              e.target.value as OrderLifecycleStatus
                            )
                          }
                          className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none disabled:opacity-60"
                        >
                          <option value="sent_to_whatsapp">Sent to WhatsApp</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="preparing">Preparing</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    <div className="text-xs text-slate-700 dark:text-slate-300 bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-xl p-2.5">
                      {o.itemsSummary}
                    </div>

                    {!isSingleRestOrder && (
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8]">
                        {lang === 'hi'
                          ? 'मल्टी-स्टोर ऑर्डर — स्टेटस केवल सुपर एडमिन द्वारा बदला जा सकता है।'
                          : 'Multi-store order — overall status controlled by Super Admin.'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 6. MY SPONSORED PRODUCTS (STRICTLY VIEW-ONLY FOR RESTAURANT OWNERS) */}
      {tab === 'sponsorships' && (
        <div className="space-y-5">
          {/* Mandatory Super Admin Notice */}
          <div className="bg-[#F7E8CC] dark:bg-[#1A1916] border-2 border-[#EADFCB] dark:border-[#63502A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-[#D97706] dark:text-[#D4A44A] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-display font-extrabold text-sm text-[#092558] dark:text-white">
                  {lang === 'hi' ? 'मेरे प्रायोजित उत्पाद (केवल देखने के लिए)' : 'My Sponsored Products (View Only)'}
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'hi'
                    ? 'आपके प्रायोजित उत्पाद नागरी मार्ट सुपर एडमिन द्वारा प्रबंधित किए जाते हैं। किसी भी बदलाव के लिए कृपया सुपर एडमिन से संपर्क करें।'
                    : 'Your sponsored products are managed by Nagri Mart Super Admin. Please contact the Super Admin for any changes.'}
                </p>
              </div>
            </div>

            {waContactHref && (
              <a
                href={waContactHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{lang === 'hi' ? 'सुपर एडमिन से संपर्क करें' : 'Contact Super Admin'}</span>
              </a>
            )}
          </div>

          {/* Partner Analytics Summary (Read-Only) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5">
              <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#FF8500]" />
                <span>{lang === 'hi' ? 'सक्रिय / लंबित' : 'Active / Pending'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums mt-1">
                {partnerMetrics.active} / {partnerMetrics.pending}
              </div>
            </div>
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5">
              <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8] flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-[#1685E8]" />
                <span>{lang === 'hi' ? 'कुल व्यू (Impressions)' : 'Total Impressions'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums mt-1">
                {partnerMetrics.impressions}
              </div>
            </div>
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5">
              <div className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8] flex items-center gap-1">
                <MousePointerClick className="w-3.5 h-3.5 text-[#092558] dark:text-sky-400" />
                <span>{lang === 'hi' ? 'कुल क्लिक' : 'Total Clicks'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums mt-1">
                {partnerMetrics.clicks}
              </div>
            </div>
            <div className="bg-white dark:bg-[#131C2E] border border-emerald-200 dark:border-emerald-800/60 rounded-[20px] p-3.5">
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'प्रायोजित ऑर्डर' : 'Sponsored Orders'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                {partnerMetrics.orders} (₹{partnerMetrics.revenue})
              </div>
            </div>
          </div>

          {/* Read-only Sponsored Products List */}
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EAE4D8] dark:border-[#22304A]">
              <div>
                <h4 className="font-display font-extrabold text-base text-[#092558] dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FF8500]" />
                  <span>
                    {lang === 'hi' ? 'प्रायोजित उत्पाद सूची' : 'Sponsored Products List'}
                  </span>
                </h4>
                {myRestaurantSubscription && (
                  <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5 tabular-nums">
                    {myRestaurantSubscription.planName} · {subStatusChip(effSubStatus)}{' '}
                    {effSubStatus === 'active'
                      ? `· ${usedSlotCount} / ${allowedSlots} ${
                          lang === 'hi' ? 'स्लॉट' : 'slots'
                        } · ${remainingDays} ${lang === 'hi' ? 'दिन शेष' : 'day(s) remaining'}`
                      : ''}
                  </p>
                )}
              </div>
              <span className="px-3 py-1 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[11px] font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1.5 self-start">
                <Clock className="w-3.5 h-3.5 text-[#FF8500]" />
                <span>{lang === 'hi' ? 'केवल देखने के लिए' : 'Read-Only View'}</span>
              </span>
            </div>

            {myRestaurantAds.length === 0 ? (
              <div className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-6 text-center text-xs text-slate-600 dark:text-[#94A3B8]">
                {lang === 'hi'
                  ? 'आपके रेस्टोरेंट के लिए अभी कोई प्रायोजित उत्पाद असाइन नहीं है।'
                  : 'No sponsored products are currently assigned to your restaurant.'}
              </div>
            ) : (
              <div className="space-y-3">
                {myRestaurantAds.map((ad) => {
                  const effStatus = getEffectiveAdStatus(ad, nowMs);
                  const billing = adBillingMap[ad.adId];
                  const metrics = adMetricsMap[ad.adId];
                  const thumb = ad.bannerImageUrl || ad.itemImageUrl;
                  const placements = (
                    [
                      'featured_products',
                      'top_food',
                      'featured_restaurant',
                      'homepage_banner',
                    ] as AdPlacement[]
                  ).filter((p) => adHasPlacement(ad, p));

                  const placementLabelText = (p: AdPlacement) => {
                    switch (p) {
                      case 'featured_products':
                        return lang === 'hi' ? 'फीचर्ड उत्पाद' : 'Featured Products';
                      case 'top_food':
                        return lang === 'hi' ? 'मेनू में टॉप' : 'Top of Food List';
                      case 'featured_restaurant':
                        return lang === 'hi' ? 'फीचर्ड रेस्टोरेंट' : 'Featured Restaurant';
                      case 'homepage_banner':
                        return lang === 'hi' ? 'होमपेज बैनर' : 'Homepage Banner';
                    }
                  };

                  return (
                    <div
                      key={ad.adId}
                      className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-14 h-14 rounded-xl bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shrink-0 flex items-center justify-center">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={ad.itemName || myRestaurant.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Sparkles className="w-5 h-5 text-[#FF8500]" />
                          )}
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {adStatusChip(effStatus)}
                            {typeof ad.slotIndex === 'number' && (
                              <span className="px-2 py-0.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white text-[11px] font-extrabold tabular-nums">
                                {lang === 'hi' ? `स्लॉट #${ad.slotIndex}` : `Slot #${ad.slotIndex}`}
                              </span>
                            )}
                            {billing && (
                              <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[11px] font-bold text-[#092558] dark:text-slate-200 tabular-nums">
                                ₹{billing.price} · {billing.paymentStatus.toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="font-display font-bold text-sm text-[#092558] dark:text-white truncate">
                            {lang === 'hi'
                              ? ad.itemNameHi || ad.itemName || ad.bannerHeadline || myRestaurant.name
                              : ad.itemName || ad.bannerHeadline || myRestaurant.name}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {placements.map((p) => (
                              <span
                                key={p}
                                className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-[#092558] dark:text-blue-300 text-[10px] font-bold"
                              >
                                {placementLabelText(p)}
                              </span>
                            ))}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                            {ad.startAtMs > 0 && (
                              <span>
                                <Calendar className="w-3 h-3 inline mr-1" />
                                {lang === 'hi' ? 'शुरू:' : 'Start:'}{' '}
                                {new Date(ad.startAtMs).toLocaleDateString()}
                              </span>
                            )}
                            {ad.expiresAtMs > 0 && (
                              <span>
                                {lang === 'hi' ? 'समाप्ति:' : 'Expires:'}{' '}
                                {new Date(ad.expiresAtMs).toLocaleDateString()}
                              </span>
                            )}
                            <span>· {ad.durationDays}d</span>
                          </div>
                          {ad.rejectionReason && effStatus === 'rejected' && (
                            <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/60 rounded-lg px-2.5 py-1">
                              {ad.rejectionReason}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-full px-3.5 py-2 text-[11px] text-[#092558] dark:text-slate-200 tabular-nums shrink-0 self-start sm:self-center">
                        <span>
                          <b>{metrics?.impressions ?? 0}</b> {lang === 'hi' ? 'व्यू' : 'views'}
                        </span>
                        <span>
                          <b>{metrics?.clicks ?? 0}</b> {lang === 'hi' ? 'क्लिक' : 'clicks'}
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          <b>{metrics?.ordersCount ?? 0}</b> {lang === 'hi' ? 'ऑर्डर' : 'orders'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. STORE OFFERS ASSIGNED BY SUPER ADMIN (STRICTLY READ-ONLY) */}
      {tab === 'offers' && (
        <div className="space-y-3">
          <div className="bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] rounded-2xl p-3 text-xs text-[#092558] dark:text-amber-300">
            {lang === 'hi'
              ? 'यह ऑफ़र नागरी मार्ट सुपर एडमिन द्वारा प्रबंधित हैं (केवल देखने के लिए)।'
              : 'These promotional offers are managed centrally by NagriMart Super Admin (read-only view).'}
          </div>
          {applicableStoreOffers.length === 0 ? (
            <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-6 text-center text-xs text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi'
                ? 'आपके रेस्टोरेंट पर अभी कोई स्टोर ऑफ़र लागू नहीं है।'
                : 'No Super Admin offers currently target your restaurant.'}
            </div>
          ) : (
            applicableStoreOffers.map((offer) => {
              const eff = getEffectiveOfferStatus(offer, nowMs);
              return (
                <div
                  key={offer.offerId}
                  className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 space-y-1.5"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        eff === 'active'
                          ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-[#182235] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {eff.toUpperCase()}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white text-[11px] font-bold">
                      {offer.discountType === 'percentage'
                        ? `${offer.discountValue}% OFF`
                        : `₹${offer.discountValue} OFF`}
                    </span>
                    {offer.couponCode && (
                      <span className="px-2.5 py-0.5 rounded-full border border-dashed border-[#FF8500] text-[#FF8500] text-[11px] font-extrabold">
                        {offer.couponCode}
                      </span>
                    )}
                  </div>
                  <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                    {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                  </div>
                  {(offer.description || offer.descriptionHi) && (
                    <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                      {lang === 'hi'
                        ? offer.descriptionHi || offer.description
                        : offer.description || offer.descriptionHi}
                    </p>
                  )}
                  <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] tabular-nums">
                    {lang === 'hi' ? 'न्यूनतम ऑर्डर:' : 'Min order:'} ₹{offer.minOrderAmount} ·{' '}
                    {lang === 'hi' ? 'समाप्ति:' : 'Expires:'}{' '}
                    {new Date(offer.expiresAtMs).toLocaleDateString()} ·{' '}
                    {lang === 'hi' ? 'उपयोग:' : 'Used:'} {offer.usedCount}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 8. WATER BOTTLE ADD-ONS (SCOPED AVAILABILITY & STOCK ONLY) */}
      {tab === 'addons' && (
        <AdminFoodAddonsManager
          lang={lang}
          isSuperAdmin={false}
          lockedRestaurantId={myRestaurant.id}
        />
      )}
    </div>
  );
}
