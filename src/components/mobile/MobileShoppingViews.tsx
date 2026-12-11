import React from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Heart,
  Home,
  LayoutGrid,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tag,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import type { PromotionalOffer } from '../../contexts/MarketingContext';
import type {
  GroceryCatalogItem,
  LiveCategoryItem,
  LiveRestaurant,
  LiveRestaurantFood,
  LooseCategorySummary,
  StoreSettingsState,
} from '../../contexts/StoreConfigContext';
import { CAT_HI, EMOJI, MenuItem } from '../../data/nagriData';
import { formatRupeeAmount, getDisplayPriceMetrics } from '../../utils/displayPrice';
import groceryCartImg from '../../assets/images/card_grocery_cart_3d_1796461809310.jpg';
import heroFoodImg from '../../assets/images/hero_food_grocery_3d_1796461809036.jpg';

export type MobileFilterSort = 'default' | 'price_asc' | 'price_desc';

export interface MobileFilterState {
  inStockOnly: boolean;
  discountedOnly: boolean;
  sortBy: MobileFilterSort;
}

export interface WishlistEntry {
  shopId: string;
  itemId: string;
}

export function makeWishlistKey(shopId: string, itemId: string | number): string {
  return `${shopId}|${itemId}`;
}

/* ============================================================================
   1. MOBILE PROMOTIONAL BANNER (Grocery & Restaurant)
   ============================================================================ */
export const MobilePromoBanner = React.memo(function MobilePromoBanner({
  variant,
  lang,
  storeSettings,
  restaurantCount,
  onAction,
}: {
  variant: 'grocery' | 'restaurant';
  lang: LangCode;
  storeSettings: StoreSettingsState;
  restaurantCount: number;
  onAction: () => void;
}) {
  const isGrocery = variant === 'grocery';
  const headline = isGrocery
    ? lang === 'hi'
      ? 'ताज़ा विकल्प, बेहतर जीवन।'
      : 'Fresh Choices, Better Life.'
    : lang === 'hi'
    ? 'स्वादिष्ट खाना, ताज़ा डिलीवरी।'
    : 'Delicious Food, Delivered Fresh.';

  const subcopy = isGrocery
    ? storeSettings.freeDeliveryThreshold > 0
      ? lang === 'hi'
        ? `₹${storeSettings.freeDeliveryThreshold}+ के ऑर्डर पर फ्री डिलीवरी · रोज़मर्रा का किराना`
        : `Free delivery on orders ₹${storeSettings.freeDeliveryThreshold}+ · Daily essentials`
      : lang === 'hi'
      ? 'रोज़मर्रा का ताज़ा किराना और घर का सामान सीधे आपके दरवाज़े पर।'
      : 'Daily essentials & farm-fresh groceries delivered straight to your door.'
    : storeSettings.announcementEn || storeSettings.announcementHi
    ? lang === 'hi'
      ? storeSettings.announcementHi || storeSettings.announcementEn
      : storeSettings.announcementEn || storeSettings.announcementHi
    : lang === 'hi'
    ? `${restaurantCount} स्थानीय रेस्टोरेंट से गर्मागर्म ताज़ा व्यंजन ऑर्डर करें।`
    : `Hot freshly prepared meals from ${restaurantCount} local restaurants.`;

  const ctaLabel = isGrocery
    ? lang === 'hi'
      ? 'अभी खरीदें'
      : 'Shop Now'
    : lang === 'hi'
    ? 'मेनू देखें'
    : 'Explore Menu';

  return (
    <section
      className="md:hidden relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#102D63] via-[#173C78] to-[#1D4890] text-white p-4 shadow-[0_10px_24px_rgba(16,45,99,0.16)]"
      aria-label={headline}
    >
      <div
        aria-hidden="true"
        className="absolute -right-8 -bottom-10 w-36 h-36 rounded-full bg-[#FFBF24]/20 pointer-events-none"
      />
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#FFBF24]">
            {isGrocery
              ? lang === 'hi'
                ? 'नागरी मार्ट किराना'
                : 'NagriMart Grocery'
              : lang === 'hi'
              ? 'स्थानीय रेस्टोरेंट'
              : 'Local Kitchens'}
          </div>
          <h2 className="font-display font-extrabold text-base leading-snug text-white">
            {headline}
          </h2>
          <p className="text-[11px] leading-relaxed text-white/85 line-clamp-2">
            {subcopy}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFBF24] hover:bg-[#f5b414] active:scale-95 text-[#10254A] font-display font-extrabold text-xs transition-all cursor-pointer shadow-sm"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        <div className="w-24 h-24 shrink-0 rounded-2xl bg-white/95 p-1.5 shadow-md overflow-hidden flex items-center justify-center">
          <img
            src={isGrocery ? groceryCartImg : heroFoodImg}
            alt={headline}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain rounded-xl"
          />
        </div>
      </div>
    </section>
  );
});

/* ============================================================================
   2. MOBILE 2-COLUMN PRODUCT / FOOD CARD
   ============================================================================ */
interface MobileProductCardProps {
  lang: LangCode;
  shopId: string;
  item: GroceryCatalogItem | LiveRestaurantFood | MenuItem;
  displayName: string;
  photo?: string;
  isBrokenImage: boolean;
  isAvailable: boolean;
  isShopClosed?: boolean;
  isWishlisted: boolean;
  isSponsored?: boolean;
  halfQty: number;
  fullQty: number;
  stockNote?: string;
  halfLabel: string;
  fullLabel: string;
  priceTbdLabel: string;
  addLabel: string;
  onImageClick: () => void;
  onImageError: () => void;
  onToggleWishlist: () => void;
  onAdd: (size: 'Half' | 'Full') => void;
  onChangeQty: (size: 'Half' | 'Full', delta: number) => void;
}

