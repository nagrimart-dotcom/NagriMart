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
  Droplets,
  Flame,
  FolderTree,
  Layers,
  LayoutDashboard,
  Lock,
  Megaphone,
  Package,
  Percent,
  Scale,
  Settings,
  Shield,
  Store,
  Sunrise,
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
  GlobalRestaurantDiscountPricingPanel,
  OrdersManagerPanel,
  StockControlPanel,
  WebsiteSettingsPanel,
} from './admin/AdminCatalogAndSettings';
import { AdminFoodManager } from './admin/AdminFoodManager';
import { AdminFoodAddonsManager } from './admin/AdminFoodAddonsManager';
import { AdminGroceryManager } from './admin/AdminGroceryManager';
import { AdminLooseGroceryManager } from './admin/AdminLooseGroceryManager';
import { AdminStreetFoodManager } from './admin/AdminStreetFoodManager';
import { AdminBreakfastManager } from './admin/AdminBreakfastManager';
import { AdminOffersManager } from './admin/AdminOffersManager';
import { AdminRestaurantManager } from './admin/AdminRestaurantManager';
import { AdminRestaurantOwnersManager } from './admin/AdminRestaurantOwnersManager';
import { AdminSmartComboManager } from './admin/AdminSmartComboManager';
import { AdminSubscriptionsManager } from './admin/AdminSubscriptionsManager';
import { RestaurantPartnerPortal } from './admin/RestaurantPartnerPortal';
import { ThemeSwitcher } from './ThemeSwitcher';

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
  | 'street_food'
  | 'breakfast'
  | 'restaurants'
  | 'owners'
  | 'subscriptions'
  | 'foods'
  | 'food_addons'
  | 'ads'
  | 'offers'
  | 'smart_combos'
  | 'categories'
  | 'stock'
  | 'delivery'
  | 'global_discount'
  | 'orders'
  | 'settings';

