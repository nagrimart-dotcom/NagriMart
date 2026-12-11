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
  HelpCircle,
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
  calculateDeliverySummary,
  GroceryCatalogItem,
  LiveRestaurantFood,
  LooseGroceryItem,
  useStoreConfig,
} from '../contexts/StoreConfigContext';
import {
  calculateLoosePrice,
  formatLoosePrice,
  formatLooseQuantityLabel,
  isCompatibleUnit,
  isLooseUnit,
  LooseUnit,
} from '../data/looseGroceryData';
import {
  resolveRestaurantScheduleStatus,
  RestaurantScheduleResolution,
} from '../utils/businessHours';
import { formatRupeeAmount, getDisplayPriceMetrics } from '../utils/displayPrice';
import {
  buildWhatsAppOrderMessage,
  generateDeliveryOtp,
  WhatsAppOrderItemInput,
} from '../utils/whatsappOrder';
import { NagriBrandLogo } from './NagriBrandLogo';
import { HomeSection } from './HomeSection';
import { LooseGroceryCard } from './LooseGroceryCard';
import { SiteFooter } from './SiteFooter';
import { PWAInstallMenuButton } from './PWAInstallPrompt';
import {
  CategoriesPageView,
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
import scooterDeliveryImg from '../assets/images/banner_scooter_delivery_3d_1796461809632.jpg';

type ViewState =
  | { v: 'home' }
  | { v: 'rests' }
  | { v: 'categories' }
  | { v: 'offers' }
  | { v: 'wishlist' }
  | { v: 'shop'; s: string; c?: string };

interface LiveShopView {
  id: string;
  name: string;
  nameHi?: string;
  logo: string;
  description?: string;
  coverImageUrl?: string;
  phone?: string;
  address?: string;
  isOpen: boolean;
  scheduleStatus?: RestaurantScheduleResolution;
  menu: Array<GroceryCatalogItem | LiveRestaurantFood | MenuItem>;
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

function parsePathToView(pathname: string): ViewState {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/restaurants') return { v: 'rests' };
  if (clean === '/categories') return { v: 'categories' };
  if (clean === '/offers') return { v: 'offers' };
  if (clean === '/wishlist') return { v: 'wishlist' };
  const parts = clean.split('/').filter(Boolean);
  if (parts[0] === 'shop' && parts[1]) {
    const shopSlug = decodeURIComponent(parts[1]);
    return parts[2]
      ? { v: 'shop', s: shopSlug, c: decodeURIComponent(parts[2]) }
      : { v: 'shop', s: shopSlug };
  }
  return { v: 'home' };
}

function viewToPath(st: ViewState): string {
  if (st.v === 'rests') return '/restaurants';
  if (st.v === 'categories') return '/categories';
  if (st.v === 'offers') return '/offers';
  if (st.v === 'wishlist') return '/wishlist';
  if (st.v === 'shop') {
    return st.c ? `/shop/${encodeURIComponent(st.s)}/${encodeURIComponent(st.c)}` : `/shop/${encodeURIComponent(st.s)}`;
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
    liveRestaurants,
    allRestaurants,
    groceryCategories,
    allCategories,
    storeSettings,
    getGroceryItemState,
    getLooseGroceryItemState,
    getFoodItemState,
  } = useStoreConfig();
  const {
    liveSponsoredAds,
    activeCustomerOffers,
    trackAdImpression,
    trackAdClick,
    recordSponsoredOrderAttribution,
    evaluateOfferForCart,
    redeemOfferForOrder,
  } = useMarketing();
  const [view, setView] = useState<ViewState>(() =>
    typeof window !== 'undefined' ? parsePathToView(window.location.pathname) : { v: 'home' }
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

  const [showHow, setShowHow] = useState<boolean>(false);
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
  const [shareAccountLocation, setShareAccountLocation] = useState(true);
  const [saveDetailsToAccount, setSaveDetailsToAccount] = useState(true);
  const [sendingOrder, setSendingOrder] = useState(false);
  const [orderNotice, setOrderNotice] = useState('');
  const [orderErrorNotice, setOrderErrorNotice] = useState('');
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
      setView(parsePathToView(window.location.pathname));
      setSearchQuery('');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: ViewState) => {
    setView(next);
    setSearchQuery('');
    const nextPath = viewToPath(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(next, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBack = () => {
    if (view.v === 'shop') {
      if (view.c) {
        navigate({ v: 'shop', s: view.s });
      } else if (view.s === 'grocery') {
        navigate({ v: 'home' });
      } else {
        navigate({ v: 'rests' });
      }
    } else if (view.v === 'rests' || view.v === 'categories' || view.v === 'offers' || view.v === 'wishlist') {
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
        isOpen: r.isOpen,
        scheduleStatus: r.scheduleStatus,
        menu: r.menu,
        photos: r.photos,
        catImg: r.catImg,
      };
    }

    return map;
  }, [groceryCatalog, groceryCategories, liveRestaurants]);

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
        const foodState = getFoodItemState(sid, id);
        if (foodState && (!foodState.available || !foodState.enabled)) return;
      }
      const key = `${shopItem}|${size}`;
      setCart((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
    },
    [addLooseToCart, getFoodItemState, getGroceryItemState, getLooseGroceryItemState]
  );

  const changeQty = useCallback((cartKey: string, delta: number) => {
    const currentCart = cartRef.current;
    const nextVal = (currentCart[cartKey] || 0) + delta;
    const isRemoving = nextVal <= 0;
    const [, id] = cartKey.split('|');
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
  }, []);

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
      const liveState = isGrocery ? getGroceryItemState(m.id) : null;
      const foodState = !isGrocery ? getFoodItemState(sid, m.id) : null;
      const available = isGrocery
        ? Boolean(liveState?.available)
        : Boolean(sh.isOpen && (foodState ? foodState.available && foodState.enabled : true));
      const unitSuffix = m.u ? ` (${m.u})` : '';
      const sizePrice =
        size === 'Half'
          ? foodState?.h ?? m.h
          : isGrocery
          ? liveState?.price ?? m.f
          : foodState?.f ?? m.f;
      const price = sizePrice ?? 0;
      const rawDisplay = !isGrocery ? (foodState?.displayPrice ?? m.displayPrice) : undefined;
      const validCartDisplay =
        !isGrocery && (!m.h || size === 'Full')
          ? getDisplayPriceMetrics(rawDisplay, price)?.displayPrice
          : undefined;

      let originalPrice = price;
      if (isGrocery) {
        if (
          liveState?.discountPrice !== undefined &&
          typeof liveState.regularPrice === 'number' &&
          liveState.regularPrice > price
        ) {
          originalPrice = liveState.regularPrice;
        }
      } else if (!m.h || size === 'Full') {
        if (validCartDisplay !== undefined && validCartDisplay > price) {
          originalPrice = validCartDisplay;
        } else if (
          foodState?.discountPrice !== undefined &&
          foodState.regularPrice > price
        ) {
          originalPrice = foodState.regularPrice;
        }
      }

      return {
        shop: sh,
        category: m.c,
        name: `${m.n}${unitSuffix}${m.h ? ` (${size})` : ''}`,
        displayName: `${dishName(sh, m)}${unitSuffix}${
          m.h ? ` (${size === 'Half' ? t('half') : t('full')})` : ''
        }`,
        price,
        originalPrice,
        displayPrice: validCartDisplay,
        custom: sizePrice === null || sizePrice === undefined,
        available,
      };
    },
    [
      customItems,
      dishName,
      getFoodItemState,
      getGroceryItemState,
      getLooseGroceryItemState,
      lang,
      liveShops,
      looseCartMeta,
      restaurantByIdMap,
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
    let hasGrocery = false;
    let hasRestaurant = false;
    for (const [k, qty] of Object.entries(cart)) {
      const info = cartItemInfoMap.get(k);
      if (!info) continue;
      n += qty;
      rawSubtotal += qty * info.price;
      if (info.shop.id === 'grocery') {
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
    const deliverySummary = calculateDeliverySummary({
      subtotal,
      hasItems: n > 0,
      hasGrocery,
      hasRestaurant,
      locality: customerLocality || profile?.locality || '',
      settings: storeSettings,
    });
    const total = Math.max(
      0,
      Math.round((subtotal - discount + deliverySummary.deliveryCharge) * 100) / 100
    );
    return {
      n,
      subtotal,
      discount,
      delivery: deliverySummary.deliveryCharge,
      total,
      hasGrocery,
      hasRestaurant,
      deliverySummary,
    };
  }, [cart, cartItemInfoMap, customerLocality, profile?.locality, storeSettings, offerEvaluation]);

  const unavailableCartKeys = useMemo(() => {
    return Object.keys(cart).filter((k) => {
      const info = cartItemInfoMap.get(k);
      return info ? !info.available : false;
    });
  }, [cart, cartItemInfoMap]);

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

  const prevCartCountRef = useRef<number>(0);
  useEffect(() => {
    if (prevCartCountRef.current === 0 && totals.n > 0) {
      setDeliveryOtp(generateDeliveryOtp());
    }
    prevCartCountRef.current = totals.n;
  }, [totals.n]);

  const buildWhatsAppPayload = useCallback(() => {
    const trimmedName = (customerName.trim() || profile?.displayName || '').trim();
    const trimmedPhone = (customerPhone.trim() || profile?.phone || '').trim();
    const combinedLocation = shareAccountLocation
      ? formatLocation(customerStreet, customerLocality, profile?.address)
      : '';

    const orderItems: WhatsAppOrderItemInput[] = [];
    for (const [sid, keys] of Object.entries(groupedCart)) {
      const sh = liveShops[sid] || { id: sid, name: SHOP_HI[sid] || sid };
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
    shareAccountLocation,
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
    const cartRestaurantIds = Array.from(
      new Set(
        Object.keys(cart)
          .filter((k) => (cart[k] || 0) > 0)
          .map((k) => k.split('|')[0])
          .filter(
            (sid) =>
              Boolean(sid) &&
              sid !== 'grocery' &&
              sid !== 'loose_grocery' &&
              sid !== 'custom'
          )
      )
    );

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

    const {
      url,
      summary,
      hasCustom,
      trimmedName,
      trimmedPhone,
      combinedLocation,
    } = buildWhatsAppPayload();

    if (user && summary) {
      setSendingOrder(true);
      try {
        if (saveDetailsToAccount && shareAccountLocation) {
          await updateUserProfile({
            displayName: trimmedName || profile?.displayName || 'Customer',
            phone: trimmedPhone,
            street: customerStreet.trim(),
            locality: customerLocality.trim(),
          });
        }
        const activeAppliedDiscount =
          appliedOffer && offerEvaluation?.eligible && totals.discount > 0;
        const orderRestaurantIds = Array.from(
          new Set(
            cartEvalEntries
              .map((entry) => entry.shopId)
              .filter(
                (sid) =>
                  Boolean(sid) &&
                  sid !== 'grocery' &&
                  sid !== 'loose_grocery' &&
                  sid !== 'custom'
              )
          )
        );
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
        setOrderErrorNotice(
          lang === 'hi'
            ? 'ऑर्डर पूरा नहीं हो सका। कृपया जांचें कि कार्ट में मौजूद रेस्टोरेंट अभी खुले हैं और सभी आइटम उपलब्ध हैं।'
            : 'Order could not be placed. One or more restaurants in your cart may now be CLOSED under IST operating hours or an item is unavailable.'
        );
        setSendingOrder(false);
        return;
      } finally {
        setSendingOrder(false);
      }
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

  const currentShop = view.v === 'shop' ? liveShops[view.s] || null : null;
  const currentCategories = useMemo(() => {
    if (!currentShop) return [];
    return [...new Set(currentShop.menu.map((m) => m.c))];
  }, [currentShop]);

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

  const restaurantCategoriesList = useMemo(
    () => allCategories.filter((c) => c.scope === 'restaurant'),
    [allCategories]
  );

  const handleImageError = useCallback((key: string) => {
    setBrokenImages((p) => (p[key] ? p : { ...p, [key]: true }));
  }, []);

  const handleSelectRestaurants = useCallback(() => navigate({ v: 'rests' }), [navigate]);
  const handleSelectGrocery = useCallback(
    () => navigate({ v: 'shop', s: 'grocery' }),
    [navigate]
  );
  const handleOpenHow = useCallback(() => setShowHow(true), []);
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

  const isViewingLooseOnly =
    view.v === 'shop' &&
    view.s === 'grocery' &&
    !searchQuery.trim() &&
    Boolean(view.c && (view.c === 'LOOSE_ALL' || looseCategoryNames.has(view.c)));

  const filteredLooseItems = useMemo(() => {
    if (view.v !== 'shop' || view.s !== 'grocery') return [];
    const q = searchQuery.trim().toLowerCase();
    if (!view.c && !q) return [];
    if (view.c && !q && view.c !== 'ALL' && view.c !== 'LOOSE_ALL' && !looseCategoryNames.has(view.c)) {
      return [];
    }
    return looseGroceryCatalog.filter((item) => {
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
      return matchesCat && matchesSearch;
    });
  }, [looseGroceryCatalog, view, searchQuery, looseCategoryNames]);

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
    if (!currentShop || currentShop.id === 'grocery') return [];
    const seenItems = new Set<string>();
    return liveSponsoredAds.filter((ad) => {
      if (ad.restaurantId !== currentShop.id) return false;
      if (!adHasPlacement(ad, 'top_food') || !ad.itemId) return false;
      const key = String(ad.itemId);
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
    } else if (view.v === 'shop' && currentShop && currentShop.id !== 'grocery') {
      currentShopTopFoodAds.forEach((ad) => trackAdImpression(ad.adId));
    }
  }, [view.v, currentShop, featuredRestaurantAds, currentShopTopFoodAds, trackAdImpression]);

  const filteredItems = useMemo(() => {
    if (!currentShop || view.v !== 'shop') return [];
    const q = searchQuery.trim().toLowerCase();
    if (!view.c && !q) return [];
    if (
      currentShop.id === 'grocery' &&
      !q &&
      (view.c === 'LOOSE_ALL' || (view.c && looseCategoryNames.has(view.c)))
    ) {
      return [];
    }
    const matched = currentShop.menu.filter((m) => {
      const matchesCat = !view.c || view.c === 'ALL' || m.c === view.c;
      const matchesSearch =
        !q || `${m.n} ${dishName(currentShop, m)}`.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
    if (currentShop.id !== 'grocery' && currentShopTopFoodItemIds.size > 0) {
      return [...matched].sort((a, b) => {
        const aTop = currentShopTopFoodItemIds.has(String(a.id)) ? 1 : 0;
        const bTop = currentShopTopFoodItemIds.has(String(b.id)) ? 1 : 0;
        return bTop - aTop;
      });
    }
    return matched;
  }, [currentShop, view, searchQuery, lang, looseCategoryNames, currentShopTopFoodItemIds]);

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
      const matchesSearch =
        !q || `${m.n} ${dishName(currentShop, m)} ${m.c}`.toLowerCase().includes(q);
      if (!matchesCat || !matchesSearch) return false;

      if (mobileFilter.inStockOnly) {
        const avail =
          currentShop.id === 'grocery'
            ? getGroceryItemState(m.id).available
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
        const hasDisplayDiscount =
          currentShop.id !== 'grocery' &&
          'displayPrice' in m &&
          getDisplayPriceMetrics(m.displayPrice, m.f) !== null;
        if (!(disc !== undefined && disc < regular) && !hasDisplayDiscount) return false;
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
    if (currentShop.id !== 'grocery' && currentShopTopFoodItemIds.size > 0) {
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
    liveRestaurants,
    looseCategoryNames,
    currentShopTopFoodItemIds,
  ]);

  const filteredMobileRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = liveRestaurants.filter((r) => {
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
  }, [liveRestaurants, searchQuery, mobileFilter]);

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
  }, [wishlistKeys, groceryCatalog, looseGroceryCatalog, liveRestaurants, lang, searchQuery, mobileFilter]);

  const discountedEntries = useMemo(() => {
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

    for (const lg of looseGroceryCatalog) {
      if (lg.discountPrice !== undefined && lg.discountPrice < lg.regularPrice) {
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
      }
    }

    for (const g of groceryCatalog) {
      if (g.discountPrice !== undefined && g.discountPrice < g.regularPrice) {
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
      }
    }

    for (const rest of liveRestaurants) {
      for (const f of rest.menu) {
        const hasDisplayDiscount = getDisplayPriceMetrics(f.displayPrice, f.f) !== null;
        if (
          (f.discountPrice !== undefined && f.discountPrice < f.regularPrice) ||
          hasDisplayDiscount
        ) {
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
    }
    return out;
  }, [groceryCatalog, looseGroceryCatalog, liveRestaurants, lang, searchQuery, mobileFilter]);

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
      return currentShop.id === 'grocery'
        ? lang === 'hi'
          ? 'किराना'
          : 'Grocery'
        : shopName(currentShop);
    }
    if (view.v === 'rests') {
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
  }, [view, currentShop, lang]);

  const showMobileSearchBar = view.v !== 'home';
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
        : lang === 'hi'
        ? `${shopName(currentShop)} में खाना खोजें...`
        : `Search dishes in ${shopName(currentShop)}...`
      : view.v === 'offers'
      ? lang === 'hi'
        ? 'ऑफ़र खोजें...'
        : 'Search offers...'
      : view.v === 'wishlist'
      ? lang === 'hi'
        ? 'विशलिस्ट खोजें...'
        : 'Search wishlist...'
      : lang === 'hi'
      ? 'खोजें...'
      : 'Search...';

  const hasActiveMobileFilter =
    mobileFilter.inStockOnly ||
    mobileFilter.discountedOnly ||
    mobileFilter.sortBy !== 'default';

  return (
    <div
      className={`min-h-screen w-full bg-[#FFF8F0] md:bg-[#FFF7E9] text-[#10254A] md:text-[#092C68] flex flex-col overflow-x-clip ${
        totals.n > 0 ? 'pb-36 md:pb-16' : 'pb-24 md:pb-0'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 12% 10%, rgba(255, 224, 178, 0.35), transparent 38%), radial-gradient(circle at 88% 18%, rgba(255, 198, 128, 0.28), transparent 40%), linear-gradient(180deg, #FFF7E9 0%, #FFF4E0 100%)',
      }}
    >
      {/* Mobile-Only Modern Navy Header (< 768px) */}
      <header className="md:hidden sticky top-0 z-30 bg-gradient-to-r from-[#102D63] to-[#173C78] text-white shadow-[0_6px_20px_rgba(16,45,99,0.22)]">
        <div className="h-14 px-3 flex items-center justify-between gap-2">
          {/* Left: Hamburger + Back + Current Page Title */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              aria-label={lang === 'hi' ? 'मेनू खोलें' : 'Open navigation menu'}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {view.v !== 'home' && (
              <button
                type="button"
                onClick={handleBack}
                aria-label={lang === 'hi' ? 'पीछे जाएँ' : 'Go back'}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="min-w-0 text-left cursor-pointer"
            >
              {view.v === 'home' ? (
                <span className="font-display font-extrabold text-lg tracking-tight whitespace-nowrap block">
                  <span className="text-white">{lang === 'hi' ? 'नागरी' : 'Nagri'}</span>
                  <span className="text-[#FFBF24]">{lang === 'hi' ? 'मार्ट' : 'Mart'}</span>
                </span>
              ) : (
                <span className="font-display font-extrabold text-base tracking-tight text-white truncate block">
                  {mobilePageTitle}
                </span>
              )}
            </button>
          </div>

          {/* Right: Cart Icon with Live Count + User Profile Icon */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowCart(true)}
              aria-label={lang === 'hi' ? 'कार्ट खोलें' : 'Open cart'}
              className="relative w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-5 h-5" />
              {totals.n > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFBF24] text-[#10254A] text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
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
                  className="w-10 h-10 rounded-full border border-white/25 bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-white/40"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-[#FFBF24] text-[#10254A] font-display font-extrabold text-xs flex items-center justify-center">
                      {profile.displayName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>

                {showProfileMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-2xl bg-white text-[#10254A] border border-[#EADFCB] shadow-[0_16px_40px_rgba(16,45,99,0.22)] py-2 z-50 nm-fade-up"
                  >
                    <div className="px-4 py-2.5 border-b border-[#EADFCB]">
                      <div className="font-display font-bold text-sm truncate">
                        {profile.displayName}
                      </div>
                      <div className="text-xs text-[#777777] truncate">{profile.email}</div>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onOpenAccount();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FFF8F0] flex items-center gap-2.5 cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#102D63]" />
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
                        className="w-full px-4 py-2.5 text-left text-sm font-bold text-[#102D63] bg-[#FFF8F0] hover:bg-[#FFEAD0] flex items-center gap-2.5 cursor-pointer"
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
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FFF8F0] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-[#FF8500]" />
                      <span>{lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}</span>
                    </button>

                    <div className="my-1 border-t border-[#EADFCB]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        void signOut();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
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
                className="w-10 h-10 rounded-full bg-[#FFBF24] text-[#10254A] flex items-center justify-center shrink-0 cursor-pointer shadow-sm"
              >
                <UserIcon className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search Bar + Filter Button below Header */}
        {showMobileSearchBar && (
          <div className="px-3 pb-3 pt-0.5 flex items-center gap-2">
            <div className="flex-1 min-w-0 bg-white rounded-2xl h-10 px-3 flex items-center gap-2 shadow-sm">
              <Search className="w-4 h-4 text-[#777777] shrink-0 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={mobileSearchPlaceholder}
                className="w-full bg-transparent text-sm text-[#10254A] placeholder-[#777777] border-0 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="text-[#777777] p-0.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowMobileFilter(true)}
              aria-label={lang === 'hi' ? 'फ़िल्टर खोलें' : 'Open filters'}
              className={`h-10 px-3 rounded-2xl font-display font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer transition-colors ${
                hasActiveMobileFilter
                  ? 'bg-[#FFBF24] text-[#10254A]'
                  : 'bg-white text-[#102D63]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'फ़िल्टर' : 'Filter'}</span>
            </button>
          </div>
        )}
      </header>

      {/* Desktop & Tablet Integrated Navy Header (>= 768px — Unchanged) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#092C68] text-white shadow-[0_4px_18px_rgba(9,44,104,0.18)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 h-14 md:h-[72px] flex items-center justify-between gap-2 sm:gap-6">
          {/* Left: Hamburger Button + NagriMart Logo & Tagline */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              aria-label={lang === 'hi' ? 'मेनू खोलें' : 'Open navigation menu'}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-white rounded-lg"
            >
              <NagriBrandLogo
                lang={lang}
                subtitle={currentShop ? shopName(currentShop) : null}
                customLogoSrc="/assets/aistudio/Picsart_26-12-05_15-03-12-700_7399692b.png"
                mobileCompact
              />
            </button>
          </div>

          {/* Center: Desktop Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-8 text-[15px] font-semibold text-white/90">
            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'home' ? 'text-[#FF8500] font-bold' : ''
              }`}
            >
              {lang === 'hi' ? 'होम' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'rests' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'rests' || (view.v === 'shop' && view.s !== 'grocery')
                  ? 'text-[#FF8500] font-bold'
                  : ''
              }`}
            >
              {t('restaurants')}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'shop', s: 'grocery' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'shop' && view.s === 'grocery'
                  ? 'text-[#FF8500] font-bold'
                  : ''
              }`}
            >
              {t('grocery')}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'offers' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'offers' ? 'text-[#FF8500] font-bold' : ''
              }`}
            >
              {lang === 'hi' ? 'ऑफ़र' : 'Offers'}
            </button>
            <button
              type="button"
              onClick={() => setShowHow(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order'}
            </button>
          </nav>

          {/* Right: Admin Shortcut (tablet/desktop) + Language Toggle + User Profile Dropdown */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {user && isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label={lang === 'hi' ? 'एडमिन पैनल खोलें' : 'Open Admin Panel'}
                className="hidden md:inline-flex h-10 px-3.5 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white text-sm font-bold items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              className="h-9 md:h-10 px-3 md:px-3.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs md:text-sm font-bold flex items-center justify-center transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'EN' : 'हिं'}
            </button>

            {user && profile ? (
              <div className="relative shrink-0" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu((prev) => !prev)}
                  aria-expanded={showProfileMenu}
                  aria-haspopup="menu"
                  aria-label={profile.displayName}
                  className="h-9 w-9 md:w-auto md:h-10 p-0.5 md:pl-1.5 md:pr-2.5 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center justify-center md:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-white/40 shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-[#FF8500] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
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
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white text-[#092C68] border border-[#EADFCB] shadow-[0_16px_40px_rgba(9,44,104,0.20)] py-2 z-50 nm-fade-up"
                  >
                    <div className="px-4 py-2.5 border-b border-[#EADFCB]">
                      <div className="font-display font-bold text-sm truncate">
                        {profile.displayName}
                      </div>
                      <div className="text-xs text-[#666666] truncate">{profile.email}</div>
                      {(profile.address || profile.phone) && (
                        <div className="text-[11px] text-[#666666] mt-1 truncate">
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
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FFF7E9] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#092C68]" />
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
                        className="w-full px-4 py-2.5 text-left text-sm font-bold text-[#092C68] bg-[#FFF7E9]/70 hover:bg-[#FFEAD0] flex items-center gap-2.5 transition-colors cursor-pointer"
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
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FFF7E9] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-[#FF8500]" />
                      <span>
                        {lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}
                      </span>
                    </button>

                    <div className="my-1 border-t border-[#EADFCB]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        void signOut();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer"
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
                className="h-9 sm:h-10 px-3.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span>{lang === 'hi' ? 'साइन इन' : 'Sign in'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-bar when browsing Restaurants / Shop Categories / Items */}
        {(view.v !== 'home' || (currentShop && currentShop.menu.length > 0)) && (
          <div className="bg-[#072152] border-t border-white/10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center gap-3">
              {view.v !== 'home' && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-4 py-2 rounded-xl bg-[#FF8500] text-white text-sm font-bold hover:bg-[#e57800] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('back')}
                </button>
              )}
              {currentShop && currentShop.menu.length > 0 && (
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#666666] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={(currentShop.id === 'grocery'
                      ? t('searchG')
                      : t('searchR')
                    ).replace('{n}', shopName(currentShop))}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-base text-[#092C68] placeholder-[#666666] border-0 outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Slide-out Hamburger Navigation Drawer */}
      {showDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDrawer(false);
          }}
        >
          <aside className="w-80 max-w-[85vw] bg-white h-full flex flex-col justify-between shadow-2xl nm-fade-up">
            <div>
              <div className="bg-[#092C68] text-white px-5 py-4 flex items-center justify-between gap-3">
                <NagriBrandLogo lang={lang} />
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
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
                  className={`w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'home'
                      ? 'bg-[#FFF7E9] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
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
                  className={`w-full px-4 py-3 rounded-xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'rests' || (view.v === 'shop' && view.s !== 'grocery')
                      ? 'bg-[#FFF7E9] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Utensils className="w-4 h-4 text-[#FF8500]" />
                    <span>{t('restaurants')}</span>
                  </span>
                  <span className="text-xs text-[#666666] tabular-nums">
                    {liveRestaurants.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'shop', s: 'grocery' });
                  }}
                  className={`w-full px-4 py-3 rounded-xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'shop' && view.s === 'grocery'
                      ? 'bg-[#EBF5FF] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart className="w-4 h-4 text-[#1685E8]" />
                    <span>{t('grocery')}</span>
                  </span>
                  <span className="text-xs text-[#666666] tabular-nums">
                    {groceryCatalog.length + looseGroceryCatalog.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'categories' });
                  }}
                  className={`w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'categories'
                      ? 'bg-[#FFF7E9] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4 text-[#092C68]" />
                  <span>{lang === 'hi' ? 'सभी कैटेगरी' : 'Categories'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'offers' });
                  }}
                  className={`w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'offers'
                      ? 'bg-[#FFF7E9] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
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
                  className={`w-full px-4 py-3 rounded-xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'wishlist'
                      ? 'bg-[#FFF7E9] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Heart className="w-4 h-4 text-rose-500" />
                    <span>{lang === 'hi' ? 'विशलिस्ट' : 'Wishlist'}</span>
                  </span>
                  {wishlistKeys.length > 0 && (
                    <span className="text-xs text-[#666666] tabular-nums">
                      {wishlistKeys.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    setShowHow(true);
                  }}
                  className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#EBF5FF] transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-[#1685E8]" />
                  <span>{lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order?'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    onToggleLang();
                  }}
                  className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#FFF7E9] transition-colors cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-[#FF8500]" />
                  <span>{lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}</span>
                </button>

                <PWAInstallMenuButton lang={lang} onTriggered={() => setShowDrawer(false)} />

                <div className="my-3 border-t border-[#EADFCB]" />

                {user && profile ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDrawer(false);
                        onOpenAccount();
                      }}
                      className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#FFF7E9] transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#092C68]" />
                      <span>{lang === 'hi' ? 'मेरा अकाउंट और ऑर्डर' : 'My Account & Orders'}</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDrawer(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-bold text-sm text-[#092C68] bg-[#FFF7E9] border border-[#FFD9AE] hover:bg-[#FFEAD0] transition-colors cursor-pointer"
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
                    className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#FFF7E9] transition-colors cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-[#FF8500]" />
                    <span>{lang === 'hi' ? 'Google से साइन इन करें' : 'Sign in with Google'}</span>
                  </button>
                )}
              </nav>
            </div>

            <div className="p-4 border-t border-[#EADFCB] space-y-2.5 bg-[#FFF7E9]">
              <a
                href={`https://wa.me/${storeSettings.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{formatWaPhoneDisplay(storeSettings.whatsappNumber)}</span>
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-6">
        {(storeSettings.announcementEn || storeSettings.announcementHi) && (
          <div className="mb-4 rounded-2xl border border-[#FFD9AE] bg-white px-4 py-2.5 shadow-sm text-xs sm:text-sm font-semibold text-[#092C68] flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-[#FF8500] text-white text-[11px] font-bold shrink-0">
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
            className="mb-4 sm:mb-6 rounded-2xl border-2 border-[#FF8500] bg-white px-4 py-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] text-[#FF8500] flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="text-xs sm:text-sm text-[#092C68] leading-snug">
                <div className="font-display font-extrabold">
                  {lang === 'hi' ? 'ऑर्डरिंग अस्थायी रूप से बंद है' : 'Store Ordering Temporarily Paused'}
                </div>
                <p className="text-[#666666] mt-0.5">
                  {lang === 'hi' ? storeSettings.closedMessageHi : storeSettings.closedMessageEn}
                </p>
              </div>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-3.5 py-2 rounded-xl bg-[#092C68] text-white text-xs font-bold shrink-0 self-start sm:self-center cursor-pointer"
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
            restaurantCount={liveRestaurants.length}
            groceryCount={homeGroceryCount}
            isSignedIn={Boolean(user)}
            onSelectRestaurants={handleSelectRestaurants}
            onSelectGrocery={handleSelectGrocery}
            onOpenHowToOrder={handleOpenHow}
            onOpenLogin={onOpenLogin}
            homepageBannerAds={homepageBannerAds}
            featuredProductAds={featuredProductAds}
            featuredRestaurantAds={featuredRestaurantAds}
            liveRestaurants={liveRestaurants}
            cart={cart}
            onTrackAdImpression={trackAdImpression}
            onTrackAdClick={trackAdClick}
            onAddToCart={addToCart}
            onChangeQty={changeQty}
            onSelectRestaurantById={handleSelectRestaurantById}
            onOpenSponsoredItem={handleOpenSponsoredItem}
          />
        )}

        {/* RESTAURANTS VIEW */}
        {view.v === 'rests' && (
          <div className="space-y-4 sm:space-y-5 nm-fade-up">
            {/* Mobile Promo Banner + 2-Column Restaurant Grid */}
            <MobilePromoBanner
              variant="restaurant"
              lang={lang}
              storeSettings={storeSettings}
              restaurantCount={liveRestaurants.length}
              onAction={() => {
                if (liveRestaurants[0]) {
                  navigate({ v: 'shop', s: liveRestaurants[0].id });
                }
              }}
            />

            <div className="flex items-center justify-between gap-2">
              <h1 className="font-display text-xl sm:text-3xl font-extrabold text-[#10254A] md:text-[#092C68]">
                {t('chooseRest')}
              </h1>
              <span className="md:hidden text-xs font-bold text-[#777777] tabular-nums">
                {countLabel(filteredMobileRestaurants.length, 'restaurant')}
              </span>
            </div>

            {filteredMobileRestaurants.length === 0 ? (
              <div className="md:hidden bg-white rounded-2xl border border-[#EADFCB] p-6 text-center text-sm text-[#777777]">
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
                  navigate({ v: 'shop', s: restId });
                }}
              />
            )}

            {/* Desktop Restaurant Cards */}
            <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {liveRestaurants.map((r) => {
                const isSponsoredRest = sponsoredRestaurantIds.has(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      const matchedAd = featuredRestaurantAds.find((a) => a.restaurantId === r.id);
                      if (matchedAd) trackAdClick(matchedAd.adId);
                      navigate({ v: 'shop', s: r.id });
                    }}
                    className={`group bg-white border-2 rounded-3xl p-5 text-left shadow-[0_8px_22px_rgba(9,44,104,0.06)] transition-all hover:-translate-y-0.5 cursor-pointer flex items-center justify-between gap-4 ${
                      isSponsoredRest
                        ? 'border-[#FF8500] ring-2 ring-[#FF8500]/15'
                        : r.isOpen
                        ? 'border-[#FFD9AE] hover:border-[#FF8500]'
                        : 'border-red-200 bg-red-50/25 opacity-90'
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
                          className={`w-16 h-16 rounded-full object-cover border border-[#EADFCB] shrink-0 ${
                            r.isOpen ? '' : 'grayscale opacity-70'
                          }`}
                        />
                      ) : (
                        <span className="w-16 h-16 flex items-center justify-center rounded-full bg-[#FFF7E9] text-[#FF8500] border border-[#FFD9AE] shrink-0">
                          <Utensils className="w-7 h-7" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="font-display text-lg font-bold text-[#092C68] truncate">
                            {shopName(r)}
                          </div>
                          {isSponsoredRest && (
                            <span className="px-2 py-0.5 rounded-md bg-[#092C68] text-[#FFBF24] text-[10px] font-extrabold uppercase tracking-wide">
                              {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${
                              r.isOpen
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : 'bg-red-100 text-red-700 border-red-300'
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
                        {r.description && (
                          <p className="text-xs text-[#666666] truncate mt-0.5">
                            {r.description}
                          </p>
                        )}
                        <div className="text-xs sm:text-sm text-[#666666] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span>{r.menu.length ? countLabel(r.menu.length, 'dish') : t('menuSoon')}</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#092C68]">
                            <Clock className="w-3.5 h-3.5 text-[#FF8500]" />
                            <span>
                              {lang === 'hi'
                                ? r.scheduleStatus.scheduleLabelHi
                                : r.scheduleStatus.scheduleLabelEn}
                            </span>
                          </span>
                        </div>
                        {!r.isOpen && (
                          <div className="text-xs font-bold text-red-700 mt-0.5 tabular-nums">
                            {lang === 'hi'
                              ? r.scheduleStatus.nextOpenTimeTextHi
                              : r.scheduleStatus.nextOpenTimeTextEn}
                          </div>
                        )}
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full bg-[#FF8500] text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform"
                    >
                      <ArrowRight className="w-5 h-5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* CATEGORIES PAGE VIEW */}
        {view.v === 'categories' && (
          <CategoriesPageView
            lang={lang}
            groceryCategories={groceryCategories}
            looseCategories={looseGroceryCategories}
            restaurantCategories={restaurantCategoriesList}
            restaurants={liveRestaurants}
            brokenImages={brokenImages}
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
          <div className="bg-white border-2 border-[#EADFCB] rounded-3xl p-8 text-center max-w-lg mx-auto my-8 shadow-sm space-y-4">
            <h2 className="font-display text-xl font-bold text-[#092C68]">
              {lang === 'hi' ? 'दुकान उपलब्ध नहीं है' : 'Shop currently unavailable'}
            </h2>
            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="px-5 py-2.5 rounded-xl bg-[#092C68] text-white text-sm font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'होम पर वापस जाएँ' : 'Back to Home'}
            </button>
          </div>
        )}

        {/* CLOSED RESTAURANT NOTICE BANNER */}
        {view.v === 'shop' && currentShop && currentShop.id !== 'grocery' && !currentShop.isOpen && (
          <div className="mb-4 rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">
                {lang === 'hi'
                  ? `${shopName(currentShop)} अभी बंद है (CLOSED) और ऑर्डर स्वीकार नहीं कर रहा है।`
                  : `${shopName(currentShop)} is currently CLOSED and not accepting orders right now.`}
              </div>
              {currentShop.scheduleStatus && (
                <div className="text-xs font-semibold text-red-800 tabular-nums">
                  {lang === 'hi'
                    ? `${currentShop.scheduleStatus.nextOpenTimeTextHi} · नियमित समय: ${currentShop.scheduleStatus.scheduleLabelHi}`
                    : `${currentShop.scheduleStatus.nextOpenTimeTextEn} · Regular Hours: ${currentShop.scheduleStatus.scheduleLabelEn}`}
                </div>
              )}
            </div>
          </div>
        )}

        {/* DESKTOP RESTAURANT HEADER STATUS BAR */}
        {view.v === 'shop' && currentShop && currentShop.id !== 'grocery' && (
          <div className="hidden md:flex items-center justify-between gap-4 bg-white border border-[#EADFCB] rounded-2xl p-4 mb-5 shadow-sm">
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
                  className="w-12 h-12 rounded-full object-cover border border-[#EADFCB] shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#FFF7E9] text-[#FF8500] border border-[#FFD9AE] flex items-center justify-center shrink-0">
                  <Utensils className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="font-display font-extrabold text-xl text-[#092C68] truncate">
                    {shopName(currentShop)}
                  </h1>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                      currentShop.isOpen
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-red-100 text-red-700 border-red-300'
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
                  <p className="text-xs text-[#666666] truncate mt-0.5">
                    {currentShop.description}
                  </p>
                )}
              </div>
            </div>

            {currentShop.scheduleStatus && (
              <div className="text-right shrink-0 space-y-0.5">
                <div className="text-xs font-bold text-[#092C68] inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#FF8500]" />
                  <span>
                    {lang === 'hi'
                      ? currentShop.scheduleStatus.scheduleLabelHi
                      : currentShop.scheduleStatus.scheduleLabelEn}
                  </span>
                </div>
                <div
                  className={`text-[11px] font-semibold tabular-nums ${
                    currentShop.isOpen ? 'text-emerald-700' : 'text-red-700'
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

        {/* SHOP COMING SOON */}
        {view.v === 'shop' && currentShop && !currentShop.menu.length && (
          <div className="bg-white border-2 border-[#EADFCB] rounded-3xl p-8 text-center max-w-lg mx-auto my-8 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-[#FFF7E9] text-[#FF8500] flex items-center justify-center mx-auto mb-4">
              <Utensils className="w-8 h-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#092C68] mb-1">
              {currentShop.id === 'grocery'
                ? t('grocSoonT')
                : t('menuSoonT').replace('{n}', shopName(currentShop))}
            </h2>
            <p className="text-sm text-[#666666]">{t('checkBack')}</p>
          </div>
        )}

        {/* MOBILE MODERN SHOPPING INTERFACE (< 768px) */}
        {view.v === 'shop' && currentShop && currentShop.menu.length > 0 && (
          <div className="md:hidden space-y-4 nm-fade-up">
            {/* Restaurant Cover / Header Card (when viewing a Restaurant) */}
            {currentShop.id !== 'grocery' && (
              <div className="bg-white rounded-2xl border border-[#EADFCB] overflow-hidden shadow-sm">
                {currentShop.coverImageUrl && !brokenImages[`mcover_${currentShop.id}`] && (
                  <div className="w-full h-32 bg-[#FFF8F0] overflow-hidden">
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
                      className="w-12 h-12 rounded-full object-cover border border-[#EADFCB] shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#FFF8F0] text-[#FF8500] flex items-center justify-center shrink-0">
                      <Utensils className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="font-display font-extrabold text-base text-[#10254A] truncate">
                        {shopName(currentShop)}
                      </h1>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                          currentShop.isOpen
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-red-100 text-red-700 border-red-300'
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
                      <p className="text-[11px] font-bold text-[#092C68] mt-0.5 inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3 text-[#FF8500] shrink-0" />
                        <span>
                          {lang === 'hi'
                            ? currentShop.scheduleStatus.scheduleLabelHi
                            : currentShop.scheduleStatus.scheduleLabelEn}
                        </span>
                      </p>
                    )}
                    {(currentShop.description || currentShop.address) && (
                      <p className="text-xs text-[#777777] truncate mt-0.5">
                        {currentShop.description || currentShop.address}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Mobile Promotional Banner */}
            <MobilePromoBanner
              variant={currentShop.id === 'grocery' ? 'grocery' : 'restaurant'}
              lang={lang}
              storeSettings={storeSettings}
              restaurantCount={liveRestaurants.length}
              onAction={() => {
                mobileProductsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            {/* Custom Grocery List Collapsible Card (Preserved on Mobile Grocery) */}
            {currentShop.id === 'grocery' && (
              <div className="bg-white rounded-2xl border border-[#EADFCB] overflow-hidden shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowMobileCustomBox((p) => !p)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-display font-bold text-xs text-[#218838]">
                    + {t('customTitle')}
                  </span>
                  <span className="text-[11px] font-bold text-[#102D63]">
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
                  <div className="px-3.5 pb-3.5 pt-1 border-t border-[#EADFCB]">
                    <p className="text-[11px] text-[#777777] mb-2">{t('customHint')}</p>
                    <textarea
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      placeholder={t('customPh')}
                      rows={3}
                      className="w-full p-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF8F0] text-sm text-[#10254A] outline-none focus:border-[#218838]"
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#218838]">{customMsg}</span>
                      <button
                        type="button"
                        onClick={handleAddCustomList}
                        className="px-4 py-2 rounded-xl bg-[#218838] text-white text-xs font-bold cursor-pointer"
                      >
                        {t('customBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Category Image Cards Grid (Dual Sections inside Grocery: Loose Essentials + Packaged Grocery) */}
            {!view.c && !searchQuery.trim() ? (
              <div ref={mobileProductsSectionRef} className="space-y-5">
                {currentShop.id === 'grocery' && looseGroceryCategories.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display font-extrabold text-base text-[#10254A]">
                          {lang === 'hi'
                            ? 'खुला किराना और दैनिक सामान'
                            : 'Loose Grocery & Daily Essentials'}
                        </h2>
                        <p className="text-[11px] text-[#777777]">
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
                            className="bg-white rounded-2xl border-2 border-[#FFD9AE] hover:border-[#FF8500] overflow-hidden text-center shadow-[0_6px_16px_rgba(16,45,99,0.06)] active:scale-[0.98] transition-all cursor-pointer flex flex-col"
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
                                className="w-full aspect-[4/3] object-cover bg-[#FFF8F0]"
                              />
                            ) : (
                              <div className="w-full aspect-[4/3] bg-[#FFF8F0] flex items-center justify-center text-3xl">
                                {cat.emoji || '🌾'}
                              </div>
                            )}
                            <div className="p-2.5 flex-1 flex flex-col justify-center">
                              <div className="font-display font-bold text-[13px] text-[#10254A] leading-snug line-clamp-2">
                                {label}
                              </div>
                              <div className="text-[11px] text-[#777777] mt-0.5 tabular-nums">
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
                    <h2 className="font-display font-extrabold text-base text-[#10254A]">
                      {currentShop.id === 'grocery'
                        ? lang === 'hi'
                          ? 'पैकेज्ड किराना'
                          : 'Packaged Grocery'
                        : t('chooseCat')}
                    </h2>
                    <span className="text-xs font-bold text-[#777777] tabular-nums">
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
                          onClick={() => navigate({ v: 'shop', s: currentShop.id, c: cat })}
                          className="bg-white rounded-2xl border border-[#EADFCB] hover:border-[#102D63] overflow-hidden text-center shadow-[0_6px_16px_rgba(16,45,99,0.06)] active:scale-[0.98] transition-all cursor-pointer flex flex-col"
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
                              className="w-full aspect-[4/3] object-cover bg-[#FFF8F0]"
                            />
                          ) : (
                            <div className="w-full aspect-[4/3] bg-[#FFF8F0] flex items-center justify-center text-3xl">
                              {EMOJI[cat] || (currentShop.id === 'grocery' ? '🛒' : '🍴')}
                            </div>
                          )}
                          <div className="p-2.5 flex-1 flex flex-col justify-center">
                            <div className="font-display font-bold text-[13px] text-[#10254A] leading-snug line-clamp-2">
                              {label}
                            </div>
                            <div className="text-[11px] text-[#777777] mt-0.5 tabular-nums">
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
                    {view.c && !searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => navigate({ v: 'shop', s: currentShop.id })}
                        aria-label={t('chooseCat')}
                        className="px-2.5 py-1 rounded-xl bg-white border border-[#EADFCB] text-[#102D63] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        <span>{lang === 'hi' ? 'कैटेगरी' : 'Categories'}</span>
                      </button>
                    )}
                    <h2 className="font-display font-extrabold text-base text-[#10254A] truncate">
                      {searchQuery.trim()
                        ? lang === 'hi'
                          ? `"${searchQuery.trim()}"`
                          : `Results for "${searchQuery.trim()}"`
                        : view.c
                        ? catName(view.c, currentShop.id)
                        : t('chooseCat')}
                    </h2>
                  </div>
                  <span className="text-xs font-bold text-[#777777] tabular-nums shrink-0">
                    {countLabel(
                      mobileShopItems.length + mobileLooseItems.length,
                      currentShop.id === 'grocery' ? 'product' : 'dish'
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
                  <div className="bg-white rounded-2xl border border-[#EADFCB] p-6 text-center space-y-2">
                    <p className="text-sm font-medium text-[#777777]">{t('nothing')}</p>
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
                        className="px-4 py-2 rounded-xl bg-[#102D63] text-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'फ़िल्टर साफ़ करें' : 'Clear Filters'}
                      </button>
                    )}
                  </div>
                ) : mobileShopItems.length > 0 ? (
                  <div className="space-y-2.5">
                    {currentShop.id === 'grocery' && mobileLooseItems.length > 0 && (
                      <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#102D63] pt-1">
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
                        const groceryState =
                          currentShop.id === 'grocery' ? getGroceryItemState(m.id) : null;
                        const foodState =
                          currentShop.id !== 'grocery'
                            ? getFoodItemState(currentShop.id, m.id)
                            : null;
                        const isAvailable =
                          currentShop.id === 'grocery'
                            ? Boolean(groceryState?.available)
                            : Boolean(
                                currentShop.isOpen &&
                                  (foodState ? foodState.available && foodState.enabled : true)
                              );
                        const stockNote = groceryState?.stockNote;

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
                            isShopClosed={currentShop.id !== 'grocery' && !currentShop.isOpen}
                            isWishlisted={wishlistSet.has(makeWishlistKey(currentShop.id, m.id))}
                            isSponsored={
                              currentShop.id !== 'grocery' &&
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
                                triggerPhotoPick(pKey);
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

        {/* DESKTOP SHOP CATEGORIES VIEW (>= 768px — Preserved & Enhanced with Dual Grocery Sections) */}
        {view.v === 'shop' && currentShop && currentShop.menu.length > 0 && !view.c && !searchQuery.trim() && (
          <div className="hidden md:block space-y-6">
            {currentShop.id === 'grocery' && (
              <div className="bg-white border-2 border-[#3d7a3a] rounded-2xl p-4 sm:p-5">
                <h2 className="font-display font-bold text-base text-[#0b2a6b]">
                  {t('customTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-[#7a6a5a] mt-1">{t('customHint')}</p>
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder={t('customPh')}
                  rows={3}
                  className="w-full mt-3 p-3 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-sm text-[#2a1d12] outline-none focus:border-[#3d7a3a]"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#3d7a3a]">{customMsg}</span>
                  <button
                    type="button"
                    onClick={handleAddCustomList}
                    className="px-5 py-2.5 rounded-xl bg-[#3d7a3a] text-white text-sm font-bold hover:bg-[#31632e] transition-colors cursor-pointer"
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
                    <h2 className="font-display text-xl font-bold text-[#0b2a6b]">
                      {lang === 'hi'
                        ? 'खुला किराना और दैनिक सामान'
                        : 'Loose Grocery & Daily Essentials'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#666666] mt-0.5">
                      {lang === 'hi'
                        ? 'आलू, प्याज, टमाटर, दाल, चावल, आटा व अन्य ताज़ा सामान वज़न के अनुसार खरीदें'
                        : 'Buy vegetables, grains, flour, sugar, salt & dals by exact weight or quantity'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate({ v: 'shop', s: 'grocery', c: 'LOOSE_ALL' })}
                    className="px-4 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs sm:text-sm font-display font-bold transition-colors cursor-pointer"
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
                        className="bg-white border-2 border-[#FFD9AE] hover:border-[#ff8a00] rounded-2xl overflow-hidden text-center transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col"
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
                            className="w-full aspect-[4/3] object-cover bg-[#fff7ea]"
                          />
                        ) : (
                          <div className="w-full aspect-[4/3] bg-[#fff7ea] flex items-center justify-center text-4xl">
                            {cat.emoji || '🌾'}
                          </div>
                        )}
                        <div className="p-3.5 flex-1 flex flex-col justify-center">
                          <div className="font-display font-bold text-base text-[#0b2a6b] leading-snug">
                            {label}
                          </div>
                          <div className="text-xs sm:text-sm text-[#666666] mt-1">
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
              <h2 className="font-display text-xl font-bold text-[#0b2a6b]">
                {currentShop.id === 'grocery'
                  ? lang === 'hi'
                    ? 'पैकेज्ड किराना'
                    : 'Packaged Grocery'
                  : t('chooseCat')}
              </h2>

              <button
                type="button"
                onClick={() => navigate({ v: 'shop', s: currentShop.id, c: 'ALL' })}
                className="w-full bg-[#ff8a00] hover:bg-[#e57c00] text-white rounded-2xl p-4 text-center font-display font-bold text-base transition-colors cursor-pointer"
              >
                <div>{currentShop.id === 'grocery' ? t('allProd') : t('fullMenu')}</div>
                <div className="text-xs font-normal text-white/90 mt-0.5">
                  {countLabel(
                    currentShop.id === 'grocery'
                      ? currentShop.menu.length + looseGroceryCatalog.length
                      : currentShop.menu.length,
                    currentShop.id === 'grocery' ? 'product' : 'dish'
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
                      onClick={() => navigate({ v: 'shop', s: currentShop.id, c: cat })}
                      className="bg-white border border-[#eadfce] hover:border-[#ff8a00] rounded-2xl overflow-hidden text-center transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col"
                    >
                      {catImage && !brokenImages[imgKey] ? (
                        <img
                          src={catImage}
                          alt={catName(cat, currentShop.id)}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => setBrokenImages((p) => ({ ...p, [imgKey]: true }))}
                          className="w-full aspect-[4/3] object-cover bg-[#fff7ea]"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] bg-[#fff7ea] flex items-center justify-center text-4xl">
                          {EMOJI[cat] || (currentShop.id === 'grocery' ? '🛒' : '🍴')}
                        </div>
                      )}
                      <div className="p-3.5 flex-1 flex flex-col justify-center">
                        <div className="font-display font-bold text-base text-[#0b2a6b] leading-snug">
                          {catName(cat, currentShop.id)}
                        </div>
                        <div className="text-xs sm:text-sm text-[#666666] mt-1">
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
        {view.v === 'shop' && currentShop && (view.c || searchQuery.trim()) && (
          <div className="hidden md:block space-y-6">
            {view.c && view.c !== 'ALL' && !searchQuery.trim() && (
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0b2a6b]">
                {catName(view.c, currentShop.id)}
              </h2>
            )}

            {currentShop.id === 'grocery' && filteredLooseItems.length > 0 && (
              <div className="space-y-3">
                {!isViewingLooseOnly && (
                  <h3 className="font-display font-extrabold text-base text-[#0b2a6b]">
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
              <p className="text-base text-[#7a6a5a] py-8 text-center bg-white rounded-2xl border border-[#eadfce]">
                {t('nothing')}
              </p>
            ) : filteredItems.length > 0 ? (
              <div className="space-y-3">
                {currentShop.id === 'grocery' && filteredLooseItems.length > 0 && (
                  <h3 className="font-display font-extrabold text-base text-[#0b2a6b]">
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
                  const groceryState =
                    currentShop.id === 'grocery' ? getGroceryItemState(m.id) : null;
                  const foodState =
                    currentShop.id !== 'grocery'
                      ? getFoodItemState(currentShop.id, m.id)
                      : null;
                  const isAvailable =
                    currentShop.id === 'grocery'
                      ? Boolean(groceryState?.available)
                      : Boolean(
                          currentShop.isOpen &&
                            (foodState ? foodState.available && foodState.enabled : true)
                        );
                  const stockNote = groceryState?.stockNote;
                  const regularPrice =
                    'regularPrice' in m ? m.regularPrice : Number(m.f ?? 0);
                  const discountPrice =
                    'discountPrice' in m ? m.discountPrice : undefined;
                  const description =
                    'description' in m ? m.description : undefined;

                  const isTopSponsored =
                    currentShop.id !== 'grocery' && currentShopTopFoodItemIds.has(String(m.id));
                  const matchedTopAd = isTopSponsored
                    ? currentShopTopFoodAds.find((a) => String(a.itemId) === String(m.id))
                    : undefined;

                  return (
                    <div
                      key={m.id}
                      className={`bg-white border rounded-2xl p-3.5 flex items-center gap-3.5 ${
                        isTopSponsored
                          ? 'border-[#FF8500] ring-1 ring-[#FF8500]/20'
                          : isAvailable
                          ? 'border-[#eadfce]'
                          : 'border-red-200 bg-red-50/35 opacity-85'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (matchedTopAd) trackAdClick(matchedTopAd.adId);
                          if (!photo || brokenImages[imgKey]) {
                            triggerPhotoPick(pKey);
                          } else {
                            setPreviewItem({ shopId: currentShop.id, item: m, photo });
                          }
                        }}
                        className={`w-20 h-20 rounded-xl shrink-0 overflow-hidden flex flex-col items-center justify-center cursor-pointer ${
                          photo && !brokenImages[imgKey]
                            ? 'bg-white border border-[#EADFCB]/80 p-1'
                            : 'border-2 border-dashed border-[#ff8a00] bg-[#fff3e0] text-[#ff8a00] text-[11px] font-semibold'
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
                            className={`w-full h-full object-contain rounded-lg ${
                              isAvailable ? '' : 'grayscale opacity-65'
                            }`}
                          />
                        ) : (
                          <>
                            <span className="text-lg">📷</span>
                            <span>{t('addPhoto')}</span>
                          </>
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div className="font-display font-bold text-[15px] sm:text-base text-[#092C68] leading-snug">
                            {dishName(currentShop, m)}
                          </div>
                          {isTopSponsored && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#092C68] text-[#FFBF24] text-[10px] font-extrabold uppercase tracking-wide shrink-0">
                              {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                            </span>
                          )}
                        </div>
                        {description && (
                          <p className="text-[11px] text-[#666666] line-clamp-1 mt-0.5">
                            {description}
                          </p>
                        )}
                        <div className="text-sm font-semibold text-[#555555] mt-1 tabular-nums flex flex-wrap items-center gap-1.5">
                          {(() => {
                            const displayMetrics =
                              currentShop.id !== 'grocery'
                                ? getDisplayPriceMetrics(
                                    'displayPrice' in m ? m.displayPrice : undefined,
                                    m.f
                                  )
                                : null;

                            if (m.h) {
                              return (
                                <>
                                  {m.u && <span>{m.u}</span>}
                                  {displayMetrics && (
                                    <span className="inline-flex items-center gap-1.5 flex-wrap">
                                      <span className="line-through text-xs text-[#999999]">
                                        ₹{formatRupeeAmount(displayMetrics.displayPrice)}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold leading-none">
                                        {displayMetrics.discountPercent}% OFF
                                      </span>
                                      <span className="text-[11px] font-bold text-emerald-700">
                                        {lang === 'hi'
                                          ? `₹${formatRupeeAmount(displayMetrics.savedAmount)} की बचत`
                                          : `Save ₹${formatRupeeAmount(displayMetrics.savedAmount)}`}
                                      </span>
                                    </span>
                                  )}
                                </>
                              );
                            }

                            if (displayMetrics) {
                              return (
                                <>
                                  {m.u && <span>{m.u} ·</span>}
                                  <span className="inline-flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[#092C68] font-extrabold text-base">
                                      ₹{formatRupeeAmount(displayMetrics.sellingPrice)}
                                    </span>
                                    <span className="line-through text-xs text-[#999999]">
                                      ₹{formatRupeeAmount(displayMetrics.displayPrice)}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold leading-none">
                                      {displayMetrics.discountPercent}% OFF
                                    </span>
                                    <span className="text-[11px] font-bold text-emerald-700">
                                      {lang === 'hi'
                                        ? `₹${formatRupeeAmount(displayMetrics.savedAmount)} की बचत`
                                        : `Save ₹${formatRupeeAmount(displayMetrics.savedAmount)}`}
                                    </span>
                                  </span>
                                </>
                              );
                            }

                            return (
                              <>
                                {m.u && <span>{m.u} ·</span>}
                                {discountPrice !== undefined && discountPrice < regularPrice ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className="text-[#092C68] font-bold">₹{discountPrice}</span>
                                    <span className="line-through text-xs text-[#999999]">
                                      ₹{regularPrice}
                                    </span>
                                  </span>
                                ) : (
                                  <span>
                                    {m.f !== null && m.f !== undefined ? `₹${m.f}` : t('priceTBD')}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                          {m.needsPriceReview && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {lang === 'hi' ? 'कीमत समीक्षा के लिए चिह्नित' : 'Price needs review'}
                            </span>
                          )}
                        </div>
                        {m.priceNote && (
                          <div className="text-[11px] text-[#7a6a5a] mt-0.5 leading-snug">
                            {m.priceNote}
                          </div>
                        )}
                        {stockNote && (
                          <div className="text-xs font-medium text-[#1685E8] mt-0.5 truncate">
                            {stockNote}
                          </div>
                        )}
                        {!isAvailable && (
                          <div className="text-xs font-bold text-red-700 mt-0.5">
                            {currentShop.id !== 'grocery' && !currentShop.isOpen
                              ? lang === 'hi'
                                ? 'रेस्टोरेंट बंद है'
                                : 'Restaurant Closed'
                              : lang === 'hi'
                              ? 'स्टॉक खत्म'
                              : 'Out of Stock'}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5 items-end shrink-0">
                        {!isAvailable ? (
                          <span className="px-3 py-1.5 rounded-lg bg-red-100 text-red-700 text-xs font-bold whitespace-nowrap">
                            {lang === 'hi' ? 'उपलब्ध नहीं' : 'Unavailable'}
                          </span>
                        ) : m.h ? (
                          <>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Half')}
                              className="px-3 py-1.5 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('half')} ₹{m.h} {halfQty > 0 ? `(${halfQty})` : '+'}
                            </button>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Full')}
                              className="px-3 py-1.5 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('full')} ₹{m.f} {fullQty > 0 ? `(${fullQty})` : '+'}
                            </button>
                          </>
                        ) : fullQty > 0 ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, -1)}
                              className="w-9 h-9 rounded-lg border border-[#ff8a00] text-[#ff8a00] font-bold flex items-center justify-center cursor-pointer"
                            >
                              −
                            </button>
                            <span className="text-sm sm:text-base font-bold tabular-nums w-5 text-center">
                              {fullQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, 1)}
                              className="w-9 h-9 rounded-lg border border-[#ff8a00] text-[#ff8a00] font-bold flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(itemKey, 'Full')}
                            className="px-3.5 py-2 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
                          >
                            {t('add')}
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
        onOpenHowToOrder={() => setShowHow(true)}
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
        <div className="hidden md:block fixed left-0 right-0 bottom-0 z-30 bg-white border-t border-[#EADFCB] px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(9,44,104,0.08)]">
          <button
            type="button"
            onClick={() => setShowCart(true)}
            className="w-full max-w-xl mx-auto flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#092C68] text-white font-display font-bold text-sm sm:text-base hover:bg-[#072152] transition-colors tabular-nums cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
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
            className="w-full h-11 px-4 rounded-2xl bg-[#102D63] hover:bg-[#173C78] text-white font-display font-bold text-xs flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(16,45,99,0.28)] cursor-pointer"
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
            ? (cat) => navigate({ v: 'shop', s: currentShop.id, c: cat })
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
          className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCart(false);
          }}
        >
          <div className="bg-[#fffaf3] w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#eadfce] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg text-[#0b2a6b]">
                {t('yourOrder')}
              </h3>
              <button
                type="button"
                onClick={() => setShowCart(false)}
                className="p-1.5 text-[#7a6a5a] hover:text-[#2a1d12] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {Object.entries(groupedCart).map(([sid, keys]) => {
              const sh = liveShops[sid] || { id: sid, name: SHOP_HI[sid] || sid };
              return (
                <div key={sid} className="mb-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#ff8a00] py-1">
                    {shopName(sh)}
                  </div>
                  {keys.map((k) => {
                    const info = cartItemInfoMap.get(k) || getItemInfo(k);
                    const qty = cart[k];
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-3 py-2.5 border-b border-[#eadfce]"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#2a1d12]">
                            {info.displayName}
                          </div>
                          <div className="text-xs text-[#7a6a5a] tabular-nums">
                            {info.custom ? (
                              t('priceTBD')
                            ) : (
                              <>
                                {'displayPrice' in info && info.displayPrice ? (
                                  <span className="line-through text-[#999999] mr-1.5">
                                    ₹{formatRupeeAmount(info.displayPrice)}
                                  </span>
                                ) : null}
                                {`₹${info.price} × ${qty} = ₹${info.price * qty}`}
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => changeQty(k, -1)}
                            className="w-8 h-8 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] font-bold cursor-pointer"
                          >
                            −
                          </button>
                          <span className="w-5 text-center text-sm font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeQty(k, 1)}
                            className="w-8 h-8 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] font-bold cursor-pointer"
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

            {/* Offers & Coupon Code Panel */}
            {activeCustomerOffers.length > 0 && (
              <div className="my-3 p-3 rounded-xl bg-white border border-[#eadfce] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs text-[#0b2a6b] inline-flex items-center gap-1.5">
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
                      className="text-[11px] font-bold text-red-700 underline cursor-pointer"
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
                    className="flex-1 px-3 py-2 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-xs font-bold uppercase text-[#0b2a6b] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCouponCode()}
                    className="px-3.5 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {lang === 'hi' ? 'लागू करें' : 'Apply'}
                  </button>
                </div>

                {couponFeedback && (
                  <p
                    className={`text-[11px] font-semibold ${
                      couponFeedback.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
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
                        className={`w-full p-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-400'
                            : 'bg-[#FFF7E9] border-[#EADFCB] hover:border-[#FF8500]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#092C68] truncate">
                            {offer.couponCode ? `${offer.couponCode} · ` : ''}
                            {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                          </div>
                          <div className="text-[10px] text-[#666666] truncate">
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
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : check.eligible
                              ? 'bg-[#FF8500] text-white'
                              : 'bg-white border border-[#EADFCB] text-[#666666]'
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
              <div className="flex justify-between text-[#7a6a5a]">
                <span>{t('subtotal')}</span>
                <span>₹{totals.subtotal}</span>
              </div>
              {totals.discount > 0 && appliedOffer && (
                <div className="flex justify-between text-emerald-700 font-semibold">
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
              <div className="flex justify-between text-[#7a6a5a] pb-2 border-b border-[#eadfce]">
                <span className="flex items-center gap-1.5">
                  <span>{t('delivery')}</span>
                  {totals.deliverySummary.matchedAreaRule && !totals.deliverySummary.freeDeliveryApplied && (
                    <span className="text-[11px] text-[#1685E8] font-semibold">
                      ({totals.deliverySummary.matchedAreaRule.area})
                    </span>
                  )}
                </span>
                {totals.delivery === 0 ? (
                  <span className="font-bold text-emerald-700">
                    {lang === 'hi' ? 'फ्री डिलीवरी' : 'Free Delivery'}
                  </span>
                ) : (
                  <span>₹{totals.delivery}</span>
                )}
              </div>
              {storeSettings.freeDeliveryThreshold > 0 &&
                !totals.deliverySummary.freeDeliveryApplied &&
                totals.subtotal > 0 && (
                  <p className="text-[11px] font-semibold text-emerald-700">
                    {lang === 'hi'
                      ? `₹${Math.ceil(storeSettings.freeDeliveryThreshold - totals.subtotal)} और जोड़ें और फ्री डिलीवरी पाएं`
                      : `Add ₹${Math.ceil(storeSettings.freeDeliveryThreshold - totals.subtotal)} more for Free Delivery`}
                  </p>
                )}
              <div className="flex justify-between font-display font-bold text-base text-[#0b2a6b] pt-1">
                <span>{t('total')}</span>
                <span>₹{totals.total}</span>
              </div>
            </div>

            <div className="space-y-3 mt-2 bg-white border border-[#eadfce] rounded-xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-xs text-[#0b2a6b]">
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
                      setShareAccountLocation(true);
                    }}
                    className="text-[11px] font-semibold text-[#0b2a6b] underline cursor-pointer"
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={lang === 'hi' ? 'फ़ोन नंबर' : 'Phone Number'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#2a1d12] cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareAccountLocation}
                  onChange={(e) => setShareAccountLocation(e.target.checked)}
                  className="w-4 h-4 accent-[#0b2a6b] rounded"
                />
                <span>
                  {lang === 'hi'
                    ? 'WhatsApp मैसेज में मेरी लोकेशन (गली व मोहल्ला) साझा करें'
                    : 'Share my delivery location (Street & Locality) on WhatsApp'}
                </span>
              </label>

              {shareAccountLocation && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={customerStreet}
                    onChange={(e) => setCustomerStreet(e.target.value)}
                    placeholder={lang === 'hi' ? 'गली / मकान नंबर' : 'Street / House No.'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
                  />
                  <input
                    type="text"
                    value={customerLocality}
                    onChange={(e) => setCustomerLocality(e.target.value)}
                    placeholder={lang === 'hi' ? 'मोहल्ला / क्षेत्र' : 'Locality / Area'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
                  />
                </div>
              )}

              {user && (
                <label className="flex items-center gap-2 text-xs text-[#7a6a5a] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveDetailsToAccount}
                    onChange={(e) => setSaveDetailsToAccount(e.target.checked)}
                    className="w-4 h-4 accent-[#0b2a6b] rounded"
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
            <div className="mt-3 rounded-xl border border-[#eadfce] bg-white p-3">
              <div className="text-[11px] font-bold text-[#3d7a3a] mb-1.5">
                {lang === 'hi' ? 'WhatsApp मैसेज प्रीव्यू' : 'WhatsApp Message Preview'}
              </div>
              <pre className="text-xs text-[#2a1d12] whitespace-pre-wrap font-sans leading-relaxed max-h-36 overflow-y-auto">
                {whatsAppPreviewMsg}
              </pre>
            </div>

            {!user && (
              <div className="mt-3 p-3 rounded-xl bg-white border border-[#eadfce] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#7a6a5a]">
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
                  className="font-bold text-[#0b2a6b] underline shrink-0 cursor-pointer"
                >
                  {lang === 'hi' ? 'साइन इन' : 'Sign in'}
                </button>
              </div>
            )}

            {orderNotice && (
              <p className="mt-2 text-xs font-semibold text-[#3d7a3a]">{orderNotice}</p>
            )}

            {orderErrorNotice && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-semibold text-red-800">
                {orderErrorNotice}
              </div>
            )}

            {unavailableCartKeys.length > 0 && (() => {
              const hasClosedRestaurantItem = unavailableCartKeys.some((k) => {
                const info = cartItemInfoMap.get(k) || getItemInfo(k);
                return info.shop.id !== 'grocery' && !info.shop.isOpen;
              });
              return (
                <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
                  <p className="font-semibold">
                    {hasClosedRestaurantItem
                      ? lang === 'hi'
                        ? 'आपके कार्ट में किसी ऐसे रेस्टोरेंट के आइटम हैं जो अभी बंद (CLOSED) है। कृपया आगे बढ़ने के लिए उन्हें हटाएँ।'
                        : 'Some items in your cart belong to a restaurant that is currently CLOSED. Please remove them to continue.'
                      : lang === 'hi'
                      ? 'आपके कार्ट में कुछ आइटम अभी आउट ऑफ स्टॉक हैं। कृपया आगे बढ़ने के लिए उन्हें हटाएँ।'
                      : 'Some items in your cart just went out of stock. Please remove them to continue.'}
                  </p>
                  <button
                    type="button"
                    onClick={removeUnavailableFromCart}
                    className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-bold text-xs cursor-pointer"
                  >
                    {lang === 'hi' ? 'अनुपलब्ध आइटम हटाएँ' : 'Remove unavailable items'}
                  </button>
                </div>
              );
            })()}

            {!storeSettings.orderingEnabled && (
              <div className="mt-3 p-3 rounded-xl bg-[#FFF3E0] border border-[#FF8500] text-xs text-[#092C68]">
                <span className="font-bold">
                  {lang === 'hi' ? 'स्टोर अभी बंद है: ' : 'Store Paused: '}
                </span>
                <span>
                  {lang === 'hi' ? storeSettings.closedMessageHi : storeSettings.closedMessageEn}
                </span>
              </div>
            )}

            {totals.deliverySummary.belowMinOrder && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-semibold">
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
              className="w-full mt-3 py-3.5 px-4 rounded-xl bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-base transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
            <button
              type="button"
              onClick={() => setShowCart(false)}
              className="w-full mt-2 py-2 text-sm text-[#7a6a5a] hover:text-[#2a1d12] cursor-pointer"
            >
              {t('keep')}
            </button>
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
        const previewAvail = looseItemMatch
          ? (() => {
              const ls = getLooseGroceryItemState(looseItemMatch.id);
              return Boolean(ls ? ls.available && ls.enabled : looseItemMatch.available);
            })()
          : previewItem.shopId === 'grocery'
          ? getGroceryItemState(previewItem.item.id).available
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
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-5 text-center relative shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              aria-label="Close"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-[#092C68]/85 hover:bg-[#092C68] text-white flex items-center justify-center cursor-pointer shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="w-full min-h-[180px] max-h-[60dvh] sm:max-h-[64dvh] rounded-xl bg-[#FBF9F5] border border-[#EADFCB]/80 flex items-center justify-center p-3 mb-3 overflow-hidden">
              {!brokenImages[previewKey] ? (
                <img
                  src={previewItem.photo}
                  alt={previewTitle}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenImages((p) => ({ ...p, [previewKey]: true }))}
                  className="max-w-full max-h-[54dvh] sm:max-h-[58dvh] w-auto h-auto object-contain block rounded-lg"
                />
              ) : (
                <div className="py-10 px-4 text-center text-[#7a6a5a]">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-[#FF8500]" />
                  <p className="text-xs font-medium">
                    {lang === 'hi' ? 'इमेज लोड नहीं हो सकी' : 'Preview image unavailable'}
                  </p>
                </div>
              )}
            </div>
            <div className="font-display font-bold text-base sm:text-lg text-[#0b2a6b]">
              {previewTitle}
            </div>
            {previewDescription && (
              <p className="text-xs text-[#666666] mt-1 leading-relaxed">
                {previewDescription}
              </p>
            )}
            <div className="text-sm text-[#7a6a5a] mt-1 tabular-nums flex items-center justify-center gap-2 flex-wrap">
              {(() => {
                const previewDisplayMetrics =
                  !looseItemMatch && previewItem.shopId !== 'grocery' && stdItem
                    ? getDisplayPriceMetrics(
                        'displayPrice' in stdItem ? stdItem.displayPrice : undefined,
                        stdItem.f
                      )
                    : null;

                if (looseItemMatch) {
                  return discountPrice !== undefined && discountPrice < regularPrice ? (
                    <>
                      <span className="font-bold text-[#092C68]">
                        ₹{formatLoosePrice(discountPrice)} / {looseItemMatch.unit}
                      </span>
                      <span className="line-through text-xs text-[#999999]">
                        ₹{formatLoosePrice(regularPrice)}
                      </span>
                    </>
                  ) : (
                    <span className="font-bold text-[#092C68]">
                      ₹{formatLoosePrice(looseItemMatch.price)} / {looseItemMatch.unit}
                    </span>
                  );
                }

                if (stdItem?.h) {
                  return (
                    <>
                      <span>{`${t('half')} ₹${stdItem.h} · ${t('full')} ₹${stdItem.f}`}</span>
                      {previewDisplayMetrics && (
                        <>
                          <span className="line-through text-xs text-[#999999]">
                            ₹{formatRupeeAmount(previewDisplayMetrics.displayPrice)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold">
                            {previewDisplayMetrics.discountPercent}% OFF
                          </span>
                          <span className="text-xs font-bold text-emerald-700">
                            {lang === 'hi'
                              ? `₹${formatRupeeAmount(previewDisplayMetrics.savedAmount)} की बचत`
                              : `Save ₹${formatRupeeAmount(previewDisplayMetrics.savedAmount)}`}
                          </span>
                        </>
                      )}
                    </>
                  );
                }

                if (previewDisplayMetrics) {
                  return (
                    <>
                      <span className="font-extrabold text-[#092C68] text-base">
                        ₹{formatRupeeAmount(previewDisplayMetrics.sellingPrice)}
                      </span>
                      <span className="line-through text-xs text-[#999999]">
                        ₹{formatRupeeAmount(previewDisplayMetrics.displayPrice)}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold">
                        {previewDisplayMetrics.discountPercent}% OFF
                      </span>
                      <span className="text-xs font-bold text-emerald-700">
                        {lang === 'hi'
                          ? `₹${formatRupeeAmount(previewDisplayMetrics.savedAmount)} की बचत`
                          : `Save ₹${formatRupeeAmount(previewDisplayMetrics.savedAmount)}`}
                      </span>
                    </>
                  );
                }

                if (discountPrice !== undefined && discountPrice < regularPrice) {
                  return (
                    <>
                      <span className="font-bold text-[#092C68]">₹{discountPrice}</span>
                      <span className="line-through text-xs text-[#999999]">₹{regularPrice}</span>
                    </>
                  );
                }

                return (
                  <span>
                    {stdItem?.f !== null && stdItem?.f !== undefined
                      ? `₹${stdItem.f}`
                      : t('priceTBD')}
                  </span>
                );
              })()}
            </div>
            {stdItem?.needsPriceReview && (
              <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {lang === 'hi' ? 'कीमत समीक्षा के लिए चिह्नित' : 'Flagged for manual price review'}
              </div>
            )}
            {stdItem?.priceNote && (
              <p className="text-xs text-[#666666] mt-1.5 leading-snug">
                {stdItem.priceNote}
              </p>
            )}
            {!previewAvail ? (
              <div className="w-full mt-4 py-2.5 rounded-xl bg-red-100 text-red-700 font-display font-bold text-sm">
                {previewItem.shopId !== 'grocery' && previewShop && !previewShop.isOpen
                  ? lang === 'hi'
                    ? 'यह रेस्टोरेंट अभी बंद है'
                    : 'Restaurant Currently Closed'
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
                className="w-full mt-4 py-2.5 rounded-xl bg-[#ff8a00] text-white font-display font-bold text-sm hover:bg-[#e57c00] cursor-pointer"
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
                className="w-full mt-4 py-2.5 rounded-xl bg-[#ff8a00] text-white font-display font-bold text-sm hover:bg-[#e57c00] cursor-pointer"
              >
                {stdItem?.h ? t('addFull') : t('add')}
              </button>
            )}
          </div>
        </div>
        );
      })()}

      {/* How To Order Modal */}
      {showHow && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowHow(false);
              try {
                localStorage.setItem('nm_help_seen', '1');
              } catch {
                // ignore
              }
            }
          }}
        >
          <div className="bg-[#FFF7E9] rounded-2xl sm:rounded-3xl max-w-md w-full max-h-[88dvh] overflow-y-auto border border-[#EADFCB] shadow-2xl nm-fade-up">
            <div className="relative w-full aspect-[16/9] bg-[#DFF0FF] overflow-hidden">
              <img
                src={scooterDeliveryImg}
                alt={lang === 'hi' ? 'नागरी मार्ट डिलीवरी' : 'NagriMart delivery'}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center block"
              />
              <button
                type="button"
                onClick={() => setShowHow(false)}
                aria-label="Close"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#092C68]/80 text-white flex items-center justify-center hover:bg-[#092C68] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <h3 className="font-display text-xl font-extrabold text-[#092C68]">
                {lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order?'}
              </h3>
              <p className="text-xs text-[#666666] mt-0.5 mb-4">{t('howSub')}</p>
              <div className="space-y-3">
                {[
                  [t('s1t'), t('s1d')],
                  [t('s2t'), t('s2d')],
                  [t('s3t'), t('s3d')],
                  [t('s4t'), t('s4d')],
                  [t('s5t'), t('s5d')],
                ].map(([title, desc], idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 pb-3 border-b border-[#EADFCB] last:border-0"
                  >
                    <div className="w-7 h-7 rounded-full bg-[#FF8500] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </div>
                    <div className="text-xs sm:text-sm leading-relaxed">
                      <div className="font-display font-bold text-[#092C68]">{title}</div>
                      <div className="text-[#444444] mt-0.5">
                      {desc.split(/(<em>.*?<\/em>)/g).map((part, i) =>
                        part.startsWith('<em>') && part.endsWith('</em>') ? (
                          <strong key={i} className="font-semibold text-[#0b2a6b]">
                            {part.slice(4, -5)}
                          </strong>
                        ) : (
                          <React.Fragment key={i}>{part}</React.Fragment>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
              <button
                type="button"
                onClick={() => {
                  setShowHow(false);
                  try {
                    localStorage.setItem('nm_help_seen', '1');
                  } catch {
                    // ignore
                  }
                }}
                className="w-full mt-4 py-3 rounded-xl bg-[#092C68] text-white font-display font-bold text-sm hover:bg-[#072152] cursor-pointer"
              >
                {t('gotIt')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
