import React from 'react';
import { Search, ShoppingBag, X } from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import type {
  LiveCategoryItem,
  LooseCategorySummary,
} from '../../contexts/StoreConfigContext';
import { CAT_HI, EMOJI } from '../../data/nagriData';

import imgBeverages from '../../assets/images/categories/beverages.jpg';
import imgBiscuitsCookies from '../../assets/images/categories/biscuits_cookies.jpg';
import imgChocolates from '../../assets/images/categories/chocolates.jpg';
import imgDailyEssentials from '../../assets/images/categories/daily_essentials.jpg';
import imgDalPulses from '../../assets/images/categories/dal_pulses.jpg';
import imgDetergentsHome from '../../assets/images/categories/detergents_home.jpg';
import imgDryFruits from '../../assets/images/categories/dry_fruits.jpg';
import imgHairCare from '../../assets/images/categories/hair_care.jpg';
import imgHairColour from '../../assets/images/categories/hair_colour.jpg';
import imgHoney from '../../assets/images/categories/honey.jpg';
import imgIceCream from '../../assets/images/categories/ice_cream.jpg';
import imgMilkDairy from '../../assets/images/categories/milk_dairy.jpg';
import imgNoodlesMixes from '../../assets/images/categories/noodles_mixes.jpg';
import imgOilsGhee from '../../assets/images/categories/oils_ghee.jpg';
import imgOralCare from '../../assets/images/categories/oral_care.jpg';
import imgPersonalCare from '../../assets/images/categories/personal_care.jpg';
import imgPicklesPapad from '../../assets/images/categories/pickles_papad.jpg';
import imgPoojaNeeds from '../../assets/images/categories/pooja_needs.jpg';
import imgRiceFlour from '../../assets/images/categories/rice_flour.jpg';
import imgSaltSugarJaggery from '../../assets/images/categories/salt_sugar_jaggery.jpg';
import imgSaltySnacks from '../../assets/images/categories/salty_snacks.jpg';
import imgSaucesKetchup from '../../assets/images/categories/sauces_ketchup.jpg';
import imgSoaps from '../../assets/images/categories/soaps.jpg';
import imgSoups from '../../assets/images/categories/soups.jpg';
import imgSpicesMasala from '../../assets/images/categories/spices_masala.jpg';
import imgTeaCoffee from '../../assets/images/categories/tea_coffee.jpg';
import imgVegetables from '../../assets/images/categories/vegetables.jpg';

const COLLAGE_COVERS_BY_KEY: Record<string, string> = {
  // Existing Loose & Packaged Grocery Categories in Nagri Mart
  vegetables: imgVegetables,
  'potato & onion': imgVegetables,
  'daily essentials': imgDailyEssentials,
  'rice & flour': imgRiceFlour,
  'salt, sugar & jaggery': imgSaltSugarJaggery,
  'dal & pulses': imgDalPulses,
  beverages: imgBeverages,
  chocolates: imgChocolates,
  'noodles & instant mixes': imgNoodlesMixes,
  noodles: imgNoodlesMixes,
  'ice cream & frozen desserts': imgIceCream,
  honey: imgHoney,
  'milk & dairy': imgMilkDairy,
  'salty snacks': imgSaltySnacks,
  'packaged food': imgSaltySnacks,
  'sauces & ketchup': imgSaucesKetchup,
  soups: imgSoups,
  'biscuits & sweet snacks': imgBiscuitsCookies,
  'biscuits & cookies': imgBiscuitsCookies,
  'tea and coffee': imgTeaCoffee,
  'tea & coffee': imgTeaCoffee,
  // Additional Indian Grocery Categories (if present/enabled in store)
  'edible oils & ghee': imgOilsGhee,
  'spices & cooking': imgSpicesMasala,
  'masala & spices': imgSpicesMasala,
  'pickles & papad': imgPicklesPapad,
  'dry fruits': imgDryFruits,
  'oral care': imgOralCare,
  'personal care': imgPersonalCare,
  'hair care': imgHairCare,
  'hair colour': imgHairColour,
  soaps: imgSoaps,
  'detergents & home care': imgDetergentsHome,
  'pooja needs': imgPoojaNeeds,
};

