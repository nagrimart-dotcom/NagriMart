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
  CheckCircle2,
  ClipboardList,
  Eye,
  FolderTree,
  LayoutDashboard,
  Lock,
  Megaphone,
  MousePointerClick,
  Save,
  Search,
  Send,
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
  getEffectiveAdStatus,
  getEffectiveOfferStatus,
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
  | 'foods'
  | 'categories'
  | 'profile'
  | 'orders'
  | 'sponsorships'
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
    ownerCanToggleOpen,
  } = useAuth();
  const {
    allRestaurants,
    allCategories,
    upsertRestaurant,
    toggleRestaurantOpen,
    updateOrderStatus,
  } = useStoreConfig();
  const {
    activePricingPlans,
    myRestaurantAds,
    adBillingMap,
    adMetricsMap,
    allOffers,
    nowMs,
    submitRestaurantSponsorshipRequest,
    cancelPendingRestaurantAd,
  } = useMarketing();

  const [tab, setTab] = useState<OwnerTab>('dashboard');

  // Sponsorship form state
  const [placement, setPlacement] = useState<AdPlacement>('featured_products');
  const [alsoFeaturedProducts, setAlsoFeaturedProducts] = useState(false);
  const [alsoTopFood, setAlsoTopFood] = useState(false);
  const [selectedFoodId, setSelectedFoodId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [bannerHeadline, setBannerHeadline] = useState('');
  const [bannerSubcopy, setBannerSubcopy] = useState('');
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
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

  const selectedPlan = useMemo(
    () =>
      activePricingPlans.find((p) => p.planId === selectedPlanId) ||
      activePricingPlans[0] ||
      null,
    [activePricingPlans, selectedPlanId]
  );

  const selectedFood = useMemo(
    () => myRestaurant?.allMenu.find((m) => String(m.id) === selectedFoodId),
    [myRestaurant, selectedFoodId]
  );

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

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!selectedPlan) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'अभी कोई सक्रिय विज्ञापन प्लान उपलब्ध नहीं है।'
            : 'No active ad pricing plans are available right now. Please contact Super Admin.',
      });
      return;
    }

    if ((placement === 'featured_products' || placement === 'top_food') && !selectedFood) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया प्रमोट करने के लिए अपने मेनू से एक डिश चुनें।'
            : 'Please select a dish from your restaurant menu to sponsor.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await submitRestaurantSponsorshipRequest({
        restaurantId: myRestaurant.id,
        restaurantName: myRestaurant.name,
        restaurantNameHi: myRestaurant.nameHi,
        foodDocId: selectedFood?.foodDocId,
        itemId: selectedFood ? String(selectedFood.id) : undefined,
        itemName: selectedFood?.n,
        itemNameHi: selectedFood?.nh,
        itemPrice: selectedFood?.f ?? undefined,
        itemHalfPrice: selectedFood?.h ?? undefined,
        itemDiscountPrice: selectedFood?.discountPrice,
        itemImageUrl:
          selectedFood?.imageUrl ||
          (selectedFood ? myRestaurant.photos[String(selectedFood.id)] : undefined),
        bannerHeadline: bannerHeadline.trim(),
        bannerSubcopy: bannerSubcopy.trim(),
        bannerImageUrl: bannerImageUrl.trim(),
        placement,
        showInFeaturedProducts: alsoFeaturedProducts || placement === 'featured_products',
        showInTopFood: alsoTopFood || placement === 'top_food',
        showInFeaturedRestaurant: placement === 'featured_restaurant',
        showInHomepageBanner: placement === 'homepage_banner',
        plan: selectedPlan,
      });

      setSelectedFoodId('');
      setBannerHeadline('');
      setBannerSubcopy('');
      setBannerImageUrl('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? 'आपका प्रायोजन अनुरोध सुपर एडमिन को भेज दिया गया है ✓'
            : 'Sponsorship request submitted to NagriMart Super Admin for approval ✓',
      });
    } catch {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'अनुरोध भेजने में त्रुटि हुई। कृपया पुनः प्रयास करें।'
            : 'Failed to submit sponsorship request. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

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
    badge?: number;
  }> = [
    {
      id: 'dashboard',
      label: lang === 'hi' ? 'डैशबोर्ड' : 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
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
      id: 'sponsorships',
      label: lang === 'hi' ? 'विज्ञापन व प्रायोजन' : 'Sponsorships',
      icon: <Megaphone className="w-4 h-4 shrink-0" />,
      badge: myRestaurantAds.length || undefined,
    },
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
                onClick={() => setTab('profile')}
                className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092C68] cursor-pointer"
              >
                <Store className="w-4 h-4 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'रेस्टोरेंट प्रोफ़ाइल' : 'Edit Profile'}</span>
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
                  onClick={() => setTab('sponsorships')}
                  className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2 text-xs font-display font-bold text-[#092C68] cursor-pointer"
                >
                  <Megaphone className="w-4 h-4 text-[#FF8500] shrink-0" />
                  <span>{lang === 'hi' ? 'विज्ञापन व प्रायोजन' : 'Promote Restaurant'}</span>
                </button>
              )}
            </div>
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

          {/* Request Sponsored Placement Form */}
          <form
            onSubmit={handleSubmitRequest}
            className="bg-white border-2 border-[#FFD9AE] rounded-2xl p-4 sm:p-5 space-y-4"
          >
            <div>
              <h4 className="font-display font-extrabold text-base text-[#092C68]">
                {lang === 'hi'
                  ? 'अपने उत्पाद को प्रमोट करें (प्रायोजन अनुरोध)'
                  : 'Promote Your Dish or Restaurant'}
              </h4>
              <p className="text-xs text-[#666666] mt-0.5">
                {lang === 'hi'
                  ? 'मेनू से डिश चुनें, प्रमोशन अवधि देखें और सबमिट करें।'
                  : 'Select an item from your menu, preview the live advertising fee, and submit your request for approval.'}
              </p>
            </div>

            {feedback && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'प्लेसमेंट प्रकार चुनें' : 'Placement Type'}
                </label>
                <select
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value as AdPlacement)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                >
                  <option value="featured_products">
                    {lang === 'hi' ? 'फीचर्ड उत्पाद सेक्शन (होमपेज)' : 'Featured Products (Homepage)'}
                  </option>
                  <option value="top_food">
                    {lang === 'hi' ? 'रेस्टोरेंट मेनू के टॉप पर' : 'Top of Restaurant Food List'}
                  </option>
                  <option value="featured_restaurant">
                    {lang === 'hi' ? 'फीचर्ड रेस्टोरेंट हाईलाइट' : 'Featured Restaurant Highlight'}
                  </option>
                  <option value="homepage_banner">
                    {lang === 'hi' ? 'होमपेज प्रमोशनल बैनर' : 'Homepage Promotional Banner'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'अपनी डिश चुनें' : 'Select Product from Your Menu'}
                </label>
                <select
                  value={selectedFoodId}
                  onChange={(e) => setSelectedFoodId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-semibold text-[#092C68] outline-none"
                >
                  <option value="">
                    {placement === 'featured_restaurant' || placement === 'homepage_banner'
                      ? lang === 'hi'
                        ? '-- पूरा रेस्टोरेंट (डिश वैकल्पिक) --'
                        : '-- Whole Restaurant (Dish optional) --'
                      : lang === 'hi'
                      ? '-- डिश चुनें --'
                      : '-- Choose a menu dish --'}
                  </option>
                  {myRestaurant.allMenu.map((item) => (
                    <option key={String(item.id)} value={String(item.id)}>
                      {lang === 'hi' ? item.nh || item.n : item.n} (₹
                      {item.h ? `${item.h}/${item.f}` : item.f ?? '--'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedFood && (
              <div className="flex flex-wrap gap-3 text-xs font-semibold text-[#092C68]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoFeaturedProducts || placement === 'featured_products'}
                    onChange={(e) => setAlsoFeaturedProducts(e.target.checked)}
                    className="accent-[#092C68]"
                  />
                  <span>
                    {lang === 'hi' ? 'फीचर्ड उत्पादों में भी दिखाएँ' : 'Also feature on Homepage'}
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoTopFood || placement === 'top_food'}
                    onChange={(e) => setAlsoTopFood(e.target.checked)}
                    className="accent-[#092C68]"
                  />
                  <span>
                    {lang === 'hi' ? 'मेनू में सबसे ऊपर दिखाएँ' : 'Also pin at Top of Food Menu'}
                  </span>
                </label>
              </div>
            )}

            {placement === 'homepage_banner' && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={120}
                    value={bannerHeadline}
                    onChange={(e) => setBannerHeadline(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'बैनर शीर्षक (जैसे: ताज़ा स्पेशल थाली)'
                        : 'Banner Headline (e.g. Fresh Weekend Combos)'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm outline-none"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    value={bannerSubcopy}
                    onChange={(e) => setBannerSubcopy(e.target.value)}
                    placeholder={lang === 'hi' ? 'छोटा विवरण' : 'Short promotional subtitle'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm outline-none"
                  />
                </div>
                <ImageUploadField
                  lang={lang}
                  label={lang === 'hi' ? 'बैनर फोटो (वैकल्पिक)' : 'Banner Image (optional)'}
                  folder="offers"
                  entityKey={`partner_banner_${myRestaurant.id}`}
                  value={bannerImageUrl}
                  onChange={setBannerImageUrl}
                />
              </div>
            )}

            {/* Dynamic Duration Selector */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#092C68]">
                {lang === 'hi' ? 'प्रमोशन अवधि चुनें:' : 'Select Promotion Duration:'}
              </div>
              {activePricingPlans.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {lang === 'hi'
                    ? 'एडमिन ने अभी तक विज्ञापन मूल्य प्लान सक्रिय नहीं किए हैं।'
                    : 'Ad pricing plans have not been published by Super Admin yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {activePricingPlans.map((plan) => {
                    const active = selectedPlan?.planId === plan.planId;
                    return (
                      <button
                        key={plan.planId}
                        type="button"
                        onClick={() => setSelectedPlanId(plan.planId)}
                        className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#FF8500] bg-[#FFF7E9] shadow-sm'
                            : 'border-[#EADFCB] bg-white hover:border-[#092C68]/40'
                        }`}
                      >
                        <div className="font-display font-bold text-xs text-[#092C68]">
                          {lang === 'hi' ? plan.labelHi || plan.label : plan.label}
                        </div>
                        <div className="font-display font-extrabold text-lg text-[#FF8500] tabular-nums mt-0.5">
                          ₹{plan.price}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {selectedPlan && (
              <div className="bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-[#092C68]">
                  <span className="font-semibold">
                    {lang === 'hi' ? 'अनुमानित विज्ञापन शुल्क:' : 'Advertising Fee:'}{' '}
                  </span>
                  <strong className="font-display text-base text-[#FF8500] tabular-nums">
                    ₹{selectedPlan.price}
                  </strong>{' '}
                  <span>
                    ({lang === 'hi' ? selectedPlan.labelHi || selectedPlan.label : selectedPlan.label})
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? lang === 'hi'
                        ? 'भेजा जा रहा है...'
                        : 'Submitting...'
                      : lang === 'hi'
                      ? 'प्रायोजन अनुरोध भेजें'
                      : 'Submit Sponsorship Request'}
                  </span>
                </button>
              </div>
            )}
          </form>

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