export const MobileProductCard = React.memo(function MobileProductCard({
  lang,
  shopId,
  item,
  displayName,
  photo,
  isBrokenImage,
  isAvailable,
  isShopClosed = false,
  isWishlisted,
  isSponsored = false,
  halfQty,
  fullQty,
  stockNote,
  halfLabel,
  fullLabel,
  priceTbdLabel,
  addLabel,
  onImageClick,
  onImageError,
  onToggleWishlist,
  onAdd,
  onChangeQty,
}: MobileProductCardProps) {
  const regularPrice = 'regularPrice' in item ? item.regularPrice : Number(item.f ?? 0);
  const discountPrice = 'discountPrice' in item ? item.discountPrice : undefined;
  const hasDiscount = discountPrice !== undefined && discountPrice < regularPrice;
  const rawDisplayPrice =
    shopId !== 'grocery' && 'displayPrice' in item ? item.displayPrice : undefined;
  const displayMetrics =
    shopId !== 'grocery' ? getDisplayPriceMetrics(rawDisplayPrice, item.f) : null;

  return (
    <article
      className={`bg-white rounded-2xl border shadow-[0_6px_16px_rgba(16,45,99,0.06)] overflow-hidden flex flex-col justify-between transition-transform ${
        isAvailable ? 'border-[#EADFCB]/90' : 'border-red-200 bg-red-50/20 opacity-85'
      }`}
    >
      {/* Top Image Container + Wishlist Heart */}
      <div>
        <div className="relative aspect-[4/3] w-full bg-[#FFF8F0] border-b border-[#EADFCB]/50 overflow-hidden">
          <button
            type="button"
            onClick={onImageClick}
            className="w-full h-full flex items-center justify-center p-2 cursor-pointer"
            aria-label={displayName}
          >
            {photo && !isBrokenImage ? (
              <img
                src={photo}
                alt={displayName}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className={`w-full h-full object-contain rounded-lg ${
                  isAvailable ? '' : 'grayscale opacity-60'
                }`}
              />
            ) : (
              <div className="w-full h-full rounded-xl bg-gradient-to-br from-[#FFF8F0] to-[#FFEAD0] flex flex-col items-center justify-center text-[#102D63]/50 gap-1">
                {shopId === 'grocery' ? (
                  <ShoppingBag className="w-6 h-6 text-[#FF8500]" />
                ) : (
                  <Utensils className="w-6 h-6 text-[#FF8500]" />
                )}
                <span className="text-[10px] font-bold text-[#777777]">
                  {lang === 'hi' ? 'फोटो जोड़ें' : 'Tap for photo'}
                </span>
              </div>
            )}
          </button>

          {/* Sponsored Label */}
          {isSponsored && (
            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-[#092C68] text-[#FFBF24] text-[9px] font-extrabold uppercase tracking-wide shadow-sm">
              {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
            </span>
          )}

          {/* Wishlist Heart Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist();
            }}
            aria-label={
              isWishlisted
                ? lang === 'hi'
                  ? 'विशलिस्ट से हटाएँ'
                  : 'Remove from wishlist'
                : lang === 'hi'
                ? 'विशलिस्ट में जोड़ें'
                : 'Add to wishlist'
            }
            className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-white/95 shadow-sm border border-[#EADFCB]/70 flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                isWishlisted ? 'fill-rose-500 text-rose-500' : 'text-[#777777]'
              }`}
            />
          </button>

          {!isAvailable && (
            <div className="absolute inset-x-0 bottom-0 bg-red-700/90 text-white text-[10px] font-bold text-center py-0.5 px-1">
              {isShopClosed
                ? lang === 'hi'
                  ? 'रेस्टोरेंट बंद'
                  : 'Closed'
                : lang === 'hi'
                ? 'स्टॉक खत्म'
                : 'Out of Stock'}
            </div>
          )}
        </div>

        {/* Product / Dish Copy */}
        <div className="p-2.5 pb-1.5 space-y-1">
          <h3 className="font-display font-bold text-[13px] leading-snug text-[#10254A] line-clamp-2 min-h-[34px]">
            {displayName}
          </h3>
          {(item.u || stockNote) && (
            <div className="text-[11px] text-[#777777] truncate">
              {[item.u, stockNote].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Price & Add Controls */}
      <div className="p-2.5 pt-1 space-y-2">
        <div className="space-y-0.5 tabular-nums">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            {item.h ? (
              <>
                <span className="text-xs font-extrabold text-[#10254A]">
                  ₹{item.h} / ₹{item.f ?? '--'}
                </span>
                {displayMetrics && (
                  <>
                    <span className="text-[11px] line-through text-[#777777]">
                      ₹{formatRupeeAmount(displayMetrics.displayPrice)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold leading-none">
                      {displayMetrics.discountPercent}% OFF
                    </span>
                  </>
                )}
              </>
            ) : displayMetrics ? (
              <>
                <span className="text-sm font-extrabold text-[#10254A]">
                  ₹{formatRupeeAmount(displayMetrics.sellingPrice)}
                </span>
                <span className="text-[11px] line-through text-[#777777]">
                  ₹{formatRupeeAmount(displayMetrics.displayPrice)}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold leading-none">
                  {displayMetrics.discountPercent}% OFF
                </span>
              </>
            ) : hasDiscount ? (
              <>
                <span className="text-sm font-extrabold text-[#10254A]">₹{discountPrice}</span>
                <span className="text-[11px] line-through text-[#777777]">₹{regularPrice}</span>
              </>
            ) : (
              <span className="text-sm font-extrabold text-[#10254A]">
                {item.f !== null && item.f !== undefined ? `₹${item.f}` : priceTbdLabel}
              </span>
            )}
          </div>
          {displayMetrics && (
            <div className="text-[10px] font-bold text-emerald-700">
              {lang === 'hi'
                ? `₹${formatRupeeAmount(displayMetrics.savedAmount)} की बचत`
                : `Save ₹${formatRupeeAmount(displayMetrics.savedAmount)}`}
            </div>
          )}
        </div>

        {!isAvailable ? (
          <div className="w-full py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold text-center">
            {isShopClosed
              ? lang === 'hi'
                ? 'रेस्टोरेंट बंद है'
                : 'Restaurant Closed'
              : lang === 'hi'
              ? 'उपलब्ध नहीं'
              : 'Unavailable'}
          </div>
        ) : item.h ? (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onAdd('Half')}
              className={`py-1.5 px-1 rounded-xl text-[10px] leading-tight font-bold tabular-nums transition-colors cursor-pointer min-h-[38px] flex flex-col items-center justify-center ${
                halfQty > 0
                  ? 'bg-[#218838] text-white'
                  : 'bg-[#FFF8F0] border border-[#102D63]/20 text-[#102D63]'
              }`}
            >
              <span>{halfLabel}</span>
              <span>₹{item.h} {halfQty > 0 ? `(${halfQty})` : '+'}</span>
            </button>
            <button
              type="button"
              onClick={() => onAdd('Full')}
              className={`py-1.5 px-1 rounded-xl text-[10px] leading-tight font-bold tabular-nums transition-colors cursor-pointer min-h-[38px] flex flex-col items-center justify-center ${
                fullQty > 0
                  ? 'bg-[#218838] text-white'
                  : 'bg-[#102D63] text-white'
              }`}
            >
              <span>{fullLabel}</span>
              <span>₹{item.f ?? '--'} {fullQty > 0 ? `(${fullQty})` : '+'}</span>
            </button>
          </div>
        ) : fullQty > 0 ? (
          <div className="w-full h-9 rounded-xl bg-[#218838] text-white flex items-center justify-between px-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => onChangeQty('Full', -1)}
              aria-label="Decrease quantity"
              className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-base cursor-pointer active:scale-90"
            >
              −
            </button>
            <span className="text-xs font-extrabold tabular-nums">{fullQty}</span>
            <button
              type="button"
              onClick={() => onChangeQty('Full', 1)}
              aria-label="Increase quantity"
              className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-base cursor-pointer active:scale-90"
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAdd('Full')}
            className="w-full h-9 rounded-xl bg-[#102D63] hover:bg-[#173C78] active:scale-[0.98] text-white font-display font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer shadow-sm"
          >
            <span>{addLabel.replace(' +', '')}</span>
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </article>
  );
});

/* ============================================================================
   3. MOBILE 2-COLUMN RESTAURANT BROWSING GRID
   ============================================================================ */
export const MobileRestaurantGrid = React.memo(function MobileRestaurantGrid({
  lang,
  restaurants,
  sponsoredRestaurantIds,
  brokenImages,
  onImageError,
  onSelectRestaurant,
}: {
  lang: LangCode;
  restaurants: LiveRestaurant[];
  sponsoredRestaurantIds?: Set<string>;
  brokenImages: Record<string, boolean>;
  onImageError: (key: string) => void;
  onSelectRestaurant: (restaurantId: string) => void;
}) {
  return (
    <div className="md:hidden grid grid-cols-2 gap-3">
      {restaurants.map((r) => {
        const imgSrc = r.coverImageUrl || r.logo;
        const imgKey = `mrest_${r.id}`;
        const displayTitle = lang === 'hi' ? r.nameHi || r.name : r.name;
        const isSponsored = Boolean(sponsoredRestaurantIds?.has(r.id));
        const cuisineLabel =
          r.menu.length > 0
            ? lang === 'hi'
              ? `${r.menu.length} व्यंजन`
              : `${r.menu.length} dishes`
            : lang === 'hi'
            ? 'जल्द आ रहा है'
            : 'Menu soon';

        return (
          <article
            key={r.id}
            className={`bg-white rounded-2xl border shadow-[0_6px_16px_rgba(16,45,99,0.06)] overflow-hidden flex flex-col justify-between ${
              isSponsored
                ? 'border-[#FF8500]'
                : r.isOpen
                ? 'border-[#EADFCB]'
                : 'border-red-200 opacity-90'
            }`}
          >
            <div>
              <div className="relative aspect-[4/3] w-full bg-[#FFF8F0] border-b border-[#EADFCB]/60 overflow-hidden">
                {imgSrc && !brokenImages[imgKey] ? (
                  <img
                    src={imgSrc}
                    alt={displayTitle}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => onImageError(imgKey)}
                    className={`w-full h-full object-cover ${
                      r.isOpen ? '' : 'grayscale opacity-70'
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#FFF8F0] text-[#FF8500]">
                    <Utensils className="w-8 h-8" />
                  </div>
                )}

                <span
                  className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold shadow-sm ${
                    r.isOpen ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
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

                {isSponsored && (
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#092C68] text-[#FFBF24] text-[9px] font-extrabold uppercase tracking-wide shadow-sm">
                    {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                  </span>
                )}
              </div>

              <div className="p-2.5 space-y-1">
                <h3 className="font-display font-bold text-sm text-[#10254A] leading-snug line-clamp-1">
                  {displayTitle}
                </h3>
                <div className="text-[11px] font-semibold text-[#777777] tabular-nums">
                  {cuisineLabel}
                </div>
                <div className="text-[10px] font-bold text-[#092C68] inline-flex items-center gap-1 tabular-nums leading-tight">
                  <Clock className="w-3 h-3 text-[#FF8500] shrink-0" />
                  <span className="truncate">
                    {r.isOpen
                      ? lang === 'hi'
                        ? r.scheduleStatus.scheduleLabelHi
                        : r.scheduleStatus.scheduleLabelEn
                      : lang === 'hi'
                      ? r.scheduleStatus.nextOpenTimeTextHi
                      : r.scheduleStatus.nextOpenTimeTextEn}
                  </span>
                </div>
                {r.description && (
                  <p className="text-[11px] text-[#777777] line-clamp-2 leading-snug">
                    {r.description}
                  </p>
                )}
              </div>
            </div>

            <div className="p-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectRestaurant(r.id)}
                className="w-full h-9 rounded-xl bg-[#102D63] hover:bg-[#173C78] active:scale-[0.98] text-white font-display font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <span>{lang === 'hi' ? 'मेनू देखें' : 'View Menu'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
});

/* ============================================================================
   4. DEDICATED CATEGORIES BROWSING PAGE
   ============================================================================ */
export const CategoriesPageView = React.memo(function CategoriesPageView({
  lang,
  groceryCategories,
  looseCategories = [],
  restaurantCategories,
  restaurants,
  brokenImages,
  onImageError,
  onSelectCategory,
}: {
  lang: LangCode;
  groceryCategories: LiveCategoryItem[];
  looseCategories?: LooseCategorySummary[];
  restaurantCategories: LiveCategoryItem[];
  restaurants: LiveRestaurant[];
  brokenImages: Record<string, boolean>;
  onImageError: (key: string) => void;
  onSelectCategory: (shopId: string, categoryName: string) => void;
}) {
  const [scopeTab, setScopeTab] = React.useState<'grocery' | 'restaurant'>('grocery');
  const [selectedRestId, setSelectedRestId] = React.useState<string>(restaurants[0]?.id || 'fv');
  const effectiveRestId = restaurants.some((r) => r.id === selectedRestId)
    ? selectedRestId
    : restaurants[0]?.id || selectedRestId;

  const activeRestCats = React.useMemo(
    () =>
      restaurantCategories.filter(
        (c) => c.enabled && !c.deleted && c.restaurantId === effectiveRestId && c.itemCount > 0
      ),
    [restaurantCategories, effectiveRestId]
  );
  const activeGrocCats = React.useMemo(
    () => groceryCategories.filter((c) => c.enabled && !c.deleted && c.itemCount > 0),
    [groceryCategories]
  );

  return (
    <div className="space-y-4 nm-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#10254A]">
          {lang === 'hi' ? 'सभी कैटेगरी देखें' : 'Browse Categories'}
        </h1>

        <div className="inline-flex p-1 rounded-xl bg-white border border-[#EADFCB] self-start">
          <button
            type="button"
            onClick={() => setScopeTab('grocery')}
            className={`px-3.5 py-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
              scopeTab === 'grocery'
                ? 'bg-[#102D63] text-white'
                : 'text-[#777777] hover:text-[#10254A]'
            }`}
          >
            {lang === 'hi' ? 'किराना' : 'Grocery'} ({activeGrocCats.length})
          </button>
          <button
            type="button"
            onClick={() => setScopeTab('restaurant')}
            className={`px-3.5 py-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
              scopeTab === 'restaurant'
                ? 'bg-[#102D63] text-white'
                : 'text-[#777777] hover:text-[#10254A]'
            }`}
          >
            {lang === 'hi' ? 'रेस्टोरेंट' : 'Restaurants'} ({restaurants.length})
          </button>
        </div>
      </div>

      {scopeTab === 'restaurant' && restaurants.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {restaurants.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRestId(r.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                effectiveRestId === r.id
                  ? 'bg-[#FFBF24] text-[#10254A]'
                  : 'bg-white border border-[#EADFCB] text-[#10254A]'
              }`}
            >
              {lang === 'hi' ? r.nameHi || r.name : r.name}
            </button>
          ))}
        </div>
      )}

      {scopeTab === 'grocery' ? (
        <div className="space-y-5">
          {looseCategories.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-extrabold text-sm sm:text-base text-[#10254A]">
                  {lang === 'hi'
                    ? 'खुला किराना और दैनिक सामान'
                    : 'Loose Grocery & Daily Essentials'}
                </h2>
                <button
                  type="button"
                  onClick={() => onSelectCategory('grocery', 'LOOSE_ALL')}
                  className="text-xs font-bold text-[#FF8500] hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? 'सभी देखें →' : 'View all →'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {looseCategories.map((cat) => {
                  const label = lang === 'hi' ? cat.nameHi : cat.name;
                  const imgKey = `catpage_lg_${cat.name}`;
                  return (
                    <button
                      key={`loose_${cat.name}`}
                      type="button"
                      onClick={() => onSelectCategory('grocery', cat.name)}
                      className="bg-white rounded-2xl border-2 border-[#FFD9AE] hover:border-[#FF8500] overflow-hidden text-center shadow-sm transition-all cursor-pointer flex flex-col"
                    >
                      {cat.imageUrl && !brokenImages[imgKey] ? (
                        <img
                          src={cat.imageUrl}
                          alt={label}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => onImageError(imgKey)}
                          className="w-full aspect-[4/3] object-cover bg-[#FFF8F0]"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] bg-[#FFF8F0] flex items-center justify-center text-3xl">
                          {cat.emoji || '🌾'}
                        </div>
                      )}
                      <div className="p-3">
                        <div className="font-display font-bold text-sm text-[#10254A] leading-snug line-clamp-2">
                          {label}
                        </div>
                        <div className="text-xs text-[#777777] mt-1 tabular-nums">
                          {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h2 className="font-display font-extrabold text-sm sm:text-base text-[#10254A]">
              {lang === 'hi' ? 'पैकेज्ड किराना' : 'Packaged Grocery'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {activeGrocCats.map((cat) => {
                const label = lang === 'hi' ? cat.nameHi || CAT_HI[cat.name] || cat.name : cat.name;
                const imgKey = `catpage_g_${cat.categoryId}`;
                return (
                  <button
                    key={cat.categoryId}
                    type="button"
                    onClick={() => onSelectCategory('grocery', cat.name)}
                    className="bg-white rounded-2xl border border-[#EADFCB] hover:border-[#102D63] overflow-hidden text-center shadow-sm transition-all cursor-pointer flex flex-col"
                  >
                    {cat.imageUrl && !brokenImages[imgKey] ? (
                      <img
                        src={cat.imageUrl}
                        alt={label}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => onImageError(imgKey)}
                        className="w-full aspect-[4/3] object-cover bg-[#FFF8F0]"
                      />
                    ) : (
                      <div className="w-full aspect-[4/3] bg-[#FFF8F0] flex items-center justify-center text-3xl">
                        {EMOJI[cat.name] || '🛒'}
                      </div>
                    )}
                    <div className="p-3">
                      <div className="font-display font-bold text-sm text-[#10254A] leading-snug line-clamp-2">
                        {label}
                      </div>
                      <div className="text-xs text-[#777777] mt-1 tabular-nums">
                        {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : activeRestCats.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EADFCB] p-6 text-center text-sm text-[#777777]">
          {lang === 'hi'
            ? 'इस रेस्टोरेंट में अभी कोई सक्रिय कैटेगरी नहीं है।'
            : 'No active categories found for this restaurant yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {activeRestCats.map((cat) => {
            const label = lang === 'hi' ? cat.nameHi || CAT_HI[cat.name] || cat.name : cat.name;
            const imgKey = `catpage_r_${cat.categoryId}`;
            return (
              <button
                key={cat.categoryId}
                type="button"
                onClick={() => onSelectCategory(effectiveRestId, cat.name)}
                className="bg-white rounded-2xl border border-[#EADFCB] hover:border-[#102D63] overflow-hidden text-center shadow-sm transition-all cursor-pointer flex flex-col"
              >
                {cat.imageUrl && !brokenImages[imgKey] ? (
                  <img
                    src={cat.imageUrl}
                    alt={label}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => onImageError(imgKey)}
                    className="w-full aspect-[4/3] object-cover bg-[#FFF8F0]"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] bg-[#FFF8F0] flex items-center justify-center text-3xl">
                    {EMOJI[cat.name] || '🍴'}
                  </div>
                )}
                <div className="p-3">
                  <div className="font-display font-bold text-sm text-[#10254A] leading-snug line-clamp-2">
                    {label}
                  </div>
                  <div className="text-xs text-[#777777] mt-1 tabular-nums">
                    {cat.itemCount} {lang === 'hi' ? 'व्यंजन' : 'dishes'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
   5. REAL OFFERS PAGE (Live Discounts, Free Delivery & Store Announcements)
   ============================================================================ */
export const OffersPageView = React.memo(function OffersPageView({
  lang,
  storeSettings,
  activePromotionalOffers = [],
  discountedEntries,
  wishlistSet,
  cart,
  brokenImages,
  localPhotos,
  onImageError,
  onToggleWishlist,
  onOpenPreview,
  onAdd,
  onChangeQty,
  onApplyPromotionalOffer,
  onBrowseGrocery,
  onBrowseRestaurants,
}: {
  lang: LangCode;
  storeSettings: StoreSettingsState;
  activePromotionalOffers?: PromotionalOffer[];
  discountedEntries: Array<{
    shopId: string;
    shopName: string;
    isAvailable: boolean;
    isShopClosed: boolean;
    item: GroceryCatalogItem | LiveRestaurantFood;
    displayName: string;
    photo?: string;
  }>;
  wishlistSet: Set<string>;
  cart: Record<string, number>;
  brokenImages: Record<string, boolean>;
  localPhotos: Record<string, string>;
  onImageError: (key: string) => void;
  onToggleWishlist: (shopId: string, itemId: string | number) => void;
  onOpenPreview: (
    shopId: string,
    item: GroceryCatalogItem | LiveRestaurantFood,
    photo?: string
  ) => void;
  onAdd: (shopItem: string, size: 'Half' | 'Full') => void;
  onChangeQty: (cartKey: string, delta: number) => void;
  onApplyPromotionalOffer?: (offer: PromotionalOffer) => void;
  onBrowseGrocery: () => void;
  onBrowseRestaurants: () => void;
}) {
  const [copiedCodeId, setCopiedCodeId] = React.useState<string | null>(null);
  const copyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const hasDeliveryDeal =
    storeSettings.freeDeliveryThreshold > 0 ||
    storeSettings.groceryDeliveryCharge === 0 ||
    storeSettings.restaurantDeliveryCharge === 0;

  const handleCopyCode = (offerId: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCodeId(offerId);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedCodeId((prev) => (prev === offerId ? null : prev));
    }, 2000);
  };

  return (
    <div className="space-y-4 nm-fade-up">
      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#10254A]">
        {lang === 'hi' ? 'ऑफ़र और विशेष छूट' : 'Offers & Deals'}
      </h1>

      {/* Active Super Admin Promotional Offers & Coupon Codes */}
      {activePromotionalOffers.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {activePromotionalOffers.map((offer) => {
            const discountText =
              offer.discountType === 'percentage'
                ? `${offer.discountValue}% OFF${
                    offer.maxDiscountAmount ? ` · Max ₹${offer.maxDiscountAmount}` : ''
                  }`
                : `₹${offer.discountValue} OFF`;

            return (
              <div
                key={offer.offerId}
                className="bg-white rounded-2xl border-2 border-[#FFD9AE] p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  {offer.bannerUrl && (
                    <img
                      src={offer.bannerUrl}
                      alt={offer.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-xl object-cover border border-[#EADFCB] shrink-0"
                    />
                  )}
                  <div className="min-w-0 space-y-1 flex-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#FF8500] text-white text-[11px] font-extrabold tabular-nums">
                      {discountText}
                    </span>
                    <h2 className="font-display font-extrabold text-base text-[#092C68] leading-snug">
                      {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                    </h2>
                    {(offer.description || offer.descriptionHi) && (
                      <p className="text-xs text-[#555555] leading-relaxed">
                        {lang === 'hi'
                          ? offer.descriptionHi || offer.description
                          : offer.description || offer.descriptionHi}
                      </p>
                    )}
                    <div className="text-[11px] text-[#777777] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                      {offer.minOrderAmount > 0 && (
                        <span>
                          {lang === 'hi'
                            ? `न्यूनतम ऑर्डर ₹${offer.minOrderAmount}`
                            : `Min order ₹${offer.minOrderAmount}`}
                        </span>
                      )}
                      <span>
                        {lang === 'hi' ? 'मान्य:' : 'Valid till'}{' '}
                        {new Date(offer.expiresAtMs).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EADFCB]">
                  {offer.couponCode ? (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(offer.offerId, offer.couponCode!)}
                      className="px-3 py-1.5 rounded-xl bg-[#FFF7E9] border border-dashed border-[#FF8500] text-[#092C68] font-display font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{offer.couponCode}</span>
                      {copiedCodeId === offer.offerId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#FF8500]" />
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-700">
                      {lang === 'hi' ? 'चेकआउट में स्वतः लागू करें' : 'Auto-apply in cart'}
                    </span>
                  )}

                  {onApplyPromotionalOffer && (
                    <button
                      type="button"
                      onClick={() => onApplyPromotionalOffer(offer)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'कार्ट में लगाएँ' : 'Apply Offer'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasDeliveryDeal && (
        <div className="rounded-2xl bg-gradient-to-r from-[#102D63] to-[#173C78] text-white p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFBF24]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'डिलीवरी लाभ' : 'Delivery Benefit'}</span>
            </div>
            <p className="text-sm font-bold leading-snug">
              {storeSettings.freeDeliveryThreshold > 0
                ? lang === 'hi'
                  ? `₹${storeSettings.freeDeliveryThreshold} या उससे अधिक के ऑर्डर पर फ्री डिलीवरी पाएं।`
                  : `Get Free Delivery on orders of ₹${storeSettings.freeDeliveryThreshold} or more.`
                : lang === 'hi'
                ? 'फ्री डिलीवरी उपलब्ध है!'
                : 'Free delivery available on eligible orders!'}
            </p>
          </div>
        </div>
      )}

      {(storeSettings.announcementEn || storeSettings.announcementHi) && (
        <div className="rounded-2xl bg-white border border-[#EADFCB] p-4 text-sm text-[#10254A] font-medium">
          {lang === 'hi'
            ? storeSettings.announcementHi || storeSettings.announcementEn
            : storeSettings.announcementEn || storeSettings.announcementHi}
        </div>
      )}

      {discountedEntries.length === 0 && activePromotionalOffers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EADFCB] p-6 text-center space-y-3">
          <Tag className="w-8 h-8 text-[#FFBF24] mx-auto" />
          <div className="font-display font-bold text-base text-[#10254A]">
            {lang === 'hi'
              ? 'अभी कोई आइटम छूट पर नहीं है'
              : 'No discounted items active right now'}
          </div>
          <p className="text-xs text-[#777777] max-w-sm mx-auto">
            {lang === 'hi'
              ? 'आप हमारा पूरा किराना और रेस्टोरेंट मेनू देख सकते हैं।'
              : 'Browse our fresh grocery catalog and local restaurant menus anytime.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBrowseGrocery}
              className="px-4 py-2.5 rounded-xl bg-[#102D63] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'किराना देखें' : 'Browse Grocery'}
            </button>
            <button
              type="button"
              onClick={onBrowseRestaurants}
              className="px-4 py-2.5 rounded-xl bg-[#FFBF24] text-[#10254A] text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'रेस्टोरेंट देखें' : 'Browse Restaurants'}
            </button>
          </div>
        </div>
      ) : discountedEntries.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {discountedEntries.map((entry) => {
            const pKey = `${entry.shopId}:${entry.item.id}`;
            const photo = localPhotos[pKey] || entry.photo;
            const itemKey = `${entry.shopId}|${entry.item.id}`;
            const imgKey = `offer_${pKey}`;
            return (
              <MobileProductCard
                key={pKey}
                lang={lang}
                shopId={entry.shopId}
                item={entry.item}
                displayName={entry.displayName}
                photo={photo}
                isBrokenImage={Boolean(brokenImages[imgKey])}
                isAvailable={entry.isAvailable}
                isShopClosed={entry.isShopClosed}
                isWishlisted={wishlistSet.has(makeWishlistKey(entry.shopId, entry.item.id))}
                halfQty={cart[`${itemKey}|Half`] || 0}
                fullQty={cart[`${itemKey}|Full`] || 0}
                stockNote={'stockNote' in entry.item ? entry.item.stockNote : entry.shopName}
                halfLabel={lang === 'hi' ? 'हाफ' : 'Half'}
                fullLabel={lang === 'hi' ? 'फुल' : 'Full'}
                priceTbdLabel={lang === 'hi' ? 'कीमत बाद में तय होगी' : 'Price TBD'}
                addLabel={lang === 'hi' ? 'जोड़ें +' : 'Add +'}
                onImageClick={() => onOpenPreview(entry.shopId, entry.item, photo)}
                onImageError={() => onImageError(imgKey)}
                onToggleWishlist={() => onToggleWishlist(entry.shopId, entry.item.id)}
                onAdd={(size) => onAdd(itemKey, size)}
                onChangeQty={(size, delta) => onChangeQty(`${itemKey}|${size}`, delta)}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
});

/* ============================================================================
   6. REAL WISHLIST PAGE
   ============================================================================ */
export const WishlistPageView = React.memo(function WishlistPageView({
  lang,
  entries,
  cart,
  brokenImages,
  localPhotos,
  onImageError,
  onToggleWishlist,
  onOpenPreview,
  onAdd,
  onChangeQty,
  onBrowseGrocery,
  onBrowseRestaurants,
}: {
  lang: LangCode;
  entries: Array<{
    shopId: string;
    shopName: string;
    isAvailable: boolean;
    isShopClosed: boolean;
    item: GroceryCatalogItem | LiveRestaurantFood;
    displayName: string;
    photo?: string;
  }>;
  cart: Record<string, number>;
  brokenImages: Record<string, boolean>;
  localPhotos: Record<string, string>;
  onImageError: (key: string) => void;
  onToggleWishlist: (shopId: string, itemId: string | number) => void;
  onOpenPreview: (
    shopId: string,
    item: GroceryCatalogItem | LiveRestaurantFood,
    photo?: string
  ) => void;
  onAdd: (shopItem: string, size: 'Half' | 'Full') => void;
  onChangeQty: (cartKey: string, delta: number) => void;
  onBrowseGrocery: () => void;
  onBrowseRestaurants: () => void;
}) {
  return (
    <div className="space-y-4 nm-fade-up">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#10254A]">
          {lang === 'hi' ? 'मेरी विशलिस्ट' : 'Saved Wishlist'}
        </h1>
        <span className="text-xs font-bold text-[#777777] tabular-nums">
          {entries.length} {lang === 'hi' ? 'आइटम' : 'saved'}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EADFCB] p-6 text-center space-y-3">
          <Heart className="w-8 h-8 text-rose-500 mx-auto" />
          <div className="font-display font-bold text-base text-[#10254A]">
            {lang === 'hi' ? 'आपकी विशलिस्ट खाली है' : 'Your wishlist is empty'}
          </div>
          <p className="text-xs text-[#777777] max-w-sm mx-auto">
            {lang === 'hi'
              ? 'अपने पसंदीदा किराना या रेस्टोरेंट डिश को सेव करने के लिए ❤️ आइकन दबाएँ।'
              : 'Tap the heart icon on any grocery product or dish to save it here for quick ordering.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBrowseGrocery}
              className="px-4 py-2.5 rounded-xl bg-[#102D63] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'किराना देखें' : 'Browse Grocery'}
            </button>
            <button
              type="button"
              onClick={onBrowseRestaurants}
              className="px-4 py-2.5 rounded-xl bg-[#FFBF24] text-[#10254A] text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'रेस्टोरेंट देखें' : 'Browse Restaurants'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {entries.map((entry) => {
            const pKey = `${entry.shopId}:${entry.item.id}`;
            const photo = localPhotos[pKey] || entry.photo;
            const itemKey = `${entry.shopId}|${entry.item.id}`;
            const imgKey = `wish_${pKey}`;
            return (
              <MobileProductCard
                key={pKey}
                lang={lang}
                shopId={entry.shopId}
                item={entry.item}
                displayName={entry.displayName}
                photo={photo}
                isBrokenImage={Boolean(brokenImages[imgKey])}
                isAvailable={entry.isAvailable}
                isShopClosed={entry.isShopClosed}
                isWishlisted
                halfQty={cart[`${itemKey}|Half`] || 0}
                fullQty={cart[`${itemKey}|Full`] || 0}
                stockNote={entry.shopName}
                halfLabel={lang === 'hi' ? 'हाफ' : 'Half'}
                fullLabel={lang === 'hi' ? 'फुल' : 'Full'}
                priceTbdLabel={lang === 'hi' ? 'कीमत बाद में तय होगी' : 'Price TBD'}
                addLabel={lang === 'hi' ? 'जोड़ें +' : 'Add +'}
                onImageClick={() => onOpenPreview(entry.shopId, entry.item, photo)}
                onImageError={() => onImageError(imgKey)}
                onToggleWishlist={() => onToggleWishlist(entry.shopId, entry.item.id)}
                onAdd={(size) => onAdd(itemKey, size)}
                onChangeQty={(size, delta) => onChangeQty(`${itemKey}|${size}`, delta)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
   7. MOBILE FILTER BOTTOM SHEET
   ============================================================================ */
export function MobileFilterSheet({
  lang,
  open,
  filterState,
  categories,
  selectedCategory,
  catLabel,
  onChangeFilter,
  onSelectCategory,
  onClose,
}: {
  lang: LangCode;
  open: boolean;
  filterState: MobileFilterState;
  categories?: string[];
  selectedCategory?: string;
  catLabel?: (c: string) => string;
  onChangeFilter: (next: MobileFilterState) => void;
  onSelectCategory?: (cat: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center md:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full rounded-t-3xl border-t border-[#EADFCB] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 max-h-[82dvh] overflow-y-auto nm-fade-up">
        <div className="w-10 h-1.5 bg-[#EADFCB] rounded-full mx-auto -mt-1" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-extrabold text-base text-[#10254A]">
            <SlidersHorizontal className="w-4 h-4 text-[#102D63]" />
            <span>{lang === 'hi' ? 'फ़िल्टर और क्रम' : 'Filter & Sort'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="w-9 h-9 rounded-full bg-[#FFF8F0] text-[#10254A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sort */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#777777]">
            {lang === 'hi' ? 'कीमत के अनुसार क्रम' : 'Sort By Price'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['default', lang === 'hi' ? 'डिफ़ॉल्ट' : 'Default'],
                ['price_asc', lang === 'hi' ? 'कम से ज्यादा' : 'Low to High'],
                ['price_desc', lang === 'hi' ? 'ज्यादा से कम' : 'High to Low'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChangeFilter({ ...filterState, sortBy: val })}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  filterState.sortBy === val
                    ? 'bg-[#102D63] text-white'
                    : 'bg-[#FFF8F0] text-[#10254A] border border-[#EADFCB]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2">
          <label className="flex items-center justify-between p-3 rounded-xl bg-[#FFF8F0] border border-[#EADFCB] cursor-pointer">
            <span className="text-xs font-bold text-[#10254A]">
              {lang === 'hi' ? 'केवल उपलब्ध आइटम दिखाएँ' : 'In Stock / Available Only'}
            </span>
            <input
              type="checkbox"
              checked={filterState.inStockOnly}
              onChange={(e) =>
                onChangeFilter({ ...filterState, inStockOnly: e.target.checked })
              }
              className="w-4 h-4 accent-[#102D63]"
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl bg-[#FFF8F0] border border-[#EADFCB] cursor-pointer">
            <span className="text-xs font-bold text-[#10254A]">
              {lang === 'hi' ? 'केवल छूट वाले आइटम' : 'Discounted Items Only'}
            </span>
            <input
              type="checkbox"
              checked={filterState.discountedOnly}
              onChange={(e) =>
                onChangeFilter({ ...filterState, discountedOnly: e.target.checked })
              }
              className="w-4 h-4 accent-[#102D63]"
            />
          </label>
        </div>

        {/* Category Jump */}
        {categories && categories.length > 0 && onSelectCategory && (
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#777777]">
              {lang === 'hi' ? 'कैटेगरी चुनें' : 'Category'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat);
                    onClose();
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#102D63] text-white'
                      : 'bg-[#FFF8F0] border border-[#EADFCB] text-[#10254A]'
                  }`}
                >
                  {catLabel ? catLabel(cat) : cat}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              onChangeFilter({
                inStockOnly: false,
                discountedOnly: false,
                sortBy: 'default',
              });
              onClose();
            }}
            className="flex-1 h-11 rounded-xl border border-[#EADFCB] text-[#10254A] font-display font-bold text-xs cursor-pointer"
          >
            {lang === 'hi' ? 'रीसेट करें' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-[#102D63] text-white font-display font-bold text-xs cursor-pointer"
          >
            {lang === 'hi' ? 'लागू करें' : 'Apply Filters'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   8. FIXED 5-ITEM MOBILE BOTTOM NAVIGATION BAR
   ============================================================================ */
export type MobileNavTab = 'home' | 'categories' | 'offers' | 'wishlist' | 'account';

export function MobileBottomNav({
  lang,
  activeTab,
  wishlistCount,
  onSelectTab,
}: {
  lang: LangCode;
  activeTab: MobileNavTab;
  wishlistCount: number;
  onSelectTab: (tab: MobileNavTab) => void;
}) {
  const items: Array<{
    id: MobileNavTab;
    labelEn: string;
    labelHi: string;
    icon: (active: boolean) => React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'home',
      labelEn: 'Home',
      labelHi: 'होम',
      icon: (active) => (
        <Home className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
      ),
    },
    {
      id: 'categories',
      labelEn: 'Categories',
      labelHi: 'कैटेगरी',
      icon: (active) => (
        <LayoutGrid className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
      ),
    },
    {
      id: 'offers',
      labelEn: 'Offers',
      labelHi: 'ऑफ़र',
      icon: (active) => (
        <Tag className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
      ),
    },
    {
      id: 'wishlist',
      labelEn: 'Wishlist',
      labelHi: 'विशलिस्ट',
      icon: (active) => (
        <Heart
          className={`w-5 h-5 ${
            active ? 'stroke-[2.4] fill-[#102D63]' : 'stroke-[1.9]'
          }`}
        />
      ),
      badge: wishlistCount,
    },
    {
      id: 'account',
      labelEn: 'Account',
      labelHi: 'अकाउंट',
      icon: (active) => (
        <UserIcon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
      ),
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-white rounded-t-2xl border-t border-[#EADFCB] shadow-[0_-6px_24px_rgba(16,45,99,0.10)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[62px]">
        {items.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[#102D63]' : 'text-[#777777]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-8 h-1 rounded-b-full bg-[#FFBF24]"
                />
              )}
              <span className="relative flex items-center justify-center">
                {tab.icon(active)}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FFBF24] text-[#10254A] text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] leading-tight tracking-tight ${
                  active ? 'font-extrabold text-[#102D63]' : 'font-medium text-[#777777]'
                }`}
              >
                {lang === 'hi' ? tab.labelHi : tab.labelEn}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