function isBuiltInDefaultCategoryAsset(url?: string): boolean {
  if (!url) return true;
  return (
    url.startsWith('/assets/nagri/cat_grocery_') ||
    url.includes('cat_tea_coffee_') ||
    url.includes('cat_loose_vegetables_') ||
    url.includes('loose_toor_dal_')
  );
}

function resolveGroceryCategoryCover(
  name: string,
  sourceName?: string,
  existingUrl?: string
): string | undefined {
  // Preserve explicit custom remote uploads from Super Admin if non-default
  if (existingUrl && !isBuiltInDefaultCategoryAsset(existingUrl)) {
    return existingUrl;
  }

  const candidates = [sourceName, name]
    .filter((x): x is string => Boolean(x))
    .map((x) => x.trim().toLowerCase());

  for (const key of candidates) {
    if (COLLAGE_COVERS_BY_KEY[key]) {
      return COLLAGE_COVERS_BY_KEY[key];
    }
  }

  // Keyword fallback for variations in category naming
  const joined = candidates.join(' ');
  if (joined.includes('vegetable') || joined.includes('potato') || joined.includes('onion')) {
    return imgVegetables;
  }
  if (joined.includes('rice') || joined.includes('flour') || joined.includes('atta')) {
    return imgRiceFlour;
  }
  if (joined.includes('dal') || joined.includes('pulse')) return imgDalPulses;
  if (joined.includes('salt') || joined.includes('sugar') || joined.includes('jaggery')) {
    return imgSaltSugarJaggery;
  }
  if (joined.includes('oil') || joined.includes('ghee')) return imgOilsGhee;
  if (joined.includes('spice') || joined.includes('masala')) return imgSpicesMasala;
  if (joined.includes('pickle') || joined.includes('papad')) return imgPicklesPapad;
  if (joined.includes('dry fruit')) return imgDryFruits;
  if (joined.includes('oral') || joined.includes('tooth')) return imgOralCare;
  if (joined.includes('hair colour') || joined.includes('henna')) return imgHairColour;
  if (joined.includes('hair')) return imgHairCare;
  if (joined.includes('soap') || joined.includes('handwash')) return imgSoaps;
  if (joined.includes('personal') || joined.includes('cream') || joined.includes('lotion')) {
    return imgPersonalCare;
  }
  if (joined.includes('detergent') || joined.includes('home care') || joined.includes('clean')) {
    return imgDetergentsHome;
  }
  if (joined.includes('pooja') || joined.includes('agarbatti') || joined.includes('incense')) {
    return imgPoojaNeeds;
  }
  if (joined.includes('tea') || joined.includes('coffee')) return imgTeaCoffee;
  if (joined.includes('biscuit') || joined.includes('cookie')) return imgBiscuitsCookies;
  if (joined.includes('noodle') || joined.includes('instant')) return imgNoodlesMixes;
  if (joined.includes('sauce') || joined.includes('ketchup')) return imgSaucesKetchup;
  if (joined.includes('soup')) return imgSoups;
  if (joined.includes('chocolate')) return imgChocolates;
  if (joined.includes('ice cream') || joined.includes('frozen')) return imgIceCream;
  if (joined.includes('milk') || joined.includes('dairy')) return imgMilkDairy;
  if (joined.includes('honey')) return imgHoney;
  if (joined.includes('beverage') || joined.includes('drink')) return imgBeverages;
  if (joined.includes('snack') || joined.includes('chip') || joined.includes('namkeen')) {
    return imgSaltySnacks;
  }
  if (joined.includes('essential')) return imgDailyEssentials;

  return existingUrl;
}

export interface CategoriesPageProps {
  lang: LangCode;
  groceryCategories: LiveCategoryItem[];
  looseCategories?: LooseCategorySummary[];
  catalogLoading?: boolean;
  brokenImages: Record<string, boolean>;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onImageError: (key: string) => void;
  onSelectCategory: (shopId: string, categoryName: string) => void;
}

