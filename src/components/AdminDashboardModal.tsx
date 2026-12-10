import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  Crown,
  FolderTree,
  LayoutDashboard,
  Lock,
  Megaphone,
  Package,
  Scale,
  Settings,
  Shield,
  Store,
  Tag,
  Trash2,
  Truck,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  AdminRole,
  isRestaurantOwnerRole,
  isSuperAdminEmail,
  isValidAdminEmail,
  normalizeAdminEmail,
  SUPER_ADMIN_EMAIL,
} from '../config/admins';
import { LangCode, useAuth } from '../contexts/AuthContext';
import {
  getEffectiveAdStatus,
  getEffectiveOfferStatus,
  getEffectiveSubscriptionStatus,
  useMarketing,
} from '../contexts/MarketingContext';
import { useStoreConfig } from '../contexts/StoreConfigContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AdminAdsManager } from './admin/AdminAdsManager';
import {
  CategoriesPanel,
  DeliverySettingsPanel,
  OrdersManagerPanel,
  StockControlPanel,
  WebsiteSettingsPanel,
} from './admin/AdminCatalogAndSettings';
import { AdminFoodManager } from './admin/AdminFoodManager';
import { AdminGroceryManager } from './admin/AdminGroceryManager';
import { AdminLooseGroceryManager } from './admin/AdminLooseGroceryManager';
import { AdminOffersManager } from './admin/AdminOffersManager';
import { AdminRestaurantManager } from './admin/AdminRestaurantManager';
import { AdminRestaurantOwnersManager } from './admin/AdminRestaurantOwnersManager';
import { AdminSubscriptionsManager } from './admin/AdminSubscriptionsManager';
import { RestaurantPartnerPortal } from './admin/RestaurantPartnerPortal';

interface AdminEntry {
  email: string;
  label?: string;
  role: AdminRole;
  restaurantId?: string;
  addedByEmail?: string;
}

interface AdminDashboardModalProps {
  lang: LangCode;
  onClose: () => void;
}

type AdminTab =
  | 'overview'
  | 'grocery'
  | 'loose_grocery'
  | 'restaurants'
  | 'owners'
  | 'subscriptions'
  | 'foods'
  | 'ads'
  | 'offers'
  | 'categories'
  | 'stock'
  | 'delivery'
  | 'orders'
  | 'settings';

