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
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  Eye,
  FolderTree,
  Gift,
  History,
  LayoutDashboard,
  Lock,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  PauseCircle,
  PlayCircle,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Utensils,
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
import { AdminFoodManager } from './AdminFoodManager';
import { CategoriesPanel } from './AdminCatalogAndSettings';
import { ImageUploadField } from './ImageUploadField';

interface RestaurantPartnerPortalProps {
  lang: LangCode;
}

type OwnerTab =
  | 'dashboard'
  | 'subscription'
  | 'sponsorships'
  | 'foods'
  | 'categories'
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

function formatSlotError(err: unknown, lang: LangCode): string {
  const fallback =
    lang === 'hi'
      ? 'प्रायोजित स्लॉट सेव करने में त्रुटि हुई।'
      : 'Could not update sponsored product slot.';
  if (!(err instanceof Error) || !err.message) return fallback;
  const raw = err.message.trim();
  let extracted = raw;
  if (raw.startsWith('{') && raw.includes('"error"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        extracted = parsed.error.trim();
      }
    } catch {
      extracted = raw;
    }
  }
  if (/missing or insufficient permissions|permission-denied/i.test(extracted)) {
    return lang === 'hi'
      ? 'इस स्लॉट के लिए अनुमति नहीं है। कृपया अपनी सक्रिय सदस्यता और लॉगिन जांचें।'
      : 'You do not have permission for this sponsored slot. Please verify your active subscription and try again.';
  }
  return extracted;
}