export const CategoriesPage = React.memo(function CategoriesPage({
  lang,
  groceryCategories,
  looseCategories = [],
  catalogLoading = false,
  brokenImages,
  searchQuery = '',
  onSearchChange,
  onImageError,
  onSelectCategory,
}: CategoriesPageProps) {
  const q = searchQuery.trim().toLowerCase();

  const activeLooseCats = React.useMemo(
    () =>
      looseCategories
        .filter((c) => {
          if (c.itemCount <= 0) return false;
          if (!q) return true;
          return `${c.name} ${c.nameHi || ''}`.toLowerCase().includes(q);
        })
        .map((c) => ({
          ...c,
          coverImage: resolveGroceryCategoryCover(c.name, c.name, c.imageUrl),
        })),
    [looseCategories, q]
  );

  const activeGrocCats = React.useMemo(
    () =>
      groceryCategories
        .filter((c) => {
          if (!c.enabled || c.deleted || c.itemCount <= 0) return false;
          if (!q) return true;
          const hi = c.nameHi || CAT_HI[c.name] || '';
          return `${c.name} ${hi} ${c.sourceName}`.toLowerCase().includes(q);
        })
        .map((c) => ({
          ...c,
          coverImage: resolveGroceryCategoryCover(c.name, c.sourceName, c.imageUrl),
        })),
    [groceryCategories, q]
  );

  const totalCategoryCount = activeLooseCats.length + activeGrocCats.length;
  const totalProductCount =
    activeLooseCats.reduce((sum, c) => sum + c.itemCount, 0) +
    activeGrocCats.reduce((sum, c) => sum + c.itemCount, 0);

  return (
    <div className="space-y-5 nm-fade-up">
      {/* Page Header Card: Categories / Grocery & Daily Essentials */}
      <div className="rounded-[22px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#092558] dark:text-white">
                {lang === 'hi' ? 'कैटेगरी' : 'Categories'}
              </h1>
              {totalCategoryCount > 0 && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] dark:bg-[#2A2013] text-[#92400E] dark:text-[#FFBF24] border border-[#FDE68A] dark:border-[#63502A] tabular-nums">
                  {totalCategoryCount} {lang === 'hi' ? 'कैटेगरी' : 'categories'} · {totalProductCount}{' '}
                  {lang === 'hi' ? 'उत्पाद' : 'items'}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#64748B] dark:text-slate-400">
              {lang === 'hi' ? 'किराना और दैनिक सामान' : 'Grocery & Daily Essentials'}
            </p>
          </div>

          {q && onSearchChange && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#1B2740] border border-[#EAE4D8] dark:border-[#2C4270] text-xs font-semibold text-[#092558] dark:text-slate-200 hover:border-[#D4A44A] transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#D4A44A]" />
              <span className="max-w-[170px] truncate">“{searchQuery.trim()}”</span>
              <X className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400" />
            </button>
          )}
        </div>
      </div>

      {/* Loading Skeleton */}
      {catalogLoading && totalCategoryCount === 0 ? (
        <div className="grid grid-cols-3 min-[360px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-3 sm:gap-4">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="space-y-2 animate-pulse">
              <div className="w-full aspect-square rounded-2xl bg-[#EFE9DC] dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A]" />
              <div className="h-3 rounded bg-[#EFE9DC] dark:bg-[#131C2E] w-4/5 mx-auto" />
              <div className="h-2.5 rounded bg-[#EFE9DC] dark:bg-[#131C2E] w-1/2 mx-auto" />
            </div>
          ))}
        </div>
      ) : totalCategoryCount === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] rounded-[22px] border border-[#EAE4D8] dark:border-[#22304A] p-8 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6 text-[#D4A44A]" />
          </div>
          <div className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white">
            {lang === 'hi'
              ? 'खोज के अनुसार कोई किराना कैटेगरी नहीं मिली।'
              : 'No matching grocery categories found.'}
          </div>
          {q && onSearchChange && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="mt-1 px-4 py-2 rounded-full bg-[#FFBF24] text-[#092558] font-display font-bold text-xs cursor-pointer"
            >
              {lang === 'hi' ? 'खोज साफ़ करें' : 'Clear search'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Loose Grocery & Daily Essentials Section */}
          {activeLooseCats.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-4 rounded-full bg-[#FFBF24] shrink-0"
                  />
                  <h2 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                    {lang === 'hi'
                      ? 'खुला किराना व ताज़ा सामान'
                      : 'Loose Grocery & Fresh Essentials'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCategory('grocery', 'LOOSE_ALL')}
                  className="text-xs font-display font-bold text-[#B45309] dark:text-[#FFBF24] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'hi' ? 'सभी देखें →' : 'View all →'}
                </button>
              </div>

              <div className="grid grid-cols-3 min-[360px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-x-2.5 gap-y-4 sm:gap-x-3.5 sm:gap-y-5">
                {activeLooseCats.map((cat) => {
                  const label = lang === 'hi' ? cat.nameHi || cat.name : cat.name;
                  const imgKey = `catpage_lg_${cat.name}`;
                  return (
                    <button
                      key={`loose_${cat.name}`}
                      type="button"
                      onClick={() => onSelectCategory('grocery', cat.name)}
                      className="group flex flex-col items-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFBF24] rounded-2xl"
                    >
                      <div className="w-full aspect-square rounded-2xl bg-[#F5F6F8] dark:bg-[#131C2E] border border-[#E2C896] dark:border-[#63502A] group-hover:border-[#FFBF24] dark:group-hover:border-[#FFBF24] overflow-hidden shadow-xs group-hover:shadow-md group-hover:-translate-y-0.5 active:scale-[0.97] transition-all flex items-center justify-center">
                        {cat.coverImage && !brokenImages[imgKey] ? (
                          <img
                            src={cat.coverImage}
                            alt={label}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => onImageError(imgKey)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <span className="text-3xl">{cat.emoji || '🌾'}</span>
                        )}
                      </div>
                      <span className="mt-1.5 px-0.5 font-display font-bold text-[11px] sm:text-xs text-[#092558] dark:text-white leading-tight line-clamp-2">
                        {label}
                      </span>
                      <span className="mt-0.5 text-[10px] font-medium text-[#64748B] dark:text-slate-400 tabular-nums">
                        {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Main Grocery Categories Section (4-Column Grid on Mobile) */}
          {activeGrocCats.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-4 rounded-full bg-[#092558] dark:bg-[#FFBF24] shrink-0"
                  />
                  <h2 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                    {lang === 'hi' ? 'सभी किराना कैटेगरी' : 'All Grocery Categories'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCategory('grocery', 'ALL')}
                  className="text-xs font-display font-bold text-[#092558] dark:text-[#FFBF24] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'hi' ? 'सभी उत्पाद →' : 'All products →'}
                </button>
              </div>

              <div className="grid grid-cols-3 min-[360px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-x-2.5 gap-y-4 sm:gap-x-3.5 sm:gap-y-5">
                {activeGrocCats.map((cat) => {
                  const label =
                    lang === 'hi' ? cat.nameHi || CAT_HI[cat.name] || cat.name : cat.name;
                  const imgKey = `catpage_g_${cat.categoryId}`;
                  return (
                    <button
                      key={cat.categoryId}
                      type="button"
                      onClick={() => onSelectCategory('grocery', cat.name)}
                      className="group flex flex-col items-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFBF24] rounded-2xl"
                    >
                      <div className="w-full aspect-square rounded-2xl bg-[#F5F6F8] dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] group-hover:border-[#FFBF24] dark:group-hover:border-[#FFBF24] overflow-hidden shadow-xs group-hover:shadow-md group-hover:-translate-y-0.5 active:scale-[0.97] transition-all flex items-center justify-center">
                        {cat.coverImage && !brokenImages[imgKey] ? (
                          <img
                            src={cat.coverImage}
                            alt={label}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => onImageError(imgKey)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <span className="text-3xl">{EMOJI[cat.name] || '🛒'}</span>
                        )}
                      </div>
                      <span className="mt-1.5 px-0.5 font-display font-bold text-[11px] sm:text-xs text-[#092558] dark:text-white leading-tight line-clamp-2">
                        {label}
                      </span>
                      <span className="mt-0.5 text-[10px] font-medium text-[#64748B] dark:text-slate-400 tabular-nums">
                        {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
});