export function AdminDashboardModal({ lang, onClose }: AdminDashboardModalProps) {
  const { user, isAdmin, isSuperAdmin, isRestaurantAdmin } = useAuth();
  const {
    allGroceryItems,
    allLooseGroceryItems,
    allRestaurants,
    allCategories,
    storeSettings,
  } = useStoreConfig();
  const { adminSponsoredAds, allOffers, allSubscriptionsMap, nowMs } = useMarketing();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [foodInitRestId, setFoodInitRestId] = useState<string | undefined>(undefined);

  // Admin management state (Super Admin only)
  const [adminList, setAdminList] = useState<AdminEntry[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('staff');
  const [newAdminRestId, setNewAdminRestId] = useState<string>(allRestaurants[0]?.id || '');
  const [adminActionBusy, setAdminActionBusy] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const isPrimarySuperAdmin = isSuperAdminEmail(user?.email);

  useEffect(() => {
    if (!newAdminRestId && allRestaurants.length > 0) {
      setNewAdminRestId(allRestaurants[0].id);
    }
  }, [allRestaurants, newAdminRestId]);

  useEffect(() => {
    if (!user || !isSuperAdmin) {
      setAdminList([]);
      setAdminsLoading(false);
      return;
    }
    setAdminsLoading(true);
    const q = query(collection(db, 'admins'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AdminEntry[] = snap.docs
          .map((d) => {
            const data = d.data();
            const role: AdminRole =
              data.role === 'super_admin'
                ? 'super_admin'
                : data.role === 'restaurant_owner'
                ? 'restaurant_owner'
                : data.role === 'restaurant'
                ? 'restaurant'
                : 'staff';
            return {
              email: normalizeAdminEmail(String(data.email || d.id)),
              label: typeof data.label === 'string' ? data.label : '',
              role,
              restaurantId: typeof data.restaurantId === 'string' ? data.restaurantId : undefined,
              addedByEmail:
                typeof data.addedByEmail === 'string' ? data.addedByEmail : '',
            };
          })
          .filter((entry) => entry.email && !isSuperAdminEmail(entry.email));
        list.sort((a, b) => a.email.localeCompare(b.email));
        setAdminList(list);
        setAdminsLoading(false);
      },
      (err) => {
        console.error('Failed to load admins list:', err);
        setAdminsLoading(false);
      }
    );
    return () => unsub();
  }, [user, isSuperAdmin]);

  const kpis = useMemo(() => {
    const totalGrocery = allGroceryItems.length;
    const totalLooseGrocery = allLooseGroceryItems.length;
    const totalRestaurants = allRestaurants.length;
    const openRestaurants = allRestaurants.filter((r) => r.enabled && r.isOpen).length;
    const allFoods = allRestaurants.flatMap((r) => r.allMenu);
    const totalFoods = allFoods.length;
    const totalCategories = allCategories.filter((c) => !c.deleted).length;

    const availGrocery = allGroceryItems.filter((g) => g.available && g.enabled).length;
    const availLoose = allLooseGroceryItems.filter((g) => g.available && g.enabled).length;
    const availFoods = allFoods.filter((f) => f.available && f.enabled).length;
    const totalAvailable = availGrocery + availLoose + availFoods;

    const outGrocery = allGroceryItems.filter((g) => !g.available || !g.enabled).length;
    const outLoose = allLooseGroceryItems.filter((g) => !g.available || !g.enabled).length;
    const outFoods = allFoods.filter((f) => !f.available || !f.enabled).length;
    const totalOutOfStock = outGrocery + outLoose + outFoods;

    const reviewNeededCount = allFoods.filter(
      (f) => f.needsPriceReview || f.f === null || f.f === undefined
    ).length;

    return {
      totalGrocery,
      totalLooseGrocery,
      totalRestaurants,
      openRestaurants,
      totalFoods,
      totalCategories,
      totalAvailable,
      totalOutOfStock,
      reviewNeededCount,
    };
  }, [allGroceryItems, allLooseGroceryItems, allRestaurants, allCategories]);

  const marketingKpis = useMemo(() => {
    let pendingAds = 0;
    let activeAds = 0;
    adminSponsoredAds.forEach((ad) => {
      const st = getEffectiveAdStatus(ad, nowMs);
      if (st === 'pending') pendingAds += 1;
      if (st === 'active') activeAds += 1;
    });
    const activeOffers = allOffers.filter(
      (o) => getEffectiveOfferStatus(o, nowMs) === 'active'
    ).length;
    let activeSubs = 0;
    let expiredSubs = 0;
    allRestaurants.forEach((r) => {
      const sub = allSubscriptionsMap[r.id];
      const eff = getEffectiveSubscriptionStatus(sub, nowMs);
      if (eff === 'active') activeSubs += 1;
      else if (eff === 'expired') expiredSubs += 1;
    });
    return { pendingAds, activeAds, activeOffers, activeSubs, expiredSubs };
  }, [adminSponsoredAds, allOffers, allRestaurants, allSubscriptionsMap, nowMs]);

  if (!user || !isAdmin) {
    return null;
  }

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const normalized = normalizeAdminEmail(newAdminEmail);
    setAdminFeedback(null);

    if (!isValidAdminEmail(normalized)) {
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया एक मान्य Gmail/ईमेल पता दर्ज करें।'
            : 'Please enter a valid email address (for example, team@gmail.com).',
      });
      return;
    }

    if (isSuperAdminEmail(normalized)) {
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? `${SUPER_ADMIN_EMAIL} पहले से प्रोटेक्टेड सुपर एडमिन है।`
            : `${SUPER_ADMIN_EMAIL} is already the protected primary Super Admin.`,
      });
      return;
    }

    const assignedRole: AdminRole =
      isPrimarySuperAdmin && newAdminRole === 'super_admin'
        ? 'super_admin'
        : isRestaurantOwnerRole(newAdminRole)
        ? 'restaurant_owner'
        : 'staff';

    if (isRestaurantOwnerRole(assignedRole) && !newAdminRestId) {
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया इस रेस्टोरेंट ओनर अकाउंट के लिए एक रेस्टोरेंट चुनें।'
            : 'Please select a restaurant to assign to this Restaurant Owner account.',
      });
      return;
    }

    setAdminActionBusy(true);
    const adminPath = `admins/${normalized}`;
    try {
      const existingSnap = await getDoc(doc(db, 'admins', normalized));
      if (existingSnap.exists()) {
        setAdminFeedback({
          type: 'err',
          text:
            lang === 'hi'
              ? `${normalized} पहले से एडमिन लिस्ट में शामिल है।`
              : `${normalized} is already in the admin list.`,
        });
        setAdminActionBusy(false);
        return;
      }

      await setDoc(doc(db, 'admins', normalized), {
        email: normalized,
        label: newAdminLabel.trim().slice(0, 80),
        role: assignedRole,
        ...(isRestaurantOwnerRole(assignedRole)
          ? {
              restaurantId: newAdminRestId,
              isActive: true,
              canViewOrders: false,
              inviteStatus: 'pending',
            }
          : {}),
        addedByUid: user.uid,
        addedByEmail: normalizeAdminEmail(user.email),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (isRestaurantOwnerRole(assignedRole) && newAdminRestId) {
        try {
          const restRef = doc(db, 'restaurants', newAdminRestId);
          const restSnap = await getDoc(restRef);
          if (restSnap.exists()) {
            await updateDoc(restRef, {
              ownerEmail: normalized,
              ownerUserId: '',
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-fatal metadata sync
        }
      }
      setNewAdminEmail('');
      setNewAdminLabel('');
      setNewAdminRole('staff');
      setAdminFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${normalized} (${
                assignedRole === 'super_admin'
                  ? 'सुपर एडमिन'
                  : isRestaurantOwnerRole(assignedRole)
                  ? 'रेस्टोरेंट ओनर एडमिन'
                  : 'स्टाफ'
              }) जोड़ा गया ✓`
            : `Added ${normalized} as ${
                assignedRole === 'super_admin'
                  ? 'Super Admin'
                  : isRestaurantOwnerRole(assignedRole)
                  ? 'Restaurant Owner Admin'
                  : 'Staff'
              } ✓`,
      });
    } catch (err) {
      console.error('Failed to add admin:', err);
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'एडमिन जोड़ने में त्रुटि हुई।'
            : 'Could not add this admin right now.',
      });
      handleFirestoreError(err, OperationType.CREATE, adminPath);
    } finally {
      setAdminActionBusy(false);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    if (!isSuperAdmin) return;
    const normalized = normalizeAdminEmail(email);
    if (isSuperAdminEmail(normalized)) return;

    setAdminActionBusy(true);
    setAdminFeedback(null);
    const adminPath = `admins/${normalized}`;
    try {
      await deleteDoc(doc(db, 'admins', normalized));
      setAdminFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${normalized} को लिस्ट से हटा दिया गया ✓`
            : `Removed ${normalized} ✓`,
      });
    } catch (err) {
      console.error('Failed to remove admin:', err);
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'एडमिन हटाने में त्रुटि हुई।'
            : 'Could not remove admin.',
      });
      handleFirestoreError(err, OperationType.DELETE, adminPath);
    } finally {
      setAdminActionBusy(false);
    }
  };

  const navItems: Array<{
    id: AdminTab;
    labelEn: string;
    labelHi: string;
    icon: React.ReactNode;
    badge?: number;
    superAdminOnly?: boolean;
  }> = [
    {
      id: 'overview',
      labelEn: 'Overview',
      labelHi: 'डैशबोर्ड',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'grocery',
      labelEn: 'Grocery',
      labelHi: 'किराना',
      icon: <Package className="w-4 h-4 shrink-0" />,
      badge: kpis.totalGrocery,
    },
    {
      id: 'loose_grocery',
      labelEn: 'Loose Grocery',
      labelHi: 'खुला किराना',
      icon: <Scale className="w-4 h-4 shrink-0" />,
      badge: kpis.totalLooseGrocery,
    },
    {
      id: 'restaurants',
      labelEn: 'Restaurants',
      labelHi: 'रेस्टोरेंट',
      icon: <Store className="w-4 h-4 shrink-0" />,
      badge: kpis.totalRestaurants,
    },
    {
      id: 'owners',
      labelEn: 'Restaurant Owners',
      labelHi: 'रेस्टोरेंट ओनर',
      icon: <Users className="w-4 h-4 shrink-0" />,
      badge: adminList.filter((a) => isRestaurantOwnerRole(a.role)).length || undefined,
      superAdminOnly: true,
    },
    {
      id: 'subscriptions',
      labelEn: 'Subscriptions',
      labelHi: 'सदस्यता प्रबंधन',
      icon: <Crown className="w-4 h-4 shrink-0" />,
      badge: marketingKpis.activeSubs || undefined,
      superAdminOnly: true,
    },
    {
      id: 'foods',
      labelEn: 'Restaurant Food',
      labelHi: 'डिश और मेनू',
      icon: <Utensils className="w-4 h-4 shrink-0" />,
      badge: kpis.totalFoods,
    },
    {
      id: 'ads',
      labelEn: 'Ads & Sponsorships',
      labelHi: 'विज्ञापन व प्रायोजन',
      icon: <Megaphone className="w-4 h-4 shrink-0" />,
      badge: marketingKpis.pendingAds > 0 ? marketingKpis.pendingAds : marketingKpis.activeAds || undefined,
      superAdminOnly: true,
    },
    {
      id: 'offers',
      labelEn: 'Offers & Coupons',
      labelHi: 'ऑफ़र व कूपन',
      icon: <Tag className="w-4 h-4 shrink-0" />,
      badge: marketingKpis.activeOffers || undefined,
      superAdminOnly: true,
    },
    {
      id: 'categories',
      labelEn: 'Categories',
      labelHi: 'कैटेगरी',
      icon: <FolderTree className="w-4 h-4 shrink-0" />,
      badge: kpis.totalCategories,
      superAdminOnly: true,
    },
    {
      id: 'stock',
      labelEn: 'Stock Control',
      labelHi: 'स्टॉक प्रबंधन',
      icon: <Boxes className="w-4 h-4 shrink-0" />,
      badge: kpis.totalOutOfStock > 0 ? kpis.totalOutOfStock : undefined,
    },
    {
      id: 'delivery',
      labelEn: 'Delivery Charges',
      labelHi: 'डिलीवरी चार्ज',
      icon: <Truck className="w-4 h-4 shrink-0" />,
      superAdminOnly: true,
    },
    {
      id: 'orders',
      labelEn: 'Orders',
      labelHi: 'ऑर्डर',
      icon: <ClipboardList className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      labelEn: 'Settings & Admins',
      labelHi: 'सेटिंग्स और एडमिन',
      icon: <Settings className="w-4 h-4 shrink-0" />,
      superAdminOnly: true,
    },
  ];

  const visibleNavItems = navItems.filter((item) => isSuperAdmin || !item.superAdminOnly);
  const isPartnerOnlyView = isRestaurantAdmin && !isSuperAdmin;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFF7E9] w-full sm:max-w-6xl xl:max-w-7xl h-[94dvh] sm:h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-3xl border border-[#EADFCB] shadow-2xl overflow-hidden nm-fade-up">
        {/* Top Admin Header */}
        <div className="bg-[#092C68] text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FF8500] text-white flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-base sm:text-lg truncate">
                  {isPartnerOnlyView
                    ? lang === 'hi'
                      ? 'रेस्टोरेंट ओनर एडमिन पैनल'
                      : 'Restaurant Owner Admin'
                    : lang === 'hi'
                    ? 'नागरी मार्ट सुपर एडमिन पैनल'
                    : 'NagriMart Super Admin Panel'}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    isSuperAdmin
                      ? 'bg-[#FF8500] text-white'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  {isSuperAdmin
                    ? lang === 'hi'
                      ? 'सुपर एडमिन'
                      : 'Super Admin'
                    : isPartnerOnlyView
                    ? lang === 'hi'
                      ? 'रेस्टोरेंट ओनर'
                      : 'Restaurant Owner'
                    : lang === 'hi'
                    ? 'स्टाफ एक्सेस'
                    : 'Staff'}
                </span>
              </div>
              <p className="text-xs text-white/75 truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin panel"
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs (Super Admin & Staff Only) */}
        {!isPartnerOnlyView && (
          <div className="bg-white border-b border-[#EADFCB] px-3 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto shrink-0">
            {visibleNavItems.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id !== 'foods') setFoodInitRestId(undefined);
                    setActiveTab(tab.id);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#092C68] text-white shadow-sm'
                      : 'bg-[#FFF7E9] text-[#092C68] hover:bg-[#FFEAD0]'
                  }`}
                >
                  {tab.icon}
                  <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white text-[#092C68] border border-[#EADFCB]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Section Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">
          {isPartnerOnlyView ? (
            <RestaurantPartnerPortal lang={lang} />
          ) : (
            <>
          {/* 1. DASHBOARD OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Store & Delivery Live Banner */}
              <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                    {lang === 'hi' ? 'लाइव स्टोर स्थिति' : 'Live Storefront Status'}
                  </div>
                  <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                        storeSettings.orderingEnabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          storeSettings.orderingEnabled ? 'bg-emerald-600' : 'bg-[#FF8500]'
                        }`}
                      />
                      {storeSettings.orderingEnabled
                        ? lang === 'hi'
                          ? 'ऑर्डरिंग चालू है'
                          : 'Ordering OPEN'
                        : lang === 'hi'
                        ? 'ऑर्डरिंग रुकी हुई है'
                        : 'Ordering PAUSED'}
                    </span>
                    <span className="text-xs font-semibold text-[#092C68] tabular-nums">
                      {lang === 'hi' ? 'किराना डिलीवरी:' : 'Grocery Delivery:'}{' '}
                      {storeSettings.groceryDeliveryCharge === 0
                        ? lang === 'hi'
                          ? 'फ्री'
                          : 'FREE'
                        : `₹${storeSettings.groceryDeliveryCharge}`}
                    </span>
                    <span className="text-xs font-semibold text-[#092C68] tabular-nums">
                      {lang === 'hi' ? 'रेस्टोरेंट डिलीवरी:' : 'Restaurant Delivery:'}{' '}
                      {storeSettings.restaurantDeliveryCharge === 0
                        ? lang === 'hi'
                          ? 'फ्री'
                          : 'FREE'
                        : `₹${storeSettings.restaurantDeliveryCharge}`}
                    </span>
                  </div>
                </div>

                {isSuperAdmin && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setActiveTab('restaurants')}
                      className="px-3.5 py-2 rounded-xl border border-[#FFD9AE] bg-[#FFF7E9] hover:bg-[#FFEAD0] text-[#092C68] text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'रेस्टोरेंट समय (Timings)' : 'Restaurant Timings'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('delivery')}
                      className="px-3.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] hover:bg-[#FFEAD0] text-[#092C68] text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'डिलीवरी चार्ज बदलें' : 'Edit Delivery Charges'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="px-3.5 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'वेबसाइट सेटिंग्स' : 'Website Settings'}
                    </button>
                  </div>
                )}
              </div>

              {/* 6 Key Metric KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('grocery')}
                  className="bg-white border border-[#EADFCB] hover:border-[#092C68] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#666666]">
                    {lang === 'hi' ? 'पैकेज्ड किराना' : 'Packaged Grocery'}
                  </div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092C68] tabular-nums mt-1">
                    {kpis.totalGrocery}
                  </div>
                  <div className="text-[11px] font-semibold text-[#1685E8] mt-1">
                    {lang === 'hi' ? 'प्रबंधन खोलें →' : 'Manage packaged →'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('loose_grocery')}
                  className="bg-white border border-[#EADFCB] hover:border-[#218838] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#666666]">
                    {lang === 'hi' ? 'खुला किराना व सब्ज़ियाँ' : 'Loose Grocery & Essentials'}
                  </div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#218838] tabular-nums mt-1">
                    {kpis.totalLooseGrocery}
                  </div>
                  <div className="text-[11px] font-semibold text-[#218838] mt-1">
                    {lang === 'hi' ? 'तौल व दाम बदलें →' : 'Manage weights & rates →'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('restaurants')}
                  className="bg-white border border-[#EADFCB] hover:border-[#FF8500] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#666666]">
                    {lang === 'hi' ? 'कुल रेस्टोरेंट' : 'Total Restaurants'}
                  </div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092C68] tabular-nums mt-1">
                    {kpis.totalRestaurants}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-700 mt-1 tabular-nums">
                    {kpis.openRestaurants}{' '}
                    {lang === 'hi' ? 'अभी खुले हैं' : 'currently open'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('foods')}
                  className="bg-white border border-[#EADFCB] hover:border-[#FF8500] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#666666]">
                    {lang === 'hi' ? 'कुल रेस्टोरेंट डिश' : 'Total Restaurant Food Items'}
                  </div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092C68] tabular-nums mt-1">
                    {kpis.totalFoods}
                  </div>
                  <div className="text-[11px] font-semibold text-[#FF8500] mt-1">
                    {lang === 'hi' ? 'डिश जोड़ें/संपादित करें →' : 'Manage dishes →'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => isSuperAdmin && setActiveTab('categories')}
                  className="bg-white border border-[#EADFCB] hover:border-[#092C68] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#666666]">
                    {lang === 'hi' ? 'कुल कैटेगरी' : 'Total Categories'}
                  </div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092C68] tabular-nums mt-1">
                    {kpis.totalCategories}
                  </div>
                  <div className="text-[11px] font-semibold text-[#666666] mt-1">
                    {lang === 'hi' ? 'किराना व रेस्टोरेंट' : 'Grocery & Restaurants'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('stock')}
                  className="bg-white border border-emerald-200 hover:border-emerald-500 rounded-2xl p-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-emerald-700">
                    {lang === 'hi' ? 'उपलब्ध आइटम' : 'Available Products'}
                  </div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-emerald-700 tabular-nums mt-1">
                    {kpis.totalAvailable}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-700 mt-1">
                    {lang === 'hi' ? 'स्टॉक में चालू' : 'Active in catalog'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('stock')}
                  className="bg-white border border-red-200 hover:border-red-500 rounded-2xl p-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-red-700">
                    {lang === 'hi' ? 'आउट-ऑफ़-स्टॉक / बंद' : 'Out-of-Stock Products'}
                  </div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-red-700 tabular-nums mt-1">
                    {kpis.totalOutOfStock}
                  </div>
                  <div className="text-[11px] font-semibold text-red-700 mt-1">
                    {lang === 'hi' ? 'स्टॉक अपडेट करें →' : 'Update stock →'}
                  </div>
                </button>

                {isSuperAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ads')}
                      className="bg-white border border-[#FFD9AE] hover:border-[#FF8500] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#FF8500]">
                        {lang === 'hi' ? 'प्रायोजित विज्ञापन' : 'Sponsored Ads'}
                      </div>
                      <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092C68] tabular-nums mt-1">
                        {marketingKpis.activeAds}
                      </div>
                      <div className="text-[11px] font-semibold text-[#FF8500] mt-1 tabular-nums">
                        {marketingKpis.pendingAds > 0
                          ? lang === 'hi'
                            ? `${marketingKpis.pendingAds} अनुरोध लंबित →`
                            : `${marketingKpis.pendingAds} pending approval →`
                          : lang === 'hi'
                          ? 'विज्ञापन व मूल्य देखें →'
                          : 'Manage ads & pricing →'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('offers')}
                      className="bg-white border border-[#EADFCB] hover:border-[#092C68] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#666666]">
                        {lang === 'hi' ? 'सक्रिय ऑफ़र व कूपन' : 'Active Offers & Coupons'}
                      </div>
                      <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092C68] tabular-nums mt-1">
                        {marketingKpis.activeOffers}
                      </div>
                      <div className="text-[11px] font-semibold text-[#1685E8] mt-1">
                        {lang === 'hi' ? 'ऑफ़र बनाएँ/प्रबंधित करें →' : 'Manage offers →'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('owners')}
                      className="bg-white border border-[#EADFCB] hover:border-[#092C68] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#666666]">
                        {lang === 'hi' ? 'रेस्टोरेंट ओनर प्रबंधन' : 'Restaurant Owner Management'}
                      </div>
                      <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092C68] tabular-nums mt-1">
                        {adminList.filter((a) => isRestaurantOwnerRole(a.role)).length}
                      </div>
                      <div className="text-[11px] font-semibold text-[#FF8500] mt-1">
                        {lang === 'hi' ? 'ओनर अकाउंट व आमंत्रण →' : 'Manage owners & invites →'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('subscriptions')}
                      className="bg-white border border-[#FFD9AE] hover:border-[#FF8500] rounded-2xl p-4 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#092C68] flex items-center gap-1">
                        <Crown className="w-3.5 h-3.5 text-[#FF8500]" />
                        <span>{lang === 'hi' ? 'सक्रिय सदस्यताएँ' : 'Active Subscriptions'}</span>
                      </div>
                      <div className="font-display font-extrabold text-2xl sm:text-3xl text-emerald-700 tabular-nums mt-1">
                        {marketingKpis.activeSubs}
                      </div>
                      <div className="text-[11px] font-semibold text-[#FF8500] mt-1 tabular-nums">
                        {marketingKpis.expiredSubs > 0
                          ? lang === 'hi'
                            ? `${marketingKpis.expiredSubs} समाप्त · प्लान प्रबंधित करें →`
                            : `${marketingKpis.expiredSubs} expired · Manage plans →`
                          : lang === 'hi'
                          ? 'सदस्यता व स्लॉट प्रबंधित करें →'
                          : 'Assign plans & slots →'}
                      </div>
                    </button>
                  </>
                )}
              </div>

              {isSuperAdmin && marketingKpis.pendingAds > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Megaphone className="w-5 h-5 text-[#FF8500] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-display font-bold text-sm text-[#092C68]">
                        {lang === 'hi'
                          ? `${marketingKpis.pendingAds} नए रेस्टोरेंट प्रायोजन अनुरोध लंबित हैं`
                          : `${marketingKpis.pendingAds} pending restaurant sponsorship request(s)`}
                      </div>
                      <p className="text-xs text-[#555555] mt-0.5">
                        {lang === 'hi'
                          ? 'समीक्षा करने और उन्हें सक्रिय करने के लिए विज्ञापन व प्रायोजन खोलें।'
                          : 'Open Ads & Sponsorships to review, approve, and activate them.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ads')}
                    className="px-4 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {lang === 'hi' ? 'अनुरोध देखें' : 'Review Ad Requests'}
                  </button>
                </div>
              )}

              {/* Price Review Alert if any CSV dishes still have missing prices */}
              {kpis.reviewNeededCount > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-display font-bold text-sm text-[#092C68]">
                        {lang === 'hi'
                          ? `${kpis.reviewNeededCount} रेस्टोरेंट डिश की कीमत समीक्षा के लिए चिह्नित है`
                          : `${kpis.reviewNeededCount} restaurant dish(es) flagged for price review`}
                      </div>
                      <p className="text-xs text-[#555555] mt-0.5">
                        {lang === 'hi'
                          ? 'आप रेस्टोरेंट फूड टैब में जाकर इनकी कीमत तुरंत अपडेट कर सकते हैं।'
                          : 'You can verify and set prices anytime in the Restaurant Food tab.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('foods')}
                    className="px-4 py-2 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {lang === 'hi' ? 'डिश कीमत देखें' : 'Review Dishes'}
                  </button>
                </div>
              )}

              {/* Quick Jump Section Shortcuts */}
              <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5">
                <h3 className="font-display font-bold text-sm text-[#092C68] mb-3">
                  {lang === 'hi' ? 'त्वरित प्रबंधन विकल्प' : 'Quick Management Actions'}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {visibleNavItems
                    .filter((item) => item.id !== 'overview')
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (item.id !== 'foods') {
                            setFoodInitRestId(undefined);
                          }
                          setActiveTab(item.id);
                        }}
                        className="p-3 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] border border-[#EADFCB] text-left flex items-center gap-2.5 text-xs sm:text-sm font-display font-bold text-[#092C68] cursor-pointer transition-colors"
                      >
                        <span className="text-[#FF8500]">{item.icon}</span>
                        <span className="truncate">
                          {lang === 'hi' ? item.labelHi : item.labelEn}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. GROCERY MANAGEMENT */}
          {activeTab === 'grocery' && (
            <AdminGroceryManager lang={lang} isSuperAdmin={isSuperAdmin} />
          )}

          {/* 2B. LOOSE GROCERY & DAILY ESSENTIALS MANAGEMENT */}
          {activeTab === 'loose_grocery' && (
            <AdminLooseGroceryManager lang={lang} isSuperAdmin={isSuperAdmin} />
          )}

          {/* 3. RESTAURANT MANAGEMENT */}
          {activeTab === 'restaurants' && (
            <AdminRestaurantManager
              lang={lang}
              isSuperAdmin={isSuperAdmin}
              onManageFood={(restId) => {
                setFoodInitRestId(restId);
                setActiveTab('foods');
              }}
            />
          )}

          {/* 3B. RESTAURANT OWNER MANAGEMENT */}
          {activeTab === 'owners' && isSuperAdmin && (
            <AdminRestaurantOwnersManager lang={lang} />
          )}

          {/* 3C. SUBSCRIPTIONS & SPONSORED ACCESS */}
          {activeTab === 'subscriptions' && isSuperAdmin && (
            <AdminSubscriptionsManager lang={lang} />
          )}

          {/* 4. RESTAURANT FOOD MANAGEMENT */}
          {activeTab === 'foods' && (
            <AdminFoodManager
              lang={lang}
              isSuperAdmin={isSuperAdmin}
              initialRestaurantId={foodInitRestId}
            />
          )}

          {/* 4B. ADVERTISEMENTS & SPONSORSHIPS */}
          {activeTab === 'ads' && isSuperAdmin && <AdminAdsManager lang={lang} />}

          {/* 4C. OFFERS & COUPONS */}
          {activeTab === 'offers' && isSuperAdmin && <AdminOffersManager lang={lang} />}

          {/* 5. CATEGORY MANAGEMENT */}
          {activeTab === 'categories' && (
            <CategoriesPanel lang={lang} isSuperAdmin={isSuperAdmin} />
          )}

          {/* 6. UNIFIED STOCK CONTROL */}
          {activeTab === 'stock' && <StockControlPanel lang={lang} />}

          {/* 7. DELIVERY CHARGE SETTINGS */}
          {activeTab === 'delivery' && (
            <DeliverySettingsPanel lang={lang} isSuperAdmin={isSuperAdmin} />
          )}

          {/* 8. ORDER MANAGEMENT */}
          {activeTab === 'orders' && <OrdersManagerPanel lang={lang} />}

          {/* 9. WEBSITE SETTINGS & MANAGE ADMINS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <WebsiteSettingsPanel lang={lang} isSuperAdmin={isSuperAdmin} />

              {isSuperAdmin && (
                <div className="space-y-4 max-w-3xl pt-2 border-t border-[#EADFCB]">
                  <h3 className="font-display font-extrabold text-base text-[#092C68]">
                    {lang === 'hi'
                      ? 'एडमिन और स्टाफ अनुमतियाँ'
                      : 'Admin & Staff Access Control'}
                  </h3>

                  {/* Protected Primary Super Admin */}
                  <div className="bg-white border-2 border-[#092C68] rounded-2xl p-4 sm:p-5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF8500]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'hi'
                          ? 'प्रोटेक्टेड प्राइमरी सुपर एडमिन'
                          : 'Protected Primary Super Admin'}
                      </span>
                    </div>
                    <div className="font-display font-extrabold text-base text-[#092C68] mt-1 break-all">
                      {SUPER_ADMIN_EMAIL}
                    </div>
                    <p className="text-xs text-[#666666] mt-0.5">
                      {lang === 'hi'
                        ? 'इस अकाउंट को कभी हटाया या लॉक नहीं किया जा सकता और इसके पास सभी अधिकार हैं।'
                        : 'Full Super Admin control. Cannot be removed or downgraded.'}
                    </p>
                  </div>

                  {/* Add Staff or Admin Form */}
                  <form
                    onSubmit={handleAddAdmin}
                    className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3"
                  >
                    <h4 className="font-display font-bold text-sm text-[#092C68]">
                      {lang === 'hi'
                        ? 'नया स्टाफ या एडमिन Gmail जोड़ें'
                        : 'Add Team Member Gmail'}
                    </h4>
                    <p className="text-xs text-[#666666]">
                      {lang === 'hi'
                        ? 'स्टाफ केवल स्टॉक, रेस्टोरेंट खुला/बंद स्थिति और ऑर्डर स्टेटस अपडेट कर सकते हैं — दाम या डिलीवरी सेटिंग नहीं।'
                        : 'Staff members can update stock availability, restaurant open/closed toggles, and order statuses — they cannot change prices, categories, or delivery settings.'}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="email"
                        required
                        maxLength={160}
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="team@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                      />
                      <input
                        type="text"
                        maxLength={80}
                        value={newAdminLabel}
                        onChange={(e) => setNewAdminLabel(e.target.value)}
                        placeholder={
                          lang === 'hi'
                            ? 'नाम / भूमिका (वैकल्पिक)'
                            : 'Name / Note (optional)'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                      />
                      <select
                        value={
                          newAdminRole === 'super_admin' && !isPrimarySuperAdmin
                            ? 'staff'
                            : newAdminRole
                        }
                        onChange={(e) => setNewAdminRole(e.target.value as AdminRole)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none focus:border-[#092C68]"
                      >
                        <option value="staff">
                          {lang === 'hi' ? 'स्टाफ (केवल स्टॉक/ऑर्डर)' : 'Staff (Stock & Orders)'}
                        </option>
                        <option value="restaurant_owner">
                          {lang === 'hi'
                            ? 'रेस्टोरेंट ओनर एडमिन (स्वयं का रेस्टोरेंट)'
                            : 'Restaurant Owner Admin (Own Restaurant)'}
                        </option>
                        {isPrimarySuperAdmin && (
                          <option value="super_admin">
                            {lang === 'hi' ? 'सुपर एडमिन (पूर्ण नियंत्रण)' : 'Super Admin (Full Control)'}
                          </option>
                        )}
                      </select>
                    </div>

                    {isRestaurantOwnerRole(newAdminRole) && (
                      <div>
                        <label className="block text-xs font-bold text-[#092C68] mb-1">
                          {lang === 'hi'
                            ? 'रेस्टोरेंट चुनें*'
                            : 'Assign to Restaurant*'}
                        </label>
                        <select
                          required
                          value={newAdminRestId}
                          onChange={(e) => setNewAdminRestId(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none focus:border-[#092C68]"
                        >
                          {allRestaurants.map((r) => (
                            <option key={r.id} value={r.id}>
                              {lang === 'hi' ? r.nameHi || r.name : r.name} ({r.id})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {adminFeedback && (
                      <p
                        className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                          adminFeedback.type === 'ok'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}
                      >
                        {adminFeedback.text}
                      </p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={adminActionBusy}
                        className="px-5 py-2.5 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>
                          {adminActionBusy
                            ? lang === 'hi'
                              ? 'जोड़ा जा रहा है...'
                              : 'Adding...'
                            : lang === 'hi'
                            ? 'टीम सदस्य जोड़ें'
                            : 'Add Member'}
                        </span>
                      </button>
                    </div>
                  </form>

                  {/* Dynamic Firestore Admins List */}
                  <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3">
                    <h4 className="font-display font-bold text-sm text-[#092C68]">
                      {lang === 'hi'
                        ? 'स्वीकृत स्टाफ व एडमिन सूची'
                        : 'Approved Staff & Admin List'}
                    </h4>

                    {adminsLoading ? (
                      <p className="text-xs text-[#666666] py-2">
                        {lang === 'hi' ? 'लोड हो रहा है...' : 'Loading admins...'}
                      </p>
                    ) : adminList.length === 0 ? (
                      <p className="text-xs text-[#666666] py-2">
                        {lang === 'hi'
                          ? 'अभी कोई अतिरिक्त स्टाफ या एडमिन नहीं जोड़ा गया है।'
                          : 'No additional staff or admin Gmails added yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {adminList.map((entry) => (
                          <div
                            key={entry.email}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FFF7E9] border border-[#EADFCB]"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-display font-bold text-sm text-[#092C68] break-all">
                                  {entry.email}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                    entry.role === 'super_admin'
                                      ? 'bg-[#092C68] text-white'
                                      : isRestaurantOwnerRole(entry.role)
                                      ? 'bg-[#FF8500] text-white'
                                      : 'bg-white border border-[#EADFCB] text-[#092C68]'
                                  }`}
                                >
                                  {entry.role === 'super_admin'
                                    ? lang === 'hi'
                                      ? 'सुपर एडमिन'
                                      : 'Super Admin'
                                    : isRestaurantOwnerRole(entry.role)
                                    ? lang === 'hi'
                                      ? 'रेस्टोरेंट ओनर'
                                      : 'Restaurant Owner'
                                    : lang === 'hi'
                                    ? 'स्टाफ'
                                    : 'Staff'}
                                </span>
                                {isRestaurantOwnerRole(entry.role) && entry.restaurantId && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-[#FFD9AE] text-[10px] font-bold text-[#092C68]">
                                    {allRestaurants.find((r) => r.id === entry.restaurantId)?.name ||
                                      entry.restaurantId}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#666666] mt-0.5">
                                {[
                                  entry.label,
                                  entry.addedByEmail
                                    ? `${lang === 'hi' ? 'द्वारा जोड़ा गया:' : 'Added by'} ${entry.addedByEmail}`
                                    : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={adminActionBusy}
                              onClick={() => void handleRemoveAdmin(entry.email)}
                              className="px-3 py-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'हटाएँ' : 'Remove'}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