export function RestaurantPartnerPortal({ lang }: RestaurantPartnerPortalProps) {
  const {
    user,
    adminRestaurantId,
    ownerCanViewOrders,
    ownerCanToggleOpen,
  } = useAuth();
  const {
    allRestaurants,
    allCategories,
    storeSettings,
    upsertRestaurant,
    toggleRestaurantOpen,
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
    saveRestaurantSponsoredSlot,
    toggleRestaurantSponsoredSlotActive,
    cancelPendingRestaurantAd,
  } = useMarketing();

  const [tab, setTab] = useState<OwnerTab>('dashboard');

  // Sponsored slot management state
  const [slotDrafts, setSlotDrafts] = useState<
    Record<number, { itemId: string; showFP: boolean; showTF: boolean }>
  >({});
  const [slotBusyIndex, setSlotBusyIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
  const [profileIsOpen, setProfileIsOpen] = useState(true);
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
    setProfileIsOpen(myRestaurant.isOpen);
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

  const myCategoriesCount = useMemo(() => {
    if (!adminRestaurantId) return 0;
    return allCategories.filter(
      (c) => c.scope === 'restaurant' && c.restaurantId === adminRestaurantId && !c.deleted
    ).length;
  }, [allCategories, adminRestaurantId]);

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

  const slotAdMap = useMemo(() => {
    const map: Record<number, (typeof myRestaurantAds)[number]> = {};
    myRestaurantAds.forEach((ad) => {
      if (ad.source === 'subscription_slot' && typeof ad.slotIndex === 'number') {
        map[ad.slotIndex] = ad;
      }
    });
    return map;
  }, [myRestaurantAds]);

  // Sync default slot draft selections whenever saved slots or allowedSlots update
  useEffect(() => {
    setSlotDrafts((prev) => {
      const next: Record<number, { itemId: string; showFP: boolean; showTF: boolean }> = {};
      let changed = false;
      for (let i = 1; i <= allowedSlots; i += 1) {
        const existing = slotAdMap[i];
        const prevDraft = prev[i];
        if (!prevDraft) {
          next[i] = {
            itemId: existing?.itemId ? String(existing.itemId) : '',
            showFP: existing ? adHasPlacement(existing, 'featured_products') : true,
            showTF: existing ? adHasPlacement(existing, 'top_food') : true,
          };
          changed = true;
        } else if (!prevDraft.itemId && existing?.itemId) {
          next[i] = {
            itemId: String(existing.itemId),
            showFP: adHasPlacement(existing, 'featured_products'),
            showTF: adHasPlacement(existing, 'top_food'),
          };
          changed = true;
        } else {
          next[i] = prevDraft;
        }
      }
      if (Object.keys(prev).length !== Object.keys(next).length) {
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [allowedSlots, slotAdMap]);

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
      <div className="bg-white border border-amber-300 rounded-2xl p-6 text-center space-y-2">
        <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" />
        <h3 className="font-display font-bold text-base text-[#092C68]">
          {lang === 'hi'
            ? 'आपका अकाउंट किसी सक्रिय रेस्टोरेंट से जुड़ा नहीं है'
            : 'Restaurant Account Not Linked'}
        </h3>
        <p className="text-xs text-[#666666] max-w-md mx-auto">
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
        isOpen: ownerCanToggleOpen ? profileIsOpen : myRestaurant.isOpen,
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

  const handleSaveSlot = async (slotIndex: number) => {
    setFeedback(null);
    if (effSubStatus !== 'active') {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'आपकी सदस्यता सक्रिय नहीं है। कृपया नागरी मार्ट से संपर्क करें।'
            : 'Your subscription is inactive or expired. Please contact NagriMart to renew.',
      });
      return;
    }

    if (slotIndex < 1 || slotIndex > allowedSlots) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? `आपका प्लान केवल ${allowedSlots} प्रायोजित स्लॉट की अनुमति देता है।`
            : `All ${allowedSlots} sponsored slot(s) are already allocated under your current plan.`,
      });
      return;
    }

    const existingSlotAd = slotAdMap[slotIndex];
    const draft = slotDrafts[slotIndex] || {
      itemId: existingSlotAd?.itemId ? String(existingSlotAd.itemId) : '',
      showFP: existingSlotAd ? adHasPlacement(existingSlotAd, 'featured_products') : true,
      showTF: existingSlotAd ? adHasPlacement(existingSlotAd, 'top_food') : true,
    };

    const chosenFood = myRestaurant.allMenu.find((m) => String(m.id) === draft.itemId);
    if (!chosenFood) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? `कृपया स्लॉट #${slotIndex} के लिए अपने मेनू से एक डिश चुनें।`
            : `Please select a dish from your menu for Slot #${slotIndex}.`,
      });
      return;
    }

    if (!draft.showFP && !draft.showTF) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कम से कम एक प्लेसमेंट (Featured Products या Top of Food) चुनें।'
            : 'Please keep at least one placement selected (Featured Products or Top of Food).',
      });
      return;
    }

    setSlotBusyIndex(slotIndex);
    try {
      await saveRestaurantSponsoredSlot({
        restaurantId: myRestaurant.id,
        slotIndex,
        foodDocId: chosenFood.foodDocId || `${myRestaurant.id}_${chosenFood.id}`,
        itemId: String(chosenFood.id),
        itemName: chosenFood.n,
        itemNameHi: chosenFood.nh,
        itemPrice: chosenFood.f ?? undefined,
        itemHalfPrice: chosenFood.h ?? undefined,
        itemDiscountPrice: chosenFood.discountPrice,
        itemImageUrl:
          chosenFood.imageUrl || myRestaurant.photos[String(chosenFood.id)] || undefined,
        showInFeaturedProducts: draft.showFP,
        showInTopFood: draft.showTF,
      });
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `स्लॉट #${slotIndex} पर "${chosenFood.nh || chosenFood.n}" सक्रिय किया गया ✓`
            : `Slot #${slotIndex} saved & live with "${chosenFood.n}" ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatSlotError(err, lang),
      });
    } finally {
      setSlotBusyIndex(null);
    }
  };

  const handleToggleSlotActive = async (slotIndex: number, nextActive: boolean) => {
    setFeedback(null);
    setSlotBusyIndex(slotIndex);
    try {
      await toggleRestaurantSponsoredSlotActive(myRestaurant.id, slotIndex, nextActive);
      setFeedback({
        type: 'ok',
        text: nextActive
          ? lang === 'hi'
            ? `स्लॉट #${slotIndex} फिर से चालू किया गया ✓`
            : `Slot #${slotIndex} resumed ✓`
          : lang === 'hi'
          ? `स्लॉट #${slotIndex} रोका गया ✓`
          : `Slot #${slotIndex} paused ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatSlotError(err, lang),
      });
    } finally {
      setSlotBusyIndex(null);
    }
  };

  const subStatusChip = (st: EffectiveSubscriptionStatus) => {
    const map: Record<EffectiveSubscriptionStatus, { cls: string; en: string; hi: string }> = {
      active: { cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', en: 'Active', hi: 'सक्रिय' },
      expired: { cls: 'bg-red-100 text-red-800 border-red-200', en: 'Expired', hi: 'समाप्त' },
      deactivated: { cls: 'bg-orange-100 text-orange-800 border-orange-200', en: 'Deactivated', hi: 'निष्क्रिय' },
      cancelled: { cls: 'bg-slate-200 text-slate-800 border-slate-300', en: 'Cancelled', hi: 'रद्द' },
      none: { cls: 'bg-amber-50 text-amber-900 border-amber-200', en: 'No Active Plan', hi: 'कोई प्लान नहीं' },
    };
    const item = map[st];
    return (
      <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold ${item.cls}`}>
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
      pending: { cls: 'bg-amber-100 text-amber-900 border-amber-300', en: 'Pending Approval', hi: 'समीक्षा में' },
      active: { cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', en: 'Active', hi: 'सक्रिय' },
      scheduled: { cls: 'bg-blue-100 text-blue-800 border-blue-200', en: 'Approved / Scheduled', hi: 'स्वीकृत' },
      expired: { cls: 'bg-slate-100 text-slate-700 border-slate-300', en: 'Expired', hi: 'समाप्त' },
      rejected: { cls: 'bg-red-100 text-red-800 border-red-200', en: 'Rejected', hi: 'अस्वीकृत' },
      inactive: { cls: 'bg-orange-100 text-orange-800 border-orange-200', en: 'Paused', hi: 'रुका हुआ' },
    };
    const s = map[status];
    return (
      <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${s.cls}`}>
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
      id: 'subscription',
      label: lang === 'hi' ? 'मेरी सदस्यता' : 'My Subscription',
      icon: <Crown className="w-4 h-4 shrink-0" />,
      badge: effSubStatus === 'active' ? `${remainingDays}d` : undefined,
    },
    {
      id: 'sponsorships',
      label: lang === 'hi' ? 'प्रायोजित उत्पाद स्लॉट' : 'Sponsored Products',
      icon: <Megaphone className="w-4 h-4 shrink-0" />,
      badge: effSubStatus === 'active' ? `${usedSlotCount}/${allowedSlots}` : myRestaurantAds.length || undefined,
    },
    {
      id: 'foods',
      label: lang === 'hi' ? 'मेनू व डिश' : 'Food Management',
      icon: <Utensils className="w-4 h-4 shrink-0" />,
      badge: dishStats.total,
    },
    {
      id: 'categories',
      label: lang === 'hi' ? 'कैटेगरी' : 'Food Categories',
      icon: <FolderTree className="w-4 h-4 shrink-0" />,
      badge: myCategoriesCount,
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
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF7E9] border border-[#FFD9AE] text-[#FF8500] flex items-center justify-center shrink-0 overflow-hidden">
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
              <h3 className="font-display font-extrabold text-base sm:text-xl text-[#092C68] truncate">
                {lang === 'hi'
                  ? `${displayRestName} एडमिन में आपका स्वागत है`
                  : `Welcome to ${displayRestName} Admin`}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-[#FFD9AE] text-[#FF8500] text-[10px] font-extrabold uppercase">
                {lang === 'hi' ? 'रेस्टोरेंट ओनर' : 'Restaurant Owner Admin'}
              </span>
            </div>
            <p className="text-xs text-[#666666] mt-0.5 truncate">
              {user?.email || ''} ·{' '}
              {lang === 'hi'
                ? 'सिर्फ़ आपके रेस्टोरेंट के मेनू, कैटेगरी और प्रोफ़ाइल तक सीमित'
                : 'Scoped strictly to your restaurant menu, categories & profile'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {ownerCanToggleOpen ? (
            <button
              type="button"
              onClick={() => void toggleRestaurantOpen(myRestaurant.id, !myRestaurant.isOpen)}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                myRestaurant.isOpen
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                  : 'bg-red-100 text-red-800 border border-red-300 hover:bg-red-200'
              }`}
            >
              {myRestaurant.isOpen
                ? lang === 'hi'
                  ? 'रेस्टोरेंट: खुला है (बंद करें)'
                  : 'Restaurant: OPEN (Tap to Close)'
                : lang === 'hi'
                ? 'रेस्टोरेंट: बंद है (खोलें)'
                : 'Restaurant: CLOSED (Tap to Open)'}
            </button>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
                myRestaurant.isOpen
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}
              title={
                lang === 'hi'
                  ? 'खोलने/बंद करने का अधिकार सुपर एडमिन द्वारा नियंत्रित है'
                  : 'Open/Closed toggle managed by Super Admin'
              }
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{myRestaurant.isOpen ? 'OPEN' : 'CLOSED'}</span>
            </span>
          )}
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
              className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#092C68] text-white shadow-sm'
                  : 'bg-white border border-[#EADFCB] text-[#092C68] hover:bg-[#FFEAD0]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#FFF7E9] text-[#092C68]'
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
              className="bg-white border border-[#EADFCB] hover:border-[#FF8500] rounded-2xl p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-[#666666]">
                {lang === 'hi' ? 'कुल डिश' : 'Total Menu Dishes'}
              </div>
              <div className="font-display font-extrabold text-2xl text-[#092C68] tabular-nums mt-1">
                {dishStats.total}
              </div>
              <div className="text-[11px] font-semibold text-[#FF8500] mt-1">
                {lang === 'hi' ? 'मेनू जोड़ें/बदलें →' : 'Manage dishes →'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('foods')}
              className="bg-white border border-emerald-200 hover:border-emerald-500 rounded-2xl p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-emerald-700">
                {lang === 'hi' ? 'उपलब्ध डिश' : 'Available Dishes'}
              </div>
              <div className="font-display font-extrabold text-2xl text-emerald-700 tabular-nums mt-1">
                {dishStats.available}
              </div>
              <div className="text-[11px] font-semibold text-emerald-700 mt-1">
                {lang === 'hi' ? 'लाइव मेनू पर' : 'Live to customers'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('foods')}
              className="bg-white border border-red-200 hover:border-red-500 rounded-2xl p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-red-700">
                {lang === 'hi' ? 'स्टॉक से बाहर' : 'Out of Stock'}
              </div>
              <div className="font-display font-extrabold text-2xl text-red-700 tabular-nums mt-1">
                {dishStats.outOfStock}
              </div>
              <div className="text-[11px] font-semibold text-red-700 mt-1">
                {lang === 'hi' ? 'स्टॉक बदलें →' : 'Update stock →'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('categories')}
              className="bg-white border border-[#EADFCB] hover:border-[#092C68] rounded-2xl p-4 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-[#666666]">
                {lang === 'hi' ? 'फूड कैटेगरी' : 'Food Categories'}
              </div>
              <div className="font-display font-extrabold text-2xl text-[#092C68] tabular-nums mt-1">
                {myCategoriesCount}
              </div>
              <div className="text-[11px] font-semibold text-[#1685E8] mt-1">
                {lang === 'hi' ? 'कैटेगरी प्रबंधित करें →' : 'Manage categories →'}
              </div>
            </button>
          </div>

          {/* Subscription Overview Card */}
          <div className="bg-white border-2 border-[#FFD9AE] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Crown className="w-4 h-4 text-[#FF8500]" />
                <span className="font-display font-extrabold text-sm sm:text-base text-[#092C68]">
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
                <p className="text-xs text-[#555555] tabular-nums">
                  {lang === 'hi' ? 'प्रायोजित उत्पाद स्लॉट:' : 'Sponsored Product Slots:'}{' '}
                  <strong className="text-[#092C68]">
                    {usedSlotCount} / {allowedSlots}
                  </strong>{' '}
                  · {remainingDays} {lang === 'hi' ? 'दिन शेष' : 'day(s) remaining'} (
                  {lang === 'hi' ? 'समाप्ति:' : 'Ends'}{' '}
                  {new Date(myRestaurantSubscription.expiresAtMs).toLocaleDateString()})
                </p>
              ) : (
                <p className="text-xs text-[#666666]">
                  {lang === 'hi'
                    ? 'प्रायोजित उत्पाद स्लॉट चालू करने या प्लान नवीनीकृत करने के लिए नागरी मार्ट सुपर एडमिन से संपर्क करें।'
                    : 'Contact NagriMart Super Admin via WhatsApp or phone to activate or renew a Sponsored Products plan.'}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTab('subscription')}
                className="px-3.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] hover:bg-[#FFEAD0] text-xs font-bold text-[#092C68] cursor-pointer"
              >
                {lang === 'hi' ? 'सदस्यता विवरण' : 'My Subscription'}
              </button>
              <button
                type="button"
                onClick={() => setTab('sponsorships')}
                className="px-3.5 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer"
              >
                {effSubStatus === 'active'
                  ? lang === 'hi'
                    ? 'स्लॉट प्रबंधित करें'
                    : 'Manage Sponsored Slots'
                  : lang === 'hi'
                  ? 'प्रायोजन देखें'
                  : 'Sponsored Products'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="font-display font-bold text-sm text-[#092C68]">
              {lang === 'hi' ? 'त्वरित प्रबंधन' : 'Quick Actions'}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setTab('foods')}
                className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092C68] cursor-pointer"
              >
                <Utensils className="w-4 h-4 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'डिश जोड़ें/बदलें' : 'Add / Edit Dishes'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('categories')}
                className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092C68] cursor-pointer"
              >
                <FolderTree className="w-4 h-4 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'मेनू कैटेगरी' : 'Food Categories'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('sponsorships')}
                className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092C68] cursor-pointer"
              >
                <Megaphone className="w-4 h-4 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'प्रायोजित उत्पाद' : 'Sponsored Slots'}</span>
              </button>
              {ownerCanViewOrders ? (
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092C68] cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4 text-[#FF8500] shrink-0" />
                  <span>{lang === 'hi' ? 'मेरे ऑर्डर देखें' : 'Restaurant Orders'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('subscription')}
                  className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092C68] cursor-pointer"
                >
                  <Crown className="w-4 h-4 text-[#FF8500] shrink-0" />
                  <span>{lang === 'hi' ? 'मेरी सदस्यता' : 'My Subscription'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1B. MY SUBSCRIPTION (STRICTLY READ-ONLY FOR RESTAURANT OWNERS) */}
      {tab === 'subscription' && (
        <div className="space-y-5">
          <div className="bg-white border-2 border-[#FFD9AE] rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EADFCB]">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Crown className="w-5 h-5 text-[#FF8500]" />
                  <h4 className="font-display font-extrabold text-base sm:text-lg text-[#092C68]">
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
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {lang === 'hi' ? 'फ्री ट्रायल प्रयुक्त' : 'Free Trial Used'}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold inline-flex items-center gap-1">
                      <Gift className="w-3 h-3" />
                      {lang === 'hi' ? 'एक-बार फ्री ट्रायल पात्र' : 'Free Trial Eligible'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#666666] mt-1">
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
                  className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 shrink-0"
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
                  <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
                    <div className="text-[11px] font-bold text-[#666666]">
                      {lang === 'hi' ? 'वर्तमान प्लान' : 'Plan'}
                    </div>
                    <div className="font-display font-extrabold text-sm text-[#092C68] mt-0.5">
                      {myRestaurantSubscription.planName}
                    </div>
                  </div>

                  <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
                    <div className="text-[11px] font-bold text-[#666666]">
                      {lang === 'hi' ? 'प्रारंभ तिथि' : 'Start Date'}
                    </div>
                    <div className="font-display font-extrabold text-sm text-[#092C68] mt-0.5">
                      {new Date(myRestaurantSubscription.startAtMs).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
                    <div className="text-[11px] font-bold text-[#666666]">
                      {lang === 'hi' ? 'समाप्ति तिथि' : 'Expiry Date'}
                    </div>
                    <div className="font-display font-extrabold text-sm text-[#092C68] mt-0.5">
                      {new Date(myRestaurantSubscription.expiresAtMs).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
                    <div className="text-[11px] font-bold text-[#666666]">
                      {lang === 'hi' ? 'शेष दिन' : 'Remaining Days'}
                    </div>
                    <div className="font-display font-extrabold text-lg text-emerald-700 mt-0.5">
                      {effSubStatus === 'active' ? `${remainingDays}d` : '0d'}
                    </div>
                  </div>

                  <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
                    <div className="text-[11px] font-bold text-[#666666]">
                      {lang === 'hi' ? 'अनुमत / प्रयुक्त स्लॉट' : 'Used / Allowed Slots'}
                    </div>
                    <div className="font-display font-extrabold text-lg text-[#092C68] mt-0.5">
                      {usedSlotCount} / {allowedSlots}
                    </div>
                  </div>

                  <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3">
                    <div className="text-[11px] font-bold text-[#666666]">
                      {lang === 'hi' ? 'उपलब्ध स्लॉट' : 'Available Slots'}
                    </div>
                    <div className="font-display font-extrabold text-lg text-[#FF8500] mt-0.5">
                      {availableSlotCount}
                    </div>
                  </div>
                </div>

                {effSubStatus === 'active' && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                    <div className="text-xs font-semibold text-emerald-900">
                      {lang === 'hi'
                        ? `आपकी सदस्यता सक्रिय है। आप अधिकतम ${allowedSlots} प्रायोजित उत्पाद स्लॉट चुन या बदल सकते हैं।`
                        : `Your subscription is active. You can select or swap up to ${allowedSlots} sponsored dish(es) anytime without changing your expiry date.`}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('sponsorships')}
                      className="px-4 py-2 rounded-xl bg-[#092C68] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {lang === 'hi' ? 'प्रायोजित उत्पाद चुनें →' : 'Manage Sponsored Slots →'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-4 text-xs text-[#092C68] space-y-1.5">
                <div className="font-bold">
                  {lang === 'hi'
                    ? 'अभी तक कोई प्रायोजन प्लान सक्रिय नहीं है'
                    : 'No Advertising Plan Active Yet'}
                </div>
                <p className="text-[#555555]">
                  {lang === 'hi'
                    ? 'ग्राहक वेबसाइट पर अपनी डिश प्रमोट करने के लिए कृपया WhatsApp या फ़ोन पर नागरी मार्ट टीम से संपर्क करें।'
                    : 'To promote your dishes on the NagriMart customer storefront, please contact the NagriMart team via WhatsApp or phone. Once confirmed, Super Admin will activate your plan.'}
                </p>
              </div>
            )}
          </div>

          {/* Available NagriMart Plans Preview (Read-only Reference) */}
          {activePricingPlans.length > 0 && (
            <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3">
              <div>
                <h4 className="font-display font-extrabold text-sm text-[#092C68]">
                  {lang === 'hi'
                    ? 'नागरी मार्ट उपलब्ध विज्ञापन प्लान (संदर्भ के लिए)'
                    : 'Available NagriMart Subscription Plans'}
                </h4>
                <p className="text-xs text-[#666666] mt-0.5">
                  {lang === 'hi'
                    ? 'प्लान सक्रिय करने या अपग्रेड करने के लिए WhatsApp/फ़ोन द्वारा संपर्क करें (वेबसाइट से सीधे भुगतान नहीं है)।'
                    : 'Contact NagriMart Super Admin via WhatsApp or phone to activate, renew, or upgrade any plan.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {activePricingPlans.map((plan) => (
                  <div
                    key={plan.planId}
                    className="rounded-2xl border border-[#EADFCB] bg-[#FFF7E9] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-extrabold text-sm text-[#092C68]">
                        {lang === 'hi' ? plan.labelHi || plan.label : plan.label}
                      </span>
                      <span className="font-display font-extrabold text-lg text-[#FF8500] tabular-nums">
                        ₹{plan.price}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#092C68] tabular-nums">
                      {plan.durationDays} {lang === 'hi' ? 'दिन' : 'Days'} · {plan.productSlots}{' '}
                      {lang === 'hi'
                        ? 'प्रायोजित स्लॉट'
                        : plan.productSlots === 1
                        ? 'Sponsored Slot'
                        : 'Sponsored Slots'}
                    </div>
                    {(plan.description || plan.descriptionHi) && (
                      <p className="text-[11px] text-[#666666]">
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
          <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="font-display font-extrabold text-sm text-[#092C68] flex items-center gap-2">
              <History className="w-4 h-4 text-[#FF8500]" />
              <span>
                {lang === 'hi' ? 'मेरा सदस्यता और भुगतान इतिहास' : 'My Subscription & Payment History'}
              </span>
            </h4>
            {subscriptionHistory.length === 0 ? (
              <p className="text-xs text-[#666666] py-3">
                {lang === 'hi'
                  ? 'अभी तक कोई सदस्यता इतिहास दर्ज नहीं है।'
                  : 'No subscription history records yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {subscriptionHistory.map((h) => (
                  <div
                    key={h.historyId}
                    className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-white border border-[#EADFCB] text-[10px] font-extrabold uppercase text-[#092C68]">
                          {h.action.replace('_', ' ')}
                        </span>
                        <strong className="text-[#092C68]">{h.planName}</strong>
                        <span className="text-[#666666] tabular-nums">
                          ({h.allowedSlots} slots · {h.durationDays}d)
                        </span>
                      </div>
                      <div className="text-[11px] text-[#555555] tabular-nums">
                        <Calendar className="w-3 h-3 inline mr-1" />
                        {new Date(h.startAtMs).toLocaleDateString()} →{' '}
                        {new Date(h.expiresAtMs).toLocaleDateString()}
                        {h.transactionId ? ` · Ref #${h.transactionId}` : ''}
                      </div>
                    </div>
                    <div className="font-display font-extrabold text-emerald-700 tabular-nums shrink-0">
                      ₹{h.paymentAmount} ({h.paymentMethod})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. FOOD MANAGEMENT (STRICTLY LOCKED TO OWN RESTAURANT) */}
      {tab === 'foods' && (
        <AdminFoodManager
          lang={lang}
          isSuperAdmin={false}
          lockedRestaurantId={myRestaurant.id}
          canManageFoods={true}
        />
      )}

      {/* 3. FOOD CATEGORIES (STRICTLY LOCKED TO OWN RESTAURANT) */}
      {tab === 'categories' && (
        <CategoriesPanel
          lang={lang}
          isSuperAdmin={false}
          lockedRestaurantId={myRestaurant.id}
          canManageCategories={true}
        />
      )}

      {/* 4. RESTAURANT PROFILE EDITOR */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-6 space-y-4 max-w-3xl"
        >
          <div>
            <h4 className="font-display font-extrabold text-base text-[#092C68]">
              {lang === 'hi' ? 'रेस्टोरेंट प्रोफ़ाइल सेटिंग्स' : 'Restaurant Profile'}
            </h4>
            <p className="text-xs text-[#666666] mt-0.5">
              {lang === 'hi'
                ? 'अपने रेस्टोरेंट का नाम, विवरण, संपर्क जानकारी, लोगो और कवर फ़ोटो अपडेट करें।'
                : 'Update your restaurant display name, description, phone, address, logo, and cover image.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'रेस्टोरेंट नाम (English) *' : 'Restaurant Name (English) *'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
              </label>
              <input
                type="text"
                maxLength={100}
                value={profileNameHi}
                onChange={(e) => setProfileNameHi(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'फ़ोन नंबर' : 'Contact Phone'}
              </label>
              <input
                type="text"
                maxLength={25}
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'पता / लोकेशन' : 'Address'}
              </label>
              <input
                type="text"
                maxLength={200}
                value={profileAddress}
                onChange={(e) => setProfileAddress(e.target.value)}
                placeholder="Nagri Market..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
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

          {ownerCanToggleOpen && (
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
              <input
                type="checkbox"
                checked={profileIsOpen}
                onChange={(e) => setProfileIsOpen(e.target.checked)}
                className="w-4 h-4 accent-[#092C68]"
              />
              <span>
                {lang === 'hi'
                  ? 'रेस्टोरेंट अभी ऑर्डर के लिए खुला है (Open Now)'
                  : 'Restaurant is Open for Orders'}
              </span>
            </label>
          )}

          {profileFeedback && (
            <p
              className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                profileFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {profileFeedback.text}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
          <div className="bg-white border border-[#EADFCB] rounded-2xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="relative sm:col-span-7">
              <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'ग्राहक, फ़ोन या डिश खोजें...'
                    : 'Search customer, phone, or dish...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>
            <div className="sm:col-span-5">
              <select
                value={orderStatusFilter}
                onChange={(e) =>
                  setOrderStatusFilter(e.target.value as 'all' | OrderLifecycleStatus)
                }
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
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
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {orderErr}
            </p>
          )}

          {ordersLoading ? (
            <div className="bg-white border border-[#EADFCB] rounded-2xl p-8 text-center text-sm text-[#666666]">
              {lang === 'hi' ? 'ऑर्डर लोड हो रहे हैं...' : 'Loading restaurant orders...'}
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#EADFCB] rounded-2xl p-8 text-center text-sm text-[#666666]">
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
                    className="bg-white border border-[#EADFCB] rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-sm text-[#092C68]">
                          {o.customerName}{' '}
                          <span className="font-normal text-xs text-[#666666]">{o.phone}</span>
                        </div>
                        <div className="text-xs text-[#666666]">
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
                          className="px-2.5 py-1.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68] outline-none disabled:opacity-60"
                        >
                          <option value="sent_to_whatsapp">Sent to WhatsApp</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="preparing">Preparing</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    <div className="text-xs text-[#444444] bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-2.5">
                      {o.itemsSummary}
                    </div>

                    {!isSingleRestOrder && (
                      <div className="text-[11px] font-semibold text-[#666666]">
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

      {/* 6. SPONSORSHIPS & REQUEST FORM */}
      {tab === 'sponsorships' && (
        <div className="space-y-5">
          {/* Partner Analytics Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white border border-[#EADFCB] rounded-2xl p-3.5">
              <div className="text-[11px] font-bold text-[#666666] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#FF8500]" />
                <span>{lang === 'hi' ? 'सक्रिय / लंबित' : 'Active / Pending'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-[#092C68] tabular-nums mt-1">
                {partnerMetrics.active} / {partnerMetrics.pending}
              </div>
            </div>
            <div className="bg-white border border-[#EADFCB] rounded-2xl p-3.5">
              <div className="text-[11px] font-bold text-[#666666] flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-[#1685E8]" />
                <span>{lang === 'hi' ? 'कुल व्यू (Impressions)' : 'Total Impressions'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-[#092C68] tabular-nums mt-1">
                {partnerMetrics.impressions}
              </div>
            </div>
            <div className="bg-white border border-[#EADFCB] rounded-2xl p-3.5">
              <div className="text-[11px] font-bold text-[#666666] flex items-center gap-1">
                <MousePointerClick className="w-3.5 h-3.5 text-[#092C68]" />
                <span>{lang === 'hi' ? 'कुल क्लिक' : 'Total Clicks'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-[#092C68] tabular-nums mt-1">
                {partnerMetrics.clicks}
              </div>
            </div>
            <div className="bg-white border border-emerald-200 rounded-2xl p-3.5">
              <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'प्रायोजित ऑर्डर' : 'Sponsored Orders'}</span>
              </div>
              <div className="font-display font-extrabold text-xl text-emerald-700 tabular-nums mt-1">
                {partnerMetrics.orders} (₹{partnerMetrics.revenue})
              </div>
            </div>
          </div>

          {/* Subscription-Gated Sponsored Product Slot Manager */}
          {effSubStatus === 'active' && myRestaurantSubscription ? (
            <div className="bg-white border-2 border-[#FFD9AE] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EADFCB]">
                <div>
                  <h4 className="font-display font-extrabold text-base text-[#092C68] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#FF8500]" />
                    <span>
                      {lang === 'hi'
                        ? 'मेरे प्रायोजित उत्पाद स्लॉट'
                        : 'Manage Sponsored Product Slots'}
                    </span>
                  </h4>
                  <p className="text-xs text-[#555555] mt-0.5 tabular-nums">
                    {lang === 'hi'
                      ? `${myRestaurantSubscription.planName}: ${usedSlotCount} / ${allowedSlots} स्लॉट प्रयुक्त · ${remainingDays} दिन शेष (${new Date(myRestaurantSubscription.expiresAtMs).toLocaleDateString()} तक)`
                      : `${myRestaurantSubscription.planName}: Using ${usedSlotCount} of ${allowedSlots} sponsored slot(s) · ${remainingDays} day(s) remaining until ${new Date(myRestaurantSubscription.expiresAtMs).toLocaleDateString()}`}
                  </p>
                </div>

                <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi'
                      ? 'डिश बदलने से समाप्ति तिथि नहीं बदलेगी'
                      : 'Swapping dishes preserves your expiry date'}
                  </span>
                </div>
              </div>

              {feedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {feedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {allowedSlots > 0 && usedSlotCount >= allowedSlots && (
                <div className="px-3.5 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>
                    {lang === 'hi'
                      ? `आपके प्लान के सभी ${allowedSlots} प्रायोजित स्लॉट अभी उपयोग में हैं (उपलब्ध स्लॉट: 0)। अधिक उत्पाद जोड़ने के लिए नीचे किसी स्लॉट की डिश बदलें, रोकें, या प्लान अपग्रेड करें।`
                      : `All ${allowedSlots} sponsored slot(s) are currently active (Available slots: 0). To promote another dish, swap or pause an existing slot below, or contact NagriMart to upgrade.`}
                  </span>
                </div>
              )}

              {myRestaurant.allMenu.length === 0 ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {lang === 'hi'
                    ? 'प्रायोजित करने से पहले कृपया Food Management टैब में कम से कम एक डिश जोड़ें।'
                    : 'Please add at least one dish under Food Management before assigning a sponsored slot.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Array.from({ length: allowedSlots }, (_, idx) => idx + 1).map((slotIndex) => {
                    const existing = slotAdMap[slotIndex];
                    const draft = slotDrafts[slotIndex] || {
                      itemId: existing?.itemId ? String(existing.itemId) : '',
                      showFP: existing ? adHasPlacement(existing, 'featured_products') : true,
                      showTF: existing ? adHasPlacement(existing, 'top_food') : true,
                    };
                    const slotMetrics = existing ? adMetricsMap[existing.adId] : undefined;
                    const isBusy = slotBusyIndex === slotIndex;
                    const isSlotLive = Boolean(existing && existing.isActive);

                    return (
                      <div
                        key={slotIndex}
                        className={`rounded-2xl border p-4 space-y-3 ${
                          isSlotLive
                            ? 'bg-[#FFFDF9] border-emerald-300'
                            : 'bg-[#FFF7E9] border-[#EADFCB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-[#092C68] text-white text-[11px] font-extrabold">
                              {lang === 'hi' ? `स्लॉट #${slotIndex}` : `Slot #${slotIndex}`}
                            </span>
                            {existing ? (
                              existing.isActive ? (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                  {lang === 'hi' ? 'लाइव (Sponsored)' : 'LIVE (Sponsored)'}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-800 text-[10px] font-extrabold">
                                  {lang === 'hi' ? 'रुका हुआ' : 'PAUSED'}
                                </span>
                              )
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-white border border-[#EADFCB] text-[#666666] text-[10px] font-bold">
                                {lang === 'hi' ? 'खाली स्लॉट' : 'Empty Slot'}
                              </span>
                            )}
                          </div>

                          {existing && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleToggleSlotActive(slotIndex, !existing.isActive)
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer border disabled:opacity-50 ${
                                existing.isActive
                                  ? 'bg-orange-50 border-orange-300 text-orange-900 hover:bg-orange-100'
                                  : 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              {existing.isActive ? (
                                <>
                                  <PauseCircle className="w-3.5 h-3.5" />
                                  <span>{lang === 'hi' ? 'रोकें' : 'Pause'}</span>
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>{lang === 'hi' ? 'चालू करें' : 'Resume'}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {existing && (
                          <div className="flex items-center gap-3 bg-white border border-[#EADFCB] rounded-xl p-2.5">
                            {existing.itemImageUrl && (
                              <img
                                src={existing.itemImageUrl}
                                alt={existing.itemName || 'Sponsored Dish'}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-lg object-cover shrink-0 bg-[#FFF7E9]"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-display font-bold text-xs text-[#092C68] truncate">
                                {lang === 'hi'
                                  ? existing.itemNameHi || existing.itemName
                                  : existing.itemName}
                              </div>
                              <div className="text-[11px] text-[#666666] tabular-nums">
                                {slotMetrics?.impressions ?? 0} views · {slotMetrics?.clicks ?? 0}{' '}
                                clicks · {slotMetrics?.ordersCount ?? 0} orders
                              </div>
                            </div>
                          </div>
                        )}

                        <div>
                          <label className="block text-[11px] font-bold text-[#092C68] mb-1">
                            {existing
                              ? lang === 'hi'
                                ? 'डिश बदलें (अपने मेनू से चुनें)'
                                : 'Swap / Select Dish from Your Menu'
                              : lang === 'hi'
                              ? 'प्रायोजित करने के लिए डिश चुनें'
                              : 'Select Dish from Your Menu'}
                          </label>
                          <select
                            value={draft.itemId}
                            onChange={(e) =>
                              setSlotDrafts((prev) => ({
                                ...prev,
                                [slotIndex]: {
                                  ...draft,
                                  itemId: e.target.value,
                                },
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-white text-xs sm:text-sm font-semibold text-[#092C68] outline-none"
                          >
                            <option value="">
                              {lang === 'hi' ? '-- डिश चुनें --' : '-- Choose a menu dish --'}
                            </option>
                            {myRestaurant.allMenu.map((item) => (
                              <option key={String(item.id)} value={String(item.id)}>
                                {lang === 'hi' ? item.nh || item.n : item.n} (₹
                                {item.h ? `${item.h}/${item.f}` : item.f ?? '--'})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap gap-3 text-[11px] font-bold text-[#092C68]">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.showFP}
                              onChange={(e) =>
                                setSlotDrafts((prev) => ({
                                  ...prev,
                                  [slotIndex]: { ...draft, showFP: e.target.checked },
                                }))
                              }
                              className="accent-[#092C68]"
                            />
                            <span>
                              {lang === 'hi' ? 'होमपेज फीचर्ड उत्पाद' : 'Featured Products'}
                            </span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.showTF}
                              onChange={(e) =>
                                setSlotDrafts((prev) => ({
                                  ...prev,
                                  [slotIndex]: { ...draft, showTF: e.target.checked },
                                }))
                              }
                              className="accent-[#092C68]"
                            />
                            <span>
                              {lang === 'hi' ? 'रेस्टोरेंट मेनू के टॉप पर' : 'Top of Food List'}
                            </span>
                          </label>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy || !draft.itemId}
                          onClick={() => void handleSaveSlot(slotIndex)}
                          className="w-full py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {isBusy
                              ? lang === 'hi'
                                ? 'सेव हो रहा है...'
                                : 'Saving...'
                              : existing
                              ? lang === 'hi'
                                ? 'डिश अपडेट / स्वैप करें'
                                : 'Save / Swap Sponsored Dish'
                              : lang === 'hi'
                              ? 'स्लॉट में जोड़ें और लाइव करें'
                              : 'Save & Activate Slot'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Lock className="w-6 h-6 text-[#FF8500] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-display font-extrabold text-base text-[#092C68]">
                    {effSubStatus === 'expired'
                      ? lang === 'hi'
                        ? 'आपकी विज्ञापन सदस्यता समाप्त हो गई है'
                        : 'Your Subscription Has Expired'
                      : effSubStatus === 'deactivated'
                      ? lang === 'hi'
                        ? 'आपकी सदस्यता अस्थायी रूप से रोकी गई है'
                        : 'Your Subscription Is Currently Deactivated'
                      : effSubStatus === 'cancelled'
                      ? lang === 'hi'
                        ? 'आपकी सदस्यता रद्द कर दी गई है'
                        : 'Your Subscription Has Been Cancelled'
                      : lang === 'hi'
                      ? 'कोई सक्रिय विज्ञापन सदस्यता नहीं है'
                      : 'No Active Advertising Subscription'}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#444444]">
                    {lang === 'hi'
                      ? 'जब तक आपकी सदस्यता सक्रिय नहीं होती, तब तक आप नए प्रायोजित उत्पाद जोड़ या बदल नहीं सकते और पुराने प्रायोजन ग्राहक वेबसाइट पर नहीं दिखेंगे। नया प्लान लेने या नवीनीकरण करने के लिए कृपया नागरी मार्ट टीम से WhatsApp या फ़ोन पर संपर्क करें।'
                      : 'Adding or changing sponsored products is disabled while your subscription is inactive or expired, and previous sponsored items are automatically hidden from customers. Please contact NagriMart via WhatsApp or phone to activate or renew your plan.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {waContactHref && (
                  <a
                    href={waContactHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-display font-bold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {lang === 'hi' ? 'WhatsApp पर नवीनीकरण करें' : 'Contact NagriMart on WhatsApp'}
                    </span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setTab('subscription')}
                  className="px-4 py-2 rounded-xl bg-white border border-[#EADFCB] text-xs font-bold text-[#092C68] cursor-pointer"
                >
                  {lang === 'hi' ? 'उपलब्ध प्लान देखें' : 'View Subscription Plans'}
                </button>
              </div>
            </div>
          )}

          {/* My Restaurant Sponsorships History */}
          <div className="space-y-3">
            <h4 className="font-display font-extrabold text-sm sm:text-base text-[#092C68]">
              {lang === 'hi' ? 'मेरे सक्रिय और पिछले प्रायोजन' : 'Active & Previous Sponsorships'}
            </h4>
            {myRestaurantAds.length === 0 ? (
              <div className="bg-white border border-[#EADFCB] rounded-2xl p-6 text-center text-xs text-[#666666]">
                {lang === 'hi'
                  ? 'आपने अभी तक कोई प्रायोजन अनुरोध नहीं किया है।'
                  : 'You have not submitted any sponsorship requests yet.'}
              </div>
            ) : (
              myRestaurantAds.map((ad) => {
                const effStatus = getEffectiveAdStatus(ad, nowMs);
                const billing = adBillingMap[ad.adId];
                const metrics = adMetricsMap[ad.adId];
                const placements = (
                  [
                    'featured_products',
                    'top_food',
                    'featured_restaurant',
                    'homepage_banner',
                  ] as AdPlacement[]
                ).filter((p) => adHasPlacement(ad, p));

                return (
                  <div
                    key={ad.adId}
                    className="bg-white border border-[#EADFCB] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {adStatusChip(effStatus)}
                        {billing && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-[#EADFCB] text-[11px] font-bold text-[#092C68] tabular-nums">
                            ₹{billing.price} · {billing.paymentStatus.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="font-display font-bold text-sm text-[#092C68]">
                        {ad.itemName || ad.bannerHeadline || myRestaurant.name}
                      </div>
                      <div className="text-[11px] text-[#666666] flex flex-wrap gap-2">
                        <span>{placements.join(', ')}</span>
                        <span>· {ad.durationDays}d</span>
                        {ad.expiresAtMs > 0 && (
                          <span>
                            · {lang === 'hi' ? 'समाप्ति:' : 'Ends'}{' '}
                            {new Date(ad.expiresAtMs).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      {ad.rejectionReason && effStatus === 'rejected' && (
                        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1">
                          {ad.rejectionReason}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center gap-3 bg-[#FFF7E9] border border-[#EADFCB] rounded-xl px-3 py-2 text-[11px] tabular-nums">
                        <span>
                          <b>{metrics?.impressions ?? 0}</b> {lang === 'hi' ? 'व्यू' : 'views'}
                        </span>
                        <span>
                          <b>{metrics?.clicks ?? 0}</b> {lang === 'hi' ? 'क्लिक' : 'clicks'}
                        </span>
                        <span className="text-emerald-700">
                          <b>{metrics?.ordersCount ?? 0}</b> {lang === 'hi' ? 'ऑर्डर' : 'orders'}
                        </span>
                      </div>

                      {ad.approvalStatus === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void cancelPendingRestaurantAd(ad.adId)}
                          className="p-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                          title={lang === 'hi' ? 'अनुरोध वापस लें' : 'Withdraw pending request'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 7. STORE OFFERS ASSIGNED BY SUPER ADMIN (STRICTLY READ-ONLY) */}
      {tab === 'offers' && (
        <div className="space-y-3">
          <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3 text-xs text-[#092C68]">
            {lang === 'hi'
              ? 'यह ऑफ़र नागरी मार्ट सुपर एडमिन द्वारा प्रबंधित हैं (केवल देखने के लिए)।'
              : 'These promotional offers are managed centrally by NagriMart Super Admin (read-only view).'}
          </div>
          {applicableStoreOffers.length === 0 ? (
            <div className="bg-white border border-[#EADFCB] rounded-2xl p-6 text-center text-xs text-[#666666]">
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
                  className="bg-white border border-[#EADFCB] rounded-2xl p-4 space-y-1.5"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        eff === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {eff.toUpperCase()}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#092C68] text-white text-[11px] font-bold">
                      {offer.discountType === 'percentage'
                        ? `${offer.discountValue}% OFF`
                        : `₹${offer.discountValue} OFF`}
                    </span>
                    {offer.couponCode && (
                      <span className="px-2 py-0.5 rounded-md border border-dashed border-[#FF8500] text-[#FF8500] text-[11px] font-extrabold">
                        {offer.couponCode}
                      </span>
                    )}
                  </div>
                  <div className="font-display font-bold text-sm text-[#092C68]">
                    {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                  </div>
                  {(offer.description || offer.descriptionHi) && (
                    <p className="text-xs text-[#666666]">
                      {lang === 'hi'
                        ? offer.descriptionHi || offer.description
                        : offer.description || offer.descriptionHi}
                    </p>
                  )}
                  <div className="text-[11px] text-[#666666] tabular-nums">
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
    </div>
  );
}
