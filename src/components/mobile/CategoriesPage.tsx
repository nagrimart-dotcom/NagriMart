import React from 'react';
import {
  ChevronRight,
  Search,
  ShoppingBag,
  Store,
  Utensils,
  X,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import type {
  LiveCategoryItem,
  LiveRestaurant,
  LiveRestaurantFood,
  LooseCategorySummary,
  StreetFoodCatalogItem,
  LiveStreetFoodVendor,
} from '../../contexts/StoreConfigContext';
import { CAT_HI, DISH_HI, EMOJI } from '../../data/nagriData';
import { resolveRestaurantDisplayRegularPrice } from '../../utils/displayPrice';
import { FoodDietBadgeOverlay } from '../FoodDietBadgeOverlay';
import type { MobileFilterState } from './MobileShoppingViews';

type CategoriesScopeTab = 'grocery' | 'street_food' | 'restaurant';

interface CombinedRestaurantDishEntry {
  key: string;
  rest: LiveRestaurant;
  item: LiveRestaurantFood;
  displayName: string;
  restDisplayName: string;
  categoryLabel: string;
  photo: string;
  isRestaurantOpen: boolean;
  isInStock: boolean;
  isAvailable: boolean;
  sellingPrice: number | null;
  regularPrice: number | undefined;
  halfPrice: number | undefined;
  halfRegularPrice: number | undefined;
  discountBadgeText?: string;
}

export interface CategoriesPageProps {
  lang: LangCode;
  groceryCategories: LiveCategoryItem[];
  looseCategories?: LooseCategorySummary[];
  streetFoodCategories?: LiveCategoryItem[];
  streetFoodCatalog?: StreetFoodCatalogItem[];
  streetFoodVendors?: LiveStreetFoodVendor[];
  restaurants: LiveRestaurant[];
  nonVegSectionEnabled?: boolean;
  catalogLoading?: boolean;
  brokenImages: Record<string, boolean>;
  localPhotos?: Record<string, string>;
  searchQuery?: string;
  mobileFilter?: MobileFilterState;
  getFoodItemState?: (
    restaurantId: string,
    itemId: string | number
  ) => { available: boolean; enabled: boolean } | null | undefined;
  onSearchChange?: (q: string) => void;
  onImageError: (key: string) => void;
  onSelectCategory: (shopId: string, categoryName: string) => void;
  onOpenProductPreview: (
    shopId: string,
    item: LiveRestaurantFood,
    photo?: string
  ) => void;
}

export const CategoriesPage = React.memo(function CategoriesPage({
  lang,
  groceryCategories,
  looseCategories = [],
  streetFoodCategories = [],
  streetFoodCatalog = [],
  streetFoodVendors = [],
  restaurants,
  nonVegSectionEnabled = true,
  catalogLoading = false,
  brokenImages,
  localPhotos = {},
  searchQuery = '',
  mobileFilter,
  getFoodItemState,
  onSearchChange,
  onImageError,
  onSelectCategory,
  onOpenProductPreview,
}: CategoriesPageProps) {
  const [scopeTab, setScopeTab] = React.useState<CategoriesScopeTab>('grocery');
  const [selectedDishCategory, setSelectedDishCategory] = React.useState<string>('ALL');

  const q = searchQuery.trim().toLowerCase();

  // 1. Loose & Packaged Grocery Categories
  const activeLooseCats = React.useMemo(
    () =>
      looseCategories.filter((c) => {
        if (!q) return true;
        return `${c.name} ${c.nameHi || ''}`.toLowerCase().includes(q);
      }),
    [looseCategories, q]
  );

  const activeGrocCats = React.useMemo(
    () =>
      groceryCategories.filter((c) => {
        if (!c.enabled || c.deleted || c.itemCount <= 0) return false;
        if (!q) return true;
        const hi = c.nameHi || CAT_HI[c.name] || '';
        return `${c.name} ${hi}`.toLowerCase().includes(q);
      }),
    [groceryCategories, q]
  );

  const totalGroceryCategoryCount = activeLooseCats.length + activeGrocCats.length;

  // 2. Street Food Categories with real fallback images & live vendor availability stats
  const vendorAvailabilityMap = React.useMemo(() => {
    const map = new Map<string, boolean>();
    for (const v of streetFoodVendors) {
      map.set(v.vendorId, Boolean(v.available && v.enabled && v.scheduleStatus.isOpen));
    }
    return map;
  }, [streetFoodVendors]);

  const streetFoodCategoryStats = React.useMemo(() => {
    const stats = new Map<
      string,
      { fallbackImg?: string; liveAvailableCount: number; totalEnabledCount: number }
    >();
    for (const item of streetFoodCatalog) {
      if (!item.enabled || item.deleted) continue;
      const catKey = (item.rawCategory || item.c || '').toLowerCase();
      if (!catKey) continue;
      const prev = stats.get(catKey) || { liveAvailableCount: 0, totalEnabledCount: 0 };
      prev.totalEnabledCount += 1;
      if (!prev.fallbackImg && item.imageUrl) {
        prev.fallbackImg = item.imageUrl;
      }
      const vendorOpen = item.vendorId ? (vendorAvailabilityMap.get(item.vendorId) ?? true) : false;
      const isLive = Boolean(!item.isMasterUnassigned && item.available && vendorOpen);
      if (isLive) {
        prev.liveAvailableCount += 1;
      }
      stats.set(catKey, prev);
    }
    return stats;
  }, [streetFoodCatalog, vendorAvailabilityMap]);

  const activeStreetFoodCats = React.useMemo(() => {
    return streetFoodCategories
      .filter((c) => {
        if (!c.enabled || c.deleted) return false;
        if (!q) return true;
        const hi = c.nameHi || CAT_HI[c.name] || '';
        return `${c.name} ${hi} ${c.sourceName}`.toLowerCase().includes(q);
      })
      .map((c) => {
        const keyA = c.name.toLowerCase();
        const keyB = c.sourceName.toLowerCase();
        const stat = streetFoodCategoryStats.get(keyB) || streetFoodCategoryStats.get(keyA);
        return {
          ...c,
          resolvedImage: c.imageUrl || stat?.fallbackImg,
          liveAvailableCount: stat?.liveAvailableCount ?? 0,
        };
      });
  }, [streetFoodCategories, streetFoodCategoryStats, q]);

  // 3. Combined All-Restaurants Product Grid
  const allRestaurantDishes = React.useMemo<CombinedRestaurantDishEntry[]>(() => {
    const entries: CombinedRestaurantDishEntry[] = [];
    for (const rest of restaurants) {
      if (!rest.enabled) continue;
      for (const item of rest.menu) {
        if (item.deleted || !item.enabled) continue;
        if (!nonVegSectionEnabled && item.vegClassification === 'non_veg') continue;

        const fs = getFoodItemState ? getFoodItemState(rest.id, item.id) : undefined;
        const isInStock = fs ? fs.available && fs.enabled : Boolean(item.available && item.enabled);
        const isRestaurantOpen = Boolean(rest.isOpen);
        const isAvailable = isRestaurantOpen && isInStock;

        const displayName =
          lang === 'hi'
            ? (rest.id === 'fv' && DISH_HI[String(item.id)]) || item.nh || item.n
            : item.n;
        const restDisplayName = lang === 'hi' ? rest.nameHi || rest.name : rest.name;
        const categoryLabel =
          lang === 'hi' ? CAT_HI[item.c] || item.c : item.c;

        if (q) {
          const searchBlob = `${item.n} ${item.nh || ''} ${displayName} ${item.c} ${categoryLabel} ${rest.name} ${rest.nameHi || ''}`.toLowerCase();
          if (!searchBlob.includes(q)) continue;
        }

        const pKey = `${rest.id}:${item.id}`;
        const photo = localPhotos[pKey] || item.imageUrl || rest.photos[String(item.id)] || '';

        const hasDiscount =
          item.discountPrice !== undefined && item.discountPrice < item.regularPrice;
        const sellingPrice = hasDiscount
          ? item.discountPrice!
          : item.f !== null && item.f !== undefined
          ? item.f
          : item.h !== undefined
          ? item.h
          : null;

        const regularPrice = resolveRestaurantDisplayRegularPrice({
          sellingPrice,
          manualRegularPrice: item.regularPrice,
          manualDiscountPrice: item.discountPrice,
          globalRegularPrice: item.globalRegularPrice,
        });

        const halfPriceValue = typeof item.h === 'number' ? item.h : undefined;
        const halfRegularPrice =
          halfPriceValue !== undefined &&
          typeof item.globalHalfRegularPrice === 'number' &&
          item.globalHalfRegularPrice > halfPriceValue
            ? item.globalHalfRegularPrice
            : undefined;

        let discountBadgeText: string | undefined;
        if (
          regularPrice !== undefined &&
          sellingPrice !== null &&
          regularPrice > sellingPrice
        ) {
          const pct = Math.round(((regularPrice - sellingPrice) / regularPrice) * 100);
          if (pct >= 5) {
            discountBadgeText = `${pct}% OFF`;
          }
        }

        if (mobileFilter?.inStockOnly && !isAvailable) continue;
        if (mobileFilter?.discountedOnly && !(regularPrice !== undefined && sellingPrice !== null && regularPrice > sellingPrice)) {
          continue;
        }

        entries.push({
          key: pKey,
          rest,
          item,
          displayName,
          restDisplayName,
          categoryLabel,
          photo,
          isRestaurantOpen,
          isInStock,
          isAvailable,
          sellingPrice,
          regularPrice,
          halfPrice: halfPriceValue,
          halfRegularPrice,
          discountBadgeText,
        });
      }
    }

    if (mobileFilter?.sortBy === 'price_asc') {
      entries.sort((a, b) => (a.sellingPrice ?? 999999) - (b.sellingPrice ?? 999999));
    } else if (mobileFilter?.sortBy === 'price_desc') {
      entries.sort((a, b) => (b.sellingPrice ?? -1) - (a.sellingPrice ?? -1));
    } else {
      // Available items from open restaurants appear first while preserving natural restaurant order
      entries.sort((a, b) => Number(b.isAvailable) - Number(a.isAvailable));
    }

    return entries;
  }, [
    restaurants,
    nonVegSectionEnabled,
    getFoodItemState,
    lang,
    q,
    localPhotos,
    mobileFilter,
  ]);

  const restaurantDishCategories = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of allRestaurantDishes) {
      const c = d.item.c;
      counts.set(c, (counts.get(c) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [allRestaurantDishes]);

  const effectiveSelectedDishCategory =
    selectedDishCategory === 'ALL' ||
    restaurantDishCategories.some((c) => c.name === selectedDishCategory)
      ? selectedDishCategory
      : 'ALL';

  const visibleRestaurantDishes = React.useMemo(() => {
    if (effectiveSelectedDishCategory === 'ALL') return allRestaurantDishes;
    return allRestaurantDishes.filter((d) => d.item.c === effectiveSelectedDishCategory);
  }, [allRestaurantDishes, effectiveSelectedDishCategory]);

  return (
    <div className="space-y-4 sm:space-y-5 nm-fade-up">
      {/* Page Title & Subtitle Header */}
      <div className="rounded-[24px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#092558] dark:text-white">
                {lang === 'hi' ? 'सभी कैटेगरी' : 'Categories'}
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] dark:bg-[#2A2013] text-[#92400E] dark:text-[#FFBF24] border border-[#FDE68A] dark:border-[#63502A] tabular-nums">
                {scopeTab === 'grocery'
                  ? `${totalGroceryCategoryCount} ${lang === 'hi' ? 'कैटेगरी' : 'categories'}`
                  : scopeTab === 'street_food'
                  ? `${activeStreetFoodCats.length} ${lang === 'hi' ? 'कैटेगरी' : 'categories'}`
                  : `${visibleRestaurantDishes.length} ${lang === 'hi' ? 'व्यंजन' : 'dishes'}`}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
              {lang === 'hi'
                ? 'किराना, स्ट्रीट फूड और रेस्टोरेंट की हमारी विस्तृत रेंज देखें।'
                : 'Browse from our wide range.'}
            </p>
          </div>

          {q && onSearchChange && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#1B2740] border border-[#EAE4D8] dark:border-[#2C4270] text-xs font-semibold text-[#092558] dark:text-slate-200 hover:border-[#D4A44A] transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#D4A44A]" />
              <span className="max-w-[160px] truncate">“{searchQuery.trim()}”</span>
              <X className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400" />
            </button>
          )}
        </div>

        {/* 3 Main Scope Tabs: Grocery | Street Food | Restaurants */}
        <div
          role="tablist"
          aria-label={lang === 'hi' ? 'कैटेगरी सेक्शन' : 'Category sections'}
          className="grid grid-cols-3 gap-1.5 p-1.5 rounded-[18px] bg-[#FAF6EF] dark:bg-[#091120] border border-[#EAE4D8] dark:border-[#1E2B45]"
        >
          {(
            [
              {
                id: 'grocery',
                label: lang === 'hi' ? 'किराना' : 'Grocery',
                count: totalGroceryCategoryCount,
              },
              {
                id: 'street_food',
                label: lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food',
                count: activeStreetFoodCats.length,
              },
              {
                id: 'restaurant',
                label: lang === 'hi' ? 'रेस्टोरेंट' : 'Restaurants',
                count: allRestaurantDishes.length,
              },
            ] as const
          ).map((tab) => {
            const active = scopeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScopeTab(tab.id)}
                className={`min-h-[44px] px-2 sm:px-4 py-2 rounded-[13px] font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#FFBF24] text-[#092558] shadow-sm'
                    : 'text-[#64748B] dark:text-slate-300 hover:text-[#092558] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#131C2E]'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums shrink-0 ${
                    active
                      ? 'bg-[#092558]/12 text-[#092558]'
                      : 'bg-[#EAE4D8]/80 dark:bg-[#1B2740] text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ====================================================================
          TAB 1: GROCERY (4-column image-based grid on mobile)
         ==================================================================== */}
      {scopeTab === 'grocery' && (
        <div className="space-y-5">
          {catalogLoading && totalGroceryCategoryCount === 0 ? (
            <div className="grid grid-cols-3 min-[360px]:grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-[18px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] p-2 space-y-2 animate-pulse"
                >
                  <div className="w-full aspect-square rounded-[14px] bg-[#F3ECE0] dark:bg-[#1B2740]" />
                  <div className="h-3 rounded bg-[#F3ECE0] dark:bg-[#1B2740] w-3/4 mx-auto" />
                </div>
              ))}
            </div>
          ) : totalGroceryCategoryCount === 0 ? (
            <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-8 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-[#D4A44A] mx-auto" />
              <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                {lang === 'hi'
                  ? 'खोज के अनुसार कोई किराना कैटेगरी नहीं मिली।'
                  : 'No matching grocery categories found.'}
              </div>
            </div>
          ) : (
            <>
              {activeLooseCats.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-4 rounded-full bg-[#FFBF24] shrink-0"
                      />
                      <h2 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                        {lang === 'hi'
                          ? 'खुला किराना व दैनिक सामान'
                          : 'Loose Grocery & Daily Essentials'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCategory('grocery', 'LOOSE_ALL')}
                      className="text-xs font-display font-bold text-[#D97706] dark:text-[#FFBF24] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'hi' ? 'सभी देखें →' : 'View all →'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 min-[360px]:grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
                    {activeLooseCats.map((cat) => {
                      const label = lang === 'hi' ? cat.nameHi || cat.name : cat.name;
                      const imgKey = `catpage_lg_${cat.name}`;
                      return (
                        <button
                          key={`loose_${cat.name}`}
                          type="button"
                          onClick={() => onSelectCategory('grocery', cat.name)}
                          className="group rounded-[18px] bg-white dark:bg-[#131C2E] border border-[#E2C896] dark:border-[#63502A] hover:border-[#FFBF24] dark:hover:border-[#FFBF24] p-1.5 sm:p-2 text-center shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer flex flex-col items-center"
                        >
                          <div className="w-full aspect-square rounded-[13px] overflow-hidden bg-[#FAF6EF] dark:bg-[#182235] flex items-center justify-center">
                            {cat.imageUrl && !brokenImages[imgKey] ? (
                              <img
                                src={cat.imageUrl}
                                alt={label}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() => onImageError(imgKey)}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                            ) : (
                              <span className="text-2xl sm:text-3xl">{cat.emoji || '🌾'}</span>
                            )}
                          </div>
                          <div className="w-full pt-1.5 pb-0.5 px-0.5">
                            <div className="font-display font-bold text-[11px] sm:text-xs text-[#092558] dark:text-white leading-tight line-clamp-2">
                              {label}
                            </div>
                            <div className="text-[10px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                              {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {activeGrocCats.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-2 px-0.5">
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-4 rounded-full bg-[#092558] dark:bg-[#FFBF24] shrink-0"
                    />
                    <h2 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
                      {lang === 'hi' ? 'पैकेज्ड किराना' : 'Packaged Grocery'}
                    </h2>
                  </div>

                  <div className="grid grid-cols-3 min-[360px]:grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
                    {activeGrocCats.map((cat) => {
                      const label =
                        lang === 'hi' ? cat.nameHi || CAT_HI[cat.name] || cat.name : cat.name;
                      const imgKey = `catpage_g_${cat.categoryId}`;
                      return (
                        <button
                          key={cat.categoryId}
                          type="button"
                          onClick={() => onSelectCategory('grocery', cat.name)}
                          className="group rounded-[18px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FFBF24] dark:hover:border-[#FFBF24] p-1.5 sm:p-2 text-center shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer flex flex-col items-center"
                        >
                          <div className="w-full aspect-square rounded-[13px] overflow-hidden bg-[#F4F5F7] dark:bg-[#182235] flex items-center justify-center">
                            {cat.imageUrl && !brokenImages[imgKey] ? (
                              <img
                                src={cat.imageUrl}
                                alt={label}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() => onImageError(imgKey)}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                            ) : (
                              <span className="text-2xl sm:text-3xl">
                                {EMOJI[cat.name] || '🛒'}
                              </span>
                            )}
                          </div>
                          <div className="w-full pt-1.5 pb-0.5 px-0.5">
                            <div className="font-display font-bold text-[11px] sm:text-xs text-[#092558] dark:text-white leading-tight line-clamp-2">
                              {label}
                            </div>
                            <div className="text-[10px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                              {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 2: STREET FOOD (Image-based category grid)
         ==================================================================== */}
      {scopeTab === 'street_food' && (
        <div className="space-y-3">
          {activeStreetFoodCats.length === 0 ? (
            <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-8 text-center space-y-2">
              <Utensils className="w-8 h-8 text-[#D4A44A] mx-auto" />
              <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                {lang === 'hi'
                  ? 'कोई स्ट्रीट फूड कैटेगरी नहीं मिली।'
                  : 'No matching street food categories found.'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 min-[360px]:grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
              {activeStreetFoodCats.map((cat) => {
                const label =
                  lang === 'hi' ? cat.nameHi || CAT_HI[cat.name] || cat.name : cat.name;
                const imgKey = `catpage_sf_${cat.categoryId}`;
                const hasLiveItems = cat.liveAvailableCount > 0;
                return (
                  <button
                    key={cat.categoryId}
                    type="button"
                    onClick={() => onSelectCategory('street_food', cat.name)}
                    className="group rounded-[18px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FFBF24] dark:hover:border-[#FFBF24] p-1.5 sm:p-2 text-center shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer flex flex-col items-center"
                  >
                    <div className="w-full aspect-square rounded-[13px] overflow-hidden bg-[#FDF2F8] dark:bg-[#182235] flex items-center justify-center">
                      {cat.resolvedImage && !brokenImages[imgKey] ? (
                        <img
                          src={cat.resolvedImage}
                          alt={label}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => onImageError(imgKey)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <span className="text-2xl sm:text-3xl">
                          {EMOJI[cat.name] || '🧆'}
                        </span>
                      )}
                    </div>
                    <div className="w-full pt-1.5 pb-0.5 px-0.5">
                      <div className="font-display font-bold text-[11px] sm:text-xs text-[#092558] dark:text-white leading-tight line-clamp-2">
                        {label}
                      </div>
                      <div
                        className={`text-[10px] mt-0.5 tabular-nums font-medium ${
                          hasLiveItems
                            ? 'text-[#D97706] dark:text-[#FFBF24]'
                            : 'text-[#64748B] dark:text-slate-400'
                        }`}
                      >
                        {cat.itemCount > 0
                          ? `${cat.itemCount} ${lang === 'hi' ? 'आइटम' : 'items'}`
                          : lang === 'hi'
                          ? 'शीघ्र उपलब्ध'
                          : 'Coming soon'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 3: RESTAURANTS (ALL ACTIVE RESTAURANTS' DISHES COMBINED)
         ==================================================================== */}
      {scopeTab === 'restaurant' && (
        <div className="space-y-3.5">
          {/* Optional Non-Blocking Dish Category Quick Filter */}
          {restaurantDishCategories.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedDishCategory('ALL')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  effectiveSelectedDishCategory === 'ALL'
                    ? 'bg-[#FFBF24] text-[#092558] shadow-xs'
                    : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:border-[#D4A44A]'
                }`}
              >
                {lang === 'hi' ? 'सभी व्यंजन' : 'All Dishes'} ({allRestaurantDishes.length})
              </button>
              {restaurantDishCategories.map((cat) => {
                const active = effectiveSelectedDishCategory === cat.name;
                const label = lang === 'hi' ? CAT_HI[cat.name] || cat.name : cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setSelectedDishCategory(cat.name)}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FFBF24] text-[#092558] shadow-xs'
                        : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:border-[#D4A44A]'
                    }`}
                  >
                    {label} ({cat.count})
                  </button>
                );
              })}
            </div>
          )}

          {visibleRestaurantDishes.length === 0 ? (
            <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-8 text-center space-y-2">
              <Utensils className="w-8 h-8 text-[#D4A44A] mx-auto" />
              <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                {lang === 'hi'
                  ? 'खोज या फ़िल्टर के अनुसार कोई व्यंजन नहीं मिला।'
                  : 'No restaurant dishes match your current search or filter.'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {visibleRestaurantDishes.map((entry) => {
                const imgKey = `catpage_dish_${entry.key}`;
                const hasImg = Boolean(entry.photo) && !brokenImages[imgKey];
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() =>
                      onOpenProductPreview(entry.rest.id, entry.item, entry.photo)
                    }
                    className={`group rounded-[20px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#D4A44A] dark:hover:border-[#FFBF24] overflow-hidden text-left shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99] transition-all flex flex-col cursor-pointer ${
                      !entry.isAvailable ? 'opacity-85' : ''
                    }`}
                  >
                    {/* Dish Image */}
                    <div className="relative w-full aspect-[4/3] bg-[#F3ECE0] dark:bg-[#0C1322] overflow-hidden shrink-0">
                      {hasImg ? (
                        <img
                          src={entry.photo}
                          alt={entry.displayName}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => onImageError(imgKey)}
                          className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 ${
                            !entry.isAvailable ? 'grayscale-[35%]' : ''
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#64748B] dark:text-slate-500">
                          <Utensils className="w-7 h-7 opacity-60" />
                        </div>
                      )}

                      <FoodDietBadgeOverlay
                        classification={entry.item.vegClassification}
                        size="sm"
                        className="absolute bottom-2 left-2"
                      />

                      {/* Single subtle top-right status/offer indicator */}
                      {!entry.isRestaurantOpen ? (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-red-600/95 text-white text-[10px] font-bold">
                          {lang === 'hi' ? 'बंद' : 'Closed'}
                        </span>
                      ) : !entry.isInStock ? (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-900/85 text-white text-[10px] font-bold">
                          {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of stock'}
                        </span>
                      ) : entry.discountBadgeText ? (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold tabular-nums">
                          {entry.discountBadgeText}
                        </span>
                      ) : null}
                    </div>

                    {/* Dish Details */}
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2 w-full">
                      <div className="space-y-1 min-w-0">
                        <div className="font-display font-bold text-[13px] sm:text-sm text-[#092558] dark:text-white leading-snug line-clamp-2">
                          {entry.displayName}
                        </div>

                        <div className="flex items-center gap-1 text-[11px] font-semibold text-[#B45309] dark:text-[#D4A44A] min-w-0">
                          <Store className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {lang === 'hi'
                              ? `से: ${entry.restDisplayName}`
                              : `From: ${entry.restDisplayName}`}
                          </span>
                        </div>
                      </div>

                      <div className="pt-1.5 border-t border-[#EAE4D8]/70 dark:border-[#22304A]/80 flex items-center justify-between gap-1.5">
                        <div className="min-w-0 tabular-nums">
                          {entry.halfPrice !== undefined && entry.sellingPrice !== null ? (
                            <div className="flex items-baseline gap-1 flex-wrap">
                              <span className="font-display font-extrabold text-xs sm:text-sm text-[#092558] dark:text-white">
                                ₹{entry.halfPrice}
                              </span>
                              <span className="text-[10px] text-[#64748B] dark:text-slate-400">
                                / ₹{entry.sellingPrice}
                              </span>
                            </div>
                          ) : entry.sellingPrice !== null ? (
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="font-display font-extrabold text-sm text-[#092558] dark:text-white">
                                ₹{entry.sellingPrice}
                              </span>
                              {entry.regularPrice !== undefined &&
                                entry.regularPrice > entry.sellingPrice && (
                                  <span className="text-[11px] line-through text-[#94A3B8]">
                                    ₹{entry.regularPrice}
                                  </span>
                                )}
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                              {lang === 'hi' ? 'मूल्य तय होगा' : 'Price TBD'}
                            </span>
                          )}
                        </div>

                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-bold shrink-0 ${
                            entry.isAvailable
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          <span>
                            {entry.isAvailable
                              ? lang === 'hi'
                                ? 'उपलब्ध'
                                : 'Available'
                              : !entry.isRestaurantOpen
                              ? lang === 'hi'
                                ? 'रेस्टोरेंट बंद'
                                : 'Closed'
                              : lang === 'hi'
                              ? 'अनुपलब्ध'
                              : 'Unavailable'}
                          </span>
                          <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
