import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { placeCustomerOrderWithHistory } from '../services/recentOrders';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Clock,
  Globe,
  Heart,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircle,
  Search,
  Shield,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sunrise,
  Tag,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import {
  CAT_HI,
  DISH_HI,
  EMOJI,
  GROCERY_PHOTOS,
  MenuItem,
  SHOP_HI,
  SHOPS,
  STR,
} from '../data/nagriData';
import { formatLocation, LangCode, useAuth } from '../contexts/AuthContext';
import {
  adHasPlacement,
  CartEvaluationEntry,
  PromotionalOffer,
  SponsoredAd,
  useMarketing,
} from '../contexts/MarketingContext';
import {
  BreakfastCatalogItem,
  calculateDeliverySummary,
  GroceryCatalogItem,
  LiveRestaurantFood,
  LooseGroceryItem,
  RestaurantFoodType,
  StreetFoodCatalogItem,
  useStoreConfig,
} from '../contexts/StoreConfigContext';
import {
  calculateLoosePrice,
  formatLoosePrice,
  formatLooseQuantityLabel,
  LoosePresetOption,
  isCompatibleUnit,
  isLooseUnit,
  LooseUnit,
} from '../data/looseGroceryData';
import {
  DEFAULT_BISLERI_IMAGE_URL,
  isAddonCartItemId,
  makeAddonCartItemId,
  parseAddonIdFromCartItemId,
} from '../data/foodAddonsData';
import {
  DEFAULT_BREAKFAST_CLOSE_TIME,
  DEFAULT_BREAKFAST_CLOSED_MSG_EN,
  DEFAULT_BREAKFAST_CLOSED_MSG_HI,
  DEFAULT_BREAKFAST_OPEN_TIME,
  formatHHMM12h,
  resolveRestaurantScheduleStatus,
  resolveVendorScheduleStatus,
  RestaurantScheduleResolution,
} from '../utils/businessHours';
import {
  calculateComboSellerAllocations,
  ComboSellerAllocation,
  EvaluatedSmartCombo,
  mergeSellerAllocations,
  OrderComboSummary,
  OrderStockDeduction,
} from '../data/smartComboData';
import {
  buildWhatsAppOrderMessage,
  generateDeliveryOtp,
  isPizzaCornerPizzaItem,
  PIZZA_BOX_PACKING_CHARGE_PER_PIZZA,
  WhatsAppOrderItemInput,
} from '../utils/whatsappOrder';
import {
  filterMenuByFoodPreference,
  filterRestaurantsByFoodPreference,
} from '../utils/foodPreferenceFilter';
import {
  calculateGlobalRestaurantRegularPrice,
  resolveRestaurantDisplayRegularPrice,
} from '../utils/displayPrice';
import { NagriBrandLogo } from './NagriBrandLogo';
import { HomeSection } from './HomeSection';
import { FoodDietBadgeOverlay } from './FoodDietBadgeOverlay';
import { LooseGroceryCard } from './LooseGroceryCard';
import {
  NonVegComingSoonView,
  RestaurantPreferenceSelector,
} from './RestaurantPreferenceView';
import { SiteFooter } from './SiteFooter';
import { ThemeSwitcher } from './ThemeSwitcher';
import { PWAInstallMenuButton } from './PWAInstallPrompt';
import {
  makeWishlistKey,
  MobileBottomNav,
  MobileFilterSheet,
  MobileFilterState,
  MobileNavTab,
  MobileProductCard,
  MobilePromoBanner,
  MobileRestaurantGrid,
  OffersPageView,
  WishlistPageView,
} from './mobile/MobileShoppingViews';
import { CategoriesPage } from './mobile/CategoriesPage';

type ViewState =
  | { v: 'home' }
  | { v: 'rests'; pref?: RestaurantFoodType }
  | { v: 'categories' }
  | { v: 'offers' }
  | { v: 'wishlist' }
  | { v: 'shop'; s: string; c?: string; pref?: RestaurantFoodType; vendor?: string };

interface LiveShopView {
  id: string;
  name: string;
  nameHi?: string;
  logo: string;
  description?: string;
  coverImageUrl?: string;
  phone?: string;
  address?: string;
  foodType?: RestaurantFoodType;
  isOpen: boolean;
  scheduleStatus?: RestaurantScheduleResolution;
  menu: Array<GroceryCatalogItem | StreetFoodCatalogItem | LiveRestaurantFood | MenuItem>;
  photos: Record<string, string>;
  catImg?: Record<string, string>;
}

function formatWaPhoneDisplay(digits: string): string {
  const clean = digits.replace(/[^0-9]/g, '');
  if (clean.length === 12 && clean.startsWith('91')) {
    return `+91 ${clean.slice(2, 7)} ${clean.slice(7)}`;
  }
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return clean ? `+${clean}` : '+91 62636 08042';
}

function parsePathToView(pathname: string, search = ''): ViewState {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/restaurants') return { v: 'rests' };
  if (clean === '/restaurants/veg') return { v: 'rests', pref: 'veg' };
  if (clean === '/restaurants/non-veg') return { v: 'rests', pref: 'non_veg' };
  if (clean === '/categories') return { v: 'categories' };
  if (clean === '/offers') return { v: 'offers' };
  if (clean === '/wishlist') return { v: 'wishlist' };
  const parts = clean.split('/').filter(Boolean);
  if (parts[0] === 'shop' && parts[1]) {
    const shopSlug = decodeURIComponent(parts[1]);
    const params = new URLSearchParams(search);
    const rawPref = params.get('pref');
    const pref: RestaurantFoodType | undefined =
      shopSlug !== 'grocery' &&
      shopSlug !== 'street_food' &&
      shopSlug !== 'morning_breakfast' &&
      (rawPref === 'veg' || rawPref === 'non_veg')
        ? rawPref
        : undefined;
    const rawVendor = params.get('vendor')?.trim();
    const vendor =
      (shopSlug === 'street_food' || shopSlug === 'morning_breakfast') && rawVendor
        ? rawVendor
        : undefined;
    return {
      v: 'shop',
      s: shopSlug,
      ...(parts[2] ? { c: decodeURIComponent(parts[2]) } : {}),
      ...(pref ? { pref } : {}),
      ...(vendor ? { vendor } : {}),
    };
  }
  return { v: 'home' };
}

function viewToPath(st: ViewState): string {
  if (st.v === 'rests') {
    if (st.pref === 'veg') return '/restaurants/veg';
    if (st.pref === 'non_veg') return '/restaurants/non-veg';
    return '/restaurants';
  }
  if (st.v === 'categories') return '/categories';
  if (st.v === 'offers') return '/offers';
  if (st.v === 'wishlist') return '/wishlist';
  if (st.v === 'shop') {
    const base = st.c
      ? `/shop/${encodeURIComponent(st.s)}/${encodeURIComponent(st.c)}`
      : `/shop/${encodeURIComponent(st.s)}`;
    if (st.pref && st.s !== 'grocery' && st.s !== 'street_food' && st.s !== 'morning_breakfast') {
      return `${base}?pref=${st.pref}`;
    }
    if (st.vendor && (st.s === 'street_food' || st.s === 'morning_breakfast')) {
      return `${base}?vendor=${encodeURIComponent(st.vendor)}`;
    }
    return base;
  }
  return '/';
}

interface CustomItemRecord {
  id: string;
  text: string;
}

interface LooseCartMeta {
  metaId: string;
  productId: string;
  nameEn: string;
  nameHi?: string;
  category: string;
  selectedQty: number;
  selectedUnit: LooseUnit;
  basePricePerUnit: number;
  regularPricePerUnit?: number;
  baseUnit: LooseUnit;
  linePrice: number;
  originalLinePrice?: number;
}

interface StorefrontProps {
  lang: LangCode;
  onToggleLang: () => void;
  onOpenLogin: () => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
}