export function AdminDashboardModal({ lang, onClose }: AdminDashboardModalProps) {
  const { user, isAdmin, isSuperAdmin, isRestaurantAdmin } = useAuth();
  const {
    allGroceryItems,
    allLooseGroceryItems,
    allStreetFoodItems,
    allBreakfastItems,
    allRestaurants,
    allCategories,
    allFoodAddons,
    storeSettings,
  } = useStoreConfig();
  const {
    adminSponsoredAds,
    allOffers,
    allSubscriptionsMap,
    evaluatedAllCombos,
    nowMs,
  } = useMarketing();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [visitedTabs, setVisitedTabs] = useState<Set<AdminTab>>(() => new Set(['overview']));
  const [foodInitRestId, setFoodInitRestId] = useState<string | undefined>(undefined);

  const selectTab = (tab: AdminTab, foodRestId?: string) => {
    if (foodRestId !== undefined) {
      setFoodInitRestId(foodRestId);
    } else if (tab !== 'foods') {
      setFoodInitRestId(undefined);
    }
    setVisitedTabs((prev) => {
      if (prev.has(tab)) return prev;
      const next = new Set(prev);
      next.add(tab);
      return next;
    });
    setActiveTab(tab);
  };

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
    const totalStreetFood = allStreetFoodItems.length;
    const totalBreakfast = allBreakfastItems.length;
    const totalRestaurants = allRestaurants.length;
    const openRestaurants = allRestaurants.filter((r) => r.enabled && r.isOpen).length;
    const allFoods = allRestaurants.flatMap((r) => r.allMenu);
    const totalFoods = allFoods.length;
    const totalCategories = allCategories.filter((c) => !c.deleted).length;

    const availGrocery = allGroceryItems.filter((g) => g.available && g.enabled).length;
    const availLoose = allLooseGroceryItems.filter((g) => g.available && g.enabled).length;
    const availStreetFood = allStreetFoodItems.filter((s) => s.available && s.enabled).length;
    const availBreakfast = allBreakfastItems.filter((b) => b.available && b.enabled).length;
    const availFoods = allFoods.filter((f) => f.available && f.enabled).length;
    const totalAvailable = availGrocery + availLoose + availStreetFood + availBreakfast + availFoods;

    const outGrocery = allGroceryItems.filter((g) => !g.available || !g.enabled).length;
    const outLoose = allLooseGroceryItems.filter((g) => !g.available || !g.enabled).length;
    const outStreetFood = allStreetFoodItems.filter((s) => !s.available || !s.enabled).length;
    const outBreakfast = allBreakfastItems.filter((b) => !b.available || !b.enabled).length;
    const outFoods = allFoods.filter((f) => !f.available || !f.enabled).length;
    const totalOutOfStock = outGrocery + outLoose + outStreetFood + outBreakfast + outFoods;

    const reviewNeededCount = allFoods.filter(
      (f) => f.needsPriceReview || f.f === null || f.f === undefined
    ).length;

    return {
      totalGrocery,
      totalLooseGrocery,
      totalStreetFood,
      totalBreakfast,
      totalRestaurants,
      openRestaurants,
      totalFoods,
      totalCategories,
      totalAvailable,
      totalOutOfStock,
      reviewNeededCount,
    };
  }, [allGroceryItems, allLooseGroceryItems, allStreetFoodItems, allBreakfastItems, allRestaurants, allCategories]);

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
    const publishedCombos = evaluatedAllCombos.filter((c) => c.combo.isPublished).length;
    const liveCombos = evaluatedAllCombos.filter((c) => c.isLiveAvailable).length;
    return {
      pendingAds,
      activeAds,
      activeOffers,
      activeSubs,
      expiredSubs,
      publishedCombos,
      liveCombos,
    };
  }, [adminSponsoredAds, allOffers, allRestaurants, allSubscriptionsMap, evaluatedAllCombos, nowMs]);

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
      id: 'street_food',
      labelEn: 'Street Food',
      labelHi: 'स्ट्रीट फूड',
      icon: <Flame className="w-4 h-4 shrink-0 text-[#EC4899]" />,
      badge: kpis.totalStreetFood,
    },
    {
      id: 'breakfast',
      labelEn: 'Breakfast Management',
      labelHi: 'नाश्ता प्रबंधन',
      icon: <Sunrise className="w-4 h-4 shrink-0 text-[#EAB308]" />,
      badge: kpis.totalBreakfast,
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
      id: 'food_addons',
      labelEn: 'Food Add-ons',
      labelHi: 'फ़ूड ऐड-ऑन',
      icon: <Droplets className="w-4 h-4 shrink-0" />,
      badge: allFoodAddons.length || undefined,
      superAdminOnly: true,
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
      id: 'smart_combos',
      labelEn: 'Smart Combos',
      labelHi: 'स्मार्ट कॉम्बो',
      icon: <Layers className="w-4 h-4 shrink-0" />,
      badge: marketingKpis.liveCombos || marketingKpis.publishedCombos || undefined,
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
      id: 'global_discount',
      labelEn: 'Discount Pricing',
      labelHi: 'ग्लोबल डिस्काउंट',
      icon: <Percent className="w-4 h-4 shrink-0" />,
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
      <div className="bg-[#FAF6EF] dark:bg-[#0C1322] w-full sm:max-w-[96vw] xl:max-w-[1440px] h-[94dvh] sm:h-[92dvh] flex flex-col rounded-t-[24px] sm:rounded-[28px] border border-[#EAE4D8] dark:border-[#22304A] shadow-2xl overflow-hidden">
        {/* Top Admin Header */}
        <div className="bg-[#092558] dark:bg-[#091120] border-b border-transparent dark:border-[#1E2B45] text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[12px] bg-[#FF8500] text-white flex items-center justify-center shrink-0">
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
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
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

          <div className="flex items-center gap-2 shrink-0">
            <ThemeSwitcher lang={lang} variant="compact" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="w-10 h-10 rounded-[12px] bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation + Content Shell */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Mobile / Tablet Top Horizontal Navigation */}
          {!isPartnerOnlyView && (
            <div className="lg:hidden bg-white dark:bg-[#131C2E] border-b border-[#EAE4D8] dark:border-[#22304A] px-3 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto shrink-0">
              {visibleNavItems.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => selectTab(tab.id)}
                    className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border border-transparent dark:border-[#D4A44A] shadow-sm'
                        : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 border border-[#EAE4D8] dark:border-[#22304A] hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45]'
                    }`}
                  >
                    {tab.icon}
                    <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-white dark:bg-[#0C1322] text-[#092558] dark:text-slate-200 border border-[#EAE4D8] dark:border-[#22304A]'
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

          {/* Desktop Sidebar Navigation (1-Click Access to All Sections) */}
          {!isPartnerOnlyView && (
            <aside className="hidden lg:flex lg:flex-col lg:w-56 xl:w-64 bg-white dark:bg-[#131C2E] border-r border-[#EAE4D8] dark:border-[#22304A] p-3 gap-1 overflow-y-auto shrink-0">
              {visibleNavItems.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => selectTab(tab.id)}
                    className={`w-full px-3 py-2.5 rounded-[14px] text-xs xl:text-sm font-display font-bold flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border border-transparent dark:border-[#D4A44A] shadow-sm'
                        : 'bg-[#FAF6EF]/80 dark:bg-[#182235]/80 text-[#092558] dark:text-slate-200 hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-[#FF8500]">{tab.icon}</span>
                      <span className="truncate">{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
                    </span>
                    {tab.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums shrink-0 ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-white dark:bg-[#0C1322] text-[#092558] dark:text-slate-200 border border-[#EAE4D8] dark:border-[#22304A]'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </aside>
          )}

          {/* Section Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">
            {isPartnerOnlyView ? (
              <RestaurantPartnerPortal lang={lang} />
            ) : (
              <>
            {/* 1. DASHBOARD OVERVIEW */}
            <div className={activeTab === 'overview' ? 'block' : 'hidden'}>
              <div className="space-y-5">
                {/* Store & Delivery Live Banner */}
                <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'लाइव स्टोर स्थिति' : 'Live Storefront Status'}
                    </div>
                    <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                          storeSettings.orderingEnabled
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            storeSettings.orderingEnabled ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-[#FF8500]'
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
                      <span className="text-xs font-semibold text-[#092558] dark:text-slate-200 tabular-nums">
                        {lang === 'hi' ? 'किराना डिलीवरी:' : 'Grocery Delivery:'}{' '}
                        {storeSettings.groceryDeliveryCharge === 0
                          ? lang === 'hi'
                            ? 'फ्री'
                            : 'FREE'
                          : `₹${storeSettings.groceryDeliveryCharge}`}
                      </span>
                      <span className="text-xs font-semibold text-[#092558] dark:text-slate-200 tabular-nums">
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
                        onClick={() => selectTab('restaurants')}
                        className="px-3.5 py-2 rounded-full border border-[#FFD9AE] dark:border-[#63502A] bg-[#FAF6EF] dark:bg-[#1A1916] hover:bg-[#F2EAE0] dark:hover:bg-[#23201B] text-[#092558] dark:text-[#FFBF24] text-xs font-bold cursor-pointer transition-colors"
                      >
                        {lang === 'hi' ? 'रेस्टोरेंट समय (Timings)' : 'Restaurant Timings'}
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab('delivery')}
                        className="px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45] text-[#092558] dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                      >
                        {lang === 'hi' ? 'डिलीवरी चार्ज बदलें' : 'Edit Delivery Charges'}
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab('global_discount')}
                        className="px-3.5 py-2 rounded-full border border-[#FFD9AE] dark:border-[#63502A] bg-[#FAF6EF] dark:bg-[#1A1916] hover:bg-[#F2EAE0] dark:hover:bg-[#23201B] text-[#092558] dark:text-[#FFBF24] text-xs font-bold cursor-pointer transition-colors tabular-nums"
                      >
                        {storeSettings.globalRestaurantDiscountEnabled
                          ? `Discount Pricing: ON (${storeSettings.globalRestaurantDiscountPercent}%)`
                          : 'Discount Pricing: OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab('settings')}
                        className="px-3.5 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] hover:bg-[#081d47] dark:hover:bg-[#23407A] text-white text-xs font-bold cursor-pointer transition-colors"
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
                    onClick={() => selectTab('grocery')}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#D4A44A] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'पैकेज्ड किराना' : 'Packaged Grocery'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
                      {kpis.totalGrocery}
                    </div>
                    <div className="text-[11px] font-semibold text-[#1685E8] dark:text-[#60A5FA] mt-1">
                      {lang === 'hi' ? 'प्रबंधन खोलें →' : 'Manage packaged →'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('loose_grocery')}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-emerald-600 rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'खुला किराना व सब्ज़ियाँ' : 'Loose Grocery & Essentials'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#218838] dark:text-emerald-400 tabular-nums mt-1">
                      {kpis.totalLooseGrocery}
                    </div>
                    <div className="text-[11px] font-semibold text-[#218838] dark:text-emerald-400 mt-1">
                      {lang === 'hi' ? 'तौल व दाम बदलें →' : 'Manage weights & rates →'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('street_food')}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#EC4899] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#EC4899] dark:text-[#F472B6] tabular-nums mt-1">
                      {kpis.totalStreetFood}
                    </div>
                    <div className="text-[11px] font-semibold text-[#EC4899] dark:text-[#F472B6] mt-1">
                      {lang === 'hi' ? 'स्नैक्स व दाम जोड़ें →' : 'Manage snacks & stalls →'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('breakfast')}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#EAB308] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'सुबह का नाश्ता' : 'Morning Breakfast'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#CA8A04] dark:text-[#FACC15] tabular-nums mt-1">
                      {kpis.totalBreakfast}
                    </div>
                    <div className="text-[11px] font-semibold text-[#CA8A04] dark:text-[#FACC15] mt-1">
                      {lang === 'hi' ? 'नगरी नाश्ता सेंटर →' : 'Manage breakfast & timings →'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('restaurants')}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FF8500] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'कुल रेस्टोरेंट' : 'Total Restaurants'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
                      {kpis.totalRestaurants}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                      {kpis.openRestaurants}{' '}
                      {lang === 'hi' ? 'अभी खुले हैं' : 'currently open'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('foods')}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FF8500] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'कुल रेस्टोरेंट डिश' : 'Total Restaurant Food Items'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
                      {kpis.totalFoods}
                    </div>
                    <div className="text-[11px] font-semibold text-[#FF8500] mt-1">
                      {lang === 'hi' ? 'डिश जोड़ें/संपादित करें →' : 'Manage dishes →'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => isSuperAdmin && selectTab('categories')}
                    className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#D4A44A] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'कुल कैटेगरी' : 'Total Categories'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
                      {kpis.totalCategories}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] mt-1">
                      {lang === 'hi' ? 'किराना व रेस्टोरेंट' : 'Grocery & Restaurants'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('stock')}
                    className="bg-white dark:bg-[#131C2E] border border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-500 rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {lang === 'hi' ? 'उपलब्ध आइटम' : 'Available Products'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                      {kpis.totalAvailable}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                      {lang === 'hi' ? 'स्टॉक में चालू' : 'Active in catalog'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('stock')}
                    className="bg-white dark:bg-[#131C2E] border border-red-200 dark:border-red-800/60 hover:border-red-500 rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                      {lang === 'hi' ? 'आउट-ऑफ़-स्टॉक / बंद' : 'Out-of-Stock Products'}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-red-700 dark:text-red-400 tabular-nums mt-1">
                      {kpis.totalOutOfStock}
                    </div>
                    <div className="text-[11px] font-semibold text-red-700 dark:text-red-400 mt-1">
                      {lang === 'hi' ? 'स्टॉक अपडेट करें →' : 'Update stock →'}
                    </div>
                  </button>

                  {isSuperAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => selectTab('ads')}
                        className="bg-white dark:bg-[#131C2E] border border-[#FFD9AE] dark:border-[#63502A] hover:border-[#FF8500] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-[#FF8500]">
                          {lang === 'hi' ? 'प्रायोजित विज्ञापन' : 'Sponsored Ads'}
                        </div>
                        <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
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
                        onClick={() => selectTab('offers')}
                        className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#D4A44A] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                          {lang === 'hi' ? 'सक्रिय ऑफ़र व कूपन' : 'Active Offers & Coupons'}
                        </div>
                        <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
                          {marketingKpis.activeOffers}
                        </div>
                        <div className="text-[11px] font-semibold text-[#1685E8] dark:text-[#60A5FA] mt-1">
                          {lang === 'hi' ? 'ऑफ़र बनाएँ/प्रबंधित करें →' : 'Manage offers →'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectTab('smart_combos')}
                        className="bg-white dark:bg-[#131C2E] border border-[#FFD9AE] dark:border-[#63502A] hover:border-[#FF8500] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-[#092558] dark:text-white flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5 text-[#FF8500]" />
                          <span>{lang === 'hi' ? 'स्मार्ट कॉम्बो' : 'Smart Combos'}</span>
                        </div>
                        <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
                          {marketingKpis.liveCombos}
                        </div>
                        <div className="text-[11px] font-semibold text-[#FF8500] mt-1 tabular-nums">
                          {marketingKpis.publishedCombos} {lang === 'hi' ? 'प्रकाशित · कॉम्बो प्रबंधित करें →' : 'published · Manage combos →'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectTab('owners')}
                        className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#D4A44A] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                          {lang === 'hi' ? 'रेस्टोरेंट ओनर प्रबंधन' : 'Restaurant Owner Management'}
                        </div>
                        <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#092558] dark:text-white tabular-nums mt-1">
                          {adminList.filter((a) => isRestaurantOwnerRole(a.role)).length}
                        </div>
                        <div className="text-[11px] font-semibold text-[#FF8500] mt-1">
                          {lang === 'hi' ? 'ओनर अकाउंट व आमंत्रण →' : 'Manage owners & invites →'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectTab('subscriptions')}
                        className="bg-white dark:bg-[#131C2E] border border-[#FFD9AE] dark:border-[#63502A] hover:border-[#FF8500] rounded-[20px] p-4 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-[#092558] dark:text-white flex items-center gap-1">
                          <Crown className="w-3.5 h-3.5 text-[#FF8500]" />
                          <span>{lang === 'hi' ? 'सक्रिय सदस्यताएँ' : 'Active Subscriptions'}</span>
                        </div>
                        <div className="font-display font-extrabold text-2xl sm:text-3xl text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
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
                  <div className="bg-amber-50 dark:bg-[#1A1916] border border-amber-300 dark:border-[#63502A] rounded-[20px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Megaphone className="w-5 h-5 text-[#FF8500] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                          {lang === 'hi'
                            ? `${marketingKpis.pendingAds} नए रेस्टोरेंट प्रायोजन अनुरोध लंबित हैं`
                            : `${marketingKpis.pendingAds} pending restaurant sponsorship request(s)`}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                          {lang === 'hi'
                            ? 'समीक्षा करने और उन्हें सक्रिय करने के लिए विज्ञापन व प्रायोजन खोलें।'
                            : 'Open Ads & Sponsorships to review, approve, and activate them.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab('ads')}
                      className="px-4 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] hover:bg-[#081d47] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {lang === 'hi' ? 'अनुरोध देखें' : 'Review Ad Requests'}
                    </button>
                  </div>
                )}

                {/* Price Review Alert if any CSV dishes still have missing prices */}
                {kpis.reviewNeededCount > 0 && (
                  <div className="bg-amber-50 dark:bg-[#1A1916] border border-amber-300 dark:border-[#63502A] rounded-[20px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-[#FFBF24] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                          {lang === 'hi'
                            ? `${kpis.reviewNeededCount} रेस्टोरेंट डिश की कीमत समीक्षा के लिए चिह्नित है`
                            : `${kpis.reviewNeededCount} restaurant dish(es) flagged for price review`}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                          {lang === 'hi'
                            ? 'आप रेस्टोरेंट फूड टैब में जाकर इनकी कीमत तुरंत अपडेट कर सकते हैं।'
                            : 'You can verify and set prices anytime in the Restaurant Food tab.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab('foods')}
                      className="px-4 py-2 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {lang === 'hi' ? 'डिश कीमत देखें' : 'Review Dishes'}
                    </button>
                  </div>
                )}

                {/* Quick Jump Section Shortcuts */}
                <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5">
                  <h3 className="font-display font-bold text-sm text-[#092558] dark:text-white mb-3">
                    {lang === 'hi' ? 'त्वरित प्रबंधन विकल्प' : 'Quick Management Actions'}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {visibleNavItems
                      .filter((item) => item.id !== 'overview')
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.id)}
                          className="p-3 rounded-[14px] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45] border border-[#EAE4D8] dark:border-[#22304A] text-left flex items-center gap-2.5 text-xs sm:text-sm font-display font-bold text-[#092558] dark:text-slate-100 cursor-pointer transition-colors"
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
            </div>

            {/* 2. GROCERY MANAGEMENT */}
            {visitedTabs.has('grocery') && (
              <div className={activeTab === 'grocery' ? 'block' : 'hidden'}>
                <AdminGroceryManager lang={lang} isSuperAdmin={isSuperAdmin} />
              </div>
            )}

            {/* 2B. LOOSE GROCERY & DAILY ESSENTIALS MANAGEMENT */}
            {visitedTabs.has('loose_grocery') && (
              <div className={activeTab === 'loose_grocery' ? 'block' : 'hidden'}>
                <AdminLooseGroceryManager lang={lang} isSuperAdmin={isSuperAdmin} />
              </div>
            )}

            {/* 2C. STREET FOOD MANAGEMENT */}
            {visitedTabs.has('street_food') && (
              <div className={activeTab === 'street_food' ? 'block' : 'hidden'}>
                <AdminStreetFoodManager lang={lang} isSuperAdmin={isSuperAdmin} />
              </div>
            )}

            {/* 2D. MORNING BREAKFAST MANAGEMENT */}
            {visitedTabs.has('breakfast') && (
              <div className={activeTab === 'breakfast' ? 'block' : 'hidden'}>
                <AdminBreakfastManager lang={lang} isSuperAdmin={isSuperAdmin} />
              </div>
            )}

            {/* 3. RESTAURANT MANAGEMENT */}
            {visitedTabs.has('restaurants') && (
              <div className={activeTab === 'restaurants' ? 'block' : 'hidden'}>
                <AdminRestaurantManager
                  lang={lang}
                  isSuperAdmin={isSuperAdmin}
                  onManageFood={(restId) => selectTab('foods', restId)}
                />
              </div>
            )}

            {/* 3B. RESTAURANT OWNER MANAGEMENT */}
            {visitedTabs.has('owners') && isSuperAdmin && (
              <div className={activeTab === 'owners' ? 'block' : 'hidden'}>
                <AdminRestaurantOwnersManager lang={lang} />
              </div>
            )}

            {/* 3C. SUBSCRIPTIONS & SPONSORED ACCESS */}
            {visitedTabs.has('subscriptions') && isSuperAdmin && (
              <div className={activeTab === 'subscriptions' ? 'block' : 'hidden'}>
                <AdminSubscriptionsManager lang={lang} />
              </div>
            )}

            {/* 4. RESTAURANT FOOD MANAGEMENT */}
            {visitedTabs.has('foods') && (
              <div className={activeTab === 'foods' ? 'block' : 'hidden'}>
                <AdminFoodManager
                  lang={lang}
                  isSuperAdmin={isSuperAdmin}
                  initialRestaurantId={foodInitRestId}
                />
              </div>
            )}

            {/* 4A. FOOD ADD-ONS (UNIVERSAL WATER BOTTLES) */}
            {visitedTabs.has('food_addons') && isSuperAdmin && (
              <div className={activeTab === 'food_addons' ? 'block' : 'hidden'}>
                <AdminFoodAddonsManager lang={lang} isSuperAdmin={isSuperAdmin} />
              </div>
            )}

            {/* 4B. ADVERTISEMENTS & SPONSORSHIPS */}
            {visitedTabs.has('ads') && isSuperAdmin && (
              <div className={activeTab === 'ads' ? 'block' : 'hidden'}>
                <AdminAdsManager lang={lang} />
              </div>
            )}

            {/* 4C. OFFERS & COUPONS */}
            {visitedTabs.has('offers') && isSuperAdmin && (
              <div className={activeTab === 'offers' ? 'block' : 'hidden'}>
                <AdminOffersManager lang={lang} />
              </div>
            )}

            {/* 4D. SMART COMBOS */}
            {visitedTabs.has('smart_combos') && isSuperAdmin && (
              <div className={activeTab === 'smart_combos' ? 'block' : 'hidden'}>
                <AdminSmartComboManager lang={lang} />
              </div>
            )}

            {/* 5. CATEGORY MANAGEMENT */}
            {visitedTabs.has('categories') && (
              <div className={activeTab === 'categories' ? 'block' : 'hidden'}>
                <CategoriesPanel lang={lang} isSuperAdmin={isSuperAdmin} />
              </div>
            )}

            {/* 6. UNIFIED STOCK CONTROL */}
            {visitedTabs.has('stock') && (
              <div className={activeTab === 'stock' ? 'block' : 'hidden'}>
                <StockControlPanel lang={lang} />
              </div>
            )}

            {/* 7. DELIVERY CHARGE SETTINGS */}
            {visitedTabs.has('delivery') && (
              <div className={activeTab === 'delivery' ? 'block' : 'hidden'}>
                <DeliverySettingsPanel
                  lang={lang}
                  isSuperAdmin={isSuperAdmin}
                />
              </div>
            )}

            {/* 7B. GLOBAL RESTAURANT DISCOUNT PRICING */}
            {visitedTabs.has('global_discount') && isSuperAdmin && (
              <div className={activeTab === 'global_discount' ? 'block' : 'hidden'}>
                <GlobalRestaurantDiscountPricingPanel
                  lang={lang}
                  isSuperAdmin={isSuperAdmin}
                />
              </div>
            )}

            {/* 8. ORDER MANAGEMENT */}
            {visitedTabs.has('orders') && (
              <div className={activeTab === 'orders' ? 'block' : 'hidden'}>
                <OrdersManagerPanel lang={lang} />
              </div>
            )}

            {/* 9. WEBSITE SETTINGS & MANAGE ADMINS */}
            {visitedTabs.has('settings') && (
              <div className={activeTab === 'settings' ? 'block' : 'hidden'}>
                <div className="space-y-6">
                  <WebsiteSettingsPanel lang={lang} isSuperAdmin={isSuperAdmin} />

                  {isSuperAdmin && (
                    <div className="space-y-4 max-w-3xl pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                      <h3 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                        {lang === 'hi'
                          ? 'एडमिन और स्टाफ अनुमतियाँ'
                          : 'Admin & Staff Access Control'}
                      </h3>

                      {/* Protected Primary Super Admin */}
                      <div className="bg-white dark:bg-[#131C2E] border-2 border-[#092558] dark:border-[#D4A44A] rounded-[20px] p-4 sm:p-5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF8500]">
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'hi'
                              ? 'प्रोटेक्टेड प्राइमरी सुपर एडमिन'
                              : 'Protected Primary Super Admin'}
                          </span>
                        </div>
                        <div className="font-display font-extrabold text-base text-[#092558] dark:text-white mt-1 break-all">
                          {SUPER_ADMIN_EMAIL}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                          {lang === 'hi'
                            ? 'इस अकाउंट को कभी हटाया या लॉक नहीं किया जा सकता और इसके पास सभी अधिकार हैं।'
                            : 'Full Super Admin control. Cannot be removed or downgraded.'}
                        </p>
                      </div>

                      {/* Add Staff or Admin Form */}
                      <form
                        onSubmit={handleAddAdmin}
                        className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-3"
                      >
                        <h4 className="font-display font-bold text-sm text-[#092558] dark:text-white">
                          {lang === 'hi'
                            ? 'नया स्टाफ या एडमिन Gmail जोड़ें'
                            : 'Add Team Member Gmail'}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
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
                            className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                            className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                          />
                          <select
                            value={
                              newAdminRole === 'super_admin' && !isPrimarySuperAdmin
                                ? 'staff'
                                : newAdminRole
                            }
                            onChange={(e) => setNewAdminRole(e.target.value as AdminRole)}
                            className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                              {lang === 'hi'
                                ? 'रेस्टोरेंट चुनें*'
                                : 'Assign to Restaurant*'}
                            </label>
                            <select
                              required
                              value={newAdminRestId}
                              onChange={(e) => setNewAdminRestId(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                            className={`text-xs font-semibold px-3 py-2 rounded-[12px] border ${
                              adminFeedback.type === 'ok'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                                : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
                            }`}
                          >
                            {adminFeedback.text}
                          </p>
                        )}

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={adminActionBusy}
                            className="px-5 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
                      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-3">
                        <h4 className="font-display font-bold text-sm text-[#092558] dark:text-white">
                          {lang === 'hi'
                            ? 'स्वीकृत स्टाफ व एडमिन सूची'
                            : 'Approved Staff & Admin List'}
                        </h4>

                        {adminsLoading ? (
                          <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-2">
                            {lang === 'hi' ? 'लोड हो रहा है...' : 'Loading admins...'}
                          </p>
                        ) : adminList.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-2">
                            {lang === 'hi'
                              ? 'अभी कोई अतिरिक्त स्टाफ या एडमिन नहीं जोड़ा गया है।'
                              : 'No additional staff or admin Gmails added yet.'}
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {adminList.map((entry) => (
                              <div
                                key={entry.email}
                                className="flex items-center justify-between gap-3 p-3 rounded-[14px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A]"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-display font-bold text-sm text-[#092558] dark:text-white break-all">
                                      {entry.email}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                        entry.role === 'super_admin'
                                          ? 'bg-[#092558] dark:bg-[#1B3261] text-white'
                                          : isRestaurantOwnerRole(entry.role)
                                          ? 'bg-[#FF8500] text-white'
                                          : 'bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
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
                                      <span className="px-2 py-0.5 rounded-full bg-[#FAF6EF] dark:bg-[#1A1916] border border-[#FFD9AE] dark:border-[#63502A] text-[10px] font-bold text-[#092558] dark:text-[#FFBF24]">
                                        {allRestaurants.find((r) => r.id === entry.restaurantId)?.name ||
                                          entry.restaurantId}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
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
                                  className="px-3 py-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-red-950/40 hover:bg-red-50 dark:hover:bg-red-950/70 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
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
              </div>
            )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