export function Storefront({
  lang,
  onToggleLang,
  onOpenLogin,
  onOpenAccount,
  onOpenAdmin,
}: StorefrontProps) {
  const { user, profile, isAdmin, isSuperAdmin, isRestaurantAdmin, signOut, updateUserProfile } =
    useAuth();
  const {
    groceryCatalog,
    looseGroceryCatalog,
    looseGroceryCategories,
    streetFoodCatalog,
    streetFoodVendors,
    breakfastCatalog,
    breakfastVendors,
    breakfastScheduleStatus,
    liveRestaurants,
    allRestaurants,
    groceryCategories,
    streetFoodCategories,
    allCategories,
    storeSettings,
    catalogLoading,
    getGroceryItemState,
    getLooseGroceryItemState,
    getStreetFoodItemState,
    getStreetFoodVendor,
    getBreakfastItemState,
    getBreakfastVendor,
    getFoodItemState,
    getAddonsForRestaurant,
    getAddonStateForRestaurant,
  } = useStoreConfig();
  const {
    liveSponsoredAds,
    activeCustomerOffers,
    evaluatedAllCombos,
    availableCustomerCombos,
    trackAdImpression,
    trackAdClick,
    recordSponsoredOrderAttribution,
    evaluateOfferForCart,
    redeemOfferForOrder,
  } = useMarketing();
  const [view, setView] = useState<ViewState>(() =>
    typeof window !== 'undefined'
      ? parsePathToView(window.location.pathname, window.location.search)
      : { v: 'home' }
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [looseCartMeta, setLooseCartMeta] = useState<Record<string, LooseCartMeta>>({});
  const [customItems, setCustomItems] = useState<Record<string, CustomItemRecord>>({});
  const [customText, setCustomText] = useState('');
  const [customMsg, setCustomMsg] = useState('');
  const [localPhotos, setLocalPhotos] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('nm_photos');
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const [showCart, setShowCart] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [previewItem, setPreviewItem] = useState<{
    shopId: string;
    item: GroceryCatalogItem | LiveRestaurantFood | MenuItem | LooseGroceryItem;
    photo: string;
    isLoose?: boolean;
  } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerStreet, setCustomerStreet] = useState('');
  const [customerLocality, setCustomerLocality] = useState('');
  const [saveDetailsToAccount, setSaveDetailsToAccount] = useState(true);
  const [sendingOrder, setSendingOrder] = useState(false);
  const [orderNotice, setOrderNotice] = useState('');
  const [orderErrorNotice, setOrderErrorNotice] = useState('');
  const [addonSuggestionDeclined, setAddonSuggestionDeclined] = useState(false);
  const [deliveryOtp, setDeliveryOtp] = useState<string>(() => generateDeliveryOtp());
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [wishlistKeys, setWishlistKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('nm_wishlist');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [mobileFilter, setMobileFilter] = useState<MobileFilterState>({
    inStockOnly: false,
    discountedOnly: false,
    sortBy: 'default',
  });
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [showMobileCustomBox, setShowMobileCustomBox] = useState(false);
  const [appliedOfferId, setAppliedOfferId] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickKeyRef = useRef<string | null>(null);
  const customCounterRef = useRef(0);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileProfileMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileProductsSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = profileMenuRef.current?.contains(target);
      const inMobile = mobileProfileMenuRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setShowProfileMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowProfileMenu(false);
        setShowDrawer(false);
        setPreviewItem(null);
        setShowMobileFilter(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.displayName || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
      setCustomerStreet((prev) => prev || profile.street || (!profile.locality && profile.address ? profile.address : ''));
      setCustomerLocality((prev) => prev || profile.locality || '');
    }
  }, [profile]);

  const t = useCallback((key: keyof typeof STR.en): string => {
    return (STR[lang]?.[key] ?? STR.en[key] ?? key) as string;
  }, [lang]);

  const countLabel = (n: number, kind: 'restaurant' | 'dish' | 'product' | 'item') => {
    if (lang === 'hi') {
      const map = {
        restaurant: STR.hi.w_restaurant,
        dish: STR.hi.w_dish,
        product: STR.hi.w_product,
        item: STR.hi.w_item,
      };
      return `${n} ${map[kind]}`;
    }
    const word = STR.en[`w_${kind}`];
    return `${n} ${word}${n === 1 ? '' : 's'}`;
  };

  const shopName = useCallback(
    (sh: { id: string; name: string; nameHi?: string }) =>
      lang === 'hi' ? sh.nameHi || SHOP_HI[sh.id] || sh.name : sh.name,
    [lang]
  );

  const restaurantByIdMap = useMemo(
    () => new Map(allRestaurants.map((r) => [r.id, r])),
    [allRestaurants]
  );

  const categoryByScopeAndNameMap = useMemo(() => {
    const byScoped = new Map<string, (typeof allCategories)[number]>();
    const byAny = new Map<string, (typeof allCategories)[number]>();
    for (const cat of allCategories) {
      if (cat.deleted) continue;
      if (cat.scope === 'grocery') {
        byScoped.set(`grocery|${cat.name}`, cat);
      } else if (cat.scope === 'street_food') {
        byScoped.set(`street_food|${cat.name}`, cat);
      } else if (cat.restaurantId) {
        byScoped.set(`${cat.restaurantId}|${cat.name}`, cat);
      }
      if (!byAny.has(cat.name)) {
        byAny.set(cat.name, cat);
      }
    }
    return { byScoped, byAny };
  }, [allCategories]);

  const catName = useCallback(
    (c: string, shopId?: string) => {
      if (c === 'LOOSE_ALL') {
        return lang === 'hi' ? 'खुला किराना और दैनिक सामान' : 'Loose Grocery & Daily Essentials';
      }
      const matched = shopId
        ? categoryByScopeAndNameMap.byScoped.get(`${shopId}|${c}`)
        : categoryByScopeAndNameMap.byAny.get(c);
      if (lang === 'hi') {
        return matched?.nameHi || CAT_HI[c] || c;
      }
      return matched?.name || c;
    },
    [categoryByScopeAndNameMap, lang]
  );

  const dishName = useCallback(
    (sh: { id: string }, m: MenuItem | GroceryCatalogItem | LiveRestaurantFood) =>
      lang === 'hi' ? (sh.id === 'fv' && DISH_HI[String(m.id)]) || m.nh || m.n : m.n,
    [lang]
  );

  useEffect(() => {
    const onPopState = () => {
      setView(parsePathToView(window.location.pathname, window.location.search));
      setSearchQuery('');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: ViewState) => {
    setView(next);
    setSearchQuery('');
    const nextPath = viewToPath(next);
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState(next, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBack = () => {
    if (view.v === 'shop') {
      if (view.s === 'street_food' && view.vendor) {
        if (view.c && view.c !== 'ALL') {
          navigate({ v: 'shop', s: 'street_food', vendor: view.vendor, c: 'ALL' });
        } else {
          navigate({ v: 'shop', s: 'street_food' });
        }
      } else if (view.c) {
        navigate({
          v: 'shop',
          s: view.s,
          ...(view.pref && view.s !== 'grocery' && view.s !== 'street_food' ? { pref: view.pref } : {}),
        });
      } else if (view.s === 'grocery' || view.s === 'street_food') {
        navigate({ v: 'home' });
      } else {
        const shopPref: RestaurantFoodType =
          view.pref || (liveShops[view.s]?.foodType === 'non_veg' ? 'non_veg' : 'veg');
        navigate({ v: 'rests', pref: shopPref });
      }
    } else if (view.v === 'rests') {
      if (view.pref) {
        navigate({ v: 'rests' });
      } else {
        navigate({ v: 'home' });
      }
    } else if (view.v === 'categories' || view.v === 'offers' || view.v === 'wishlist') {
      navigate({ v: 'home' });
    }
  };

  const wishlistSet = useMemo(() => new Set(wishlistKeys), [wishlistKeys]);

  const toggleWishlist = useCallback((shopId: string, itemId: string | number) => {
    const key = makeWishlistKey(shopId, itemId);
    setWishlistKeys((prev) => {
      const next = prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key];
      try {
        localStorage.setItem('nm_wishlist', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const liveShops = useMemo<Record<string, LiveShopView>>(() => {
    const groceryPhotos: Record<string, string> = { ...GROCERY_PHOTOS };
    groceryCatalog.forEach((item) => {
      if (item.imageUrl) {
        groceryPhotos[String(item.id)] = item.imageUrl;
      }
    });

    const groceryCatImg: Record<string, string> = { ...(SHOPS.grocery.catImg || {}) };
    groceryCategories.forEach((cat) => {
      if (cat.imageUrl) {
        groceryCatImg[cat.name] = cat.imageUrl;
      } else if (SHOPS.grocery.catImg?.[cat.sourceName]) {
        groceryCatImg[cat.name] = SHOPS.grocery.catImg[cat.sourceName];
      }
    });

    const streetFoodPhotos: Record<string, string> = {};
    const streetFoodCatImg: Record<string, string> = {};
    streetFoodCategories.forEach((cat) => {
      if (cat.imageUrl) {
        streetFoodCatImg[cat.name] = cat.imageUrl;
        if (cat.sourceName) {
          streetFoodCatImg[cat.sourceName] = cat.imageUrl;
        }
      }
    });
    streetFoodCatalog.forEach((item) => {
      if (item.imageUrl) {
        streetFoodPhotos[String(item.id)] = item.imageUrl;
        if (!streetFoodCatImg[item.c]) {
          streetFoodCatImg[item.c] = item.imageUrl;
        }
      }
    });

    const breakfastPhotos: Record<string, string> = {};
    const breakfastCatImg: Record<string, string> = {};
    breakfastCatalog.forEach((item) => {
      if (item.imageUrl) {
        breakfastPhotos[String(item.id)] = item.imageUrl;
        if (!breakfastCatImg[item.c]) {
          breakfastCatImg[item.c] = item.imageUrl;
        }
      }
    });

    const isBreakfastOpenNow =
      Boolean(storeSettings.breakfastSectionEnabled) && breakfastScheduleStatus.isOpen;

    const map: Record<string, LiveShopView> = {
      grocery: {
        id: 'grocery',
        name: SHOPS.grocery.name,
        nameHi: SHOP_HI.grocery,
        logo: SHOPS.grocery.logo,
        isOpen: true,
        menu: groceryCatalog,
        photos: groceryPhotos,
        catImg: groceryCatImg,
      },
      street_food: {
        id: 'street_food',
        name: 'Street Food',
        nameHi: SHOP_HI.street_food || 'स्ट्रीट फूड',
        logo: '',
        description:
          lang === 'hi'
            ? 'मोमोज, पानी पूरी, समोसा और अन्य स्वादिष्ट स्नैक्स।'
            : 'Tasty snacks like Momos, Pani Puri, Samosa & more.',
        isOpen: true,
        menu: streetFoodCatalog,
        photos: streetFoodPhotos,
        catImg: streetFoodCatImg,
      },
      morning_breakfast: {
        id: 'morning_breakfast',
        name: 'Morning Breakfast',
        nameHi: SHOP_HI.morning_breakfast || 'सुबह का नाश्ता',
        logo: '',
        description:
          lang === 'hi'
            ? 'नगरी नाश्ता सेंटर से स्वादिष्ट भारतीय नाश्ता।'
            : 'Start your day with delicious Indian breakfast from Nagri Nashta Center.',
        isOpen: isBreakfastOpenNow,
        scheduleStatus: breakfastScheduleStatus,
        menu: breakfastCatalog,
        photos: breakfastPhotos,
        catImg: breakfastCatImg,
      },
    };

    for (const r of liveRestaurants) {
      map[r.id] = {
        id: r.id,
        name: r.name,
        nameHi: r.nameHi,
        logo: r.logo,
        description: r.description,
        coverImageUrl: r.coverImageUrl,
        phone: r.phone,
        address: r.address,
        foodType: r.foodType,
        isOpen: r.isOpen,
        scheduleStatus: r.scheduleStatus,
        menu: r.menu,
        photos: r.photos,
        catImg: r.catImg,
      };
    }

    return map;
  }, [
    groceryCatalog,
    groceryCategories,
    streetFoodCatalog,
    streetFoodCategories,
    breakfastCatalog,
    breakfastScheduleStatus,
    storeSettings.breakfastSectionEnabled,
    liveRestaurants,
    lang,
  ]);

  const comboByIdMap = useMemo(() => {
    const map = new Map<string, EvaluatedSmartCombo>();
    for (const c of evaluatedAllCombos) {
      map.set(c.combo.comboId, c);
    }
    return map;
  }, [evaluatedAllCombos]);

  const cartRef = useRef(cart);
  cartRef.current = cart;
  const looseCartMetaRef = useRef(looseCartMeta);
  looseCartMetaRef.current = looseCartMeta;
  const customItemsRef = useRef(customItems);
  customItemsRef.current = customItems;
  const liveShopsRef = useRef(liveShops);
  liveShopsRef.current = liveShops;
  const restaurantByIdMapRef = useRef(restaurantByIdMap);
  restaurantByIdMapRef.current = restaurantByIdMap;
  const comboByIdMapRef = useRef(comboByIdMap);
  comboByIdMapRef.current = comboByIdMap;

  const addLooseToCart = useCallback(
    (item: LooseGroceryItem, selectedQty: number, selectedUnit: LooseUnit) => {
      if (!item.available || !item.enabled) return;
      if (!Number.isFinite(selectedQty) || selectedQty <= 0) return;
      if (!isCompatibleUnit(selectedUnit, item.unit)) return;

      const cleanQty = Math.round(selectedQty * 1000) / 1000;
      const linePrice = calculateLoosePrice(item.price, item.unit, cleanQty, selectedUnit);
      const hasLooseDiscount =
        item.discountPrice !== undefined && item.regularPrice > item.price;
      const originalLinePrice = hasLooseDiscount
        ? calculateLoosePrice(item.regularPrice, item.unit, cleanQty, selectedUnit)
        : linePrice;
      const qtySlug = String(cleanQty).replace('.', '_');
      const priceSlug = String(item.price).replace('.', '_');
      const metaId = `loose__${item.id}__${qtySlug}_${selectedUnit}__p${priceSlug}`;

      setLooseCartMeta((prev) => ({
        ...prev,
        [metaId]: {
          metaId,
          productId: item.id,
          nameEn: item.n,
          nameHi: item.nh,
          category: item.c,
          selectedQty: cleanQty,
          selectedUnit,
          basePricePerUnit: item.price,
          regularPricePerUnit: hasLooseDiscount ? item.regularPrice : item.price,
          baseUnit: item.unit,
          linePrice,
          originalLinePrice,
        },
      }));

      const cartKey = `grocery|${metaId}|Full`;
      setCart((prev) => ({ ...prev, [cartKey]: (prev[cartKey] || 0) + 1 }));
    },
    []
  );

  const loosePackCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const [k, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const [, id] = k.split('|');
      const productId = looseCartMeta[id]?.productId;
      if (productId) {
        counts.set(productId, (counts.get(productId) || 0) + qty);
      }
    }
    return counts;
  }, [cart, looseCartMeta]);

  const addToCart = useCallback(
    (shopItem: string, size: 'Half' | 'Full') => {
      const [sid, id] = shopItem.split('|');
      if (sid === 'grocery') {
        if (!customItemsRef.current[id] && !looseCartMetaRef.current[id]) {
          const looseMatch = getLooseGroceryItemState(id);
          if (looseMatch) {
            addLooseToCart(looseMatch, 1, looseMatch.unit);
            return;
          }
          const liveState = getGroceryItemState(id);
          if (!liveState.available) return;
        }
      } else if (sid === 'street_food') {
        const sfState = getStreetFoodItemState(id);
        if (!sfState || sfState.isMasterUnassigned || !sfState.available || !sfState.enabled) {
          return;
        }
        if (sfState.vendorId) {
          const sfVendor = getStreetFoodVendor(sfState.vendorId);
          if (!sfVendor || !sfVendor.enabled || !sfVendor.available) return;
          const instantVendorStatus = resolveVendorScheduleStatus({
            openTime: sfVendor.openTime,
            closeTime: sfVendor.closeTime,
            scheduleEnabled: sfVendor.scheduleEnabled,
            manualOverride: sfVendor.manualOverride,
            weeklySchedule: sfVendor.weeklySchedule,
            nowMs: Date.now(),
          });
          if (!instantVendorStatus.isOpen) return;
        }
      } else {
        const rest = liveShopsRef.current[sid];
        const liveRestRecord = restaurantByIdMapRef.current.get(sid);
        if (!rest || !rest.isOpen || !liveRestRecord || !liveRestRecord.enabled) return;
        const instantStatus = resolveRestaurantScheduleStatus({
          openTime: liveRestRecord.openTime,
          closeTime: liveRestRecord.closeTime,
          manualOverride: liveRestRecord.manualOverride,
          nowMs: Date.now(),
        });
        if (!instantStatus.isOpen) return;
        const addonId = parseAddonIdFromCartItemId(id);
        if (addonId) {
          const addonState = getAddonStateForRestaurant(sid, addonId);
          if (!addonState || !addonState.canOrderForRestaurant) return;
          const addonKey = `${shopItem}|${size}`;
          const currentAddonQty = cartRef.current[addonKey] || 0;
          if (currentAddonQty >= addonState.effectiveStockQty) return;
        } else {
          const foodState = getFoodItemState(sid, id);
          if (foodState && (!foodState.available || !foodState.enabled)) return;
        }
      }
      const key = `${shopItem}|${size}`;
      setCart((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
    },
    [
      addLooseToCart,
      getAddonStateForRestaurant,
      getFoodItemState,
      getGroceryItemState,
      getLooseGroceryItemState,
      getStreetFoodItemState,
      getStreetFoodVendor,
    ]
  );

  const addComboToCart = useCallback((comboId: string) => {
    const evalCombo = comboByIdMapRef.current.get(comboId);
    if (!evalCombo || !evalCombo.isLiveAvailable) return;
    const key = `combo|${comboId}|Full`;
    const currentQty = cartRef.current[key] || 0;
    if (evalCombo.maxPurchasableQty !== null && currentQty >= evalCombo.maxPurchasableQty) {
      return;
    }
    setCart((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
  }, []);

  const changeQty = useCallback(
    (cartKey: string, delta: number) => {
      const currentCart = cartRef.current;
      const nextVal = (currentCart[cartKey] || 0) + delta;
      const [sid, id] = cartKey.split('|');

      if (delta > 0 && sid === 'combo' && id) {
        const evalCombo = comboByIdMapRef.current.get(id);
        if (!evalCombo || !evalCombo.isLiveAvailable) return;
        if (evalCombo.maxPurchasableQty !== null && nextVal > evalCombo.maxPurchasableQty) {
          return;
        }
      }

      if (delta > 0 && sid && id && isAddonCartItemId(id)) {
        const addonId = parseAddonIdFromCartItemId(id);
        if (addonId) {
          const addonState = getAddonStateForRestaurant(sid, addonId);
          if (!addonState || !addonState.canOrderForRestaurant) return;
          if (nextVal > addonState.effectiveStockQty) return;
        }
      }

      const isRemoving = nextVal <= 0;
      const removedMetaId = isRemoving && id && looseCartMetaRef.current[id] ? id : null;
      const remainingKeysAfter = isRemoving
        ? Object.keys(currentCart).filter((k) => k !== cartKey).length
        : Object.keys(currentCart).length;

      setCart((prev) => {
        const next = { ...prev };
        const val = (next[cartKey] || 0) + delta;
        if (val <= 0) {
          delete next[cartKey];
        } else {
          next[cartKey] = val;
        }
        return next;
      });

      if (isRemoving && remainingKeysAfter === 0) {
        setShowCart(false);
      }
      if (removedMetaId) {
        setLooseCartMeta((prev) => {
          if (!prev[removedMetaId]) return prev;
          const copy = { ...prev };
          delete copy[removedMetaId];
          return copy;
        });
      }
    },
    [getAddonStateForRestaurant]
  );

  const handleAddCustomList = () => {
    const lines = customText
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!lines.length) return;
    lines.forEach((line) => {
      const id = `x${++customCounterRef.current}`;
      setCustomItems((prev) => ({ ...prev, [id]: { id, text: line } }));
      addToCart(`grocery|${id}`, 'Full');
    });
    setCustomText('');
    setCustomMsg(t('customAdded'));
  };

  const getItemInfo = useCallback(
    (cartKey: string) => {
      const [sid, id, size] = cartKey.split('|') as [string, string, 'Half' | 'Full'];
      if (sid === 'combo') {
        const comboShop: LiveShopView = {
          id: 'combo',
          name: 'Smart Combos',
          nameHi: 'स्मार्ट कॉम्बो',
          logo: '',
          isOpen: true,
          menu: [],
          photos: {},
        };
        const evalCombo = comboByIdMap.get(id);
        if (!evalCombo) {
          return {
            shop: comboShop,
            category: 'Smart Combo',
            name: id,
            displayName: id,
            price: 0,
            originalPrice: 0,
            custom: true,
            available: false,
          };
        }
        const itemsBreakdownEn = evalCombo.items
          .map((x) => `${x.name} x${x.qty} (${x.shopName})`)
          .join(', ');
        const itemsBreakdownDisplay = evalCombo.items
          .map(
            (x) =>
              `${lang === 'hi' ? x.nameHi || x.name : x.name} × ${x.qty} (${
                lang === 'hi' ? x.shopNameHi || x.shopName : x.shopName
              })`
          )
          .join(' + ');
        return {
          shop: comboShop,
          category: 'Smart Combo',
          name: `Smart Combo: ${evalCombo.combo.title} [${itemsBreakdownEn}]`,
          displayName:
            lang === 'hi'
              ? evalCombo.combo.titleHi || evalCombo.combo.title
              : evalCombo.combo.title,
          comboItemsBreakdown: itemsBreakdownDisplay,
          price: evalCombo.comboPrice,
          originalPrice: evalCombo.liveOriginalTotalPrice,
          custom: false,
          available: evalCombo.isLiveAvailable,
        };
      }

      const fallbackRest = restaurantByIdMap.get(sid);
      const sh: LiveShopView =
        liveShops[sid] ||
        (fallbackRest
          ? {
              id: fallbackRest.id,
              name: fallbackRest.name,
              nameHi: fallbackRest.nameHi,
              logo: fallbackRest.logo,
              isOpen: fallbackRest.isOpen,
              scheduleStatus: fallbackRest.scheduleStatus,
              menu: fallbackRest.menu,
              photos: fallbackRest.photos,
              catImg: fallbackRest.catImg,
            }
          : {
              id: sid,
              name: SHOP_HI[sid] || sid,
              logo: '',
              isOpen: false,
              menu: [],
              photos: {},
            });

      if (customItems[id]) {
        return {
          shop: sh,
          category: 'Custom',
          name: customItems[id].text,
          displayName: customItems[id].text,
          price: 0,
          originalPrice: 0,
          custom: true,
          available: true,
        };
      }

      if (looseCartMeta[id]) {
        const meta = looseCartMeta[id];
        const liveLoose = getLooseGroceryItemState(meta.productId);
        const available = Boolean(liveLoose && liveLoose.available && liveLoose.enabled);
        const qtyLabel = formatLooseQuantityLabel(meta.selectedQty, meta.selectedUnit);
        const displayPrimary = lang === 'hi' ? meta.nameHi || meta.nameEn : meta.nameEn;
        let originalLinePrice =
          typeof meta.originalLinePrice === 'number' && meta.originalLinePrice > meta.linePrice
            ? meta.originalLinePrice
            : meta.linePrice;
        if (
          originalLinePrice <= meta.linePrice &&
          liveLoose &&
          liveLoose.discountPrice !== undefined &&
          liveLoose.regularPrice > meta.basePricePerUnit
        ) {
          const liveOriginal = calculateLoosePrice(
            liveLoose.regularPrice,
            liveLoose.unit,
            meta.selectedQty,
            meta.selectedUnit
          );
          if (liveOriginal > meta.linePrice) {
            originalLinePrice = liveOriginal;
          }
        }
        return {
          shop: sh,
          category: meta.category,
          name: `${meta.nameEn} (${qtyLabel} @ ₹${formatLoosePrice(meta.basePricePerUnit)}/${meta.baseUnit})`,
          displayName: `${displayPrimary} · ${qtyLabel}`,
          price: meta.linePrice,
          originalPrice: originalLinePrice,
          custom: false,
          available,
        };
      }

      const addonId = parseAddonIdFromCartItemId(id);
      if (addonId) {
        const addonState = getAddonStateForRestaurant(sid, addonId);
        if (!addonState) {
          return {
            shop: sh,
            category: 'Restaurant Add-on',
            name: addonId,
            displayName: addonId,
            price: 0,
            originalPrice: 0,
            custom: true,
            available: false,
          };
        }
        const restEnabled = fallbackRest ? fallbackRest.enabled : true;
        const available = Boolean(sh.isOpen && restEnabled && addonState.canOrderForRestaurant);
        const primaryLabel = lang === 'hi' ? addonState.nameHi || addonState.name : addonState.name;
        return {
          shop: sh,
          category: addonState.category || 'Restaurant Add-on',
          name: `${addonState.name} (${addonState.size})`,
          displayName: `${primaryLabel} (${addonState.size})`,
          price: addonState.price,
          originalPrice: addonState.price,
          custom: false,
          available,
        };
      }

      const m = sh.menu.find((x) => String(x.id) === id);
      if (!m) {
        return {
          shop: sh,
          category: '',
          name: id,
          displayName: id,
          price: 0,
          originalPrice: 0,
          custom: true,
          available: false,
        };
      }

      const isGrocery = sid === 'grocery';
      const isStreetFood = sid === 'street_food';
      const isBreakfast = sid === 'morning_breakfast';
      const isNonRestaurant = isGrocery || isStreetFood || isBreakfast;
      const liveState = isGrocery ? getGroceryItemState(m.id) : null;
      const streetFoodState = isStreetFood ? getStreetFoodItemState(String(m.id)) : null;
      const breakfastState = isBreakfast ? getBreakfastItemState(String(m.id)) : null;
      const sfVendor =
        isStreetFood && streetFoodState?.vendorId
          ? getStreetFoodVendor(streetFoodState.vendorId)
          : null;
      const bfVendor =
        isBreakfast && breakfastState?.vendorId
          ? getBreakfastVendor(breakfastState.vendorId)
          : null;
      const foodState = !isNonRestaurant ? getFoodItemState(sid, m.id) : null;
      const available = isGrocery
        ? Boolean(liveState?.available)
        : isStreetFood
        ? Boolean(
            streetFoodState &&
              !streetFoodState.isMasterUnassigned &&
              streetFoodState.available &&
              streetFoodState.enabled &&
              (sfVendor
                ? sfVendor.available && sfVendor.enabled && sfVendor.scheduleStatus.isOpen
                : true)
          )
        : isBreakfast
        ? Boolean(
            storeSettings.breakfastSectionEnabled &&
              breakfastScheduleStatus.isOpen &&
              breakfastState &&
              breakfastState.available &&
              breakfastState.enabled &&
              (bfVendor
                ? bfVendor.available && bfVendor.enabled && bfVendor.scheduleStatus.isOpen
                : true)
          )
        : Boolean(sh.isOpen && (foodState ? foodState.available && foodState.enabled : true));
      const unitSuffix = m.u ? ` (${m.u})` : '';
      const sizePrice =
        size === 'Half'
          ? foodState?.h ?? m.h
          : isGrocery
          ? liveState?.price ?? m.f
          : isStreetFood
          ? streetFoodState?.f ?? m.f
          : isBreakfast
          ? breakfastState?.f ?? m.f
          : foodState?.f ?? m.f;
      const price = sizePrice ?? 0;

      let originalPrice = price;
      if (isGrocery) {
        if (
          liveState?.discountPrice !== undefined &&
          typeof liveState.regularPrice === 'number' &&
          liveState.regularPrice > price
        ) {
          originalPrice = liveState.regularPrice;
        }
      } else if (isStreetFood) {
        if (
          streetFoodState?.discountPrice !== undefined &&
          typeof streetFoodState.regularPrice === 'number' &&
          streetFoodState.regularPrice > price
        ) {
          originalPrice = streetFoodState.regularPrice;
        }
      } else if (isBreakfast) {
        if (
          breakfastState?.discountPrice !== undefined &&
          typeof breakfastState.regularPrice === 'number' &&
          breakfastState.regularPrice > price
        ) {
          originalPrice = breakfastState.regularPrice;
        }
      } else {
        const manualRegular =
          (!m.h || size === 'Full') &&
          foodState?.discountPrice !== undefined &&
          foodState.regularPrice > price
            ? foodState.regularPrice
            : undefined;
        const globalRegular = storeSettings.globalRestaurantDiscountEnabled
          ? calculateGlobalRestaurantRegularPrice(
              price,
              true,
              storeSettings.globalRestaurantDiscountPercent
            )
          : undefined;
        originalPrice =
          resolveRestaurantDisplayRegularPrice({
            sellingPrice: price,
            manualRegularPrice: manualRegular ?? price,
            manualDiscountPrice: manualRegular ? price : undefined,
            globalRegularPrice: globalRegular,
          }) ?? price;
      }

      const activeVendorName = isStreetFood
        ? streetFoodState?.vendorName
        : isBreakfast
        ? breakfastState?.vendorName
        : undefined;
      const activeVendorNameHi = isStreetFood
        ? streetFoodState?.vendorNameHi
        : isBreakfast
        ? breakfastState?.vendorNameHi
        : undefined;
      const sfVendorPrefix = activeVendorName ? `[${activeVendorName}] ` : '';
      const sfVendorDisplay = activeVendorName
        ? lang === 'hi' && activeVendorNameHi
          ? activeVendorNameHi
          : activeVendorName
        : undefined;

      return {
        shop: sh,
        category: m.c,
        vendorId: isStreetFood
          ? streetFoodState?.vendorId
          : isBreakfast
          ? breakfastState?.vendorId
          : undefined,
        vendorName: activeVendorName,
        vendorLabel: sfVendorDisplay,
        name: `${sfVendorPrefix}${m.n}${unitSuffix}${m.h ? ` (${size})` : ''}`,
        displayName: `${dishName(sh, m)}${unitSuffix}${
          m.h ? ` (${size === 'Half' ? t('half') : t('full')})` : ''
        }`,
        price,
        originalPrice,
        custom: sizePrice === null || sizePrice === undefined,
        available,
      };
    },
    [
      breakfastScheduleStatus.isOpen,
      comboByIdMap,
      customItems,
      dishName,
      getAddonStateForRestaurant,
      getBreakfastItemState,
      getBreakfastVendor,
      getFoodItemState,
      getGroceryItemState,
      getLooseGroceryItemState,
      getStreetFoodItemState,
      getStreetFoodVendor,
      lang,
      liveShops,
      looseCartMeta,
      restaurantByIdMap,
      storeSettings.breakfastSectionEnabled,
      storeSettings.globalRestaurantDiscountEnabled,
      storeSettings.globalRestaurantDiscountPercent,
      t,
    ]
  );

  const cartItemInfoMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getItemInfo>>();
    for (const k of Object.keys(cart)) {
      map.set(k, getItemInfo(k));
    }
    return map;
  }, [cart, getItemInfo]);

  const cartEvalEntries = useMemo<CartEvaluationEntry[]>(() => {
    const out: CartEvaluationEntry[] = [];
    for (const [k, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const [sid, id] = k.split('|');
      const info = cartItemInfoMap.get(k);
      if (!info || info.custom) continue;
      const resolvedItemId = looseCartMeta[id]?.productId || id;
      out.push({
        shopId: sid,
        itemId: String(resolvedItemId),
        lineTotal: Math.round(info.price * qty * 100) / 100,
      });
    }
    return out;
  }, [cart, cartItemInfoMap, looseCartMeta]);

  const appliedOffer = useMemo(
    () =>
      appliedOfferId
        ? activeCustomerOffers.find((o) => o.offerId === appliedOfferId) || null
        : null,
    [activeCustomerOffers, appliedOfferId]
  );

  const offerEvaluation = useMemo(
    () => (appliedOffer ? evaluateOfferForCart(appliedOffer, cartEvalEntries) : null),
    [appliedOffer, evaluateOfferForCart, cartEvalEntries]
  );

  const totals = useMemo(() => {
    let n = 0;
    let rawSubtotal = 0;
    let pizzaBoxCount = 0;
    let hasGrocery = false;
    let hasRestaurant = false;
    for (const [k, qty] of Object.entries(cart)) {
      const info = cartItemInfoMap.get(k);
      if (!info) continue;
      n += qty;
      rawSubtotal += qty * info.price;
      if (
        qty > 0 &&
        !info.custom &&
        isPizzaCornerPizzaItem({
          shopId: info.shop.id,
          vendorId: 'vendorId' in info ? info.vendorId : undefined,
          vendorName: 'vendorName' in info ? info.vendorName : undefined,
          category: info.category,
        })
      ) {
        pizzaBoxCount += qty;
      }
      if (info.shop.id === 'combo') {
        const [, comboId] = k.split('|');
        const evalCombo = comboId ? comboByIdMap.get(comboId) : undefined;
        if (evalCombo) {
          if (evalCombo.items.some((x) => x.sourceType === 'grocery' || x.sourceType === 'loose_grocery')) {
            hasGrocery = true;
          }
          if (evalCombo.items.some((x) => x.sourceType === 'restaurant')) {
            hasRestaurant = true;
          }
        } else {
          hasGrocery = true;
        }
      } else if (info.shop.id === 'grocery') {
        hasGrocery = true;
      } else {
        hasRestaurant = true;
      }
    }
    const subtotal = Math.round(rawSubtotal * 100) / 100;
    const discount =
      offerEvaluation && offerEvaluation.eligible
        ? Math.min(subtotal, offerEvaluation.discountAmount)
        : 0;
    const pizzaBoxPackingCharge = pizzaBoxCount * PIZZA_BOX_PACKING_CHARGE_PER_PIZZA;
    const deliverySummary = calculateDeliverySummary({
      subtotal,
      hasItems: n > 0,
      hasGrocery,
      hasRestaurant,
      locality: [customerLocality.trim(), customerStreet.trim()].filter(Boolean).join(', '),
      settings: storeSettings,
    });
    const total = Math.max(
      0,
      Math.round((subtotal - discount + deliverySummary.deliveryCharge + pizzaBoxPackingCharge) * 100) / 100
    );
    return {
      n,
      subtotal,
      discount,
      pizzaBoxCount,
      pizzaBoxPackingCharge,
      delivery: deliverySummary.deliveryCharge,
      total,
      hasGrocery,
      hasRestaurant,
      deliverySummary,
    };
  }, [cart, cartItemInfoMap, comboByIdMap, customerLocality, customerStreet, storeSettings, offerEvaluation]);

  const unavailableCartKeys = useMemo(() => {
    return Object.keys(cart).filter((k) => {
      const info = cartItemInfoMap.get(k);
      if (info && !info.available) return true;
      const [sid, id] = k.split('|');
      if (sid === 'combo' && id) {
        const evalCombo = comboByIdMap.get(id);
        if (!evalCombo || !evalCombo.isLiveAvailable) return true;
        if (
          evalCombo.maxPurchasableQty !== null &&
          (cart[k] || 0) > evalCombo.maxPurchasableQty
        ) {
          return true;
        }
      }
      const addonId = sid && id ? parseAddonIdFromCartItemId(id) : null;
      if (addonId) {
        const addonState = getAddonStateForRestaurant(sid, addonId);
        if (!addonState || !addonState.canOrderForRestaurant) return true;
        if ((cart[k] || 0) > addonState.effectiveStockQty) return true;
      }
      return false;
    });
  }, [cart, cartItemInfoMap, comboByIdMap, getAddonStateForRestaurant]);

  const removeUnavailableFromCart = useCallback(() => {
    const keysToRemove = new Set(unavailableCartKeys);
    const currentCart = cartRef.current;
    const currentMeta = looseCartMetaRef.current;
    const metaIdsToRemove: string[] = [];
    for (const k of keysToRemove) {
      const [, id] = k.split('|');
      if (id && currentMeta[id]) {
        metaIdsToRemove.push(id);
      }
    }
    const remainingCount = Object.keys(currentCart).filter((k) => !keysToRemove.has(k)).length;

    setCart((prev) => {
      const next = { ...prev };
      for (const k of keysToRemove) {
        delete next[k];
      }
      return next;
    });

    if (remainingCount === 0) {
      setShowCart(false);
    }

    if (metaIdsToRemove.length > 0) {
      setLooseCartMeta((prev) => {
        const next = { ...prev };
        for (const id of metaIdsToRemove) {
          delete next[id];
        }
        return next;
      });
    }
  }, [unavailableCartKeys]);

  const groupedCart = useMemo(() => {
    const groups: Record<string, string[]> = {};
    for (const k of Object.keys(cart)) {
      const info = cartItemInfoMap.get(k);
      if (!info) continue;
      if (!groups[info.shop.id]) groups[info.shop.id] = [];
      groups[info.shop.id].push(k);
    }
    return groups;
  }, [cart, cartItemInfoMap]);

  const cartFoodRestaurantIds = useMemo(() => {
    const ids = new Set<string>();
    for (const [k, qty] of Object.entries(cart)) {
      if (!qty || qty <= 0) continue;
      const [sid, id] = k.split('|');
      if (sid === 'combo' && id) {
        const evalCombo = comboByIdMap.get(id);
        evalCombo?.participatingRestaurantIds.forEach((rid) => ids.add(rid));
        continue;
      }
      if (
        !sid ||
        sid === 'grocery' ||
        sid === 'loose_grocery' ||
        sid === 'street_food' ||
        sid === 'custom' ||
        isAddonCartItemId(id)
      ) {
        continue;
      }
      const info = cartItemInfoMap.get(k);
      if (!info || info.shop.id === 'grocery' || info.shop.id === 'street_food' || info.custom) continue;
      const catLower = (info.category || '').toLowerCase();
      if (catLower.includes('grocery') || catLower === 'milk & dairy') continue;
      ids.add(sid);
    }
    return Array.from(ids);
  }, [cart, cartItemInfoMap, comboByIdMap]);

  const completeYourMealSuggestion = useMemo(() => {
    if (cartFoodRestaurantIds.length === 0) return null;
    for (const restId of cartFoodRestaurantIds) {
      const restShop = liveShops[restId];
      const restMeta = restaurantByIdMap.get(restId);
      if (!restShop?.isOpen || !restMeta?.enabled) continue;
      const addons = getAddonsForRestaurant(restId, true);
      if (addons.length > 0) {
        return {
          restaurantId: restId,
          restaurantName: shopName(restShop),
          addons,
        };
      }
    }
    return null;
  }, [cartFoodRestaurantIds, getAddonsForRestaurant, liveShops, restaurantByIdMap]);

  const prevCartCountRef = useRef<number>(0);
  useEffect(() => {
    if (prevCartCountRef.current === 0 && totals.n > 0) {
      setDeliveryOtp(generateDeliveryOtp());
    }
    if (totals.n === 0 && prevCartCountRef.current > 0) {
      setAddonSuggestionDeclined(false);
    }
    prevCartCountRef.current = totals.n;
  }, [totals.n]);

  const buildWhatsAppPayload = useCallback(() => {
    const trimmedName = (customerName.trim() || profile?.displayName || '').trim();
    const trimmedPhone = (customerPhone.trim() || profile?.phone || '').trim();
    const trimmedStreet = customerStreet.trim();
    const trimmedLocality = customerLocality.trim();
    const combinedLocation = formatLocation(
      trimmedStreet,
      trimmedLocality,
      !trimmedStreet && !trimmedLocality ? profile?.address : ''
    );

    const orderItems: WhatsAppOrderItemInput[] = [];
    for (const [sid, keys] of Object.entries(groupedCart)) {
      const sh =
        sid === 'combo'
          ? { id: 'combo', name: 'Smart Combos' }
          : liveShops[sid] || { id: sid, name: SHOP_HI[sid] || sid };
      keys.forEach((k) => {
        const qty = cart[k];
        if (!qty || qty <= 0) return;
        const info = cartItemInfoMap.get(k) || getItemInfo(k);
        orderItems.push({
          shopId: sid,
          shopName: sh.name,
          name: info.name,
          category: info.category,
          qty,
          sellingPrice: info.price,
          originalPrice: info.originalPrice,
          custom: info.custom,
        });
      });
    }

    const offerLabel =
      totals.discount > 0 && appliedOffer
        ? appliedOffer.couponCode || appliedOffer.title
        : undefined;

    const { message: msg, summary, hasCustom } = buildWhatsAppOrderMessage({
      customerName: trimmedName,
      customerPhone: trimmedPhone,
      customerLocation: combinedLocation,
      items: orderItems,
      offerLabel,
      offerDiscount: totals.discount,
      deliveryCharge: totals.delivery,
      pizzaBoxPackingCharge: totals.pizzaBoxPackingCharge,
      pizzaBoxCount: totals.pizzaBoxCount,
      payableTotal: totals.total,
      orderDate: new Date(),
      deliveryOtp,
      lang,
    });

    return {
      url: `https://wa.me/${storeSettings.whatsappNumber}?text=${encodeURIComponent(msg)}`,
      msg,
      summary,
      hasCustom,
      trimmedName,
      trimmedPhone,
      combinedLocation,
    };
  }, [
    appliedOffer,
    cart,
    cartItemInfoMap,
    customerLocality,
    customerName,
    customerPhone,
    customerStreet,
    deliveryOtp,
    getItemInfo,
    groupedCart,
    lang,
    liveShops,
    profile?.address,
    profile?.displayName,
    profile?.phone,
    storeSettings.whatsappNumber,
    totals,
  ]);

  const whatsAppPreviewMsg = useMemo(
    () => (showCart ? buildWhatsAppPayload().msg : ''),
    [showCart, buildWhatsAppPayload]
  );

  const handleApplyCouponCode = (codeToApply?: string) => {
    const clean = (codeToApply ?? couponInput).trim().toUpperCase();
    setCouponFeedback(null);
    if (!clean) {
      setCouponFeedback({
        type: 'err',
        text: lang === 'hi' ? 'कृपया कूपन कोड दर्ज करें।' : 'Please enter a coupon code.',
      });
      return;
    }
    const matched = activeCustomerOffers.find(
      (o) => o.couponCode && o.couponCode.toUpperCase() === clean
    );
    if (!matched) {
      setCouponFeedback({
        type: 'err',
        text: lang === 'hi' ? 'अमान्य या समाप्त कूपन कोड।' : 'Invalid or expired coupon code.',
      });
      return;
    }
    const check = evaluateOfferForCart(matched, cartEvalEntries);
    setAppliedOfferId(matched.offerId);
    setCouponInput(matched.couponCode || '');
    if (check.eligible) {
      setCouponFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `कूपन लागू! ₹${check.discountAmount} की बचत ✓`
            : `Coupon applied! You save ₹${check.discountAmount} ✓`,
      });
    } else {
      setCouponFeedback({
        type: 'err',
        text:
          (lang === 'hi' ? check.reasonHi : check.reasonEn) ||
          (lang === 'hi' ? 'यह कूपन इस कार्ट पर लागू नहीं है।' : 'Offer not eligible for current cart.'),
      });
    }
  };

  const handleSelectOfferInCart = (offer: PromotionalOffer) => {
    setCouponFeedback(null);
    if (appliedOfferId === offer.offerId) {
      setAppliedOfferId(null);
      setCouponInput('');
      return;
    }
    const check = evaluateOfferForCart(offer, cartEvalEntries);
    setAppliedOfferId(offer.offerId);
    if (offer.couponCode) setCouponInput(offer.couponCode);
    if (check.eligible) {
      setCouponFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `ऑफ़र लागू! ₹${check.discountAmount} की बचत ✓`
            : `Offer applied! You save ₹${check.discountAmount} ✓`,
      });
    } else {
      setCouponFeedback({
        type: 'err',
        text:
          (lang === 'hi' ? check.reasonHi : check.reasonEn) ||
          (lang === 'hi' ? 'यह ऑफ़र अभी लागू नहीं है।' : 'Offer not eligible for current cart.'),
      });
    }
  };

  const handleWhatsAppCheckout = async () => {
    setOrderNotice('');
    setOrderErrorNotice('');

    if (
      !storeSettings.orderingEnabled ||
      unavailableCartKeys.length > 0 ||
      totals.deliverySummary.belowMinOrder
    ) {
      return;
    }

    // Fresh live IST validation right at checkout click time so a restaurant closing mid-session is blocked immediately
    const checkoutNowMs = Date.now();
    const cartRestaurantSet = new Set<string>();
    for (const [k, qty] of Object.entries(cart)) {
      if (!qty || qty <= 0) continue;
      const [sid, id] = k.split('|');
      if (sid === 'combo' && id) {
        const evalCombo = comboByIdMap.get(id);
        if (!evalCombo || !evalCombo.isLiveAvailable) {
          setOrderErrorNotice(
            evalCombo?.unavailableReasons[0] ||
              (lang === 'hi'
                ? 'आपके कार्ट का एक स्मार्ट कॉम्बो अभी उपलब्ध नहीं है।'
                : 'A Smart Combo in your cart is currently unavailable.')
          );
          return;
        }
        if (evalCombo.maxPurchasableQty !== null && qty > evalCombo.maxPurchasableQty) {
          setOrderErrorNotice(
            lang === 'hi'
              ? `"${evalCombo.combo.title}" के केवल ${evalCombo.maxPurchasableQty} यूनिट स्टॉक में हैं।`
              : `Only ${evalCombo.maxPurchasableQty} unit(s) available for "${evalCombo.combo.title}".`
          );
          return;
        }
        evalCombo.participatingRestaurantIds.forEach((rid) => cartRestaurantSet.add(rid));
      } else if (
        sid &&
        sid !== 'grocery' &&
        sid !== 'loose_grocery' &&
        sid !== 'street_food' &&
        sid !== 'morning_breakfast' &&
        sid !== 'custom'
      ) {
        cartRestaurantSet.add(sid);
      }
    }
    const cartRestaurantIds = Array.from(cartRestaurantSet);

    for (const rid of cartRestaurantIds) {
      const rest = allRestaurants.find((r) => r.id === rid);
      if (!rest || !rest.enabled) {
        setOrderErrorNotice(
          lang === 'hi'
            ? 'आपके कार्ट का एक रेस्टोरेंट अभी उपलब्ध नहीं है।'
            : 'A restaurant in your cart is currently unavailable.'
        );
        return;
      }
      const liveStatusNow = resolveRestaurantScheduleStatus({
        openTime: rest.openTime,
        closeTime: rest.closeTime,
        manualOverride: rest.manualOverride,
        nowMs: checkoutNowMs,
      });
      if (!liveStatusNow.isOpen) {
        const restLabel = shopName(rest);
        const reopenText =
          lang === 'hi'
            ? liveStatusNow.nextOpenTimeTextHi
            : liveStatusNow.nextOpenTimeTextEn;
        setOrderErrorNotice(
          lang === 'hi'
            ? `${restLabel} अभी बंद है (${reopenText})। ऑर्डर करने के लिए कृपया इसके आइटम हटाएँ।`
            : `${restLabel} is currently CLOSED (${reopenText}). Please remove its items to place an order.`
        );
        return;
      }
    }

    // Fresh live IST validation for every Street Food vendor item right at checkout click time
    for (const [k, qty] of Object.entries(cart)) {
      if (!qty || qty <= 0) continue;
      const [sid, id] = k.split('|');
      if (sid !== 'street_food' || !id) continue;
      const sfState = getStreetFoodItemState(id);
      if (!sfState || sfState.isMasterUnassigned || !sfState.available || !sfState.enabled) {
        setOrderErrorNotice(
          lang === 'hi'
            ? 'आपके कार्ट का एक स्ट्रीट फूड आइटम अभी उपलब्ध नहीं है। कृपया आगे बढ़ने के लिए उसे हटाएँ।'
            : 'A Street Food item in your cart is currently out of stock or unavailable. Please remove it to place an order.'
        );
        return;
      }
      if (sfState.vendorId) {
        const sfVendor = getStreetFoodVendor(sfState.vendorId);
        if (!sfVendor || !sfVendor.enabled) {
          setOrderErrorNotice(
            lang === 'hi'
              ? 'आपके कार्ट का एक स्ट्रीट फूड स्टॉल अभी उपलब्ध नहीं है।'
              : 'A Street Food vendor in your cart is currently unavailable.'
          );
          return;
        }
        const liveVendorStatus = resolveVendorScheduleStatus({
          openTime: sfVendor.openTime,
          closeTime: sfVendor.closeTime,
          scheduleEnabled: sfVendor.scheduleEnabled,
          manualOverride: sfVendor.manualOverride,
          weeklySchedule: sfVendor.weeklySchedule,
          nowMs: checkoutNowMs,
        });
        if (!sfVendor.available || !liveVendorStatus.isOpen) {
          const vLabel = lang === 'hi' && sfVendor.nameHi ? sfVendor.nameHi : sfVendor.name;
          const reopenText =
            lang === 'hi'
              ? liveVendorStatus.nextOpenTimeTextHi
              : liveVendorStatus.nextOpenTimeTextEn;
          setOrderErrorNotice(
            lang === 'hi'
              ? `${vLabel} अभी बंद है (${reopenText})। ऑर्डर करने के लिए कृपया इसके आइटम हटाएँ।`
              : `${vLabel} is currently CLOSED (${reopenText}). Please remove its items to place an order.`
          );
          return;
        }
      }
    }

    // Fresh live IST validation for every Morning Breakfast item right at checkout click time
    for (const [k, qty] of Object.entries(cart)) {
      if (!qty || qty <= 0) continue;
      const [sid, id] = k.split('|');
      if (sid !== 'morning_breakfast' || !id) continue;
      if (!storeSettings.breakfastSectionEnabled) {
        setOrderErrorNotice(
          lang === 'hi'
            ? storeSettings.breakfastClosedMessageHi || DEFAULT_BREAKFAST_CLOSED_MSG_HI
            : storeSettings.breakfastClosedMessageEn || DEFAULT_BREAKFAST_CLOSED_MSG_EN
        );
        return;
      }
      const liveBfSectionStatus = resolveVendorScheduleStatus({
        openTime: storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME,
        closeTime: storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME,
        scheduleEnabled: true,
        manualOverride: storeSettings.breakfastManualOverride,
        nowMs: checkoutNowMs,
      });
      if (!liveBfSectionStatus.isOpen) {
        setOrderErrorNotice(
          lang === 'hi'
            ? storeSettings.breakfastClosedMessageHi || DEFAULT_BREAKFAST_CLOSED_MSG_HI
            : storeSettings.breakfastClosedMessageEn || DEFAULT_BREAKFAST_CLOSED_MSG_EN
        );
        return;
      }
      const bfState = getBreakfastItemState(id);
      if (!bfState || !bfState.available || !bfState.enabled) {
        setOrderErrorNotice(
          lang === 'hi'
            ? 'आपके कार्ट का एक नाश्ता आइटम अभी उपलब्ध नहीं है। कृपया आगे बढ़ने के लिए उसे हटाएँ।'
            : 'A Morning Breakfast item in your cart is currently out of stock. Please remove it to place an order.'
        );
        return;
      }
      if (bfState.vendorId) {
        const bfVendor = getBreakfastVendor(bfState.vendorId);
        if (!bfVendor || !bfVendor.enabled || !bfVendor.available) {
          setOrderErrorNotice(
            lang === 'hi'
              ? storeSettings.breakfastClosedMessageHi || DEFAULT_BREAKFAST_CLOSED_MSG_HI
              : storeSettings.breakfastClosedMessageEn || DEFAULT_BREAKFAST_CLOSED_MSG_EN
          );
          return;
        }
        const liveBfVendorStatus = resolveVendorScheduleStatus({
          openTime: bfVendor.openTime,
          closeTime: bfVendor.closeTime,
          scheduleEnabled: bfVendor.scheduleEnabled,
          manualOverride: bfVendor.manualOverride,
          weeklySchedule: bfVendor.weeklySchedule,
          nowMs: checkoutNowMs,
        });
        if (!liveBfVendorStatus.isOpen) {
          setOrderErrorNotice(
            lang === 'hi'
              ? storeSettings.breakfastClosedMessageHi || DEFAULT_BREAKFAST_CLOSED_MSG_HI
              : storeSettings.breakfastClosedMessageEn || DEFAULT_BREAKFAST_CLOSED_MSG_EN
          );
          return;
        }
      }
    }

    // Revalidate all water bottle add-ons in cart right before order dispatch
    for (const [cartKey, qty] of Object.entries(cart)) {
      if (!qty || qty <= 0) continue;
      const [sid, id] = cartKey.split('|');
      const addonId = sid && id ? parseAddonIdFromCartItemId(id) : null;
      if (!addonId) continue;
      const addonState = getAddonStateForRestaurant(sid, addonId);
      if (!addonState || !addonState.canOrderForRestaurant || qty > addonState.effectiveStockQty) {
        setOrderErrorNotice(
          lang === 'hi'
            ? `${addonState?.nameHi || addonState?.name || 'पानी की बोतल'} अभी उपलब्ध नहीं है या स्टॉक से अधिक है। कृपया कार्ट अपडेट करें।`
            : `${addonState?.name || 'Water bottle add-on'} is currently unavailable or out of stock. Please remove or update it to continue.`
        );
        return;
      }
    }

    setSendingOrder(true);
    const {
      url,
      summary,
      hasCustom,
      trimmedName,
      trimmedPhone,
      combinedLocation,
    } = buildWhatsAppPayload();

    if (user && summary) {
      try {
        if (saveDetailsToAccount) {
          await updateUserProfile({
            displayName: trimmedName || profile?.displayName || 'Customer',
            phone: trimmedPhone,
            street: customerStreet.trim(),
            locality: customerLocality.trim(),
          });
        }
        const activeAppliedDiscount =
          appliedOffer && offerEvaluation?.eligible && totals.discount > 0;
        const restaurantCommissionMap: Record<string, number | undefined> = {};
        allRestaurants.forEach((r) => {
          restaurantCommissionMap[r.id] = r.commissionRate;
        });

        const comboItems: OrderComboSummary[] = [];
        const rawComboAllocations: ComboSellerAllocation[] = [];
        const mergedDeductionsMap = new Map<string, OrderStockDeduction>();
        const orderRestaurantSet = new Set<string>();

        cartEvalEntries.forEach((entry) => {
          if (
            entry.shopId &&
            entry.shopId !== 'grocery' &&
            entry.shopId !== 'loose_grocery' &&
            entry.shopId !== 'street_food' &&
            entry.shopId !== 'morning_breakfast' &&
            entry.shopId !== 'custom' &&
            entry.shopId !== 'combo'
          ) {
            orderRestaurantSet.add(entry.shopId);
          }
        });

        for (const [k, qty] of Object.entries(cart)) {
          if (!qty || qty <= 0) continue;
          const [sid, id] = k.split('|');
          if (sid !== 'combo' || !id) continue;
          const evalCombo = comboByIdMap.get(id);
          if (!evalCombo) continue;

          evalCombo.participatingRestaurantIds.forEach((rid) => orderRestaurantSet.add(rid));

          const components = evalCombo.items.map((item) => ({
            sourceType: item.sourceType,
            shopId: item.shopId,
            shopName: item.shopName,
            productId: item.productId,
            name: item.name,
            qty: item.qty,
            unitPrice: item.liveUnitPrice,
          }));

          comboItems.push({
            comboId: evalCombo.combo.comboId,
            comboName: evalCombo.combo.title,
            quantity: qty,
            originalUnitPrice: evalCombo.liveOriginalTotalPrice,
            comboUnitPrice: evalCombo.comboPrice,
            lineTotal: Math.round(evalCombo.comboPrice * qty * 100) / 100,
            componentsSummary: evalCombo.items
              .map((x) => `${x.name} x${x.qty} (${x.shopName})`)
              .join(', '),
            components,
          });

          const allocs = calculateComboSellerAllocations(
            components.map((c) => ({
              shopId: c.shopId,
              shopName: c.shopName,
              unitPrice: c.unitPrice,
              qty: c.qty,
            })),
            evalCombo.comboPrice,
            qty,
            storeSettings.platformCommissionRate ?? 10,
            restaurantCommissionMap,
            evalCombo.combo.commissionRateOverride
          );
          rawComboAllocations.push(...allocs);

          for (const req of evalCombo.stockRequirements) {
            const dedKey = `${req.collection}|${req.docId}`;
            const addQty = Math.max(1, req.qtyPerCombo * qty);
            const prev = mergedDeductionsMap.get(dedKey);
            if (prev) {
              prev.qty += addQty;
            } else {
              mergedDeductionsMap.set(dedKey, {
                collection: req.collection,
                docId: req.docId,
                qty: addQty,
                shopId: req.shopId,
              });
            }
          }
        }

        const sellerAllocations = mergeSellerAllocations(rawComboAllocations);
        const stockDeductions = Array.from(mergedDeductionsMap.values());
        const orderRestaurantIds = Array.from(orderRestaurantSet);

        const orderId = await placeCustomerOrderWithHistory(user.uid, {
          customerName: (trimmedName || profile?.displayName || 'Customer').slice(0, 100),
          phone: trimmedPhone.slice(0, 20),
          address: combinedLocation.slice(0, 300),
          itemsSummary: summary,
          itemCount: Math.min(200, Math.max(1, totals.n)),
          subtotal: totals.subtotal,
          deliveryCharge: totals.delivery,
          ...(activeAppliedDiscount
            ? {
                offerId: appliedOffer.offerId,
                ...(appliedOffer.couponCode ? { couponCode: appliedOffer.couponCode } : {}),
                offerDiscount: totals.discount,
              }
            : {}),
          ...(orderRestaurantIds.length > 0 ? { restaurantIds: orderRestaurantIds } : {}),
          ...(comboItems.length > 0 ? { comboItems } : {}),
          ...(sellerAllocations.length > 0 ? { sellerAllocations } : {}),
          ...(stockDeductions.length > 0 ? { stockDeductions } : {}),
          total: totals.total,
          hasCustomItems: hasCustom,
        });
        if (activeAppliedDiscount) {
          await redeemOfferForOrder({
            offerId: appliedOffer.offerId,
            orderId,
            couponCode: appliedOffer.couponCode,
            discountAmount: totals.discount,
            orderSubtotal: totals.subtotal,
          });
          setAppliedOfferId(null);
          setCouponInput('');
          setCouponFeedback(null);
        }
        void recordSponsoredOrderAttribution(cartEvalEntries);
        setOrderNotice(
          lang === 'hi'
            ? 'ऑर्डर आपके अकाउंट में सेव हो गया है। WhatsApp खुल रहा है...'
            : 'Order saved to your account. Opening WhatsApp...'
        );
      } catch (err) {
        console.error('Failed to save order in Firestore:', err);
        const stockErr =
          err instanceof Error &&
          (err.message.includes('Insufficient stock') ||
            err.message.includes('became unavailable'));
        setOrderErrorNotice(
          stockErr
            ? err.message
            : lang === 'hi'
            ? 'ऑर्डर पूरा नहीं हो सका। कृपया जांचें कि कार्ट में मौजूद रेस्टोरेंट अभी खुले हैं और सभी आइटम उपलब्ध हैं।'
            : 'Order could not be placed. Please verify that restaurants in your cart are open under IST hours and all items are available.'
        );
        setSendingOrder(false);
        return;
      } finally {
        setSendingOrder(false);
      }
    } else {
      setSendingOrder(false);
    }

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const triggerPhotoPick = (key: string) => {
    pickKeyRef.current = key;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    const key = pickKeyRef.current;
    if (!f || !key) return;
    const img = new Image();
    const url = URL.createObjectURL(f);
    img.onload = () => {
      const s = Math.min(1, 300 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * s;
      canvas.height = img.height * s;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        setLocalPhotos((prev) => {
          const next = { ...prev, [key]: dataUrl };
          try {
            localStorage.setItem('nm_photos', JSON.stringify(next));
          } catch {
            // ignore storage quota
          }
          return next;
        });
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const rawCurrentShop = view.v === 'shop' ? liveShops[view.s] || null : null;
  const activeShopPref: RestaurantFoodType | undefined =
    view.v === 'shop' && view.s !== 'grocery' && view.s !== 'street_food'
      ? view.pref
      : undefined;
  const activeStreetFoodVendorId =
    view.v === 'shop' && view.s === 'street_food' ? view.vendor : undefined;
  const activeStreetFoodVendor = useMemo(
    () => (activeStreetFoodVendorId ? getStreetFoodVendor(activeStreetFoodVendorId) : null),
    [activeStreetFoodVendorId, getStreetFoodVendor]
  );
  const currentShop = useMemo<LiveShopView | null>(() => {
    if (!rawCurrentShop) return null;
    if (rawCurrentShop.id === 'street_food' && activeStreetFoodVendorId) {
      const scopedMenu = rawCurrentShop.menu.filter(
        (m) => 'vendorId' in m && m.vendorId === activeStreetFoodVendorId
      );
      return {
        ...rawCurrentShop,
        menu: scopedMenu,
      };
    }
    if (!activeShopPref || rawCurrentShop.id === 'grocery' || rawCurrentShop.id === 'street_food') {
      return rawCurrentShop;
    }
    return {
      ...rawCurrentShop,
      menu: filterMenuByFoodPreference(rawCurrentShop.menu, activeShopPref),
    };
  }, [rawCurrentShop, activeShopPref, activeStreetFoodVendorId]);
  const currentCategories = useMemo(() => {
    if (!currentShop) return [];
    const menuCats = currentShop.menu.map((m) => m.c);
    if (currentShop.id === 'street_food' && !activeStreetFoodVendorId) {
      const managedSfCats = streetFoodCategories
        .filter((c) => c.enabled && !c.deleted)
        .map((c) => c.name);
      return [...new Set([...managedSfCats, ...menuCats])];
    }
    return [...new Set(menuCats)];
  }, [currentShop, activeStreetFoodVendorId, streetFoodCategories]);

  const currentCategoryCountMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!currentShop) return map;
    for (const m of currentShop.menu) {
      map.set(m.c, (map.get(m.c) || 0) + 1);
    }
    return map;
  }, [currentShop]);

  const homeGroceryCount = useMemo(
    () =>
      groceryCatalog.filter((x) => x.available).length +
      looseGroceryCatalog.filter((x) => x.available).length,
    [groceryCatalog, looseGroceryCatalog]
  );

  const homeStreetFoodCount = useMemo(
    () => streetFoodCatalog.filter((x) => x.available).length,
    [streetFoodCatalog]
  );

  const homeBreakfastCount = useMemo(
    () => breakfastCatalog.filter((x) => x.available).length,
    [breakfastCatalog]
  );

  const handleImageError = useCallback((key: string) => {
    setBrokenImages((p) => (p[key] ? p : { ...p, [key]: true }));
  }, []);

  const handleSelectRestaurants = useCallback(() => navigate({ v: 'rests' }), [navigate]);
  const handleSelectGrocery = useCallback(
    () => navigate({ v: 'shop', s: 'grocery' }),
    [navigate]
  );
  const handleSelectStreetFood = useCallback(
    () => navigate({ v: 'shop', s: 'street_food' }),
    [navigate]
  );
  const handleSelectBreakfast = useCallback(
    () => navigate({ v: 'shop', s: 'morning_breakfast' }),
    [navigate]
  );
  const handleSelectRestaurantById = useCallback(
    (restId: string) => navigate({ v: 'shop', s: restId }),
    [navigate]
  );
  const handleOpenSponsoredItem = useCallback(
    (ad: SponsoredAd) => {
      const rest = liveShopsRef.current[ad.restaurantId];
      const matchedItem = rest?.menu.find((m) => String(m.id) === String(ad.itemId));
      if (rest && matchedItem) {
        const photo =
          ('imageUrl' in matchedItem && matchedItem.imageUrl) ||
          rest.photos[String(matchedItem.id)] ||
          ad.itemImageUrl ||
          '';
        if (photo) {
          setPreviewItem({ shopId: ad.restaurantId, item: matchedItem, photo });
          return;
        }
      }
      navigate({ v: 'shop', s: ad.restaurantId });
    },
    [navigate]
  );
  const handleSelectCategory = useCallback(
    (shopId: string, categoryName: string) =>
      navigate({ v: 'shop', s: shopId, c: categoryName }),
    [navigate]
  );
  const handleOpenCatalogPreview = useCallback(
    (shopId: string, item: GroceryCatalogItem | LiveRestaurantFood, photo?: string) => {
      const pKey = `${shopId}:${item.id}`;
      if (!photo) {
        if (shopId === 'street_food') return;
        pickKeyRef.current = pKey;
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
          fileInputRef.current.click();
        }
      } else {
        setPreviewItem({ shopId, item, photo });
      }
    },
    []
  );

  const looseCategoryNames = useMemo(() => {
    return new Set(looseGroceryCategories.map((c) => c.name));
  }, [looseGroceryCategories]);

  const hasActiveMobileFilter =
    mobileFilter.inStockOnly ||
    mobileFilter.discountedOnly ||
    mobileFilter.sortBy !== 'default';

  const isViewingLooseOnly =
    view.v === 'shop' &&
    view.s === 'grocery' &&
    !searchQuery.trim() &&
    Boolean(view.c && (view.c === 'LOOSE_ALL' || looseCategoryNames.has(view.c)));

  const filteredLooseItems = useMemo(() => {
    if (view.v !== 'shop' || view.s !== 'grocery') return [];
    const q = searchQuery.trim().toLowerCase();
    if (!view.c && !q && !hasActiveMobileFilter) return [];
    if (view.c && !q && view.c !== 'ALL' && view.c !== 'LOOSE_ALL' && !looseCategoryNames.has(view.c)) {
      return [];
    }
    let list = looseGroceryCatalog.filter((item) => {
      const matchesCat =
        !view.c ||
        view.c === 'ALL' ||
        view.c === 'LOOSE_ALL' ||
        item.c === view.c;
      const matchesSearch =
        !q ||
        `${item.n} ${item.nh || ''} ${item.c} ${item.description || ''}`
          .toLowerCase()
          .includes(q);
      if (!matchesCat || !matchesSearch) return false;
      if (mobileFilter.inStockOnly && !(item.available && item.enabled)) return false;
      if (
        mobileFilter.discountedOnly &&
        !(item.discountPrice !== undefined && item.discountPrice < item.regularPrice)
      ) {
        return false;
      }
      return true;
    });
    if (mobileFilter.sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (mobileFilter.sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [looseGroceryCatalog, view, searchQuery, mobileFilter, hasActiveMobileFilter, looseCategoryNames]);

  const mobileLooseItems = useMemo(() => {
    if (view.v !== 'shop' || view.s !== 'grocery') return [];
    const q = searchQuery.trim().toLowerCase();
    const activeCat = view.c || 'ALL';
    if (activeCat !== 'ALL' && activeCat !== 'LOOSE_ALL' && !looseCategoryNames.has(activeCat) && !q) {
      return [];
    }
    let list = looseGroceryCatalog.filter((item) => {
      const matchesCat =
        activeCat === 'ALL' || activeCat === 'LOOSE_ALL' || item.c === activeCat;
      const matchesSearch =
        !q ||
        `${item.n} ${item.nh || ''} ${item.c} ${item.description || ''}`
          .toLowerCase()
          .includes(q);
      if (!matchesCat || !matchesSearch) return false;
      if (mobileFilter.inStockOnly && !(item.available && item.enabled)) return false;
      if (
        mobileFilter.discountedOnly &&
        !(item.discountPrice !== undefined && item.discountPrice < item.regularPrice)
      ) {
        return false;
      }
      return true;
    });

    if (mobileFilter.sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (mobileFilter.sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [looseGroceryCatalog, view, searchQuery, mobileFilter, looseCategoryNames]);

  const homepageBannerAds = useMemo(
    () => liveSponsoredAds.filter((ad) => adHasPlacement(ad, 'homepage_banner')),
    [liveSponsoredAds]
  );

  const featuredProductAds = useMemo(
    () => liveSponsoredAds.filter((ad) => adHasPlacement(ad, 'featured_products')),
    [liveSponsoredAds]
  );

  const featuredRestaurantAds = useMemo(
    () => liveSponsoredAds.filter((ad) => adHasPlacement(ad, 'featured_restaurant')),
    [liveSponsoredAds]
  );

  const sponsoredRestaurantIds = useMemo(
    () => new Set(featuredRestaurantAds.map((ad) => ad.restaurantId)),
    [featuredRestaurantAds]
  );

  const currentShopTopFoodAds = useMemo(() => {
    if (!currentShop || currentShop.id === 'grocery' || currentShop.id === 'street_food') return [];
    const visibleItemIds = new Set(currentShop.menu.map((m) => String(m.id)));
    const seenItems = new Set<string>();
    return liveSponsoredAds.filter((ad) => {
      if (ad.restaurantId !== currentShop.id) return false;
      if (!adHasPlacement(ad, 'top_food') || !ad.itemId) return false;
      const key = String(ad.itemId);
      if (!visibleItemIds.has(key)) return false;
      if (seenItems.has(key)) return false;
      seenItems.add(key);
      return true;
    });
  }, [liveSponsoredAds, currentShop]);

  const currentShopTopFoodItemIds = useMemo(
    () => new Set(currentShopTopFoodAds.map((ad) => String(ad.itemId))),
    [currentShopTopFoodAds]
  );

  useEffect(() => {
    if (view.v === 'rests') {
      featuredRestaurantAds.forEach((ad) => trackAdImpression(ad.adId));
    } else if (
      view.v === 'shop' &&
      currentShop &&
      currentShop.id !== 'grocery' &&
      currentShop.id !== 'street_food'
    ) {
      currentShopTopFoodAds.forEach((ad) => trackAdImpression(ad.adId));
    }
  }, [view.v, currentShop, featuredRestaurantAds, currentShopTopFoodAds, trackAdImpression]);

  const filteredItems = useMemo(() => {
    if (!currentShop || view.v !== 'shop') return [];
    const q = searchQuery.trim().toLowerCase();
    if (!view.c && !activeStreetFoodVendorId && !q && !hasActiveMobileFilter) return [];
    if (
      currentShop.id === 'grocery' &&
      !q &&
      (view.c === 'LOOSE_ALL' || (view.c && looseCategoryNames.has(view.c)))
    ) {
      return [];
    }
    const matched = currentShop.menu.filter((m) => {
      const matchesCat = !view.c || view.c === 'ALL' || m.c === view.c;
      const vendorText = 'vendorName' in m && m.vendorName ? m.vendorName : '';
      const matchesSearch =
        !q ||
        `${m.n} ${m.nh || ''} ${dishName(currentShop, m)} ${m.c} ${vendorText}`
          .toLowerCase()
          .includes(q);
      if (!matchesCat || !matchesSearch) return false;

      if (mobileFilter.inStockOnly) {
        const sfState =
          currentShop.id === 'street_food' ? getStreetFoodItemState(String(m.id)) : null;
        const sfVendor =
          sfState?.vendorId ? getStreetFoodVendor(sfState.vendorId) : null;
        const avail =
          currentShop.id === 'grocery'
            ? getGroceryItemState(m.id).available
            : currentShop.id === 'street_food'
            ? Boolean(
                sfState &&
                  sfState.available &&
                  sfState.enabled &&
                  (sfVendor ? sfVendor.available && sfVendor.enabled : true)
              )
            : Boolean(
                currentShop.isOpen &&
                  (() => {
                    const fs = getFoodItemState(currentShop.id, m.id);
                    return fs ? fs.available && fs.enabled : true;
                  })()
              );
        if (!avail) return false;
      }

      if (mobileFilter.discountedOnly) {
        const regular = 'regularPrice' in m ? m.regularPrice : Number(m.f ?? 0);
        const disc = 'discountPrice' in m ? m.discountPrice : undefined;
        if (!(disc !== undefined && disc < regular)) return false;
      }

      return true;
    });

    const effectivePrice = (item: GroceryCatalogItem | LiveRestaurantFood | MenuItem) => {
      if ('discountPrice' in item && item.discountPrice !== undefined && item.discountPrice < (item.regularPrice ?? 0)) {
        return item.discountPrice;
      }
      return item.f ?? item.h ?? 999999;
    };

    if (mobileFilter.sortBy === 'price_asc') {
      return [...matched].sort((a, b) => effectivePrice(a) - effectivePrice(b));
    }
    if (mobileFilter.sortBy === 'price_desc') {
      return [...matched].sort((a, b) => effectivePrice(b) - effectivePrice(a));
    }
    if (
      currentShop.id !== 'grocery' &&
      currentShop.id !== 'street_food' &&
      currentShopTopFoodItemIds.size > 0
    ) {
      return [...matched].sort((a, b) => {
        const aTop = currentShopTopFoodItemIds.has(String(a.id)) ? 1 : 0;
        const bTop = currentShopTopFoodItemIds.has(String(b.id)) ? 1 : 0;
        return bTop - aTop;
      });
    }
    return matched;
  }, [
    currentShop,
    view,
    activeStreetFoodVendorId,
    searchQuery,
    lang,
    mobileFilter,
    hasActiveMobileFilter,
    looseCategoryNames,
    currentShopTopFoodItemIds,
    getGroceryItemState,
    getStreetFoodItemState,
    getStreetFoodVendor,
    getFoodItemState,
  ]);

  const mobileShopItems = useMemo(() => {
    if (!currentShop || view.v !== 'shop') return [];
    const q = searchQuery.trim().toLowerCase();
    const activeCat = view.c || 'ALL';
    if (
      currentShop.id === 'grocery' &&
      !q &&
      (activeCat === 'LOOSE_ALL' || looseCategoryNames.has(activeCat))
    ) {
      return [];
    }
    const list = currentShop.menu.filter((m) => {
      const matchesCat = activeCat === 'ALL' || m.c === activeCat;
      const vendorText = 'vendorName' in m && m.vendorName ? m.vendorName : '';
      const matchesSearch =
        !q ||
        `${m.n} ${m.nh || ''} ${dishName(currentShop, m)} ${m.c} ${vendorText}`
          .toLowerCase()
          .includes(q);
      if (!matchesCat || !matchesSearch) return false;

      if (mobileFilter.inStockOnly) {
        const sfState =
          currentShop.id === 'street_food' ? getStreetFoodItemState(String(m.id)) : null;
        const sfVendor =
          sfState?.vendorId ? getStreetFoodVendor(sfState.vendorId) : null;
        const avail =
          currentShop.id === 'grocery'
            ? getGroceryItemState(m.id).available
            : currentShop.id === 'street_food'
            ? Boolean(
                sfState &&
                  sfState.available &&
                  sfState.enabled &&
                  (sfVendor ? sfVendor.available && sfVendor.enabled : true)
              )
            : Boolean(
                currentShop.isOpen &&
                  (() => {
                    const fs = getFoodItemState(currentShop.id, m.id);
                    return fs ? fs.available && fs.enabled : true;
                  })()
              );
        if (!avail) return false;
      }

      if (mobileFilter.discountedOnly) {
        const regular = 'regularPrice' in m ? m.regularPrice : Number(m.f ?? 0);
        const disc = 'discountPrice' in m ? m.discountPrice : undefined;
        if (!(disc !== undefined && disc < regular)) return false;
      }

      return true;
    });

    const effectivePrice = (item: GroceryCatalogItem | LiveRestaurantFood | MenuItem) => {
      if ('discountPrice' in item && item.discountPrice !== undefined && item.discountPrice < (item.regularPrice ?? 0)) {
        return item.discountPrice;
      }
      return item.f ?? item.h ?? 999999;
    };

    if (mobileFilter.sortBy === 'price_asc') {
      return [...list].sort((a, b) => effectivePrice(a) - effectivePrice(b));
    }
    if (mobileFilter.sortBy === 'price_desc') {
      return [...list].sort((a, b) => effectivePrice(b) - effectivePrice(a));
    }
    if (
      currentShop.id !== 'grocery' &&
      currentShop.id !== 'street_food' &&
      currentShopTopFoodItemIds.size > 0
    ) {
      return [...list].sort((a, b) => {
        const aTop = currentShopTopFoodItemIds.has(String(a.id)) ? 1 : 0;
        const bTop = currentShopTopFoodItemIds.has(String(b.id)) ? 1 : 0;
        return bTop - aTop;
      });
    }
    return list;
  }, [
    currentShop,
    view,
    searchQuery,
    lang,
    mobileFilter,
    groceryCatalog,
    streetFoodCatalog,
    liveRestaurants,
    looseCategoryNames,
    currentShopTopFoodItemIds,
    getGroceryItemState,
    getStreetFoodItemState,
    getStreetFoodVendor,
    getFoodItemState,
  ]);

  const vegRestaurants = useMemo(
    () => filterRestaurantsByFoodPreference(liveRestaurants, 'veg'),
    [liveRestaurants]
  );

  const nonVegRestaurants = useMemo(
    () => filterRestaurantsByFoodPreference(liveRestaurants, 'non_veg'),
    [liveRestaurants]
  );

  const isNonVegSectionActive =
    storeSettings.nonVegSectionEnabled && nonVegRestaurants.length > 0;

  const visibleRestaurants = useMemo(
    () => (isNonVegSectionActive ? liveRestaurants : vegRestaurants),
    [isNonVegSectionActive, liveRestaurants, vegRestaurants]
  );

  const activeRestCategory = view.v === 'rests' ? view.pref : undefined;

  const categoryRestaurants = useMemo(() => {
    if (activeRestCategory === 'veg') return vegRestaurants;
    if (activeRestCategory === 'non_veg') {
      return isNonVegSectionActive ? nonVegRestaurants : [];
    }
    return [];
  }, [activeRestCategory, vegRestaurants, nonVegRestaurants, isNonVegSectionActive]);

  const filteredMobileRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = categoryRestaurants.filter((r) => {
      if (mobileFilter.inStockOnly && !r.isOpen) return false;
      if (!q) return true;
      return `${r.name} ${r.nameHi || ''} ${r.description || ''}`.toLowerCase().includes(q);
    });
    if (mobileFilter.sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.menu.length - b.menu.length);
    } else if (mobileFilter.sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.menu.length - a.menu.length);
    }
    return list;
  }, [categoryRestaurants, searchQuery, mobileFilter]);

  const wishlistEntries = useMemo(() => {
    const out: Array<{
      shopId: string;
      shopName: string;
      isAvailable: boolean;
      isShopClosed: boolean;
      item: GroceryCatalogItem | LiveRestaurantFood;
      displayName: string;
      photo?: string;
    }> = [];
    const q = searchQuery.trim().toLowerCase();
    for (const key of wishlistKeys) {
      const [sid, itemId] = key.split('|');
      if (!sid || !itemId) continue;
      if (sid === 'grocery') {
        const lg = looseGroceryCatalog.find((x) => x.id === itemId);
        if (lg) {
          const label = lang === 'hi' ? `${lg.nh || lg.n}` : `${lg.n}${lg.nh ? ` (${lg.nh})` : ''}`;
          if (q && !`${lg.n} ${lg.nh || ''} ${label}`.toLowerCase().includes(q)) continue;
          if (mobileFilter.inStockOnly && !(lg.available && lg.enabled)) continue;
          const adapted: GroceryCatalogItem = {
            id: lg.id,
            rawCategory: lg.rawCategory,
            c: lg.c,
            n: lg.n,
            nh: lg.nh,
            description: lg.description,
            u: `per ${lg.unit}`,
            h: null,
            f: lg.price,
            regularPrice: lg.regularPrice,
            discountPrice: lg.discountPrice,
            imageUrl: lg.imageUrl,
            available: lg.available,
            stockQty: lg.stockQty,
            stockNote: lg.stockNote,
            enabled: lg.enabled,
            deleted: false,
            isCustom: lg.isCustom,
            originalPrice: lg.originalPrice,
            hasOverride: lg.hasOverride,
          };
          out.push({
            shopId: 'grocery',
            shopName: lang === 'hi' ? 'खुला किराना' : 'Loose Grocery',
            isAvailable: lg.available && lg.enabled,
            isShopClosed: false,
            item: adapted,
            displayName: label,
            photo: lg.imageUrl,
          });
          continue;
        }
        const g = groceryCatalog.find((x) => String(x.id) === itemId);
        if (!g) continue;
        const label = dishName({ id: 'grocery' }, g);
        if (q && !`${g.n} ${label}`.toLowerCase().includes(q)) continue;
        if (mobileFilter.inStockOnly && !g.available) continue;
        out.push({
          shopId: 'grocery',
          shopName: shopName({ id: 'grocery', name: SHOPS.grocery.name, nameHi: SHOP_HI.grocery }),
          isAvailable: g.available && g.enabled,
          isShopClosed: false,
          item: g,
          displayName: label,
          photo: g.imageUrl || GROCERY_PHOTOS[String(g.id)],
        });
      } else if (sid === 'street_food') {
        const sf = streetFoodCatalog.find((x) => String(x.id) === itemId);
        if (!sf) continue;
        const sfVendor = sf.vendorId ? getStreetFoodVendor(sf.vendorId) : null;
        const isClosedVendor = Boolean(
          sfVendor && (!sfVendor.available || !sfVendor.enabled || !sfVendor.scheduleStatus.isOpen)
        );
        const isAvail = Boolean(
          !sf.isMasterUnassigned && sf.available && sf.enabled && !isClosedVendor
        );
        const label = dishName({ id: 'street_food' }, sf);
        if (q && !`${sf.n} ${sf.nh || ''} ${label}`.toLowerCase().includes(q)) continue;
        if (mobileFilter.inStockOnly && !isAvail) continue;
        out.push({
          shopId: 'street_food',
          shopName: shopName({
            id: 'street_food',
            name: 'Street Food',
            nameHi: SHOP_HI.street_food || 'स्ट्रीट फूड',
          }),
          isAvailable: isAvail,
          isShopClosed: isClosedVendor,
          item: sf,
          displayName: label,
          photo: sf.imageUrl,
        });
      } else {
        const rest = liveRestaurants.find((r) => r.id === sid);
        if (!rest) continue;
        const f = rest.menu.find((x) => String(x.id) === itemId);
        if (!f) continue;
        const label = dishName(rest, f);
        if (q && !`${f.n} ${label}`.toLowerCase().includes(q)) continue;
        const avail = rest.isOpen && f.available && f.enabled;
        if (mobileFilter.inStockOnly && !avail) continue;
        out.push({
          shopId: rest.id,
          shopName: shopName(rest),
          isAvailable: avail,
          isShopClosed: !rest.isOpen,
          item: f,
          displayName: label,
          photo: f.imageUrl || rest.photos[String(f.id)],
        });
      }
    }
    return out;
  }, [wishlistKeys, groceryCatalog, looseGroceryCatalog, streetFoodCatalog, liveRestaurants, lang, searchQuery, mobileFilter]);

  const discountedEntries = useMemo(() => {
    const out: Array<{
      shopId: string;
      shopName: string;
      isAvailable: boolean;
      isShopClosed: boolean;
      item: GroceryCatalogItem | LiveRestaurantFood;
      displayName: string;
      photo?: string;
      offerBadge?: string;
    }> = [];
    const seen = new Set<string>();
    const q = searchQuery.trim().toLowerCase();

    for (const offer of activeCustomerOffers) {
      if (offer.scope !== 'selected_products' || offer.applicableProductKeys.length === 0) {
        continue;
      }
      const offerBadge =
        offer.discountType === 'percentage'
          ? `${offer.discountValue}% OFF`
          : `₹${offer.discountValue} OFF`;

      for (const rawKey of offer.applicableProductKeys) {
        const sep = rawKey.includes('|') ? '|' : ':';
        const parts = rawKey.split(sep);
        const sid = (parts[0] || '').trim();
        const itemId = parts.slice(1).join(sep).trim();
        if (!sid || !itemId) continue;
        const dedupeKey = `${sid}|${itemId}`;
        if (seen.has(dedupeKey)) continue;

        if (sid === 'grocery') {
          const lg = looseGroceryCatalog.find((x) => x.id === itemId);
          if (lg) {
            const label =
              lang === 'hi' ? `${lg.nh || lg.n}` : `${lg.n}${lg.nh ? ` (${lg.nh})` : ''}`;
            if (q && !`${lg.n} ${lg.nh || ''} ${label}`.toLowerCase().includes(q)) continue;
            if (mobileFilter.inStockOnly && !(lg.available && lg.enabled)) continue;
            const adapted: GroceryCatalogItem = {
              id: lg.id,
              rawCategory: lg.rawCategory,
              c: lg.c,
              n: lg.n,
              nh: lg.nh,
              description: lg.description,
              u: `per ${lg.unit}`,
              h: null,
              f: lg.price,
              regularPrice: lg.regularPrice,
              discountPrice: lg.discountPrice,
              imageUrl: lg.imageUrl,
              available: lg.available,
              stockQty: lg.stockQty,
              stockNote: lg.stockNote,
              enabled: lg.enabled,
              deleted: false,
              isCustom: lg.isCustom,
              originalPrice: lg.originalPrice,
              hasOverride: lg.hasOverride,
            };
            seen.add(dedupeKey);
            out.push({
              shopId: 'grocery',
              shopName: lang === 'hi' ? 'खुला किराना' : 'Loose Grocery',
              isAvailable: lg.available && lg.enabled,
              isShopClosed: false,
              item: adapted,
              displayName: label,
              photo: lg.imageUrl,
              offerBadge,
            });
            continue;
          }

          const g = groceryCatalog.find((x) => String(x.id) === itemId);
          if (!g) continue;
          const label = dishName({ id: 'grocery' }, g);
          if (q && !`${g.n} ${label}`.toLowerCase().includes(q)) continue;
          if (mobileFilter.inStockOnly && !g.available) continue;
          seen.add(dedupeKey);
          out.push({
            shopId: 'grocery',
            shopName: shopName({ id: 'grocery', name: SHOPS.grocery.name, nameHi: SHOP_HI.grocery }),
            isAvailable: g.available && g.enabled,
            isShopClosed: false,
            item: g,
            displayName: label,
            photo: g.imageUrl || GROCERY_PHOTOS[String(g.id)],
            offerBadge,
          });
          continue;
        }

        if (sid === 'street_food') {
          const sf = streetFoodCatalog.find((x) => String(x.id) === itemId);
          if (!sf) continue;
          const sfVendor = sf.vendorId ? getStreetFoodVendor(sf.vendorId) : null;
          const isClosedVendor = Boolean(
            sfVendor && (!sfVendor.available || !sfVendor.enabled || !sfVendor.scheduleStatus.isOpen)
          );
          const isAvail = Boolean(
            !sf.isMasterUnassigned && sf.available && sf.enabled && !isClosedVendor
          );
          const label = dishName({ id: 'street_food' }, sf);
          if (q && !`${sf.n} ${sf.nh || ''} ${label}`.toLowerCase().includes(q)) continue;
          if (mobileFilter.inStockOnly && !isAvail) continue;
          seen.add(dedupeKey);
          out.push({
            shopId: 'street_food',
            shopName: shopName({
              id: 'street_food',
              name: 'Street Food',
              nameHi: SHOP_HI.street_food || 'स्ट्रीट फूड',
            }),
            isAvailable: isAvail,
            isShopClosed: isClosedVendor,
            item: sf,
            displayName: label,
            photo: sf.imageUrl,
            offerBadge,
          });
          continue;
        }

        const rest = liveRestaurants.find((r) => r.id === sid);
        if (!rest) continue;
        const f = rest.menu.find((x) => String(x.id) === itemId);
        if (!f) continue;
        const label = dishName(rest, f);
        if (q && !`${f.n} ${label}`.toLowerCase().includes(q)) continue;
        const avail = rest.isOpen && f.available && f.enabled;
        if (mobileFilter.inStockOnly && !avail) continue;
        seen.add(dedupeKey);
        out.push({
          shopId: rest.id,
          shopName: shopName(rest),
          isAvailable: avail,
          isShopClosed: !rest.isOpen,
          item: f,
          displayName: label,
          photo: f.imageUrl || rest.photos[String(f.id)],
          offerBadge,
        });
      }
    }
    return out;
  }, [
    activeCustomerOffers,
    groceryCatalog,
    looseGroceryCatalog,
    streetFoodCatalog,
    liveRestaurants,
    lang,
    searchQuery,
    mobileFilter,
  ]);

  const activeMobileTab: MobileNavTab =
    view.v === 'categories'
      ? 'categories'
      : view.v === 'offers'
      ? 'offers'
      : view.v === 'wishlist'
      ? 'wishlist'
      : 'home';

  const mobilePageTitle = useMemo(() => {
    if (view.v === 'shop' && currentShop) {
      if (currentShop.id === 'grocery') {
        return lang === 'hi' ? 'किराना' : 'Grocery';
      }
      if (currentShop.id === 'street_food') {
        if (activeStreetFoodVendor) {
          return lang === 'hi' && activeStreetFoodVendor.nameHi
            ? activeStreetFoodVendor.nameHi
            : activeStreetFoodVendor.name;
        }
        return lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food';
      }
      if (currentShop.id === 'morning_breakfast') {
        return lang === 'hi' ? 'सुबह का नाश्ता' : 'Morning Breakfast';
      }
      return shopName(currentShop);
    }
    if (view.v === 'rests') {
      if (view.pref === 'veg') {
        return lang === 'hi' ? 'शुद्ध शाकाहारी रेस्टोरेंट' : 'Pure Veg Restaurants';
      }
      if (view.pref === 'non_veg') {
        return lang === 'hi' ? 'नॉन-वेज भोजन' : 'Non-Veg Food';
      }
      return lang === 'hi' ? 'रेस्टोरेंट' : 'Restaurant';
    }
    if (view.v === 'categories') {
      return lang === 'hi' ? 'कैटेगरी' : 'Categories';
    }
    if (view.v === 'offers') {
      return lang === 'hi' ? 'ऑफ़र' : 'Offers';
    }
    if (view.v === 'wishlist') {
      return lang === 'hi' ? 'विशलिस्ट' : 'Wishlist';
    }
    return 'NagriMart';
  }, [view, currentShop, activeStreetFoodVendor, lang]);

  const showHeaderSearchBar =
    view.v !== 'home' &&
    !(
      view.v === 'rests' &&
      (!view.pref || (view.pref === 'non_veg' && !isNonVegSectionActive))
    );
  const showMobileSearchBar = showHeaderSearchBar;
  const mobileSearchPlaceholder =
    view.v === 'rests'
      ? lang === 'hi'
        ? 'रेस्टोरेंट खोजें...'
        : 'Search restaurants...'
      : view.v === 'shop' && currentShop
      ? currentShop.id === 'grocery'
        ? lang === 'hi'
          ? 'किराना आइटम खोजें...'
          : 'Search groceries & essentials...'
        : currentShop.id === 'street_food'
        ? activeStreetFoodVendor
          ? lang === 'hi'
            ? `${activeStreetFoodVendor.nameHi || activeStreetFoodVendor.name} मेन्यू खोजें...`
            : `Search ${activeStreetFoodVendor.name} menu...`
          : lang === 'hi'
          ? 'स्ट्रीट फूड व स्नैक्स खोजें...'
          : 'Search street food & snacks...'
        : lang === 'hi'
        ? `${shopName(currentShop)} में खाना खोजें...`
        : `Search dishes in ${shopName(currentShop)}...`
      : view.v === 'offers'
      ? lang === 'hi'
        ? 'ऑफ़र खोजें...'
        : 'Search offers...'
      : view.v === 'categories'
      ? lang === 'hi'
        ? 'किराना कैटेगरी खोजें...'
        : 'Search grocery categories...'
      : view.v === 'wishlist'
      ? lang === 'hi'
        ? 'विशलिस्ट खोजें...'
        : 'Search wishlist...'
      : lang === 'hi'
      ? 'खोजें...'
      : 'Search...';

  return (
    <div
      className={`min-h-screen w-full bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-white flex flex-col overflow-x-clip transition-colors duration-150 ${
        totals.n > 0 ? 'pb-36 md:pb-16' : 'pb-24 md:pb-0'
      }`}
    >
      {/* Mobile-Only Curved Rounded Header (< 768px) */}
      <header className="md:hidden sticky top-0 z-30 bg-[#092558] dark:bg-[#091120] text-white rounded-b-[28px] dark:border-b dark:border-[#1E2B45] shadow-[0_8px_24px_rgba(9,37,88,0.20)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-colors">
        <div className="h-[60px] px-3.5 flex items-center justify-between gap-2">
          {/* Left: Rounded Square Menu + Back + Title & Tagline */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              aria-label={lang === 'hi' ? 'मेनू खोलें' : 'Open navigation menu'}
              className="w-10 h-10 rounded-[12px] bg-white/10 dark:bg-[#131C2E] border border-white/15 dark:border-[#22304A] flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {view.v !== 'home' && (
              <button
                type="button"
                onClick={handleBack}
                aria-label={lang === 'hi' ? 'पीछे जाएँ' : 'Go back'}
                className="w-10 h-10 rounded-[12px] bg-white/10 dark:bg-[#131C2E] border border-white/15 dark:border-[#22304A] flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="min-w-0 text-left cursor-pointer pl-0.5"
            >
              {view.v === 'home' ? (
                <>
                  <span className="font-display font-extrabold text-[17px] leading-tight tracking-tight whitespace-nowrap block">
                    <span className="text-white">{lang === 'hi' ? 'नागरी' : 'Nagri'}</span>
                    <span className="text-[#FFBF24]">{lang === 'hi' ? 'मार्ट' : 'Mart'}</span>
                  </span>
                  <span className="block text-[11px] font-medium text-white/75 dark:text-[#D4A44A] truncate leading-tight">
                    {lang === 'hi' ? 'ताज़ा और तेज़ डिलीवरी' : 'Fresh & Fast Delivery'}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-display font-extrabold text-[16px] leading-tight tracking-tight text-white truncate block">
                    {mobilePageTitle}
                  </span>
                  <span className="block text-[11px] font-medium text-white/75 dark:text-[#D4A44A] truncate leading-tight">
                    {view.v === 'categories'
                      ? lang === 'hi'
                        ? 'किराना और दैनिक सामान'
                        : 'Grocery & Daily Essentials'
                      : lang === 'hi'
                      ? 'ताज़ा और तेज़ डिलीवरी'
                      : 'Fresh & Fast Delivery'}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Right: Rounded Cart Icon with Live Count + User Avatar */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCart(true)}
              aria-label={lang === 'hi' ? 'कार्ट खोलें' : 'Open cart'}
              className="relative w-10 h-10 rounded-[12px] bg-white/10 dark:bg-[#131C2E] border border-white/15 dark:border-[#22304A] hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-5 h-5" />
              {totals.n > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#FFBF24] text-[#092558] text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
                  {totals.n > 99 ? '99+' : totals.n}
                </span>
              )}
            </button>

            {user && profile ? (
              <div className="relative shrink-0" ref={mobileProfileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu((prev) => !prev)}
                  aria-label={profile.displayName}
                  className="w-10 h-10 rounded-full ring-2 ring-[#D4A44A]/80 bg-white/10 dark:bg-[#131C2E] flex items-center justify-center shrink-0 cursor-pointer shadow-[0_0_12px_rgba(212,164,74,0.28)]"
                >
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#FFBF24] text-[#092558] font-display font-extrabold text-xs flex items-center justify-center">
                      {profile.displayName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>

                {showProfileMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-[20px] bg-white dark:bg-[#131C2E] text-[#092558] dark:text-white border border-[#EAE4D8] dark:border-[#22304A] shadow-[0_16px_40px_rgba(9,37,88,0.22)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.6)] py-2 z-50 nm-fade-up"
                  >
                    <div className="px-4 py-2.5 border-b border-[#EAE4D8] dark:border-[#22304A]">
                      <div className="font-display font-bold text-sm truncate">
                        {profile.displayName}
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{profile.email}</div>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onOpenAccount();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740] flex items-center gap-2.5 cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#092558] dark:text-[#D4A44A]" />
                      <span>{lang === 'hi' ? 'प्रोफ़ाइल और ऑर्डर' : 'Profile & Orders'}</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowProfileMenu(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm font-bold text-[#092558] dark:text-[#FFBF24] bg-[#FAF6EF] dark:bg-[#1B2740]/70 hover:bg-[#F3ECE0] dark:hover:bg-[#22304A] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-[#FF8500]" />
                        <span>
                          {isRestaurantAdmin && !isSuperAdmin
                            ? lang === 'hi'
                              ? 'रेस्टोरेंट एडमिन'
                              : 'Restaurant Admin'
                            : lang === 'hi'
                            ? 'सुपर एडमिन पैनल'
                            : 'Admin Store Manager'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onToggleLang();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-[#FF8500]" />
                      <span>{lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}</span>
                    </button>

                    <div className="my-1 border-t border-[#EAE4D8] dark:border-[#22304A]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        void signOut();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                aria-label={lang === 'hi' ? 'साइन इन' : 'Sign in'}
                className="w-10 h-10 rounded-full bg-[#FFBF24] text-[#092558] ring-2 ring-[#D4A44A]/70 flex items-center justify-center shrink-0 cursor-pointer shadow-sm"
              >
                <UserIcon className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Pill Search Bar with Integrated Rounded Filter Button */}
        {showMobileSearchBar ? (
          <div className="px-3.5 pb-4 pt-1">
            <div className="w-full bg-white dark:bg-[#131C2E] border border-transparent dark:border-[#22304A] rounded-full h-11 pl-3.5 pr-1.5 flex items-center gap-2 shadow-sm">
              <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] shrink-0 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={mobileSearchPlaceholder}
                className="w-full min-w-0 bg-transparent text-sm text-[#092558] dark:text-white placeholder-[#64748B] dark:placeholder-[#94A3B8] border-0 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="text-[#64748B] dark:text-[#94A3B8] p-1 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              {view.v !== 'categories' && (
                <button
                  type="button"
                  onClick={() => setShowMobileFilter(true)}
                  aria-label={lang === 'hi' ? 'फ़िल्टर खोलें' : 'Open filters'}
                  className={`h-8 px-3.5 rounded-full font-display font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                    hasActiveMobileFilter
                      ? 'bg-[#FFBF24] text-[#092558]'
                      : 'bg-[#0A2558] dark:bg-[#1B3261] text-white dark:border dark:border-[#2C4270]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'फ़िल्टर' : 'Filter'}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="h-2.5" />
        )}
      </header>

      {/* Desktop & Tablet Curved Header (>= 768px) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#092558] dark:bg-[#091120] text-white rounded-b-[28px] dark:border-b dark:border-[#1E2B45] shadow-[0_8px_24px_rgba(9,37,88,0.20)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-colors">
        <div className="max-w-7xl mx-auto px-4 md:px-6 xl:px-8 h-16 md:h-[72px] flex items-center justify-between gap-3 xl:gap-6">
          {/* Left: Hamburger Button + NagriMart Logo & Tagline */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              aria-label={lang === 'hi' ? 'मेनू खोलें' : 'Open navigation menu'}
              className="w-10 h-10 rounded-[12px] bg-white/10 dark:bg-[#131C2E] border border-white/15 dark:border-[#22304A] flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-white rounded-lg"
            >
              <NagriBrandLogo
                lang={lang}
                subtitle={currentShop ? shopName(currentShop) : null}
                customLogoSrc="/assets/aistudio/Picsart_26-12-05_15-03-12-700_7399692b.png"
                mobileCompact
                compactTaglineBelowXl
              />
            </button>
          </div>

          {/* Center: Desktop Primary Navigation (shown at xl+ so tablet/laptop widths never overlap) */}
          <nav className="hidden xl:flex items-center justify-center gap-4 2xl:gap-6 text-[14px] 2xl:text-[15px] font-semibold text-white/90 min-w-0">
            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'home' ? 'text-[#FFBF24] font-bold' : ''
              }`}
            >
              {lang === 'hi' ? 'होम' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'rests' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'rests' ||
                (view.v === 'shop' &&
                  view.s !== 'grocery' &&
                  view.s !== 'street_food' &&
                  view.s !== 'morning_breakfast')
                  ? 'text-[#FFBF24] font-bold'
                  : ''
              }`}
            >
              {t('restaurants')}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'shop', s: 'street_food' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'shop' && view.s === 'street_food'
                  ? 'text-[#F472B6] font-bold'
                  : ''
              }`}
            >
              {lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food'}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'shop', s: 'morning_breakfast' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'shop' && view.s === 'morning_breakfast'
                  ? 'text-[#FACC15] font-bold'
                  : ''
              }`}
            >
              {lang === 'hi' ? 'सुबह का नाश्ता' : 'Breakfast'}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'shop', s: 'grocery' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'shop' && view.s === 'grocery'
                  ? 'text-[#FFBF24] font-bold'
                  : ''
              }`}
            >
              {t('grocery')}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'offers' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'offers' ? 'text-[#FFBF24] font-bold' : ''
              }`}
            >
              {lang === 'hi' ? 'ऑफ़र' : 'Offers'}
            </button>
          </nav>

          {/* Right: Admin Shortcut + Language Toggle + Cart + Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {user && isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label={lang === 'hi' ? 'एडमिन पैनल खोलें' : 'Open Admin Panel'}
                className="hidden md:inline-flex h-10 px-3.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white text-sm font-bold items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>
                  {isRestaurantAdmin && !isSuperAdmin
                    ? lang === 'hi'
                      ? 'रेस्टोरेंट एडमिन'
                      : 'Restaurant Admin'
                    : lang === 'hi'
                    ? 'एडमिन पैनल'
                    : 'Admin Panel'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={lang === 'hi' ? 'Switch to English' : 'हिन्दी में बदलें'}
              className="h-10 px-3.5 rounded-[12px] border border-white/20 dark:border-[#22304A] bg-white/10 dark:bg-[#131C2E] hover:bg-white/20 text-white text-xs md:text-sm font-bold flex items-center justify-center transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'EN' : 'हिं'}
            </button>

            <button
              type="button"
              onClick={() => setShowCart(true)}
              aria-label={lang === 'hi' ? 'कार्ट खोलें' : 'Open cart'}
              className="relative w-10 h-10 rounded-[12px] border border-white/20 dark:border-[#22304A] bg-white/10 dark:bg-[#131C2E] hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-5 h-5" />
              {totals.n > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#FFBF24] text-[#092558] text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
                  {totals.n > 99 ? '99+' : totals.n}
                </span>
              )}
            </button>

            {user && profile ? (
              <div className="relative shrink-0" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu((prev) => !prev)}
                  aria-expanded={showProfileMenu}
                  aria-haspopup="menu"
                  aria-label={profile.displayName}
                  className="h-10 p-0.5 md:pl-1.5 md:pr-2.5 rounded-full border border-[#D4A44A]/65 bg-white/10 dark:bg-[#131C2E] hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center justify-center md:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-[#D4A44A]/70 shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-[#FFBF24] text-[#092558] font-display font-bold text-xs flex items-center justify-center shrink-0">
                      {profile.displayName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden md:inline max-w-[120px] truncate">
                    {profile.displayName.split(' ')[0]}
                  </span>
                  <ChevronDown
                    className={`hidden md:block w-4 h-4 text-white/80 transition-transform duration-150 ${
                      showProfileMenu ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showProfileMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-[20px] bg-white dark:bg-[#131C2E] text-[#092558] dark:text-white border border-[#EAE4D8] dark:border-[#22304A] shadow-[0_16px_40px_rgba(9,37,88,0.22)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.6)] py-2 z-50 nm-fade-up"
                  >
                    <div className="px-4 py-2.5 border-b border-[#EAE4D8] dark:border-[#22304A]">
                      <div className="font-display font-bold text-sm truncate">
                        {profile.displayName}
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{profile.email}</div>
                      {(profile.address || profile.phone) && (
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 truncate">
                          {[profile.phone, profile.address].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onOpenAccount();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#092558] dark:text-[#D4A44A]" />
                      <span>
                        {lang === 'hi' ? 'प्रोफ़ाइल और ऑर्डर' : 'Profile & Orders'}
                      </span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowProfileMenu(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm font-bold text-[#092558] dark:text-[#FFBF24] bg-[#FAF6EF] dark:bg-[#1B2740]/70 hover:bg-[#F3ECE0] dark:hover:bg-[#22304A] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-[#FF8500]" />
                        <span>
                          {isRestaurantAdmin && !isSuperAdmin
                            ? lang === 'hi'
                              ? 'रेस्टोरेंट एडमिन'
                              : 'Restaurant Admin'
                            : lang === 'hi'
                            ? 'एडमिन पैनल (स्टोर मैनेजर)'
                            : 'Admin Store Manager'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onToggleLang();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-[#FF8500]" />
                      <span>
                        {lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}
                      </span>
                    </button>

                    <div className="my-1 border-t border-[#EAE4D8] dark:border-[#22304A]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        void signOut();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="h-10 px-4 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span>{lang === 'hi' ? 'साइन इन' : 'Sign in'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-bar integrated cleanly inside curved header */}
        {view.v !== 'home' && (
          <div className="border-t border-white/10 dark:border-[#1E2B45]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleBack}
                className="px-4 h-11 rounded-full bg-white/15 dark:bg-[#131C2E] border border-white/20 dark:border-[#22304A] hover:bg-white/25 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t('back')}</span>
              </button>
              {showHeaderSearchBar && (
                <div className="relative flex-1 min-w-[240px] bg-white dark:bg-[#131C2E] border border-transparent dark:border-[#22304A] rounded-full h-11 pl-4 pr-1.5 flex items-center gap-2 shadow-sm">
                  <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] shrink-0 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      currentShop
                        ? currentShop.id === 'grocery'
                          ? t('searchG').replace('{n}', shopName(currentShop))
                          : currentShop.id === 'street_food'
                          ? lang === 'hi'
                            ? 'स्ट्रीट फूड व स्नैक्स खोजें...'
                            : 'Search street food & snacks...'
                          : t('searchR').replace('{n}', shopName(currentShop))
                        : mobileSearchPlaceholder
                    }
                    className="w-full min-w-0 bg-transparent text-sm text-[#092558] dark:text-white placeholder-[#64748B] dark:placeholder-[#94A3B8] border-0 outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="text-[#64748B] dark:text-[#94A3B8] p-1 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  {view.v !== 'categories' && (
                    <button
                      type="button"
                      onClick={() => setShowMobileFilter(true)}
                      aria-label={lang === 'hi' ? 'फ़िल्टर खोलें' : 'Open filters'}
                      className={`h-8 px-4 rounded-full font-display font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                        hasActiveMobileFilter
                          ? 'bg-[#FFBF24] text-[#092558]'
                          : 'bg-[#0A2558] dark:bg-[#1B3261] text-white dark:border dark:border-[#2C4270] hover:bg-[#133575]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'फ़िल्टर' : 'Filter'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Slide-out Hamburger Navigation Drawer */}
      {showDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDrawer(false);
          }}
        >
          <aside className="w-80 max-w-[85vw] bg-white dark:bg-[#131C2E] border-r border-[#EAE4D8] dark:border-[#22304A] h-full flex flex-col justify-between shadow-2xl overflow-y-auto nm-fade-up">
            <div>
              <div className="bg-[#092558] dark:bg-[#091120] border-b border-transparent dark:border-[#1E2B45] text-white px-5 py-4 flex items-center justify-between gap-3">
                <NagriBrandLogo lang={lang} />
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-[12px] bg-white/10 dark:bg-[#131C2E] hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-4 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'home' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'home'
                      ? 'bg-[#FAF6EF] dark:bg-[#1B2740] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <Home className="w-4 h-4 text-[#FF8500]" />
                  <span>{lang === 'hi' ? 'होम' : 'Home'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'rests' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'rests' || (view.v === 'shop' && view.s !== 'grocery' && view.s !== 'street_food')
                      ? 'bg-[#FAF6EF] dark:bg-[#1B2740] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Utensils className="w-4 h-4 text-[#FF8500]" />
                    <span>{t('restaurants')}</span>
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {liveRestaurants.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'shop', s: 'street_food' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'shop' && view.s === 'street_food'
                      ? 'bg-[#FDF2F8] dark:bg-[#2A1527] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Utensils className="w-4 h-4 text-[#EC4899]" />
                    <span>{lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food'}</span>
                  </span>
                  <span className="text-xs text-[#EC4899] dark:text-[#F472B6] font-bold tabular-nums">
                    {streetFoodCatalog.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'shop', s: 'morning_breakfast' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'shop' && view.s === 'morning_breakfast'
                      ? 'bg-[#FEFCE8] dark:bg-[#242010] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Sunrise className="w-4 h-4 text-[#EAB308]" />
                    <span>{lang === 'hi' ? 'सुबह का नाश्ता' : 'Morning Breakfast'}</span>
                  </span>
                  <span className="text-xs text-[#CA8A04] dark:text-[#FACC15] font-bold tabular-nums">
                    {breakfastCatalog.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'shop', s: 'grocery' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'shop' && view.s === 'grocery'
                      ? 'bg-[#FAF6EF] dark:bg-[#1B2740] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart className="w-4 h-4 text-[#1685E8]" />
                    <span>{t('grocery')}</span>
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {groceryCatalog.length + looseGroceryCatalog.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'categories' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'categories'
                      ? 'bg-[#FAF6EF] dark:bg-[#1B2740] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4 text-[#092558] dark:text-[#D4A44A]" />
                  <span>{lang === 'hi' ? 'सभी कैटेगरी' : 'Categories'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'offers' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'offers'
                      ? 'bg-[#FAF6EF] dark:bg-[#1B2740] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <Tag className="w-4 h-4 text-[#FF8500]" />
                  <span>{lang === 'hi' ? 'ऑफ़र और छूट' : 'Offers & Deals'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'wishlist' });
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'wishlist'
                      ? 'bg-[#FAF6EF] dark:bg-[#1B2740] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Heart className="w-4 h-4 text-rose-500" />
                    <span>{lang === 'hi' ? 'विशलिस्ट' : 'Wishlist'}</span>
                  </span>
                  {wishlistKeys.length > 0 && (
                    <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {wishlistKeys.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    onToggleLang();
                  }}
                  className="w-full px-4 py-3 rounded-2xl flex items-center gap-3 font-display font-semibold text-sm text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740] transition-colors cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-[#FF8500]" />
                  <span>{lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}</span>
                </button>

                {/* Theme Switcher Button + 3-Option Dropdown inside Sidebar */}
                <ThemeSwitcher lang={lang} variant="sidebar" />

                <PWAInstallMenuButton lang={lang} onTriggered={() => setShowDrawer(false)} />

                <div className="my-3 border-t border-[#EAE4D8] dark:border-[#22304A]" />

                {user && profile ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDrawer(false);
                        onOpenAccount();
                      }}
                      className="w-full px-4 py-3 rounded-2xl flex items-center gap-3 font-display font-semibold text-sm text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740] transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#092558] dark:text-[#D4A44A]" />
                      <span>{lang === 'hi' ? 'मेरा अकाउंट और ऑर्डर' : 'My Account & Orders'}</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDrawer(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-3 rounded-2xl flex items-center gap-3 font-display font-bold text-sm text-[#092558] dark:text-[#FFBF24] bg-[#FAF6EF] dark:bg-[#1B2740] border border-[#EAE4D8] dark:border-[#63502A] hover:bg-[#F3ECE0] dark:hover:bg-[#22304A] transition-colors cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-[#FF8500]" />
                        <span>
                          {isRestaurantAdmin && !isSuperAdmin
                            ? lang === 'hi'
                              ? 'रेस्टोरेंट एडमिन'
                              : 'Restaurant Admin'
                            : lang === 'hi'
                            ? 'एडमिन स्टोर मैनेजर'
                            : 'Admin Store Manager'}
                        </span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDrawer(false);
                      onOpenLogin();
                    }}
                    className="w-full px-4 py-3 rounded-2xl flex items-center gap-3 font-display font-semibold text-sm text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1B2740] transition-colors cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-[#FF8500]" />
                    <span>{lang === 'hi' ? 'Google से साइन इन करें' : 'Sign in with Google'}</span>
                  </button>
                )}
              </nav>
            </div>

            <div className="p-4 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-2.5 bg-[#FAF6EF] dark:bg-[#0C1322]">
              <a
                href={`https://wa.me/${storeSettings.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-full bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{formatWaPhoneDisplay(storeSettings.whatsappNumber)}</span>
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-5 sm:pt-7 pb-6">
        {(storeSettings.announcementEn || storeSettings.announcementHi) && (
          <div className="mb-4 rounded-[20px] border border-[#EAE4D8] dark:border-[#63502A] bg-[#F7E8CC] dark:bg-[#1A1916] px-4 py-2.5 shadow-sm text-xs sm:text-sm font-semibold text-[#092558] dark:text-[#F5EFE6] flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded-full bg-[#FF8500] text-white text-[11px] font-bold shrink-0">
              {lang === 'hi' ? 'सूचना' : 'Notice'}
            </span>
            <span className="leading-snug">
              {lang === 'hi'
                ? storeSettings.announcementHi || storeSettings.announcementEn
                : storeSettings.announcementEn || storeSettings.announcementHi}
            </span>
          </div>
        )}

        {!storeSettings.orderingEnabled && (
          <div
            role="status"
            className="mb-4 sm:mb-6 rounded-[20px] border-2 border-[#FF8500] bg-white dark:bg-[#131C2E] px-4 py-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] dark:bg-[#2A2013] text-[#FF8500] flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="text-xs sm:text-sm text-[#092558] dark:text-white leading-snug">
                <div className="font-display font-extrabold">
                  {lang === 'hi' ? 'ऑर्डरिंग अस्थायी रूप से बंद है' : 'Store Ordering Temporarily Paused'}
                </div>
                <p className="text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  {lang === 'hi' ? storeSettings.closedMessageHi : storeSettings.closedMessageEn}
                </p>
              </div>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 text-white text-xs font-bold shrink-0 self-start sm:self-center cursor-pointer"
              >
                {lang === 'hi' ? 'स्टोर मैनेज करें' : 'Manage Store'}
              </button>
            )}
          </div>
        )}

        {/* HOME VIEW */}
        {view.v === 'home' && (
          <HomeSection
            lang={lang}
            restaurantCount={visibleRestaurants.length}
            groceryCount={homeGroceryCount}
            streetFoodCount={homeStreetFoodCount}
            breakfastCount={homeBreakfastCount}
            isSignedIn={Boolean(user)}
            onSelectRestaurants={handleSelectRestaurants}
            onSelectGrocery={handleSelectGrocery}
            onSelectStreetFood={handleSelectStreetFood}
            onSelectBreakfast={handleSelectBreakfast}
            onOpenLogin={onOpenLogin}
            homepageBannerAds={homepageBannerAds}
            featuredProductAds={featuredProductAds}
            featuredRestaurantAds={featuredRestaurantAds}
            liveRestaurants={visibleRestaurants}
            cart={cart}
            onTrackAdImpression={trackAdImpression}
            onTrackAdClick={trackAdClick}
            onAddToCart={addToCart}
            onChangeQty={changeQty}
            onSelectRestaurantById={handleSelectRestaurantById}
            onOpenSponsoredItem={handleOpenSponsoredItem}
            smartCombos={availableCustomerCombos}
            onAddCombo={addComboToCart}
            onChangeComboQty={(comboId, delta) => changeQty(`combo|${comboId}|Full`, delta)}
            onOpenOffers={() => navigate({ v: 'offers' })}
          />
        )}

        {/* RESTAURANTS VIEW: 1) Veg / Non-Veg Selection → 2) Veg Listing or Non-Veg Coming Soon */}
        {view.v === 'rests' && !view.pref && (
          <RestaurantPreferenceSelector
            lang={lang}
            vegCount={vegRestaurants.length}
            nonVegEnabled={storeSettings.nonVegSectionEnabled}
            nonVegCount={nonVegRestaurants.length}
            onSelectVeg={() => navigate({ v: 'rests', pref: 'veg' })}
            onSelectNonVeg={() => navigate({ v: 'rests', pref: 'non_veg' })}
          />
        )}

        {view.v === 'rests' && view.pref === 'non_veg' && !isNonVegSectionActive && (
          <NonVegComingSoonView
            lang={lang}
            onBackToRestaurantSelection={() => navigate({ v: 'rests' })}
          />
        )}

        {view.v === 'rests' &&
          (view.pref === 'veg' || (view.pref === 'non_veg' && isNonVegSectionActive)) && (
          <div className="space-y-4 sm:space-y-5 nm-fade-up">
            {/* Mobile Promo Banner + Category Header */}
            <MobilePromoBanner
              variant="restaurant"
              lang={lang}
              storeSettings={storeSettings}
              restaurantCount={categoryRestaurants.length}
              onAction={() => {
                if (categoryRestaurants[0]) {
                  navigate({
                    v: 'shop',
                    s: categoryRestaurants[0].id,
                    ...(view.pref ? { pref: view.pref } : {}),
                  });
                }
              }}
            />

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-white p-1 border border-[#EAE4D8] shadow-xs inline-flex items-center justify-center shrink-0">
                  <img
                    src={
                      view.pref === 'non_veg'
                        ? '/assets/aistudio/nagri_mart_nonveg_symbol_af02ba79.png'
                        : '/assets/aistudio/nagri_mart_veg_symbol_67ed698c.png'
                    }
                    alt={view.pref === 'non_veg' ? 'Non-Veg symbol' : 'Veg symbol'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </span>
                <div className="min-w-0">
                  <h1 className="font-display text-xl sm:text-3xl font-extrabold text-[#092558] dark:text-white leading-tight">
                    {view.pref === 'non_veg'
                      ? lang === 'hi'
                        ? 'नॉन-वेज रेस्टोरेंट'
                        : 'Non-Veg Restaurants'
                      : lang === 'hi'
                      ? 'शुद्ध शाकाहारी रेस्टोरेंट'
                      : 'Pure Veg Restaurants'}
                  </h1>
                  <p className="text-xs sm:text-sm font-semibold text-[#15803D] dark:text-[#22C55E]">
                    {view.pref === 'non_veg'
                      ? lang === 'hi'
                        ? 'चयनित नॉन-वेज किचन'
                        : 'Verified Non-Vegetarian Kitchens'
                      : lang === 'hi'
                      ? '100% शुद्ध शाकाहारी व्यंजन'
                      : '100% Pure Vegetarian'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="md:hidden text-xs font-bold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {countLabel(filteredMobileRestaurants.length, 'restaurant')}
                </span>
                <button
                  type="button"
                  onClick={() => navigate({ v: 'rests' })}
                  className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#D4A44A] text-xs font-display font-bold text-[#092558] dark:text-white transition-colors cursor-pointer shrink-0"
                >
                  {lang === 'hi' ? 'पसंद बदलें' : 'Change Veg / Non-Veg'}
                </button>
              </div>
            </div>

            {filteredMobileRestaurants.length === 0 ? (
              <div className="md:hidden bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-6 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                {t('nothing')}
              </div>
            ) : (
              <MobileRestaurantGrid
                lang={lang}
                restaurants={filteredMobileRestaurants}
                sponsoredRestaurantIds={sponsoredRestaurantIds}
                brokenImages={brokenImages}
                onImageError={handleImageError}
                onSelectRestaurant={(restId) => {
                  const matchedAd = featuredRestaurantAds.find((a) => a.restaurantId === restId);
                  if (matchedAd) trackAdClick(matchedAd.adId);
                  navigate({
                    v: 'shop',
                    s: restId,
                    ...(view.pref ? { pref: view.pref } : {}),
                  });
                }}
              />
            )}

            {/* Desktop Restaurant Cards */}
            {filteredMobileRestaurants.length === 0 ? (
              <div className="hidden md:block bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-8 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                {t('nothing')}
              </div>
            ) : (
            <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {filteredMobileRestaurants.map((r) => {
                const isSponsoredRest = sponsoredRestaurantIds.has(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      const matchedAd = featuredRestaurantAds.find((a) => a.restaurantId === r.id);
                      if (matchedAd) trackAdClick(matchedAd.adId);
                      navigate({
                        v: 'shop',
                        s: r.id,
                        ...(view.pref ? { pref: view.pref } : {}),
                      });
                    }}
                    className={`group bg-white dark:bg-[#131C2E] border rounded-[20px] p-5 text-left shadow-[0_8px_22px_rgba(9,37,88,0.06)] dark:shadow-none transition-all hover:-translate-y-0.5 cursor-pointer flex items-center justify-between gap-4 ${
                      isSponsoredRest
                        ? 'border-[#D4A44A] ring-1 ring-[#D4A44A]/25'
                        : r.isOpen
                        ? 'border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#D4A44A]/70'
                        : 'border-red-200 dark:border-red-900/50 bg-red-50/35 dark:bg-red-950/15 opacity-90'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {r.logo && !brokenImages[`rest_${r.id}`] ? (
                        <img
                          src={r.logo}
                          alt={shopName(r)}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => handleImageError(`rest_${r.id}`)}
                          className={`w-16 h-16 rounded-full object-cover border border-[#EAE4D8] dark:border-[#22304A] shrink-0 ${
                            r.isOpen ? '' : 'grayscale opacity-70'
                          }`}
                        />
                      ) : (
                        <span className="w-16 h-16 flex items-center justify-center rounded-full bg-[#FAF6EF] dark:bg-[#1B2740] text-[#FF8500] border border-[#EAE4D8] dark:border-[#22304A] shrink-0">
                          <Utensils className="w-7 h-7" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="font-display text-lg font-bold text-[#092558] dark:text-white truncate">
                            {shopName(r)}
                          </div>
                          {isSponsoredRest && (
                            <span className="px-2 py-0.5 rounded-full bg-[#092558] dark:bg-[#1B3261] text-[#FFBF24] text-[10px] font-extrabold uppercase tracking-wide">
                              {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                            </span>
                          )}
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                              r.isOpen
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                            }`}
                          >
                            {r.isOpen
                              ? lang === 'hi'
                                ? 'खुला है (OPEN)'
                                : 'OPEN'
                              : lang === 'hi'
                              ? 'बंद है (CLOSED)'
                              : 'CLOSED'}
                          </span>
                        </div>
                        {r.foodType !== 'non_veg' && (
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D] dark:text-[#22C55E] mt-0.5">
                            <img
                              src="/assets/aistudio/nagri_mart_veg_symbol_67ed698c.png"
                              alt="Veg"
                              referrerPolicy="no-referrer"
                              className="w-3.5 h-3.5 object-contain shrink-0"
                            />
                            <span>{lang === 'hi' ? '100% शुद्ध शाकाहारी' : '100% Pure Vegetarian'}</span>
                          </div>
                        )}
                        {r.description && (
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                            {r.description}
                          </p>
                        )}
                        <div className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span>{r.menu.length ? countLabel(r.menu.length, 'dish') : t('menuSoon')}</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#092558] dark:text-slate-200">
                            <Clock className="w-3.5 h-3.5 text-[#FF8500]" />
                            <span>
                              {lang === 'hi'
                                ? r.scheduleStatus.scheduleLabelHi
                                : r.scheduleStatus.scheduleLabelEn}
                            </span>
                          </span>
                        </div>
                        {!r.isOpen && (
                          <div className="text-xs font-bold text-red-600 dark:text-red-400 mt-0.5 tabular-nums">
                            {lang === 'hi'
                              ? r.scheduleStatus.nextOpenTimeTextHi
                              : r.scheduleStatus.nextOpenTimeTextEn}
                          </div>
                        )}
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform"
                    >
                      <ArrowRight className="w-5 h-5" />
                    </span>
                  </button>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* CATEGORIES PAGE VIEW */}
        {view.v === 'categories' && (
          <CategoriesPage
            lang={lang}
            groceryCategories={groceryCategories}
            looseCategories={looseGroceryCategories}
            catalogLoading={catalogLoading}
            brokenImages={brokenImages}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onImageError={handleImageError}
            onSelectCategory={handleSelectCategory}
          />
        )}

        {/* OFFERS PAGE VIEW */}
        {view.v === 'offers' && (
          <OffersPageView
            lang={lang}
            storeSettings={storeSettings}
            activePromotionalOffers={activeCustomerOffers}
            smartCombos={availableCustomerCombos}
            discountedEntries={discountedEntries}
            wishlistSet={wishlistSet}
            cart={cart}
            brokenImages={brokenImages}
            localPhotos={localPhotos}
            onImageError={handleImageError}
            onToggleWishlist={toggleWishlist}
            onOpenPreview={handleOpenCatalogPreview}
            onAdd={addToCart}
            onChangeQty={changeQty}
            onAddCombo={addComboToCart}
            onChangeComboQty={(comboId, delta) => changeQty(`combo|${comboId}|Full`, delta)}
            onApplyPromotionalOffer={(offer) => {
              handleSelectOfferInCart(offer);
              if (totals.n > 0) {
                setShowCart(true);
              } else if (offer.scope === 'grocery_only') {
                navigate({ v: 'shop', s: 'grocery' });
              } else if (
                offer.scope === 'selected_restaurants' &&
                offer.applicableRestaurantIds[0]
              ) {
                navigate({ v: 'shop', s: offer.applicableRestaurantIds[0] });
              } else {
                navigate({ v: 'rests' });
              }
            }}
            onBrowseGrocery={handleSelectGrocery}
            onBrowseRestaurants={handleSelectRestaurants}
          />
        )}

        {/* WISHLIST PAGE VIEW */}
        {view.v === 'wishlist' && (
          <WishlistPageView
            lang={lang}
            entries={wishlistEntries}
            cart={cart}
            brokenImages={brokenImages}
            localPhotos={localPhotos}
            onImageError={handleImageError}
            onToggleWishlist={toggleWishlist}
            onOpenPreview={handleOpenCatalogPreview}
            onAdd={addToCart}
            onChangeQty={changeQty}
            onBrowseGrocery={handleSelectGrocery}
            onBrowseRestaurants={handleSelectRestaurants}
          />
        )}

        {/* SHOP NOT FOUND */}
        {view.v === 'shop' && !currentShop && (
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center max-w-lg mx-auto my-8 shadow-sm space-y-4">
            <h2 className="font-display text-xl font-bold text-[#092558] dark:text-white">
              {lang === 'hi' ? 'दुकान उपलब्ध नहीं है' : 'Shop currently unavailable'}
            </h2>
            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="px-5 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 text-white text-sm font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'होम पर वापस जाएँ' : 'Back to Home'}
            </button>
          </div>
        )}

        {/* CLOSED RESTAURANT NOTICE BANNER */}
        {view.v === 'shop' &&
          currentShop &&
          currentShop.id !== 'grocery' &&
          currentShop.id !== 'street_food' &&
          !currentShop.isOpen && (
          <div className="mb-4 rounded-[20px] border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs sm:text-sm text-red-900 dark:text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">
                {lang === 'hi'
                  ? `${shopName(currentShop)} अभी बंद है (CLOSED) और ऑर्डर स्वीकार नहीं कर रहा है।`
                  : `${shopName(currentShop)} is currently CLOSED and not accepting orders right now.`}
              </div>
              {currentShop.scheduleStatus && (
                <div className="text-xs font-semibold text-red-800 dark:text-red-300 tabular-nums">
                  {lang === 'hi'
                    ? `${currentShop.scheduleStatus.nextOpenTimeTextHi} · नियमित समय: ${currentShop.scheduleStatus.scheduleLabelHi}`
                    : `${currentShop.scheduleStatus.nextOpenTimeTextEn} · Regular Hours: ${currentShop.scheduleStatus.scheduleLabelEn}`}
                </div>
              )}
            </div>
          </div>
        )}

        {/* DESKTOP RESTAURANT HEADER STATUS BAR */}
        {view.v === 'shop' &&
          currentShop &&
          currentShop.id !== 'grocery' &&
          currentShop.id !== 'street_food' && (
          <div className="hidden md:flex items-center justify-between gap-4 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 mb-5 shadow-sm">
            <div className="flex items-center gap-3.5 min-w-0">
              {currentShop.logo && !brokenImages[`dlogo_${currentShop.id}`] ? (
                <img
                  src={currentShop.logo}
                  alt={shopName(currentShop)}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((p) => ({ ...p, [`dlogo_${currentShop.id}`]: true }))
                  }
                  className="w-12 h-12 rounded-full object-cover border border-[#EAE4D8] dark:border-[#22304A] shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#FAF6EF] dark:bg-[#1B2740] text-[#FF8500] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center shrink-0">
                  <Utensils className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="font-display font-extrabold text-xl text-[#092558] dark:text-white truncate">
                    {shopName(currentShop)}
                  </h1>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                      currentShop.isOpen
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                        : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                    }`}
                  >
                    {currentShop.isOpen
                      ? lang === 'hi'
                        ? 'खुला है (OPEN)'
                        : 'OPEN'
                      : lang === 'hi'
                      ? 'बंद है (CLOSED)'
                      : 'CLOSED'}
                  </span>
                </div>
                {currentShop.description && (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                    {currentShop.description}
                  </p>
                )}
              </div>
            </div>

            {currentShop.scheduleStatus && (
              <div className="text-right shrink-0 space-y-0.5">
                <div className="text-xs font-bold text-[#092558] dark:text-white inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#FF8500]" />
                  <span>
                    {lang === 'hi'
                      ? currentShop.scheduleStatus.scheduleLabelHi
                      : currentShop.scheduleStatus.scheduleLabelEn}
                  </span>
                </div>
                <div
                  className={`text-[11px] font-semibold tabular-nums ${
                    currentShop.isOpen ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {lang === 'hi'
                    ? currentShop.scheduleStatus.nextActionHi
                    : currentShop.scheduleStatus.nextActionEn}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STREET FOOD VENDOR HEADER BANNER (When viewing a specific local vendor like Pizza Corner / Anand Chat) */}
        {view.v === 'shop' && currentShop?.id === 'street_food' && activeStreetFoodVendor && (() => {
          const isVendorOpen = Boolean(
            activeStreetFoodVendor.available &&
              activeStreetFoodVendor.enabled &&
              activeStreetFoodVendor.scheduleStatus.isOpen
          );
          const vendorTitle =
            lang === 'hi' && activeStreetFoodVendor.nameHi
              ? activeStreetFoodVendor.nameHi
              : activeStreetFoodVendor.name;
          return (
            <div className="space-y-3 mb-4">
              <div
                className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isVendorOpen
                    ? 'border-[#F472B6]/80 dark:border-[#DB2777]/60'
                    : 'border-red-300 dark:border-red-900/60 bg-red-50/20 dark:bg-red-950/15'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {activeStreetFoodVendor.logoUrl ? (
                    <img
                      src={activeStreetFoodVendor.logoUrl}
                      alt={activeStreetFoodVendor.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`w-12 h-12 rounded-2xl object-cover border border-[#F472B6]/50 shrink-0 ${
                        isVendorOpen ? '' : 'grayscale opacity-75'
                      }`}
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-[#FDF2F8] dark:bg-[#2A1527] text-[#EC4899] border border-[#F9A8D4] dark:border-[#9D174D] flex items-center justify-center shrink-0">
                      <Store className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="font-display font-extrabold text-lg sm:text-xl text-[#092558] dark:text-white truncate">
                        {vendorTitle}
                      </h1>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                          isVendorOpen
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                            : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                        }`}
                      >
                        {isVendorOpen
                          ? lang === 'hi'
                            ? 'खुला है (OPEN)'
                            : 'OPEN'
                          : lang === 'hi'
                          ? 'बंद है (CLOSED)'
                          : 'CLOSED'}
                      </span>
                    </div>
                    {activeStreetFoodVendor.description && (
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        {activeStreetFoodVendor.description}
                      </p>
                    )}
                    <div className="text-xs text-[#092558] dark:text-slate-200 font-semibold mt-1 inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#EC4899]" />
                        <span>
                          {lang === 'hi'
                            ? activeStreetFoodVendor.scheduleStatus.scheduleLabelHi
                            : activeStreetFoodVendor.scheduleStatus.scheduleLabelEn}
                        </span>
                      </span>
                      <span
                        className={
                          isVendorOpen
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400 font-bold'
                        }
                      >
                        {lang === 'hi'
                          ? activeStreetFoodVendor.scheduleStatus.nextActionHi
                          : activeStreetFoodVendor.scheduleStatus.nextActionEn}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-bold text-[#DB2777] dark:text-[#F472B6] tabular-nums">
                    {countLabel(currentShop.menu.length, 'item')}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate({ v: 'shop', s: 'street_food' })}
                    className="px-3.5 py-1.5 rounded-full bg-[#FDF2F8] dark:bg-[#2A1527] border border-[#F472B6] dark:border-[#9D174D] text-[#BE185D] dark:text-[#F9A8D4] text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#FCE7F3]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'सभी स्टॉल' : 'All Vendors'}</span>
                  </button>
                </div>
              </div>

              {!isVendorOpen && (
                <div className="rounded-[20px] border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs sm:text-sm text-red-900 dark:text-red-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold">
                      {lang === 'hi'
                        ? `${vendorTitle} अभी बंद है (CLOSED) और अभी ऑर्डर स्वीकार नहीं कर रहा है।`
                        : `${vendorTitle} is currently CLOSED and not accepting orders right now.`}
                    </div>
                    <div className="text-xs font-semibold text-red-800 dark:text-red-300 tabular-nums">
                      {lang === 'hi'
                        ? `${activeStreetFoodVendor.scheduleStatus.nextOpenTimeTextHi} · समय: ${activeStreetFoodVendor.scheduleStatus.scheduleLabelHi}`
                        : `${activeStreetFoodVendor.scheduleStatus.nextOpenTimeTextEn} · Hours: ${activeStreetFoodVendor.scheduleStatus.scheduleLabelEn}`}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* MORNING BREAKFAST SECTION HEADER & LIVE TIMING BANNER */}
        {view.v === 'shop' && currentShop?.id === 'morning_breakfast' && (
          <div className="mb-4 space-y-3">
            <div className="bg-white dark:bg-[#131C2E] rounded-[22px] border-2 border-[#FDE047] dark:border-[#FACC15] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#FACC15] text-[#092558] flex items-center justify-center shrink-0">
                  <Sunrise className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#092558] dark:text-white leading-tight">
                    {lang === 'hi'
                      ? 'मॉर्निंग ब्रेकफास्ट – नगरी नाश्ता सेंटर'
                      : 'Morning Breakfast – Nagri Nashta Center'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-[#CA8A04] dark:text-[#FACC15]" />
                    {formatHHMM12h(storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME)}{' '}
                    –{' '}
                    {formatHHMM12h(
                      storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME
                    )}{' '}
                    IST
                  </p>
                </div>
              </div>
              <span
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold self-start sm:self-center ${
                  storeSettings.breakfastSectionEnabled && breakfastScheduleStatus.isOpen
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
                }`}
              >
                {storeSettings.breakfastSectionEnabled && breakfastScheduleStatus.isOpen
                  ? lang === 'hi'
                    ? 'ऑर्डर के लिए खुला'
                    : 'Open Now'
                  : lang === 'hi'
                  ? 'अभी बंद है'
                  : 'Currently Closed'}
              </span>
            </div>

            {(!storeSettings.breakfastSectionEnabled || !breakfastScheduleStatus.isOpen) && (
              <div className="rounded-2xl border border-amber-300 dark:border-amber-600/60 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 text-sm font-bold text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p>
                    {lang === 'hi'
                      ? storeSettings.breakfastClosedMessageHi || DEFAULT_BREAKFAST_CLOSED_MSG_HI
                      : storeSettings.breakfastClosedMessageEn || DEFAULT_BREAKFAST_CLOSED_MSG_EN}
                  </p>
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 mt-0.5 tabular-nums">
                    {lang === 'hi'
                      ? `समय: ${formatHHMM12h(storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME)} – ${formatHHMM12h(storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME)} IST`
                      : `Daily Hours: ${formatHHMM12h(storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME)} – ${formatHHMM12h(storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME)} IST`}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* HORIZONTAL CAPSULE CATEGORY PILLS (Shop View — Light & Dark Theme Match) */}
        {view.v === 'shop' && currentShop && currentShop.menu.length > 0 && (
          <div className="mb-4 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 w-max py-1">
              <button
                type="button"
                onClick={() =>
                  navigate({
                    v: 'shop',
                    s: currentShop.id,
                    c: 'ALL',
                    ...(activeShopPref ? { pref: activeShopPref } : {}),
                    ...(activeStreetFoodVendorId && currentShop.id === 'street_food'
                      ? { vendor: activeStreetFoodVendorId }
                      : {}),
                  })
                }
                className={`h-9 px-4 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  view.c === 'ALL' || (activeStreetFoodVendorId && !view.c)
                    ? 'bg-white dark:bg-[#131C2E] border-[1.5px] border-[#092558] dark:border-[#3B82F6] text-[#092558] dark:text-white shadow-sm'
                    : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558]/80 dark:text-slate-300 hover:border-[#092558]/40 dark:hover:border-[#3B82F6]/60'
                }`}
              >
                <span>
                  {currentShop.id === 'grocery'
                    ? '🛒'
                    : currentShop.id === 'street_food'
                    ? '🧆'
                    : currentShop.id === 'morning_breakfast'
                    ? '🍳'
                    : '🍽️'}
                </span>
                <span>{lang === 'hi' ? 'सभी' : 'All'}</span>
              </button>

              {currentShop.id === 'grocery' && looseGroceryCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate({ v: 'shop', s: 'grocery', c: 'LOOSE_ALL' })}
                  className={`h-9 px-4 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    view.c === 'LOOSE_ALL'
                      ? 'bg-white dark:bg-[#131C2E] border-[1.5px] border-[#092558] dark:border-[#3B82F6] text-[#092558] dark:text-white shadow-sm'
                      : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558]/80 dark:text-slate-300 hover:border-[#092558]/40 dark:hover:border-[#3B82F6]/60'
                  }`}
                >
                  <span>🌾</span>
                  <span>{lang === 'hi' ? 'खुला किराना' : 'Loose Items'}</span>
                </button>
              )}

              {currentCategories.map((cat) => {
                const isActive = view.c === cat;
                return (
                  <button
                    key={`pill_${cat}`}
                    type="button"
                    onClick={() =>
                      navigate({
                        v: 'shop',
                        s: currentShop.id,
                        c: cat,
                        ...(activeShopPref ? { pref: activeShopPref } : {}),
                        ...(activeStreetFoodVendorId && currentShop.id === 'street_food'
                          ? { vendor: activeStreetFoodVendorId }
                          : {}),
                      })
                    }
                    className={`h-9 px-4 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-[#131C2E] border-[1.5px] border-[#092558] dark:border-[#3B82F6] text-[#092558] dark:text-white shadow-sm'
                        : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558]/80 dark:text-slate-300 hover:border-[#092558]/40 dark:hover:border-[#3B82F6]/60'
                    }`}
                  >
                    <span>
                      {EMOJI[cat] ||
                        (currentShop.id === 'grocery'
                          ? '🛒'
                          : currentShop.id === 'street_food'
                          ? '🧆'
                          : '🍴')}
                    </span>
                    <span>{catName(cat, currentShop.id)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SHOP COMING SOON */}
        {view.v === 'shop' && currentShop && !currentShop.menu.length && (
          <div
            className={`bg-white dark:bg-[#131C2E] rounded-[20px] p-8 text-center max-w-lg mx-auto my-8 shadow-sm border ${
              currentShop.id === 'street_food'
                ? 'border-[#F472B6]/80 dark:border-[#DB2777]/60'
                : 'border-[#EAE4D8] dark:border-[#22304A]'
            }`}
          >
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                currentShop.id === 'street_food'
                  ? 'bg-[#FDF2F8] dark:bg-[#2A1527] text-[#EC4899]'
                  : 'bg-[#FAF6EF] dark:bg-[#1B2740] text-[#FF8500]'
              }`}
            >
              <Utensils className="w-8 h-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#092558] dark:text-white mb-1">
              {currentShop.id === 'grocery'
                ? t('grocSoonT')
                : currentShop.id === 'street_food'
                ? lang === 'hi'
                  ? 'स्ट्रीट फूड आइटम जल्द आ रहे हैं!'
                  : 'Street Food items are coming soon!'
                : t('menuSoonT').replace('{n}', shopName(currentShop))}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">{t('checkBack')}</p>
          </div>
        )}

        {/* MOBILE MODERN SHOPPING INTERFACE (< 768px) */}
        {view.v === 'shop' && currentShop && currentShop.menu.length > 0 && (
          <div className="md:hidden space-y-4 nm-fade-up">
            {/* Restaurant Cover / Header Card (when viewing a Restaurant) */}
            {currentShop.id !== 'grocery' && currentShop.id !== 'street_food' && (
              <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shadow-sm">
                {currentShop.coverImageUrl && !brokenImages[`mcover_${currentShop.id}`] && (
                  <div className="w-full h-32 bg-[#FAF6EF] dark:bg-[#1B2740] overflow-hidden">
                    <img
                      src={currentShop.coverImageUrl}
                      alt={shopName(currentShop)}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((p) => ({ ...p, [`mcover_${currentShop.id}`]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-3.5 flex items-center gap-3">
                  {currentShop.logo && !brokenImages[`mlogo_${currentShop.id}`] ? (
                    <img
                      src={currentShop.logo}
                      alt={shopName(currentShop)}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((p) => ({ ...p, [`mlogo_${currentShop.id}`]: true }))
                      }
                      className="w-12 h-12 rounded-full object-cover border border-[#EAE4D8] dark:border-[#22304A] shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#FAF6EF] dark:bg-[#1B2740] text-[#FF8500] flex items-center justify-center shrink-0">
                      <Utensils className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="font-display font-extrabold text-base text-[#092558] dark:text-white truncate">
                        {shopName(currentShop)}
                      </h1>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          currentShop.isOpen
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                            : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                        }`}
                      >
                        {currentShop.isOpen
                          ? lang === 'hi'
                            ? 'खुला है (OPEN)'
                            : 'OPEN'
                          : lang === 'hi'
                          ? 'बंद है (CLOSED)'
                          : 'CLOSED'}
                      </span>
                    </div>
                    {currentShop.scheduleStatus && (
                      <p className="text-[11px] font-bold text-[#092558] dark:text-slate-200 mt-0.5 inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3 text-[#FF8500] shrink-0" />
                        <span>
                          {lang === 'hi'
                            ? currentShop.scheduleStatus.scheduleLabelHi
                            : currentShop.scheduleStatus.scheduleLabelEn}
                        </span>
                      </p>
                    )}
                    {(currentShop.description || currentShop.address) && (
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                        {currentShop.description || currentShop.address}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Mobile Promotional Banner */}
            <MobilePromoBanner
              variant={
                currentShop.id === 'grocery'
                  ? 'grocery'
                  : currentShop.id === 'street_food'
                  ? 'street_food'
                  : currentShop.id === 'morning_breakfast'
                  ? 'breakfast'
                  : 'restaurant'
              }
              lang={lang}
              storeSettings={storeSettings}
              restaurantCount={liveRestaurants.length}
              streetFoodCount={currentShop.id === 'street_food' ? currentShop.menu.length : 0}
              breakfastCount={currentShop.id === 'morning_breakfast' ? currentShop.menu.length : 0}
              onAction={() => {
                mobileProductsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            {/* Custom Grocery List Collapsible Card (Preserved on Mobile Grocery) */}
            {currentShop.id === 'grocery' && (
              <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowMobileCustomBox((p) => !p)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-display font-bold text-xs text-[#16A34A] dark:text-[#22C55E]">
                    + {t('customTitle')}
                  </span>
                  <span className="text-[11px] font-bold text-[#092558] dark:text-[#FFBF24]">
                    {showMobileCustomBox
                      ? lang === 'hi'
                        ? 'बंद करें'
                        : 'Hide'
                      : lang === 'hi'
                      ? 'लिखें'
                      : 'Write List'}
                  </span>
                </button>
                {showMobileCustomBox && (
                  <div className="px-3.5 pb-3.5 pt-1 border-t border-[#EAE4D8] dark:border-[#22304A]">
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-2">{t('customHint')}</p>
                    <textarea
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      placeholder={t('customPh')}
                      rows={3}
                      className="w-full p-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#16A34A]"
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E]">{customMsg}</span>
                      <button
                        type="button"
                        onClick={handleAddCustomList}
                        className="px-4 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer"
                      >
                        {t('customBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Category Image Cards Grid (Dual Sections inside Grocery; Vendors Directory inside Street Food) */}
            {!view.c && !activeStreetFoodVendorId && !searchQuery.trim() ? (
              <div ref={mobileProductsSectionRef} className="space-y-5">
                {currentShop.id === 'street_food' && streetFoodVendors.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                          {lang === 'hi' ? 'लोकल फूड शॉप्स और स्टॉल' : 'Street Food Shops & Vendors'}
                        </h2>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {lang === 'hi'
                            ? 'पूरा मेन्यू देखने के लिए दुकान चुनें'
                            : 'Tap a shop to view its full menu'}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {streetFoodVendors.map((v) => {
                        const isVendorOpen = Boolean(
                          v.available && v.enabled && v.scheduleStatus.isOpen
                        );
                        return (
                          <button
                            key={`mvendor_${v.vendorId}`}
                            type="button"
                            onClick={() =>
                              navigate({
                                v: 'shop',
                                s: 'street_food',
                                vendor: v.vendorId,
                                c: 'ALL',
                              })
                            }
                            className={`rounded-[20px] border-2 p-3.5 text-left flex items-center justify-between gap-3 shadow-sm active:scale-[0.99] transition-all cursor-pointer ${
                              isVendorOpen
                                ? 'bg-white dark:bg-[#131C2E] border-[#F472B6]/80 dark:border-[#DB2777]/60'
                                : 'bg-red-50/35 dark:bg-red-950/15 border-red-300 dark:border-red-900/50 opacity-90'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {v.logoUrl ? (
                                <img
                                  src={v.logoUrl}
                                  alt={v.name}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className={`w-12 h-12 rounded-2xl object-cover border border-[#F9A8D4] shrink-0 ${
                                    isVendorOpen ? '' : 'grayscale opacity-75'
                                  }`}
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-2xl bg-[#FDF2F8] dark:bg-[#2A1527] text-[#EC4899] border border-[#F9A8D4] dark:border-[#9D174D] flex items-center justify-center shrink-0">
                                  <Store className="w-6 h-6" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-display font-extrabold text-base text-[#092558] dark:text-white truncate">
                                    {lang === 'hi' && v.nameHi ? v.nameHi : v.name}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                      isVendorOpen
                                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                        : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                                    }`}
                                  >
                                    {isVendorOpen
                                      ? lang === 'hi'
                                        ? 'खुला है (OPEN)'
                                        : 'OPEN'
                                      : lang === 'hi'
                                      ? 'बंद है (CLOSED)'
                                      : 'CLOSED'}
                                  </span>
                                </div>
                                {v.description && (
                                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-1">
                                    {v.description}
                                  </p>
                                )}
                                <div className="text-[11px] font-bold text-[#DB2777] dark:text-[#F472B6] mt-0.5 tabular-nums">
                                  {countLabel(v.itemCount, 'item')}
                                  {v.categories.length > 0
                                    ? ` · ${v.categories.slice(0, 3).join(', ')}`
                                    : ''}
                                </div>
                                <div className="text-[10.5px] font-semibold text-[#092558] dark:text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-[#EC4899] shrink-0" />
                                    <span>
                                      {lang === 'hi'
                                        ? v.scheduleStatus.scheduleLabelHi
                                        : v.scheduleStatus.scheduleLabelEn}
                                    </span>
                                  </span>
                                  {!isVendorOpen && (
                                    <span className="font-bold text-red-600 dark:text-red-400">
                                      {lang === 'hi'
                                        ? v.scheduleStatus.nextOpenTimeTextHi
                                        : v.scheduleStatus.nextOpenTimeTextEn}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <span className="w-9 h-9 rounded-full bg-[#EC4899] text-white flex items-center justify-center shrink-0">
                              <ArrowRight className="w-4 h-4" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {currentShop.id === 'grocery' && looseGroceryCategories.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                          {lang === 'hi'
                            ? 'खुला किराना और दैनिक सामान'
                            : 'Loose Grocery & Daily Essentials'}
                        </h2>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {lang === 'hi'
                            ? 'वज़न या मात्रा के अनुसार चुनें (आलू, प्याज, दाल, चावल, आटा...)'
                            : 'Sold by weight or quantity (Vegetables, Dal, Rice, Flour...)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          navigate({ v: 'shop', s: 'grocery', c: 'LOOSE_ALL' })
                        }
                        className="text-xs font-bold text-[#FF8500] shrink-0 cursor-pointer"
                      >
                        {lang === 'hi' ? 'सभी देखें →' : 'View All →'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {looseGroceryCategories.map((cat) => {
                        const imgKey = `mlcat_${cat.name}`;
                        const label = lang === 'hi' ? cat.nameHi : cat.name;
                        return (
                          <button
                            key={`ml_${cat.name}`}
                            type="button"
                            onClick={() =>
                              navigate({ v: 'shop', s: 'grocery', c: cat.name })
                            }
                            className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#D4A44A] overflow-hidden text-center shadow-[0_4px_14px_rgba(9,37,88,0.05)] dark:shadow-none active:scale-[0.98] transition-all cursor-pointer flex flex-col p-2"
                          >
                            {cat.imageUrl && !brokenImages[imgKey] ? (
                              <img
                                src={cat.imageUrl}
                                alt={label}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                                }
                                className="w-full aspect-[4/3] object-cover rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740]"
                              />
                            ) : (
                              <div className="w-full aspect-[4/3] rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740] flex items-center justify-center text-3xl">
                                {cat.emoji || '🌾'}
                              </div>
                            )}
                            <div className="pt-2 pb-1 px-1 flex-1 flex flex-col justify-center">
                              <div className="font-display font-bold text-[13px] text-[#092558] dark:text-white leading-snug line-clamp-2">
                                {label}
                              </div>
                              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                                {countLabel(cat.itemCount, 'item')}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                      {currentShop.id === 'grocery'
                        ? lang === 'hi'
                          ? 'पैकेज्ड किराना'
                          : 'Packaged Grocery'
                        : t('chooseCat')}
                    </h2>
                    <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {currentCategories.length}{' '}
                      {lang === 'hi'
                        ? 'कैटेगरी'
                        : currentCategories.length === 1
                        ? 'category'
                        : 'categories'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {currentCategories.map((cat) => {
                      const catImage = currentShop.catImg?.[cat];
                      const count = currentCategoryCountMap.get(cat) || 0;
                      const imgKey = `mcat_${currentShop.id}_${cat}`;
                      const label = catName(cat, currentShop.id);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            navigate({
                              v: 'shop',
                              s: currentShop.id,
                              c: cat,
                              ...(activeShopPref ? { pref: activeShopPref } : {}),
                            })
                          }
                          className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#3B82F6] overflow-hidden text-center shadow-[0_4px_14px_rgba(9,37,88,0.05)] dark:shadow-none active:scale-[0.98] transition-all cursor-pointer flex flex-col p-2"
                        >
                          {catImage && !brokenImages[imgKey] ? (
                            <img
                              src={catImage}
                              alt={label}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                              }
                              className="w-full aspect-[4/3] object-cover rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740]"
                            />
                          ) : (
                            <div className="w-full aspect-[4/3] rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740] flex items-center justify-center text-3xl">
                              {EMOJI[cat] ||
                                (currentShop.id === 'grocery'
                                  ? '🛒'
                                  : currentShop.id === 'street_food'
                                  ? '🧆'
                                  : '🍴')}
                            </div>
                          )}
                          <div className="pt-2 pb-1 px-1 flex-1 flex flex-col justify-center">
                            <div className="font-display font-bold text-[13px] text-[#092558] dark:text-white leading-snug line-clamp-2">
                              {label}
                            </div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                              {countLabel(count, 'item')}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Selected Category / Search Section Header + Product Count */}
                <div
                  ref={mobileProductsSectionRef}
                  className="flex items-center justify-between gap-2 pt-0.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {view.c && !(activeStreetFoodVendorId && view.c === 'ALL') && !searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            v: 'shop',
                            s: currentShop.id,
                            ...(activeShopPref ? { pref: activeShopPref } : {}),
                            ...(activeStreetFoodVendorId && currentShop.id === 'street_food'
                              ? { vendor: activeStreetFoodVendorId }
                              : {}),
                          })
                        }
                        aria-label={t('chooseCat')}
                        className="px-3 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        <span>{lang === 'hi' ? 'कैटेगरी' : 'Categories'}</span>
                      </button>
                    )}
                    <h2 className="font-display font-extrabold text-base text-[#092558] dark:text-white truncate">
                      {searchQuery.trim()
                        ? lang === 'hi'
                          ? `"${searchQuery.trim()}"`
                          : `Results for "${searchQuery.trim()}"`
                        : activeStreetFoodVendor && (!view.c || view.c === 'ALL')
                        ? lang === 'hi'
                          ? `${activeStreetFoodVendor.nameHi || activeStreetFoodVendor.name} मेन्यू`
                          : `${activeStreetFoodVendor.name} Menu`
                        : view.c
                        ? catName(view.c, currentShop.id)
                        : t('chooseCat')}
                    </h2>
                  </div>
                  <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8] tabular-nums shrink-0">
                    {countLabel(
                      mobileShopItems.length + mobileLooseItems.length,
                      currentShop.id === 'grocery'
                        ? 'product'
                        : currentShop.id === 'street_food'
                        ? 'item'
                        : 'dish'
                    )}
                  </span>
                </div>

                {/* Mobile Loose Grocery & Daily Essentials 2-Column Grid */}
                {currentShop.id === 'grocery' && mobileLooseItems.length > 0 && (
                  <div className="space-y-2.5">
                    {!isViewingLooseOnly && (
                      <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#FF8500]">
                        {lang === 'hi'
                          ? 'खुला किराना और दैनिक सामान'
                          : 'Loose Grocery & Daily Essentials'}
                      </h3>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      {mobileLooseItems.map((lg) => {
                        const pKey = `grocery:${lg.id}`;
                        const photo = localPhotos[pKey] || lg.imageUrl;
                        const imgKey = `mlitem_${lg.id}`;
                        return (
                          <LooseGroceryCard
                            key={lg.id}
                            lang={lang}
                            item={lg}
                            photo={photo}
                            isBrokenImage={Boolean(brokenImages[imgKey])}
                            isWishlisted={wishlistSet.has(makeWishlistKey('grocery', lg.id))}
                            inCartPackCount={loosePackCountMap.get(lg.id) || 0}
                            compact
                            onImageClick={() => {
                              if (!photo || brokenImages[imgKey]) {
                                triggerPhotoPick(pKey);
                              } else {
                                setPreviewItem({
                                  shopId: 'grocery',
                                  item: lg,
                                  photo,
                                  isLoose: true,
                                });
                              }
                            }}
                            onImageError={() =>
                              setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                            }
                            onToggleWishlist={() => toggleWishlist('grocery', lg.id)}
                            onAddToCart={(qty, unit) => addLooseToCart(lg, qty, unit)}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Two-Column Mobile Product / Food Grid (Packaged Grocery & Restaurants) */}
                {mobileShopItems.length === 0 && mobileLooseItems.length === 0 ? (
                  <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-6 text-center space-y-2">
                    <p className="text-sm font-medium text-[#64748B] dark:text-[#94A3B8]">{t('nothing')}</p>
                    {hasActiveMobileFilter && (
                      <button
                        type="button"
                        onClick={() =>
                          setMobileFilter({
                            inStockOnly: false,
                            discountedOnly: false,
                            sortBy: 'default',
                          })
                        }
                        className="px-4 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 text-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'फ़िल्टर साफ़ करें' : 'Clear Filters'}
                      </button>
                    )}
                  </div>
                ) : mobileShopItems.length > 0 ? (
                  <div className="space-y-2.5">
                    {currentShop.id === 'grocery' && mobileLooseItems.length > 0 && (
                      <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#092558] dark:text-[#D4A44A] pt-1">
                        {lang === 'hi' ? 'पैकेज्ड किराना' : 'Packaged Grocery'}
                      </h3>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      {mobileShopItems.map((m) => {
                        const pKey = `${currentShop.id}:${m.id}`;
                        const livePhoto =
                          ('imageUrl' in m && m.imageUrl) || currentShop.photos[String(m.id)];
                        const photo = localPhotos[pKey] || livePhoto;
                        const itemKey = `${currentShop.id}|${m.id}`;
                        const halfQty = cart[`${itemKey}|Half`] || 0;
                        const fullQty = cart[`${itemKey}|Full`] || 0;
                        const imgKey = `mitem_${pKey}`;
                        const isGrocery = currentShop.id === 'grocery';
                        const isStreetFood = currentShop.id === 'street_food';
                        const isBreakfast = currentShop.id === 'morning_breakfast';
                        const isRetailCatalog = isGrocery || isStreetFood || isBreakfast;
                        const groceryState = isGrocery ? getGroceryItemState(m.id) : null;
                        const streetFoodState = isStreetFood
                          ? getStreetFoodItemState(String(m.id))
                          : null;
                        const breakfastState = isBreakfast
                          ? getBreakfastItemState(String(m.id))
                          : null;
                        const foodState = !isRetailCatalog
                          ? getFoodItemState(currentShop.id, m.id)
                          : null;
                        const sfVendor =
                          isStreetFood && streetFoodState?.vendorId
                            ? getStreetFoodVendor(streetFoodState.vendorId)
                            : null;
                        const bfVendor =
                          isBreakfast && breakfastState?.vendorId
                            ? getBreakfastVendor(breakfastState.vendorId)
                            : null;
                        const isUnassignedSfMaster =
                          isStreetFood &&
                          'isMasterUnassigned' in m &&
                          Boolean(m.isMasterUnassigned);
                        const isStreetFoodVendorClosed = Boolean(
                          isStreetFood &&
                            sfVendor &&
                            (!sfVendor.available || !sfVendor.enabled || !sfVendor.scheduleStatus.isOpen)
                        );
                        const isBreakfastClosed = Boolean(
                          isBreakfast &&
                            (!storeSettings.breakfastSectionEnabled ||
                              !breakfastScheduleStatus.isOpen ||
                              (bfVendor &&
                                (!bfVendor.available ||
                                  !bfVendor.enabled ||
                                  !bfVendor.scheduleStatus.isOpen)))
                        );
                        const isAvailable = isGrocery
                          ? Boolean(groceryState?.available)
                          : isStreetFood
                          ? Boolean(
                              streetFoodState &&
                                !isUnassignedSfMaster &&
                                streetFoodState.available &&
                                streetFoodState.enabled &&
                                !isStreetFoodVendorClosed
                            )
                          : isBreakfast
                          ? Boolean(
                              breakfastState &&
                                breakfastState.available &&
                                breakfastState.enabled &&
                                !isBreakfastClosed
                            )
                          : Boolean(
                              currentShop.isOpen &&
                                (foodState ? foodState.available && foodState.enabled : true)
                            );
                        const stockNote = isGrocery
                          ? groceryState?.stockNote
                          : streetFoodState?.stockNote;

                        return (
                          <MobileProductCard
                            key={m.id}
                            lang={lang}
                            shopId={currentShop.id}
                            item={m}
                            displayName={dishName(currentShop, m)}
                            photo={photo}
                            isBrokenImage={Boolean(brokenImages[imgKey])}
                            isAvailable={isAvailable}
                            isShopClosed={
                              !isRetailCatalog
                                ? !currentShop.isOpen
                                : isStreetFoodVendorClosed
                            }
                            isWishlisted={wishlistSet.has(makeWishlistKey(currentShop.id, m.id))}
                            isSponsored={
                              !isRetailCatalog &&
                              currentShopTopFoodItemIds.has(String(m.id))
                            }
                            halfQty={halfQty}
                            fullQty={fullQty}
                            stockNote={stockNote}
                            halfLabel={t('half')}
                            fullLabel={t('full')}
                            priceTbdLabel={t('priceTBD')}
                            addLabel={t('add')}
                            onImageClick={() => {
                              const matchedAd = currentShopTopFoodAds.find(
                                (a) => String(a.itemId) === String(m.id)
                              );
                              if (matchedAd) trackAdClick(matchedAd.adId);
                              if (!photo || brokenImages[imgKey]) {
                                if (!isStreetFood) {
                                  triggerPhotoPick(pKey);
                                }
                              } else {
                                setPreviewItem({ shopId: currentShop.id, item: m, photo });
                              }
                            }}
                            onImageError={() =>
                              setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                            }
                            onToggleWishlist={() => toggleWishlist(currentShop.id, m.id)}
                            onAdd={(size) => {
                              const matchedAd = currentShopTopFoodAds.find(
                                (a) => String(a.itemId) === String(m.id)
                              );
                              if (matchedAd) trackAdClick(matchedAd.adId);
                              addToCart(itemKey, size);
                            }}
                            onChangeQty={(size, delta) => changeQty(`${itemKey}|${size}`, delta)}
                          />
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        )}

        {/* DESKTOP SHOP CATEGORIES VIEW (>= 768px — Preserved & Enhanced with Street Food Vendors & Dual Grocery Sections) */}
        {view.v === 'shop' &&
          currentShop &&
          currentShop.menu.length > 0 &&
          !view.c &&
          !activeStreetFoodVendorId &&
          !searchQuery.trim() &&
          !hasActiveMobileFilter && (
          <div className="hidden md:block space-y-6">
            {currentShop.id === 'street_food' && streetFoodVendors.length > 0 && (
              <div className="space-y-3.5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#092558] dark:text-white">
                    {lang === 'hi' ? 'लोकल स्ट्रीट फूड शॉप्स और स्टॉल' : 'Street Food Shops & Vendors'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    {lang === 'hi'
                      ? 'हर लोकल दुकान का पूरा मेन्यू देखने के लिए दुकान पर क्लिक करें'
                      : 'Select any local food shop to browse its complete imported menu'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {streetFoodVendors.map((v) => {
                    const isVendorOpen = Boolean(
                      v.available && v.enabled && v.scheduleStatus.isOpen
                    );
                    return (
                      <button
                        key={`dvendor_${v.vendorId}`}
                        type="button"
                        onClick={() =>
                          navigate({
                            v: 'shop',
                            s: 'street_food',
                            vendor: v.vendorId,
                            c: 'ALL',
                          })
                        }
                        className={`border-2 rounded-[22px] p-4 text-left flex items-center justify-between gap-3.5 transition-all hover:-translate-y-0.5 cursor-pointer ${
                          isVendorOpen
                            ? 'bg-white dark:bg-[#131C2E] border-[#F472B6]/80 dark:border-[#DB2777]/60 hover:border-[#EC4899] shadow-[0_6px_18px_rgba(236,72,153,0.08)] dark:shadow-none'
                            : 'bg-red-50/35 dark:bg-red-950/15 border-red-300 dark:border-red-900/50 opacity-90'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {v.logoUrl ? (
                            <img
                              src={v.logoUrl}
                              alt={v.name}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className={`w-14 h-14 rounded-2xl object-cover border border-[#F9A8D4] shrink-0 ${
                                isVendorOpen ? '' : 'grayscale opacity-75'
                              }`}
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl bg-[#FDF2F8] dark:bg-[#2A1527] text-[#EC4899] border border-[#F9A8D4] dark:border-[#9D174D] flex items-center justify-center shrink-0">
                              <Store className="w-7 h-7" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="font-display font-extrabold text-lg text-[#092558] dark:text-white truncate">
                                {lang === 'hi' && v.nameHi ? v.nameHi : v.name}
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                  isVendorOpen
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                    : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                                }`}
                              >
                                {isVendorOpen
                                  ? lang === 'hi'
                                    ? 'खुला है (OPEN)'
                                    : 'OPEN'
                                  : lang === 'hi'
                                  ? 'बंद है (CLOSED)'
                                  : 'CLOSED'}
                              </span>
                            </div>
                            {v.description && (
                              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-1 mt-0.5">
                                {v.description}
                              </p>
                            )}
                            <div className="text-xs font-bold text-[#DB2777] dark:text-[#F472B6] mt-1 tabular-nums">
                              {countLabel(v.itemCount, 'item')}
                              {v.categories.length > 0
                                ? ` · ${v.categories.slice(0, 4).join(' · ')}`
                                : ''}
                            </div>
                            <div className="text-[11px] font-semibold text-[#092558] dark:text-slate-300 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-[#EC4899] shrink-0" />
                                <span>
                                  {lang === 'hi'
                                    ? v.scheduleStatus.scheduleLabelHi
                                    : v.scheduleStatus.scheduleLabelEn}
                                </span>
                              </span>
                              {!isVendorOpen && (
                                <span className="font-bold text-red-600 dark:text-red-400">
                                  {lang === 'hi'
                                    ? v.scheduleStatus.nextOpenTimeTextHi
                                    : v.scheduleStatus.nextOpenTimeTextEn}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="w-10 h-10 rounded-full bg-[#EC4899] text-white flex items-center justify-center shrink-0">
                          <ArrowRight className="w-5 h-5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {currentShop.id === 'grocery' && (
              <div className="bg-white dark:bg-[#131C2E] border border-[#16A34A]/60 dark:border-[#22C55E]/40 rounded-[20px] p-4 sm:p-5 shadow-sm">
                <h2 className="font-display font-bold text-base text-[#092558] dark:text-white">
                  {t('customTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">{t('customHint')}</p>
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder={t('customPh')}
                  rows={3}
                  className="w-full mt-3 p-3 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#16A34A]"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#16A34A] dark:text-[#22C55E]">{customMsg}</span>
                  <button
                    type="button"
                    onClick={handleAddCustomList}
                    className="px-5 py-2.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    {t('customBtn')}
                  </button>
                </div>
              </div>
            )}

            {currentShop.id === 'grocery' && looseGroceryCategories.length > 0 && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#092558] dark:text-white">
                      {lang === 'hi'
                        ? 'खुला किराना और दैनिक सामान'
                        : 'Loose Grocery & Daily Essentials'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {lang === 'hi'
                        ? 'आलू, प्याज, टमाटर, दाल, चावल, आटा व अन्य ताज़ा सामान वज़न के अनुसार खरीदें'
                        : 'Buy vegetables, grains, flour, sugar, salt & dals by exact weight or quantity'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate({ v: 'shop', s: 'grocery', c: 'LOOSE_ALL' })}
                    className="px-4 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 hover:bg-[#133575] text-white text-xs sm:text-sm font-display font-bold transition-colors cursor-pointer"
                  >
                    {lang === 'hi'
                      ? `सभी खुला किराना देखें (${looseGroceryCatalog.length})`
                      : `View All Loose Items (${looseGroceryCatalog.length})`}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                  {looseGroceryCategories.map((cat) => {
                    const imgKey = `cat_loose_${cat.name}`;
                    const label = lang === 'hi' ? cat.nameHi : cat.name;
                    return (
                      <button
                        key={`dloose_${cat.name}`}
                        type="button"
                        onClick={() => navigate({ v: 'shop', s: 'grocery', c: cat.name })}
                        className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#D4A44A] rounded-[20px] p-2.5 overflow-hidden text-center transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col shadow-[0_4px_14px_rgba(9,37,88,0.05)] dark:shadow-none"
                      >
                        {cat.imageUrl && !brokenImages[imgKey] ? (
                          <img
                            src={cat.imageUrl}
                            alt={label}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                            }
                            className="w-full aspect-[4/3] object-cover rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740]"
                          />
                        ) : (
                          <div className="w-full aspect-[4/3] rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740] flex items-center justify-center text-4xl">
                            {cat.emoji || '🌾'}
                          </div>
                        )}
                        <div className="pt-2.5 pb-1 px-1 flex-1 flex flex-col justify-center">
                          <div className="font-display font-bold text-base text-[#092558] dark:text-white leading-snug">
                            {label}
                          </div>
                          <div className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
                            {countLabel(cat.itemCount, 'item')}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#092558] dark:text-white">
                {currentShop.id === 'grocery'
                  ? lang === 'hi'
                    ? 'पैकेज्ड किराना'
                    : 'Packaged Grocery'
                  : t('chooseCat')}
              </h2>

              <button
                type="button"
                onClick={() =>
                  navigate({
                    v: 'shop',
                    s: currentShop.id,
                    c: 'ALL',
                    ...(activeShopPref ? { pref: activeShopPref } : {}),
                  })
                }
                className={`w-full rounded-[20px] p-4 text-center font-display font-bold text-base transition-colors cursor-pointer border ${
                  currentShop.id === 'street_food'
                    ? 'bg-[#EC4899] hover:bg-[#DB2777] text-white border-transparent'
                    : currentShop.id === 'morning_breakfast'
                    ? 'bg-[#FACC15] hover:bg-[#EAB308] text-[#092558] border-[#EAB308]'
                    : 'bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#133575] dark:hover:bg-[#23407A] text-white border-transparent dark:border-[#D4A44A]/50'
                }`}
              >
                <div>
                  {currentShop.id === 'grocery'
                    ? t('allProd')
                    : currentShop.id === 'street_food'
                    ? lang === 'hi'
                      ? 'सभी स्ट्रीट फूड आइटम'
                      : 'All Street Food Items'
                    : currentShop.id === 'morning_breakfast'
                    ? lang === 'hi'
                      ? 'सभी नाश्ता आइटम'
                      : 'All Breakfast Items'
                    : t('fullMenu')}
                </div>
                <div className="text-xs font-normal text-white/80 mt-0.5">
                  {countLabel(
                    currentShop.id === 'grocery'
                      ? currentShop.menu.length + looseGroceryCatalog.length
                      : currentShop.menu.length,
                    currentShop.id === 'grocery'
                      ? 'product'
                      : currentShop.id === 'street_food'
                      ? 'item'
                      : 'dish'
                  )}
                </div>
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                {currentCategories.map((cat) => {
                  const catImage = currentShop.catImg?.[cat];
                  const count = currentCategoryCountMap.get(cat) || 0;
                  const imgKey = `cat_${currentShop.id}_${cat}`;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        navigate({
                          v: 'shop',
                          s: currentShop.id,
                          c: cat,
                          ...(activeShopPref ? { pref: activeShopPref } : {}),
                        })
                      }
                      className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#3B82F6] rounded-[20px] p-2.5 overflow-hidden text-center transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col shadow-[0_4px_14px_rgba(9,37,88,0.05)] dark:shadow-none"
                    >
                      {catImage && !brokenImages[imgKey] ? (
                        <img
                          src={catImage}
                          alt={catName(cat, currentShop.id)}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => setBrokenImages((p) => ({ ...p, [imgKey]: true }))}
                          className="w-full aspect-[4/3] object-cover rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740]"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] rounded-[14px] bg-[#FAF6EF] dark:bg-[#1B2740] flex items-center justify-center text-4xl">
                          {EMOJI[cat] ||
                            (currentShop.id === 'grocery'
                              ? '🛒'
                              : currentShop.id === 'street_food'
                              ? '🧆'
                              : '🍴')}
                        </div>
                      )}
                      <div className="pt-2.5 pb-1 px-1 flex-1 flex flex-col justify-center">
                        <div className="font-display font-bold text-base text-[#092558] dark:text-white leading-snug">
                          {catName(cat, currentShop.id)}
                        </div>
                        <div className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
                          {countLabel(count, 'item')}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* DESKTOP ITEMS LIST / SEARCH RESULTS (>= 768px) */}
        {view.v === 'shop' &&
          currentShop &&
          (view.c || activeStreetFoodVendorId || searchQuery.trim() || hasActiveMobileFilter) && (
          <div className="hidden md:block space-y-6">
            {view.c && view.c !== 'ALL' && !searchQuery.trim() && (
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#092558] dark:text-white">
                {catName(view.c, currentShop.id)}
              </h2>
            )}

            {currentShop.id === 'grocery' && filteredLooseItems.length > 0 && (
              <div className="space-y-3">
                {!isViewingLooseOnly && (
                  <h3 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                    {lang === 'hi'
                      ? 'खुला किराना और दैनिक सामान'
                      : 'Loose Grocery & Daily Essentials'}
                  </h3>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {filteredLooseItems.map((lg) => {
                    const pKey = `grocery:${lg.id}`;
                    const photo = localPhotos[pKey] || lg.imageUrl;
                    const imgKey = `dlitem_${lg.id}`;
                    return (
                      <LooseGroceryCard
                        key={lg.id}
                        lang={lang}
                        item={lg}
                        photo={photo}
                        isBrokenImage={Boolean(brokenImages[imgKey])}
                        isWishlisted={wishlistSet.has(makeWishlistKey('grocery', lg.id))}
                        inCartPackCount={loosePackCountMap.get(lg.id) || 0}
                        onImageClick={() => {
                          if (!photo || brokenImages[imgKey]) {
                            triggerPhotoPick(pKey);
                          } else {
                            setPreviewItem({
                              shopId: 'grocery',
                              item: lg,
                              photo,
                              isLoose: true,
                            });
                          }
                        }}
                        onImageError={() =>
                          setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                        }
                        onToggleWishlist={() => toggleWishlist('grocery', lg.id)}
                        onAddToCart={(qty, unit) => addLooseToCart(lg, qty, unit)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {filteredItems.length === 0 && filteredLooseItems.length === 0 ? (
              <p className="text-base text-[#64748B] dark:text-[#94A3B8] py-8 text-center bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A]">
                {t('nothing')}
              </p>
            ) : filteredItems.length > 0 ? (
              <div className="space-y-3">
                {currentShop.id === 'grocery' && filteredLooseItems.length > 0 && (
                  <h3 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
                    {lang === 'hi' ? 'पैकेज्ड किराना' : 'Packaged Grocery'}
                  </h3>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {filteredItems.map((m) => {
                  const pKey = `${currentShop.id}:${m.id}`;
                  const livePhoto =
                    ('imageUrl' in m && m.imageUrl) || currentShop.photos[String(m.id)];
                  const photo = localPhotos[pKey] || livePhoto;
                  const itemKey = `${currentShop.id}|${m.id}`;
                  const halfQty = cart[`${itemKey}|Half`] || 0;
                  const fullQty = cart[`${itemKey}|Full`] || 0;
                  const imgKey = `item_${pKey}`;
                  const isGrocery = currentShop.id === 'grocery';
                  const isStreetFood = currentShop.id === 'street_food';
                  const isBreakfast = currentShop.id === 'morning_breakfast';
                  const isRetailCatalog = isGrocery || isStreetFood || isBreakfast;
                  const groceryState = isGrocery ? getGroceryItemState(m.id) : null;
                  const streetFoodState = isStreetFood
                    ? getStreetFoodItemState(String(m.id))
                    : null;
                  const breakfastState = isBreakfast
                    ? getBreakfastItemState(String(m.id))
                    : null;
                  const foodState = !isRetailCatalog
                    ? getFoodItemState(currentShop.id, m.id)
                    : null;
                  const sfVendor =
                    isStreetFood && streetFoodState?.vendorId
                      ? getStreetFoodVendor(streetFoodState.vendorId)
                      : null;
                  const bfVendor =
                    isBreakfast && breakfastState?.vendorId
                      ? getBreakfastVendor(breakfastState.vendorId)
                      : null;
                  const isUnassignedSfMaster =
                    isStreetFood &&
                    'isMasterUnassigned' in m &&
                    Boolean(m.isMasterUnassigned);
                  const isStreetFoodVendorClosed = Boolean(
                    isStreetFood &&
                      sfVendor &&
                      (!sfVendor.available || !sfVendor.enabled || !sfVendor.scheduleStatus.isOpen)
                  );
                  const isBreakfastClosed = Boolean(
                    isBreakfast &&
                      (!storeSettings.breakfastSectionEnabled ||
                        !breakfastScheduleStatus.isOpen ||
                        (bfVendor &&
                          (!bfVendor.available ||
                            !bfVendor.enabled ||
                            !bfVendor.scheduleStatus.isOpen)))
                  );
                  const isAvailable = isGrocery
                    ? Boolean(groceryState?.available)
                    : isStreetFood
                    ? Boolean(
                        streetFoodState &&
                          !isUnassignedSfMaster &&
                          streetFoodState.available &&
                          streetFoodState.enabled &&
                          !isStreetFoodVendorClosed
                      )
                    : isBreakfast
                    ? Boolean(
                        breakfastState &&
                          breakfastState.available &&
                          breakfastState.enabled &&
                          !isBreakfastClosed
                      )
                    : Boolean(
                        currentShop.isOpen &&
                          (foodState ? foodState.available && foodState.enabled : true)
                      );
                  const stockNote = isGrocery
                    ? groceryState?.stockNote
                    : isBreakfast
                    ? breakfastState?.stockNote
                    : streetFoodState?.stockNote;
                  const vendorLabel =
                    (isStreetFood || isBreakfast) &&
                    'vendorName' in m &&
                    typeof m.vendorName === 'string' &&
                    m.vendorName
                      ? lang === 'hi' &&
                        'vendorNameHi' in m &&
                        typeof m.vendorNameHi === 'string' &&
                        m.vendorNameHi
                        ? m.vendorNameHi
                        : m.vendorName
                      : undefined;
                  const regularPrice =
                    'regularPrice' in m ? m.regularPrice : Number(m.f ?? 0);
                  const discountPrice =
                    'discountPrice' in m ? m.discountPrice : undefined;
                  const hasManualDiscount =
                    discountPrice !== undefined && discountPrice < regularPrice;
                  const sellingFull = hasManualDiscount ? discountPrice : m.f;
                  const globalRegularPrice =
                    !isRetailCatalog && 'globalRegularPrice' in m
                      ? m.globalRegularPrice
                      : undefined;
                  const globalHalfRegularPrice =
                    !isRetailCatalog && 'globalHalfRegularPrice' in m
                      ? m.globalHalfRegularPrice
                      : undefined;
                  const effectiveRegularPrice =
                    !isRetailCatalog
                      ? resolveRestaurantDisplayRegularPrice({
                          sellingPrice: sellingFull,
                          manualRegularPrice: regularPrice,
                          manualDiscountPrice: discountPrice,
                          globalRegularPrice,
                        })
                      : hasManualDiscount
                      ? regularPrice
                      : undefined;
                  const effectiveHalfRegularPrice =
                    !isRetailCatalog &&
                    m.h &&
                    typeof globalHalfRegularPrice === 'number' &&
                    globalHalfRegularPrice > m.h
                      ? globalHalfRegularPrice
                      : undefined;
                  const description =
                    'description' in m ? m.description : undefined;

                  const isTopSponsored =
                    !isRetailCatalog && currentShopTopFoodItemIds.has(String(m.id));
                  const matchedTopAd = isTopSponsored
                    ? currentShopTopFoodAds.find((a) => String(a.itemId) === String(m.id))
                    : undefined;

                  return (
                    <div
                      key={m.id}
                      className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-3.5 flex items-center gap-3.5 shadow-[0_4px_14px_rgba(9,37,88,0.05)] dark:shadow-none ${
                        isTopSponsored
                          ? 'border-[#D4A44A] ring-1 ring-[#D4A44A]/20'
                          : isAvailable
                          ? 'border-[#EAE4D8] dark:border-[#22304A]'
                          : 'border-red-200 dark:border-red-900/50 bg-red-50/35 dark:bg-red-950/15 opacity-85'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (matchedTopAd) trackAdClick(matchedTopAd.adId);
                          if (!photo || brokenImages[imgKey]) {
                            if (!isStreetFood) {
                              triggerPhotoPick(pKey);
                            }
                          } else {
                            setPreviewItem({ shopId: currentShop.id, item: m, photo });
                          }
                        }}
                        className={`relative w-20 h-20 rounded-[14px] shrink-0 overflow-hidden flex flex-col items-center justify-center ${
                          photo && !brokenImages[imgKey]
                            ? 'bg-[#FAF6EF] dark:bg-[#1B2740] border border-[#EAE4D8] dark:border-[#22304A] p-1 cursor-pointer'
                            : isStreetFood
                            ? 'border border-[#F9A8D4]/70 dark:border-[#9D174D]/60 bg-[#FDF2F8] dark:bg-[#2A1527] text-[#EC4899]'
                            : 'border-2 border-dashed border-[#D4A44A] bg-[#FAF6EF] dark:bg-[#1B2740] text-[#FF8500] text-[11px] font-semibold cursor-pointer'
                        }`}
                      >
                        {photo && !brokenImages[imgKey] ? (
                          <img
                            src={photo}
                            alt={dishName(currentShop, m)}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                            }
                            className={`w-full h-full object-contain rounded-[10px] ${
                              isAvailable ? '' : 'grayscale opacity-65'
                            }`}
                          />
                        ) : isStreetFood ? (
                          <Utensils className="w-7 h-7 text-[#EC4899]" />
                        ) : (
                          <>
                            <span className="text-lg">📷</span>
                            <span>{t('addPhoto')}</span>
                          </>
                        )}
                        {(!isRetailCatalog || isBreakfast) && (
                          <FoodDietBadgeOverlay
                            classification={m.vegClassification}
                            size="sm"
                          />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div className="font-display font-bold text-[15px] sm:text-base text-[#092558] dark:text-white leading-snug">
                            {dishName(currentShop, m)}
                          </div>
                          {isTopSponsored && (
                            <span className="px-2 py-0.5 rounded-full bg-[#092558] dark:bg-[#1B3261] text-[#FFBF24] text-[10px] font-extrabold uppercase tracking-wide shrink-0">
                              {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                            </span>
                          )}
                        </div>
                        {vendorLabel ? (
                          <div className="text-[11px] font-semibold text-[#DB2777] dark:text-[#F472B6] truncate mt-0.5">
                            {vendorLabel}
                          </div>
                        ) : isUnassignedSfMaster ? (
                          <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                            {lang === 'hi' ? 'अभी कोई विक्रेता उपलब्ध नहीं' : 'No vendor available yet'}
                          </div>
                        ) : null}
                        {description && (
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-1 mt-0.5">
                            {description}
                          </p>
                        )}
                        <div className="text-sm font-semibold text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums flex flex-wrap items-center gap-1.5">
                          {m.h ? (
                            <>
                              {m.u && <span>{m.u} ·</span>}
                              {(effectiveHalfRegularPrice || effectiveRegularPrice) && (
                                <span className="inline-flex items-center gap-1.5 flex-wrap text-xs">
                                  <span>
                                    <span className="font-bold text-[#092558] dark:text-white">
                                      ₹{m.h}
                                    </span>
                                    {effectiveHalfRegularPrice && (
                                      <span className="line-through text-[#94A3B8] ml-1">
                                        ₹{effectiveHalfRegularPrice}
                                      </span>
                                    )}
                                  </span>
                                  <span>/</span>
                                  <span>
                                    <span className="font-bold text-[#092558] dark:text-white">
                                      ₹{sellingFull ?? '--'}
                                    </span>
                                    {effectiveRegularPrice && (
                                      <span className="line-through text-[#94A3B8] ml-1">
                                        ₹{effectiveRegularPrice}
                                      </span>
                                    )}
                                  </span>
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              {m.u && <span>{m.u} ·</span>}
                              {effectiveRegularPrice !== undefined &&
                              sellingFull !== null &&
                              sellingFull !== undefined ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="text-[#092558] dark:text-white font-bold">
                                    ₹{sellingFull}
                                  </span>
                                  <span className="line-through text-xs text-[#94A3B8]">
                                    ₹{effectiveRegularPrice}
                                  </span>
                                </span>
                              ) : isUnassignedSfMaster ? (
                                <span className="text-xs font-extrabold text-red-600 dark:text-red-400">
                                  {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
                                </span>
                              ) : (
                                <span className="text-[#092558] dark:text-white font-bold">
                                  {m.f !== null && m.f !== undefined ? `₹${m.f}` : t('priceTBD')}
                                </span>
                              )}
                            </>
                          )}
                          {m.needsPriceReview && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] font-bold">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {lang === 'hi' ? 'कीमत समीक्षा के लिए चिह्नित' : 'Price needs review'}
                            </span>
                          )}
                        </div>
                        {m.priceNote && (
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 leading-snug">
                            {m.priceNote}
                          </div>
                        )}
                        {stockNote && (
                          <div className="text-xs font-medium text-[#1685E8] mt-0.5 truncate">
                            {stockNote}
                          </div>
                        )}
                        {!isAvailable && (
                          <div className="text-xs font-bold text-red-600 dark:text-red-400 mt-0.5">
                            {isUnassignedSfMaster
                              ? lang === 'hi'
                                ? 'स्टॉक खत्म (कोई विक्रेता नहीं)'
                                : 'Out of Stock (No Vendor)'
                              : !isRetailCatalog && !currentShop.isOpen
                              ? lang === 'hi'
                                ? 'रेस्टोरेंट बंद है'
                                : 'Restaurant Closed'
                              : isStreetFoodVendorClosed
                              ? lang === 'hi'
                                ? 'विक्रेता बंद है'
                                : 'Vendor Closed'
                              : lang === 'hi'
                              ? 'स्टॉक खत्म'
                              : 'Out of Stock'}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5 items-end shrink-0">
                        {!isAvailable ? (
                          <span className="px-3 py-1.5 rounded-full bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-bold whitespace-nowrap">
                            {isUnassignedSfMaster
                              ? lang === 'hi'
                                ? 'स्टॉक खत्म'
                                : 'Out of Stock'
                              : isStreetFoodVendorClosed
                              ? lang === 'hi'
                                ? 'दुकान बंद'
                                : 'Closed'
                              : lang === 'hi'
                              ? 'उपलब्ध नहीं'
                              : 'Unavailable'}
                          </span>
                        ) : m.h ? (
                          <>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Half')}
                              className="px-3.5 py-1.5 rounded-full border border-[#092558]/20 dark:border-[#D4A44A]/50 bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#133575] text-white text-xs font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('half')} ₹{m.h} {halfQty > 0 ? `(${halfQty})` : '+'}
                            </button>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Full')}
                              className="px-3.5 py-1.5 rounded-full border border-[#092558]/20 dark:border-[#D4A44A]/50 bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#133575] text-white text-xs font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('full')} ₹{m.f} {fullQty > 0 ? `(${fullQty})` : '+'}
                            </button>
                          </>
                        ) : fullQty > 0 ? (
                          <div className="inline-flex items-center gap-2 bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 rounded-full p-1 text-white">
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, -1)}
                              className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 font-bold flex items-center justify-center cursor-pointer"
                            >
                              −
                            </button>
                            <span className="text-sm font-bold tabular-nums w-5 text-center">
                              {fullQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, 1)}
                              className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 font-bold flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(itemKey, 'Full')}
                            className="px-4 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#133575] dark:hover:bg-[#23407A] border border-transparent dark:border-[#D4A44A]/50 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
                          >
                            + {t('add')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </main>

      {/* Branded Footer */}
      <SiteFooter
        lang={lang}
        onGoHome={() => navigate({ v: 'home' })}
        onGoRestaurants={() => navigate({ v: 'rests' })}
        onGoGrocery={() => navigate({ v: 'shop', s: 'grocery' })}
        onGoStreetFood={() => navigate({ v: 'shop', s: 'street_food' })}
      />

      {/* Hidden Photo Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Sticky Bottom Cart Bar — Desktop (>= 768px) */}
      {totals.n > 0 && (
        <div className="hidden md:block fixed left-0 right-0 bottom-0 z-30 bg-white dark:bg-[#091120] border-t border-[#EAE4D8] dark:border-[#1E2B45] px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(9,37,88,0.08)] dark:shadow-[0_-6px_20px_rgba(0,0,0,0.45)]">
          <button
            type="button"
            onClick={() => setShowCart(true)}
            className="w-full max-w-xl mx-auto flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A]/50 text-white font-display font-bold text-sm sm:text-base hover:bg-[#133575] dark:hover:bg-[#23407A] transition-colors tabular-nums cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0 text-[#FFBF24]" />
            <span>
              {t('viewOrder')} · {countLabel(totals.n, 'item')} · ₹{totals.total}
            </span>
          </button>
        </div>
      )}

      {/* Floating Cart Summary Pill above Mobile Bottom Nav (only when cart > 0) */}
      {totals.n > 0 && (
        <div className="md:hidden fixed left-3 right-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-30">
          <button
            type="button"
            onClick={() => setShowCart(true)}
            className="w-full h-11 px-4 rounded-full bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#133575] dark:hover:bg-[#23407A] border border-transparent dark:border-[#D4A44A]/60 text-white font-display font-bold text-xs flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(9,37,88,0.28)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.6)] cursor-pointer"
          >
            <span className="flex items-center gap-2 tabular-nums">
              <ShoppingBag className="w-4 h-4 text-[#FFBF24] shrink-0" />
              <span>
                {countLabel(totals.n, 'item')} · ₹{totals.total}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#FFBF24]">
              <span>{t('viewOrder')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Mobile Filter Sheet */}
      <MobileFilterSheet
        lang={lang}
        open={showMobileFilter}
        filterState={mobileFilter}
        categories={
          currentShop
            ? currentShop.id === 'grocery'
              ? [...looseGroceryCategories.map((c) => c.name), ...currentCategories]
              : currentCategories
            : undefined
        }
        selectedCategory={view.v === 'shop' ? view.c : undefined}
        catLabel={(c) => catName(c, currentShop?.id)}
        onChangeFilter={setMobileFilter}
        onSelectCategory={
          currentShop
            ? (cat) =>
                navigate({
                  v: 'shop',
                  s: currentShop.id,
                  c: cat,
                  ...(activeShopPref ? { pref: activeShopPref } : {}),
                })
            : undefined
        }
        onClose={() => setShowMobileFilter(false)}
      />

      {/* Mobile Fixed 5-Item Bottom Navigation Bar */}
      <MobileBottomNav
        lang={lang}
        activeTab={activeMobileTab}
        wishlistCount={wishlistKeys.length}
        onSelectTab={(tab) => {
          if (tab === 'home') navigate({ v: 'home' });
          else if (tab === 'categories') navigate({ v: 'categories' });
          else if (tab === 'offers') navigate({ v: 'offers' });
          else if (tab === 'wishlist') navigate({ v: 'wishlist' });
          else if (tab === 'account') {
            if (user) onOpenAccount();
            else onOpenLogin();
          }
        }}
      />

      {/* Checkout / Cart Sheet Modal */}
      {showCart && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCart(false);
          }}
        >
          <div className="bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-white w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg text-[#092558] dark:text-white">
                {t('yourOrder')}
              </h3>
              <button
                type="button"
                onClick={() => setShowCart(false)}
                className="p-1.5 rounded-full text-[#64748B] dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {totals.n === 0 ? (
              <div className="py-6 text-center space-y-4">
                <p className="text-sm sm:text-base font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {lang === 'hi' ? 'आपका कार्ट खाली है।' : 'Your cart is empty.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowCart(false)}
                  className="px-6 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 text-white font-display font-bold text-sm cursor-pointer"
                >
                  {t('keep')}
                </button>
              </div>
            ) : (
            <>
            {Object.entries(groupedCart).map(([sid, keys]) => {
              const sh =
                sid === 'combo'
                  ? {
                      id: 'combo',
                      name: 'Smart Combos',
                      nameHi: 'स्मार्ट कॉम्बो',
                    }
                  : liveShops[sid] || { id: sid, name: SHOP_HI[sid] || sid };
              return (
                <div key={sid} className="mb-3">
                  <div
                    className={`text-xs font-bold uppercase tracking-wider py-1 ${
                      sid === 'street_food'
                        ? 'text-[#EC4899] dark:text-[#F472B6]'
                        : sid === 'morning_breakfast'
                        ? 'text-[#CA8A04] dark:text-[#FACC15]'
                        : 'text-[#FF8500]'
                    }`}
                  >
                    {shopName(sh)}
                  </div>
                  {keys.map((k) => {
                    const info = cartItemInfoMap.get(k) || getItemInfo(k);
                    const qty = cart[k];
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-3 py-2.5 border-b border-[#EAE4D8] dark:border-[#22304A]"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#092558] dark:text-white">
                            {info.displayName}
                          </div>
                          {'vendorLabel' in info && info.vendorLabel && (
                            <div className="text-[11px] font-bold text-[#DB2777] dark:text-[#F472B6] leading-snug mt-0.5">
                              {info.vendorLabel}
                            </div>
                          )}
                          {'comboItemsBreakdown' in info && info.comboItemsBreakdown && (
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug mt-0.5">
                              {info.comboItemsBreakdown}
                            </div>
                          )}
                          <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                            {info.custom ? (
                              t('priceTBD')
                            ) : (
                              <>
                                {info.originalPrice > info.price ? (
                                  <span className="line-through text-[#94A3B8] mr-1.5">
                                    ₹{info.originalPrice * qty}
                                  </span>
                                ) : null}
                                {`₹${info.price} × ${qty} = ₹${info.price * qty}`}
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 rounded-full p-1 text-white">
                          <button
                            type="button"
                            onClick={() => changeQty(k, -1)}
                            className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 font-bold flex items-center justify-center cursor-pointer"
                          >
                            −
                          </button>
                          <span className="w-5 text-center text-sm font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeQty(k, 1)}
                            className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 font-bold flex items-center justify-center cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Complete Your Meal 💧 — Universal Restaurant Water Bottle Add-on */}
            {completeYourMealSuggestion && (() => {
              const { restaurantId: suggRestId, addons } = completeYourMealSuggestion;
              const anyAddonInCart = addons.some(
                (a) => (cart[`${suggRestId}|${makeAddonCartItemId(a.addonId)}|Full`] || 0) > 0
              );
              if (addonSuggestionDeclined && !anyAddonInCart) {
                return null;
              }
              return (
                <div
                  data-testid="complete-your-meal-card"
                  className="my-3 p-3.5 rounded-[20px] bg-white dark:bg-[#131C2E] border border-[#DCEBFF] dark:border-[#243B61] shadow-sm space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display font-extrabold text-sm text-[#092558] dark:text-white leading-tight">
                        Complete Your Meal 💧
                      </h4>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        Add a water bottle to your order.
                      </p>
                    </div>
                    {!anyAddonInCart && (
                      <button
                        type="button"
                        data-testid="skip-water-addon"
                        onClick={() => setAddonSuggestionDeclined(true)}
                        className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white px-2 py-0.5 rounded-full hover:bg-[#FAF6EF] dark:hover:bg-[#182235] shrink-0 cursor-pointer transition-colors"
                      >
                        {lang === 'hi' ? 'नहीं चाहिए' : 'Skip'}
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {addons.map((addon) => {
                      const cartKey = `${suggRestId}|${makeAddonCartItemId(addon.addonId)}|Full`;
                      const qty = cart[cartKey] || 0;
                      const displayTitle =
                        lang === 'hi' ? addon.nameHi || addon.name : addon.name;

                      return (
                        <div
                          key={addon.addonId}
                          data-testid={`addon-suggestion-${addon.addonId}`}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-[16px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-12 h-12 rounded-[12px] bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] p-1 flex items-center justify-center overflow-hidden shrink-0">
                              <img
                                src={addon.imageUrl || DEFAULT_BISLERI_IMAGE_URL}
                                alt={addon.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain block"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-display font-bold text-[#092558] dark:text-white leading-snug line-clamp-2">
                                {displayTitle}
                              </div>
                              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5 whitespace-nowrap tabular-nums mt-0.5">
                                <span className="font-semibold text-[#1685E8] dark:text-[#60A5FA]">
                                  {addon.brand}
                                </span>
                                <span>·</span>
                                <span>{addon.size}</span>
                                <span>·</span>
                                <span className="font-extrabold text-[#092558] dark:text-white">
                                  ₹{addon.price}
                                </span>
                              </div>
                            </div>
                          </div>

                          {qty === 0 ? (
                            <button
                              type="button"
                              data-testid={`add-addon-${addon.addonId}`}
                              onClick={() =>
                                addToCart(
                                  `${suggRestId}|${makeAddonCartItemId(addon.addonId)}`,
                                  'Full'
                                )
                              }
                              className="px-4 py-1.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#133575] dark:border dark:border-[#D4A44A]/60 text-white font-display font-bold text-xs shrink-0 cursor-pointer transition-colors"
                            >
                              {lang === 'hi' ? 'जोड़ें' : 'Add'}
                            </button>
                          ) : (
                            <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-1.5 shrink-0">
                              <div className="flex items-center gap-1 bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 rounded-full p-0.5 text-white">
                                <button
                                  type="button"
                                  aria-label="Decrease bottle quantity"
                                  onClick={() => changeQty(cartKey, -1)}
                                  className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 font-bold text-xs flex items-center justify-center cursor-pointer"
                                >
                                  −
                                </button>
                                <span className="w-5 text-center text-xs font-bold tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Increase bottle quantity"
                                  disabled={qty >= addon.effectiveStockQty}
                                  onClick={() => changeQty(cartKey, 1)}
                                  className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 font-bold text-xs flex items-center justify-center cursor-pointer disabled:opacity-40"
                                >
                                  +
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => changeQty(cartKey, -qty)}
                                className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer px-1"
                              >
                                {lang === 'hi' ? 'हटाएँ' : 'Remove'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Offers & Coupon Code Panel */}
            {activeCustomerOffers.length > 0 && (
              <div className="my-3 p-3.5 rounded-[20px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs text-[#092558] dark:text-white inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF8500]" />
                    <span>{lang === 'hi' ? 'कूपन और ऑफ़र लागू करें' : 'Apply Coupon or Offer'}</span>
                  </span>
                  {appliedOffer && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedOfferId(null);
                        setCouponInput('');
                        setCouponFeedback(null);
                      }}
                      className="text-[11px] font-bold text-red-600 dark:text-red-400 underline cursor-pointer"
                    >
                      {lang === 'hi' ? 'हटाएँ' : 'Remove'}
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder={lang === 'hi' ? 'कूपन कोड लिखें...' : 'Enter coupon code...'}
                    className="flex-1 px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold uppercase text-[#092558] dark:text-white placeholder-[#94A3B8] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCouponCode()}
                    className="px-4 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 hover:bg-[#133575] text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {lang === 'hi' ? 'लागू करें' : 'Apply'}
                  </button>
                </div>

                {couponFeedback && (
                  <p
                    className={`text-[11px] font-semibold ${
                      couponFeedback.type === 'ok'
                        ? 'text-[#16A34A] dark:text-[#22C55E]'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {couponFeedback.text}
                  </p>
                )}

                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {activeCustomerOffers.map((offer) => {
                    const check = evaluateOfferForCart(offer, cartEvalEntries);
                    const isSelected = appliedOfferId === offer.offerId;
                    return (
                      <button
                        key={offer.offerId}
                        type="button"
                        onClick={() => handleSelectOfferInCart(offer)}
                        className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700'
                            : 'bg-[#FAF6EF] dark:bg-[#1B2740] border-[#EAE4D8] dark:border-[#22304A] hover:border-[#D4A44A]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#092558] dark:text-white truncate">
                            {offer.couponCode ? `${offer.couponCode} · ` : ''}
                            {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                          </div>
                          <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {check.eligible
                              ? lang === 'hi'
                                ? `₹${check.discountAmount} की बचत`
                                : `Save ₹${check.discountAmount}`
                              : lang === 'hi'
                              ? check.reasonHi
                              : check.reasonEn}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                            isSelected
                              ? 'bg-[#16A34A] text-white'
                              : check.eligible
                              ? 'bg-[#FF8500] text-white'
                              : 'bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {isSelected
                            ? lang === 'hi'
                              ? 'लागू ✓'
                              : 'Applied ✓'
                            : lang === 'hi'
                            ? 'चुनें'
                            : 'Select'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5 py-3 text-sm tabular-nums">
              <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]">
                <span>{t('subtotal')}</span>
                <span>₹{totals.subtotal}</span>
              </div>
              {totals.discount > 0 && appliedOffer && (
                <div className="flex justify-between text-[#16A34A] dark:text-[#22C55E] font-semibold">
                  <span>
                    {appliedOffer.couponCode
                      ? lang === 'hi'
                        ? `छूट (${appliedOffer.couponCode})`
                        : `Discount (${appliedOffer.couponCode})`
                      : lang === 'hi'
                      ? 'ऑफ़र छूट'
                      : 'Offer Discount'}
                  </span>
                  <span>−₹{totals.discount}</span>
                </div>
              )}
              {totals.pizzaBoxPackingCharge > 0 && (
                <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]">
                  <span>
                    Pizza Box Packing Charge
                    {totals.pizzaBoxCount > 0
                      ? ` (${totals.pizzaBoxCount} × ₹${PIZZA_BOX_PACKING_CHARGE_PER_PIZZA})`
                      : ''}
                  </span>
                  <span>₹{totals.pizzaBoxPackingCharge}</span>
                </div>
              )}
              <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8] pb-2 border-b border-[#EAE4D8] dark:border-[#22304A]">
                <span>{t('delivery')}</span>
                {totals.delivery === 0 ? (
                  <span className="font-bold text-[#16A34A] dark:text-[#22C55E]">
                    {lang === 'hi' ? 'फ्री डिलीवरी' : 'Free Delivery'}
                  </span>
                ) : (
                  <span>₹{totals.delivery}</span>
                )}
              </div>
              {storeSettings.freeDeliveryThreshold > 0 &&
                !totals.deliverySummary.freeDeliveryApplied &&
                totals.subtotal > 0 && (
                  <p className="text-[11px] font-semibold text-[#16A34A] dark:text-[#22C55E]">
                    {lang === 'hi'
                      ? `₹${Math.ceil(storeSettings.freeDeliveryThreshold - totals.subtotal)} और जोड़ें और फ्री डिलीवरी पाएं`
                      : `Add ₹${Math.ceil(storeSettings.freeDeliveryThreshold - totals.subtotal)} more for Free Delivery`}
                  </p>
                )}
              <div className="flex justify-between font-display font-bold text-base text-[#092558] dark:text-white pt-1">
                <span>{t('total')}</span>
                <span>₹{totals.total}</span>
              </div>
            </div>

            <div className="space-y-3 mt-2 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-xs text-[#092558] dark:text-white">
                  {lang === 'hi' ? 'ग्राहक विवरण और लोकेशन' : 'Your Details & Location'}
                </span>
                {profile && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerName(profile.displayName || '');
                      setCustomerPhone(profile.phone || '');
                      setCustomerStreet(profile.street || '');
                      setCustomerLocality(profile.locality || '');
                    }}
                    className="text-[11px] font-semibold text-[#092558] dark:text-[#FFBF24] underline cursor-pointer"
                  >
                    {lang === 'hi' ? 'अकाउंट से भरें' : 'Use saved account details'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'hi' ? 'आपका नाम' : 'Your Name'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-base sm:text-sm text-[#092558] dark:text-white placeholder-[#94A3B8] outline-none focus:border-[#092558] dark:focus:border-[#3B82F6]"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={lang === 'hi' ? 'फ़ोन नंबर' : 'Phone Number'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-base sm:text-sm text-[#092558] dark:text-white placeholder-[#94A3B8] outline-none focus:border-[#092558] dark:focus:border-[#3B82F6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  id="checkout-street-address"
                  type="text"
                  value={customerStreet}
                  onChange={(e) => setCustomerStreet(e.target.value)}
                  placeholder={
                    lang === 'hi'
                      ? 'गली / मकान नंबर / लैंडमार्क'
                      : 'Street / House No. / Landmark'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-base sm:text-sm text-[#092558] dark:text-white placeholder-[#94A3B8] outline-none focus:border-[#092558] dark:focus:border-[#3B82F6]"
                />
                <input
                  id="checkout-locality"
                  type="text"
                  value={customerLocality}
                  onChange={(e) => setCustomerLocality(e.target.value)}
                  placeholder={
                    lang === 'hi'
                      ? 'गाँव / मोहल्ला / क्षेत्र'
                      : 'Village / Locality / Area'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-base sm:text-sm text-[#092558] dark:text-white placeholder-[#94A3B8] outline-none focus:border-[#092558] dark:focus:border-[#3B82F6]"
                />
              </div>

              {user && (
                <label className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveDetailsToAccount}
                    onChange={(e) => setSaveDetailsToAccount(e.target.checked)}
                    className="w-4 h-4 accent-[#092558] dark:accent-[#FFBF24] rounded"
                  />
                  <span>
                    {lang === 'hi'
                      ? 'यह नंबर और पता मेरे अकाउंट में सेव रखें'
                      : 'Save this phone & location to my account'}
                  </span>
                </label>
              )}
            </div>

            {/* Live WhatsApp Message Preview */}
            <div className="mt-3 rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] p-3.5">
              <div className="text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E] mb-1.5">
                {lang === 'hi' ? 'WhatsApp मैसेज प्रीव्यू' : 'WhatsApp Message Preview'}
              </div>
              <pre className="text-xs text-[#092558] dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed max-h-36 overflow-y-auto">
                {whatsAppPreviewMsg}
              </pre>
            </div>

            {!user && (
              <div className="mt-3 p-3.5 rounded-[20px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#64748B] dark:text-[#94A3B8]">
                  {lang === 'hi'
                    ? 'ऑर्डर हिस्ट्री सेव करने के लिए Google से साइन इन करें।'
                    : 'Sign in with Google to save this order in your account.'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowCart(false);
                    onOpenLogin();
                  }}
                  className="font-bold text-[#092558] dark:text-[#FFBF24] underline shrink-0 cursor-pointer"
                >
                  {lang === 'hi' ? 'साइन इन' : 'Sign in'}
                </button>
              </div>
            )}

            {orderNotice && (
              <p className="mt-2 text-xs font-semibold text-[#16A34A] dark:text-[#22C55E]">{orderNotice}</p>
            )}

            {orderErrorNotice && (
              <div className="mt-3 p-3 rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-300 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-300">
                {orderErrorNotice}
              </div>
            )}

            {unavailableCartKeys.length > 0 && (() => {
              const hasClosedSellerItem = unavailableCartKeys.some((k) => {
                const info = cartItemInfoMap.get(k) || getItemInfo(k);
                if (info.shop.id === 'combo') {
                  const comboId = k.split('|')[1];
                  return Boolean(
                    comboId && comboByIdMap.get(comboId)?.items.some((x) => x.isRestaurantClosed)
                  );
                }
                if (info.shop.id === 'street_food') {
                  const itemId = k.split('|')[1];
                  const sfState = itemId ? getStreetFoodItemState(itemId) : null;
                  const sfVendor = sfState?.vendorId ? getStreetFoodVendor(sfState.vendorId) : null;
                  return Boolean(
                    sfVendor &&
                      (!sfVendor.available || !sfVendor.enabled || !sfVendor.scheduleStatus.isOpen)
                  );
                }
                if (info.shop.id === 'morning_breakfast') {
                  return !storeSettings.breakfastSectionEnabled || !breakfastScheduleStatus.isOpen;
                }
                return info.shop.id !== 'grocery' && !info.shop.isOpen;
              });
              return (
                <div className="mt-3 p-3 rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-300 space-y-2">
                  <p className="font-semibold">
                    {hasClosedSellerItem
                      ? lang === 'hi'
                        ? 'आपके कार्ट में किसी ऐसे रेस्टोरेंट या विक्रेता के आइटम हैं जो अभी बंद (CLOSED) है। कृपया आगे बढ़ने के लिए उन्हें हटाएँ।'
                        : 'Some items in your cart belong to a restaurant or vendor that is currently CLOSED. Please remove them to continue.'
                      : lang === 'hi'
                      ? 'आपके कार्ट में कुछ आइटम अभी आउट ऑफ स्टॉक हैं। कृपया आगे बढ़ने के लिए उन्हें हटाएँ।'
                      : 'Some items in your cart just went out of stock. Please remove them to continue.'}
                  </p>
                  <button
                    type="button"
                    onClick={removeUnavailableFromCart}
                    className="px-3.5 py-1.5 rounded-full bg-red-700 text-white font-bold text-xs cursor-pointer"
                  >
                    {lang === 'hi' ? 'अनुपलब्ध आइटम हटाएँ' : 'Remove unavailable items'}
                  </button>
                </div>
              );
            })()}

            {!storeSettings.orderingEnabled && (
              <div className="mt-3 p-3 rounded-2xl bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#FF8500] dark:border-[#63502A] text-xs text-[#092558] dark:text-[#F5EFE6]">
                <span className="font-bold">
                  {lang === 'hi' ? 'स्टोर अभी बंद है: ' : 'Store Paused: '}
                </span>
                <span>
                  {lang === 'hi' ? storeSettings.closedMessageHi : storeSettings.closedMessageEn}
                </span>
              </div>
            )}

            {totals.deliverySummary.belowMinOrder && (
              <div className="mt-3 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700 text-xs text-amber-950 dark:text-amber-200 font-semibold">
                {lang === 'hi'
                  ? `न्यूनतम ऑर्डर ₹${storeSettings.minOrderAmount} है। ऑर्डर भेजने के लिए ₹${totals.deliverySummary.minOrderRemaining} का सामान और जोड़ें।`
                  : `Minimum order amount is ₹${storeSettings.minOrderAmount}. Add ₹${totals.deliverySummary.minOrderRemaining} more to continue.`}
              </div>
            )}

            <button
              type="button"
              disabled={
                sendingOrder ||
                !storeSettings.orderingEnabled ||
                unavailableCartKeys.length > 0 ||
                totals.deliverySummary.belowMinOrder
              }
              onClick={handleWhatsAppCheckout}
              className="w-full mt-3 py-3.5 px-4 rounded-full bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-base transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sendingOrder
                ? lang === 'hi'
                  ? 'ऑर्डर सेव हो रहा है...'
                  : 'Saving order...'
                : !storeSettings.orderingEnabled
                ? lang === 'hi'
                  ? 'ऑर्डरिंग अभी बंद है'
                  : 'Ordering Temporarily Paused'
                : t('send')}
            </button>
            <p className="mt-2.5 text-xs text-center text-[#64748B] dark:text-[#94A3B8] leading-relaxed px-1">
              💬 Tap the button above to open WhatsApp with your order details. Simply press Send on WhatsApp to place your order!
            </p>
            <button
              type="button"
              onClick={() => setShowCart(false)}
              className="w-full mt-2 py-2 text-sm text-[#64748B] dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white cursor-pointer"
            >
              {t('keep')}
            </button>
            </>
            )}
          </div>
        </div>
      )}

      {/* Photo Preview Modal */}
      {previewItem && (() => {
        const previewKey = `preview_${previewItem.shopId}_${previewItem.item.id}`;
        const previewShop = liveShops[previewItem.shopId];
        const looseItemMatch =
          previewItem.isLoose || ('unit' in previewItem.item && isLooseUnit(previewItem.item.unit))
            ? (previewItem.item as LooseGroceryItem)
            : null;
        const isPreviewRetail =
          previewItem.shopId === 'grocery' ||
          previewItem.shopId === 'street_food' ||
          previewItem.shopId === 'morning_breakfast';
        const previewSfState =
          previewItem.shopId === 'street_food'
            ? getStreetFoodItemState(String(previewItem.item.id))
            : null;
        const previewBfState =
          previewItem.shopId === 'morning_breakfast'
            ? getBreakfastItemState(String(previewItem.item.id))
            : null;
        const previewSfVendor =
          previewSfState?.vendorId ? getStreetFoodVendor(previewSfState.vendorId) : null;
        const previewBfVendor =
          previewBfState?.vendorId ? getBreakfastVendor(previewBfState.vendorId) : null;
        const previewUnassignedMaster = Boolean(
          previewItem.shopId === 'street_food' &&
            (previewSfState?.isMasterUnassigned ||
              ('isMasterUnassigned' in previewItem.item && previewItem.item.isMasterUnassigned))
        );
        const previewSfVendorClosed = Boolean(
          previewSfVendor &&
            (!previewSfVendor.available ||
              !previewSfVendor.enabled ||
              !previewSfVendor.scheduleStatus.isOpen)
        );
        const previewBfClosed = Boolean(
          !storeSettings.breakfastSectionEnabled ||
            !breakfastScheduleStatus.isOpen ||
            (previewBfVendor &&
              (!previewBfVendor.available ||
                !previewBfVendor.enabled ||
                !previewBfVendor.scheduleStatus.isOpen))
        );
        const previewAvail = looseItemMatch
          ? (() => {
              const ls = getLooseGroceryItemState(looseItemMatch.id);
              return Boolean(ls ? ls.available && ls.enabled : looseItemMatch.available);
            })()
          : previewItem.shopId === 'grocery'
          ? getGroceryItemState(previewItem.item.id).available
          : previewItem.shopId === 'street_food'
          ? Boolean(
              previewSfState &&
                !previewUnassignedMaster &&
                !previewSfVendorClosed &&
                previewSfState.available &&
                previewSfState.enabled
            )
          : previewItem.shopId === 'morning_breakfast'
          ? Boolean(
              previewBfState &&
                !previewBfClosed &&
                previewBfState.available &&
                previewBfState.enabled
            )
          : Boolean(
              previewShop?.isOpen &&
                (() => {
                  const fs = getFoodItemState(previewItem.shopId, previewItem.item.id);
                  return fs ? fs.available && fs.enabled : true;
                })()
            );
        const regularPrice =
          'regularPrice' in previewItem.item
            ? previewItem.item.regularPrice
            : Number((previewItem.item as MenuItem).f ?? 0);
        const discountPrice =
          'discountPrice' in previewItem.item ? previewItem.item.discountPrice : undefined;
        const previewDescription =
          'description' in previewItem.item ? previewItem.item.description : undefined;
        const previewTitle = looseItemMatch
          ? lang === 'hi'
            ? `${looseItemMatch.nh || looseItemMatch.n}${looseItemMatch.nh ? ` (${looseItemMatch.n})` : ''}`
            : `${looseItemMatch.n}${looseItemMatch.nh ? ` (${looseItemMatch.nh})` : ''}`
          : dishName(
              previewShop || { id: previewItem.shopId },
              previewItem.item as GroceryCatalogItem | LiveRestaurantFood | MenuItem
            );
        const stdItem = looseItemMatch
          ? null
          : (previewItem.item as GroceryCatalogItem | LiveRestaurantFood | MenuItem);

        return (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
        >
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[24px] max-w-lg w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-5 text-center relative shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              aria-label="Close"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-[#0A2558]/90 dark:bg-[#1B3261] hover:bg-[#0A2558] text-white flex items-center justify-center cursor-pointer shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="w-full min-h-[180px] max-h-[60dvh] sm:max-h-[64dvh] rounded-[16px] bg-[#FAF6EF] dark:bg-[#1B2740] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center p-3 mb-3 overflow-hidden">
              {Boolean(previewItem.photo) && !brokenImages[previewKey] ? (
                <div className="relative inline-flex items-center justify-center max-w-full max-h-[54dvh] sm:max-h-[58dvh]">
                  <img
                    src={previewItem.photo}
                    alt={previewTitle}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenImages((p) => ({ ...p, [previewKey]: true }))}
                    className="max-w-full max-h-[54dvh] sm:max-h-[58dvh] w-auto h-auto object-contain block rounded-lg"
                  />
                  {!isPreviewRetail && stdItem && (
                    <FoodDietBadgeOverlay
                      classification={
                        'vegClassification' in stdItem ? stdItem.vegClassification : undefined
                      }
                      size="lg"
                      className="absolute bottom-2 left-2"
                    />
                  )}
                </div>
              ) : (
                <div className="py-10 px-4 text-center text-[#64748B] dark:text-[#94A3B8]">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-[#FF8500]" />
                  <p className="text-xs font-medium">
                    {lang === 'hi' ? 'इमेज लोड नहीं हो सकी' : 'Preview image unavailable'}
                  </p>
                </div>
              )}
            </div>
            <div className="font-display font-bold text-base sm:text-lg text-[#092558] dark:text-white">
              {previewTitle}
            </div>
            {previewDescription && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 leading-relaxed">
                {previewDescription}
              </p>
            )}
            <div className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums flex items-center justify-center gap-2 flex-wrap">
              {(() => {
                if (looseItemMatch) {
                  return discountPrice !== undefined && discountPrice < regularPrice ? (
                    <>
                      <span className="font-bold text-[#092558] dark:text-white">
                        ₹{formatLoosePrice(discountPrice)} / {looseItemMatch.unit}
                      </span>
                      <span className="line-through text-xs text-[#94A3B8]">
                        ₹{formatLoosePrice(regularPrice)}
                      </span>
                    </>
                  ) : (
                    <span className="font-bold text-[#092558] dark:text-white">
                      ₹{formatLoosePrice(looseItemMatch.price)} / {looseItemMatch.unit}
                    </span>
                  );
                }

                if (stdItem?.h) {
                  const previewHalfReg =
                    !isPreviewRetail &&
                    'globalHalfRegularPrice' in stdItem &&
                    typeof stdItem.globalHalfRegularPrice === 'number' &&
                    stdItem.globalHalfRegularPrice > stdItem.h
                      ? stdItem.globalHalfRegularPrice
                      : undefined;
                  const previewFullSelling =
                    discountPrice !== undefined && discountPrice < regularPrice
                      ? discountPrice
                      : stdItem.f;
                  const previewFullReg =
                    !isPreviewRetail
                      ? resolveRestaurantDisplayRegularPrice({
                          sellingPrice: previewFullSelling,
                          manualRegularPrice: regularPrice,
                          manualDiscountPrice: discountPrice,
                          globalRegularPrice:
                            'globalRegularPrice' in stdItem
                              ? stdItem.globalRegularPrice
                              : undefined,
                        })
                      : undefined;
                  return (
                    <span className="font-bold text-[#092558] dark:text-white inline-flex items-center gap-1.5 flex-wrap">
                      <span>{`${t('half')} ₹${stdItem.h}`}</span>
                      {previewHalfReg && (
                        <span className="line-through font-normal text-xs text-[#94A3B8]">
                          ₹{previewHalfReg}
                        </span>
                      )}
                      <span>·</span>
                      <span>{`${t('full')} ₹${previewFullSelling ?? '--'}`}</span>
                      {previewFullReg && (
                        <span className="line-through font-normal text-xs text-[#94A3B8]">
                          ₹{previewFullReg}
                        </span>
                      )}
                    </span>
                  );
                }

                const previewSingleSelling =
                  discountPrice !== undefined && discountPrice < regularPrice
                    ? discountPrice
                    : stdItem?.f;
                const previewSingleReg =
                  !isPreviewRetail && stdItem
                    ? resolveRestaurantDisplayRegularPrice({
                        sellingPrice: previewSingleSelling,
                        manualRegularPrice: regularPrice,
                        manualDiscountPrice: discountPrice,
                        globalRegularPrice:
                          'globalRegularPrice' in stdItem
                            ? stdItem.globalRegularPrice
                            : undefined,
                      })
                    : discountPrice !== undefined && discountPrice < regularPrice
                    ? regularPrice
                    : undefined;

                if (
                  previewSingleReg !== undefined &&
                  previewSingleSelling !== null &&
                  previewSingleSelling !== undefined
                ) {
                  return (
                    <>
                      <span className="font-bold text-[#092558] dark:text-white">
                        ₹{previewSingleSelling}
                      </span>
                      <span className="line-through text-xs text-[#94A3B8]">
                        ₹{previewSingleReg}
                      </span>
                    </>
                  );
                }

                return previewUnassignedMaster ? (
                  <span className="font-bold text-red-600 dark:text-red-400">
                    {lang === 'hi'
                      ? 'स्टॉक खत्म · कोई विक्रेता उपलब्ध नहीं'
                      : 'Out of Stock · No vendor assigned yet'}
                  </span>
                ) : (
                  <span className="font-bold text-[#092558] dark:text-white">
                    {stdItem?.f !== null && stdItem?.f !== undefined
                      ? `₹${stdItem.f}`
                      : t('priceTBD')}
                  </span>
                );
              })()}
            </div>
            {stdItem?.needsPriceReview && (
              <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {lang === 'hi' ? 'कीमत समीक्षा के लिए चिह्नित' : 'Flagged for manual price review'}
              </div>
            )}
            {stdItem?.priceNote && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1.5 leading-snug">
                {stdItem.priceNote}
              </p>
            )}
            {!previewAvail ? (
              <div className="w-full mt-4 py-2.5 rounded-full bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 font-display font-bold text-sm px-3">
                {!isPreviewRetail && previewShop && !previewShop.isOpen
                  ? lang === 'hi'
                    ? 'यह रेस्टोरेंट अभी बंद है'
                    : 'Restaurant Currently Closed'
                  : previewSfVendorClosed && previewSfVendor
                  ? lang === 'hi'
                    ? `${previewSfVendor.nameHi || previewSfVendor.name} अभी बंद है (${previewSfVendor.scheduleStatus.nextOpenTimeTextHi})`
                    : `${previewSfVendor.name} Currently Closed (${previewSfVendor.scheduleStatus.nextOpenTimeTextEn})`
                  : previewUnassignedMaster
                  ? lang === 'hi'
                    ? 'स्टॉक खत्म · कोई विक्रेता उपलब्ध नहीं'
                    : 'Out of Stock · No Vendor Available'
                  : lang === 'hi'
                  ? 'अभी स्टॉक में उपलब्ध नहीं'
                  : 'Currently Out of Stock'}
              </div>
            ) : looseItemMatch ? (
              <button
                type="button"
                onClick={() => {
                  addLooseToCart(looseItemMatch, 1, looseItemMatch.unit);
                  setPreviewItem(null);
                }}
                className="w-full mt-4 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 text-white font-display font-bold text-sm hover:bg-[#133575] cursor-pointer"
              >
                {lang === 'hi'
                  ? `1 ${looseItemMatch.unit} कार्ट में जोड़ें · ₹${formatLoosePrice(looseItemMatch.price)}`
                  : `Add 1 ${looseItemMatch.unit} · ₹${formatLoosePrice(looseItemMatch.price)}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  addToCart(`${previewItem.shopId}|${previewItem.item.id}`, 'Full');
                  setPreviewItem(null);
                }}
                className="w-full mt-4 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 text-white font-display font-bold text-sm hover:bg-[#133575] cursor-pointer"
              >
                {stdItem?.h ? t('addFull') : t('add')}
              </button>
            )}
          </div>
        </div>
        );
      })()}
    </div>
  );
}
