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
  BreakfastCatalogItem,
  GroceryCatalogItem,
  LiveCategoryItem,
  LiveRestaurant,
  LiveRestaurantFood,
  LooseCategorySummary,
  StoreSettingsState,
  StreetFoodCatalogItem,
} from '../../contexts/StoreConfigContext';
import { CAT_HI, EMOJI, MenuItem } from '../../data/nagriData';
import type { EvaluatedSmartCombo } from '../../data/smartComboData';
import { resolveRestaurantDisplayRegularPrice } from '../../utils/displayPrice';
import { FoodDietBadgeOverlay } from '../FoodDietBadgeOverlay';
import { SmartComboCard } from '../SmartComboCard';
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
  streetFoodCount = 0,
  breakfastCount = 0,
  onAction,
}: {
  variant: 'grocery' | 'restaurant' | 'street_food' | 'breakfast';
  lang: LangCode;
  storeSettings: StoreSettingsState;
  restaurantCount: number;
  streetFoodCount?: number;
  breakfastCount?: number;
  onAction: () => void;
}) {
  const isGrocery = variant === 'grocery';
  const isStreetFood = variant === 'street_food';
  const isBreakfast = variant === 'breakfast';
  const headline = isGrocery
    ? lang === 'hi'
      ? 'ताज़ा विकल्प, बेहतर जीवन।'
      : 'Fresh Choices, Better Life.'
    : isStreetFood
    ? lang === 'hi'
      ? 'ताज़ा स्ट्रीट फूड, गरमा-गरम डिलीवरी।'
      : 'Fresh Street Snacks, Delivered Hot.'
    : isBreakfast
    ? lang === 'hi'
      ? 'सुबह का नाश्ता – नगरी नाश्ता सेंटर'
      : 'Morning Breakfast – Nagri Nashta Center'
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
    : isStreetFood
    ? lang === 'hi'
      ? `मोमोज, पानी पूरी, समोसा और चाट${streetFoodCount > 0 ? ` · ${streetFoodCount} स्वादिष्ट आइटम` : ''}`
      : `Momos, Pani Puri, Samosa & Chaat${streetFoodCount > 0 ? ` · ${streetFoodCount} snacks live` : ''}`
    : isBreakfast
    ? lang === 'hi'
      ? `इडली, पोहा, डोसा, सांभर वड़ा और ढोकला${breakfastCount > 0 ? ` · ${breakfastCount} नाश्ता आइटम` : ''}`
      : `Idli, Poha, Dosa, Sambar Vada & Dhokla${breakfastCount > 0 ? ` · ${breakfastCount} breakfast items` : ''}`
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
    : isStreetFood
    ? lang === 'hi'
      ? 'स्नैक्स देखें'
      : 'Browse Snacks'
    : isBreakfast
    ? lang === 'hi'
      ? 'नाश्ता देखें'
      : 'Browse Menu'
    : lang === 'hi'
    ? 'मेनू देखें'
    : 'Explore Menu';

  return (
    <section
      className={`relative overflow-hidden rounded-[20px] p-3.5 sm:p-4 shadow-xs transition-colors border ${
        isStreetFood
          ? 'bg-[#FDF2F8] dark:bg-[#1E1424] border-[#F9A8D4] dark:border-[#831843]'
          : isBreakfast
          ? 'bg-[#FEFCE8] dark:bg-[#1F1C10] border-[#FDE047] dark:border-[#CA8A04]'
          : 'bg-[#F7E8CC] dark:bg-[#1A1916] border-[#E2C896] dark:border-[#63502A]'
      }`}
      aria-label={headline}
    >
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 flex-1 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
              isStreetFood
                ? 'bg-[#EC4899]/15 text-[#DB2777] dark:text-[#F472B6]'
                : isBreakfast
                ? 'bg-[#FACC15]/25 text-[#A16207] dark:text-[#FACC15]'
                : 'bg-[#092558]/10 dark:bg-[#D4A44A]/15 text-[#B45309] dark:text-[#D4A44A]'
            }`}
          >
            <Tag className="w-4 h-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-display font-extrabold text-sm sm:text-base leading-snug text-[#092558] dark:text-white">
              {headline}
            </h2>
            <p
              className={`text-[11px] sm:text-xs leading-relaxed line-clamp-2 ${
                isStreetFood
                  ? 'text-[#9D174D] dark:text-[#F9A8D4]'
                  : isBreakfast
                  ? 'text-[#854D0E] dark:text-[#FDE047]'
                  : 'text-[#5C4018] dark:text-[#D4A44A]'
              }`}
            >
              {subcopy}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAction}
          className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-full active:scale-95 font-display font-bold text-xs transition-all cursor-pointer shadow-xs shrink-0 ${
            isStreetFood
              ? 'bg-[#EC4899] hover:bg-[#DB2777] text-white'
              : isBreakfast
              ? 'bg-[#FACC15] hover:bg-[#EAB308] text-[#092558]'
              : 'bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#071D46] dark:hover:bg-[#24407A] text-white border border-transparent dark:border-[#D4A44A]/40'
          }`}
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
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
  item: GroceryCatalogItem | StreetFoodCatalogItem | BreakfastCatalogItem | LiveRestaurantFood | MenuItem;
  displayName: string;
  photo?: string;
  isBrokenImage: boolean;
  isAvailable: boolean;
  isShopClosed?: boolean;
  isWishlisted: boolean;
  isSponsored?: boolean;
  offerBadge?: string;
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
  offerBadge,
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
  const isRetailCatalog =
    shopId === 'grocery' || shopId === 'street_food' || shopId === 'morning_breakfast';
  const regularPrice = 'regularPrice' in item ? item.regularPrice : Number(item.f ?? 0);
  const discountPrice = 'discountPrice' in item ? item.discountPrice : undefined;
  const hasManualDiscount = discountPrice !== undefined && discountPrice < regularPrice;
  const sellingFull = hasManualDiscount ? discountPrice : item.f;
  const globalRegularPrice =
    !isRetailCatalog && 'globalRegularPrice' in item ? item.globalRegularPrice : undefined;
  const globalHalfRegularPrice =
    !isRetailCatalog && 'globalHalfRegularPrice' in item
      ? item.globalHalfRegularPrice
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
    item.h &&
    typeof globalHalfRegularPrice === 'number' &&
    globalHalfRegularPrice > item.h
      ? globalHalfRegularPrice
      : undefined;
  const vegClassification =
    (!isRetailCatalog || shopId === 'morning_breakfast') && 'vegClassification' in item
      ? item.vegClassification
      : undefined;
  const vendorLabel =
    (shopId === 'street_food' || shopId === 'morning_breakfast') &&
    'vendorName' in item &&
    typeof item.vendorName === 'string' &&
    item.vendorName
      ? lang === 'hi' && 'vendorNameHi' in item && typeof item.vendorNameHi === 'string' && item.vendorNameHi
        ? item.vendorNameHi
        : item.vendorName
      : undefined;
  const isUnassignedMaster =
    shopId === 'street_food' &&
    'isMasterUnassigned' in item &&
    Boolean(item.isMasterUnassigned);

  return (
    <article
      className={`bg-white dark:bg-[#131C2E] rounded-[20px] border shadow-[0_4px_16px_rgba(9,37,88,0.06)] dark:shadow-[0_4px_18px_rgba(4,9,20,0.35)] overflow-hidden flex flex-col justify-between transition-all ${
        isAvailable
          ? 'border-[#EAE4D8] dark:border-[#22304A]'
          : 'border-red-300 dark:border-red-900/60 bg-red-50/30 dark:bg-red-950/20 opacity-85'
      }`}
    >
      {/* Top Image Container + Wishlist Heart */}
      <div>
        <div className="p-2 pb-0">
          <div className="relative aspect-[4/3] w-full rounded-[14px] bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8]/60 dark:border-[#22304A]/80 overflow-hidden">
            <button
              type="button"
              onClick={onImageClick}
              className="w-full h-full flex items-center justify-center p-1.5 cursor-pointer"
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
                  className={`w-full h-full object-contain rounded-[10px] ${
                    isAvailable ? '' : 'grayscale opacity-60'
                  }`}
                />
              ) : (
                <div className="w-full h-full rounded-[10px] bg-gradient-to-br from-[#FAF6EF] to-[#F3E8D4] dark:from-[#131C2E] dark:to-[#182235] flex flex-col items-center justify-center text-[#092558]/50 dark:text-slate-400 gap-1">
                  {shopId === 'grocery' ? (
                    <ShoppingBag className="w-6 h-6 text-[#FF8500]" />
                  ) : shopId === 'street_food' ? (
                    <Utensils className="w-6 h-6 text-[#EC4899]" />
                  ) : (
                    <Utensils className="w-6 h-6 text-[#FF8500]" />
                  )}
                  {shopId !== 'street_food' && (
                    <span className="text-[10px] font-bold text-[#64748B] dark:text-slate-400">
                      {lang === 'hi' ? 'फोटो जोड़ें' : 'Tap for photo'}
                    </span>
                  )}
                </div>
              )}
            </button>

            {/* Sponsored / Offer Label */}
            {offerBadge ? (
              <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#16A34A] text-white text-[9px] font-extrabold uppercase tracking-wide shadow-sm">
                {offerBadge}
              </span>
            ) : isSponsored ? (
              <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#092558] dark:bg-[#1B3261] border border-white/15 dark:border-[#D4A44A]/40 text-[#FFBF24] text-[9px] font-extrabold uppercase tracking-wide shadow-sm">
                {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
              </span>
            ) : null}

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
              className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-white/95 dark:bg-[#131C2E]/90 shadow-sm border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
            >
              <Heart
                className={`w-4 h-4 transition-colors ${
                  isWishlisted
                    ? 'fill-rose-500 text-rose-500'
                    : 'text-[#64748B] dark:text-slate-300'
                }`}
              />
            </button>

            {!isRetailCatalog && (
              <FoodDietBadgeOverlay
                classification={vegClassification}
                size="md"
                hasBottomBanner={!isAvailable}
              />
            )}

            {!isAvailable && (
              <div className="absolute inset-x-0 bottom-0 bg-red-700/90 text-white text-[10px] font-bold text-center py-0.5 px-1">
                {isUnassignedMaster
                  ? lang === 'hi'
                    ? 'स्टॉक खत्म'
                    : 'Out of Stock'
                  : isShopClosed
                  ? shopId === 'street_food'
                    ? lang === 'hi'
                      ? 'दुकान बंद'
                      : 'Closed'
                    : lang === 'hi'
                    ? 'रेस्टोरेंट बंद'
                    : 'Closed'
                  : lang === 'hi'
                  ? 'स्टॉक खत्म'
                  : 'Out of Stock'}
              </div>
            )}
          </div>
        </div>

        {/* Product / Dish Copy */}
        <div className="px-3 pt-2.5 pb-1 space-y-0.5">
          <h3 className="font-display font-bold text-[13.5px] leading-snug text-[#092558] dark:text-white line-clamp-2 min-h-[36px]">
            {displayName}
          </h3>
          {(item.u || vendorLabel || stockNote || isUnassignedMaster) && (
            <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
              {isUnassignedMaster
                ? lang === 'hi'
                  ? 'अभी कोई विक्रेता उपलब्ध नहीं'
                  : 'No vendor available yet'
                : [item.u, vendorLabel, stockNote].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Price & Add Controls */}
      <div className="p-3 pt-1 space-y-2">
        <div className="space-y-0.5 tabular-nums">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            {item.h ? (
              effectiveHalfRegularPrice || effectiveRegularPrice ? (
                <div className="flex flex-col gap-0.5 text-[12px] leading-tight">
                  <div className="flex items-baseline gap-1 flex-wrap">
                    <span className="font-extrabold text-[#092558] dark:text-white">
                      ₹{item.h}
                    </span>
                    {effectiveHalfRegularPrice && (
                      <span className="text-[10.5px] line-through text-[#64748B] dark:text-slate-400">
                        ₹{effectiveHalfRegularPrice}
                      </span>
                    )}
                    <span className="text-[#64748B] dark:text-slate-400">/</span>
                    <span className="font-extrabold text-[#092558] dark:text-white">
                      ₹{sellingFull ?? '--'}
                    </span>
                    {effectiveRegularPrice && (
                      <span className="text-[10.5px] line-through text-[#64748B] dark:text-slate-400">
                        ₹{effectiveRegularPrice}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <span className="text-[13px] font-extrabold text-[#092558] dark:text-white">
                  ₹{item.h} / ₹{item.f ?? '--'}
                </span>
              )
            ) : effectiveRegularPrice !== undefined &&
              sellingFull !== null &&
              sellingFull !== undefined ? (
              <>
                <span className="text-sm font-extrabold text-[#092558] dark:text-white">
                  ₹{sellingFull}
                </span>
                <span className="text-[11px] line-through text-[#64748B] dark:text-slate-400">
                  ₹{effectiveRegularPrice}
                </span>
              </>
            ) : isUnassignedMaster ? (
              <span className="text-xs font-extrabold text-red-600 dark:text-red-400">
                {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
              </span>
            ) : (
              <span className="text-sm font-extrabold text-[#092558] dark:text-white">
                {item.f !== null && item.f !== undefined ? `₹${item.f}` : priceTbdLabel}
              </span>
            )}
          </div>
        </div>

        {!isAvailable ? (
          <div className="w-full py-2 rounded-full bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-[11px] font-bold text-center">
            {isUnassignedMaster
              ? lang === 'hi'
                ? 'स्टॉक खत्म · कोई विक्रेता नहीं'
                : 'Out of Stock · No Vendor'
              : isShopClosed
              ? shopId === 'street_food'
                ? lang === 'hi'
                  ? 'दुकान बंद है'
                  : 'Vendor Closed'
                : lang === 'hi'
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
              className={`py-1.5 px-1.5 rounded-full text-[10px] leading-tight font-bold tabular-nums transition-colors cursor-pointer min-h-[38px] flex flex-col items-center justify-center ${
                halfQty > 0
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#FAF6EF] dark:bg-[#182235] border border-[#092558]/20 dark:border-[#2C4166] text-[#092558] dark:text-slate-200 hover:border-[#092558]'
              }`}
            >
              <span>{halfLabel}</span>
              <span>₹{item.h} {halfQty > 0 ? `(${halfQty})` : '+'}</span>
            </button>
            <button
              type="button"
              onClick={() => onAdd('Full')}
              className={`py-1.5 px-1.5 rounded-full text-[10px] leading-tight font-bold tabular-nums transition-colors cursor-pointer min-h-[38px] flex flex-col items-center justify-center ${
                fullQty > 0
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#0A2558] dark:bg-[#1B3261] text-white border border-transparent dark:border-[#D4A44A]/35'
              }`}
            >
              <span>{fullLabel}</span>
              <span>₹{item.f ?? '--'} {fullQty > 0 ? `(${fullQty})` : '+'}</span>
            </button>
          </div>
        ) : fullQty > 0 ? (
          <div className="w-full h-9 rounded-full bg-[#16A34A] text-white flex items-center justify-between px-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => onChangeQty('Full', -1)}
              aria-label="Decrease quantity"
              className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-base cursor-pointer active:scale-90 hover:bg-white/15"
            >
              −
            </button>
            <span className="text-xs font-extrabold tabular-nums">{fullQty}</span>
            <button
              type="button"
              onClick={() => onChangeQty('Full', 1)}
              aria-label="Increase quantity"
              className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-base cursor-pointer active:scale-90 hover:bg-white/15"
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAdd('Full')}
            className="w-full h-9 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#24407A] border border-transparent dark:border-[#D4A44A]/35 active:scale-[0.98] text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{addLabel.replace(' +', '')}</span>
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
        const imgSrc = r.logo || r.coverImageUrl;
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
            className={`bg-white dark:bg-[#131C2E] rounded-[20px] border shadow-[0_4px_16px_rgba(9,37,88,0.06)] dark:shadow-[0_4px_18px_rgba(4,9,20,0.35)] overflow-hidden flex flex-col justify-between ${
              isSponsored
                ? 'border-[#FF8500]'
                : r.isOpen
                ? 'border-[#EAE4D8] dark:border-[#22304A]'
                : 'border-red-300 dark:border-red-900/60 opacity-90'
            }`}
          >
            <div>
              <div className="p-2 pb-0">
                <div className="relative aspect-[4/3] w-full rounded-[14px] bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8]/60 dark:border-[#22304A] overflow-hidden">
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
                    <div className="w-full h-full flex items-center justify-center bg-[#FAF6EF] dark:bg-[#182235] text-[#FF8500]">
                      <Utensils className="w-8 h-8" />
                    </div>
                  )}

                  <span
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-sm ${
                      r.isOpen ? 'bg-[#16A34A] text-white' : 'bg-red-600 text-white'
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
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#092558] dark:bg-[#1B3261] text-[#FFBF24] text-[9px] font-extrabold uppercase tracking-wide shadow-sm">
                      {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3 pb-1.5 space-y-1">
                <h3 className="font-display font-bold text-sm text-[#092558] dark:text-white leading-snug line-clamp-1">
                  {displayTitle}
                </h3>
                {r.foodType !== 'non_veg' && (
                  <div className="text-[10.5px] font-bold text-[#15803D] dark:text-[#22C55E] inline-flex items-center gap-1">
                    <img
                      src="/assets/aistudio/nagri_mart_veg_symbol_67ed698c.png"
                      alt="Veg"
                      referrerPolicy="no-referrer"
                      className="w-3 h-3 object-contain shrink-0"
                    />
                    <span>{lang === 'hi' ? '100% शुद्ध शाकाहारी' : '100% Pure Vegetarian'}</span>
                  </div>
                )}
                <div className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 tabular-nums">
                  {cuisineLabel}
                </div>
                <div className="text-[10px] font-bold text-[#092558] dark:text-slate-300 inline-flex items-center gap-1 tabular-nums leading-tight">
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
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 line-clamp-2 leading-snug">
                    {r.description}
                  </p>
                )}
              </div>
            </div>

            <div className="p-3 pt-1">
              <button
                type="button"
                onClick={() => onSelectRestaurant(r.id)}
                className="w-full h-9 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#24407A] border border-transparent dark:border-[#D4A44A]/35 active:scale-[0.98] text-white font-display font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer"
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
  streetFoodCategories = [],
  restaurantCategories,
  restaurants,
  brokenImages,
  searchQuery = '',
  onImageError,
  onSelectCategory,
}: {
  lang: LangCode;
  groceryCategories: LiveCategoryItem[];
  looseCategories?: LooseCategorySummary[];
  streetFoodCategories?: LiveCategoryItem[];
  restaurantCategories: LiveCategoryItem[];
  restaurants: LiveRestaurant[];
  brokenImages: Record<string, boolean>;
  searchQuery?: string;
  onImageError: (key: string) => void;
  onSelectCategory: (shopId: string, categoryName: string) => void;
}) {
  const [scopeTab, setScopeTab] = React.useState<'grocery' | 'street_food' | 'restaurant'>('grocery');
  const [selectedRestId, setSelectedRestId] = React.useState<string>(restaurants[0]?.id || 'fv');
  const effectiveRestId = restaurants.some((r) => r.id === selectedRestId)
    ? selectedRestId
    : restaurants[0]?.id || selectedRestId;

  const q = searchQuery.trim().toLowerCase();

  const activeLooseCats = React.useMemo(
    () =>
      looseCategories.filter((c) => {
        if (!q) return true;
        return `${c.name} ${c.nameHi || ''}`.toLowerCase().includes(q);
      }),
    [looseCategories, q]
  );

  const activeStreetFoodCats = React.useMemo(
    () =>
      streetFoodCategories.filter((c) => {
        if (!c.enabled || c.deleted) return false;
        if (!q) return true;
        const hi = c.nameHi || CAT_HI[c.name] || '';
        return `${c.name} ${hi}`.toLowerCase().includes(q);
      }),
    [streetFoodCategories, q]
  );

  const activeRestCats = React.useMemo(
    () =>
      restaurantCategories.filter((c) => {
        if (!c.enabled || c.deleted || c.restaurantId !== effectiveRestId || c.itemCount <= 0) {
          return false;
        }
        if (!q) return true;
        const hi = c.nameHi || CAT_HI[c.name] || '';
        return `${c.name} ${hi}`.toLowerCase().includes(q);
      }),
    [restaurantCategories, effectiveRestId, q]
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

  return (
    <div className="space-y-4 nm-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#092558] dark:text-white">
          {lang === 'hi' ? 'सभी कैटेगरी देखें' : 'Browse Categories'}
        </h1>

        <div className="inline-flex flex-wrap p-1 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] self-start gap-1">
          <button
            type="button"
            onClick={() => setScopeTab('grocery')}
            className={`px-3.5 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
              scopeTab === 'grocery'
                ? 'bg-[#092558] dark:bg-[#1B3261] text-white'
                : 'text-[#64748B] dark:text-slate-400 hover:text-[#092558] dark:hover:text-white'
            }`}
          >
            {lang === 'hi' ? 'किराना' : 'Grocery'} ({activeGrocCats.length})
          </button>
          <button
            type="button"
            onClick={() => setScopeTab('street_food')}
            className={`px-3.5 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
              scopeTab === 'street_food'
                ? 'bg-[#EC4899] text-white'
                : 'text-[#64748B] dark:text-slate-400 hover:text-[#DB2777] dark:hover:text-[#F472B6]'
            }`}
          >
            {lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food'} ({activeStreetFoodCats.length})
          </button>
          <button
            type="button"
            onClick={() => setScopeTab('restaurant')}
            className={`px-3.5 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
              scopeTab === 'restaurant'
                ? 'bg-[#092558] dark:bg-[#1B3261] text-white'
                : 'text-[#64748B] dark:text-slate-400 hover:text-[#092558] dark:hover:text-white'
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
              className={`px-4 py-2 rounded-full text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                effectiveRestId === r.id
                  ? 'bg-[#FFBF24] text-[#092558]'
                  : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
              }`}
            >
              {lang === 'hi' ? r.nameHi || r.name : r.name}
            </button>
          ))}
        </div>
      )}

      {scopeTab === 'street_food' ? (
        activeStreetFoodCats.length === 0 ? (
          <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-6 text-center text-sm text-[#64748B] dark:text-slate-400">
            {lang === 'hi'
              ? 'कोई स्ट्रीट फूड कैटेगरी नहीं मिली।'
              : 'No matching street food categories found.'}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {activeStreetFoodCats.map((cat) => {
              const label = lang === 'hi' ? cat.nameHi || CAT_HI[cat.name] || cat.name : cat.name;
              const imgKey = `catpage_sf_${cat.categoryId}`;
              return (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() => onSelectCategory('street_food', cat.name)}
                  className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#F9A8D4]/80 dark:border-[#9D174D]/60 hover:border-[#EC4899] overflow-hidden text-center shadow-sm transition-all cursor-pointer flex flex-col"
                >
                  {cat.imageUrl && !brokenImages[imgKey] ? (
                    <img
                      src={cat.imageUrl}
                      alt={label}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => onImageError(imgKey)}
                      className="w-full aspect-[4/3] object-cover bg-[#FAF6EF] dark:bg-[#0C1322]"
                    />
                  ) : (
                    <div className="w-full aspect-[4/3] bg-[#FDF2F8] dark:bg-[#2A1527] flex items-center justify-center text-3xl">
                      {EMOJI[cat.name] || '🧆'}
                    </div>
                  )}
                  <div className="p-3">
                    <div className="font-display font-bold text-sm text-[#092558] dark:text-white leading-snug line-clamp-2">
                      {label}
                    </div>
                    <div className="text-xs text-[#DB2777] dark:text-[#F472B6] mt-1 tabular-nums">
                      {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : scopeTab === 'grocery' ? (
        <div className="space-y-5">
          {activeLooseCats.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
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
                {activeLooseCats.map((cat) => {
                  const label = lang === 'hi' ? cat.nameHi : cat.name;
                  const imgKey = `catpage_lg_${cat.name}`;
                  return (
                    <button
                      key={`loose_${cat.name}`}
                      type="button"
                      onClick={() => onSelectCategory('grocery', cat.name)}
                      className="bg-white dark:bg-[#131C2E] rounded-[20px] border-2 border-[#E2C896] dark:border-[#63502A] hover:border-[#FF8500] overflow-hidden text-center shadow-sm transition-all cursor-pointer flex flex-col"
                    >
                      {cat.imageUrl && !brokenImages[imgKey] ? (
                        <img
                          src={cat.imageUrl}
                          alt={label}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => onImageError(imgKey)}
                          className="w-full aspect-[4/3] object-cover bg-[#FAF6EF] dark:bg-[#0C1322]"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] bg-[#FAF6EF] dark:bg-[#0C1322] flex items-center justify-center text-3xl">
                          {cat.emoji || '🌾'}
                        </div>
                      )}
                      <div className="p-3">
                        <div className="font-display font-bold text-sm text-[#092558] dark:text-white leading-snug line-clamp-2">
                          {label}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
                          {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeGrocCats.length > 0 ? (
            <div className="space-y-2.5">
              <h2 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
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
                      className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#3B82F6] overflow-hidden text-center shadow-sm transition-all cursor-pointer flex flex-col"
                    >
                      {cat.imageUrl && !brokenImages[imgKey] ? (
                        <img
                          src={cat.imageUrl}
                          alt={label}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => onImageError(imgKey)}
                          className="w-full aspect-[4/3] object-cover bg-[#FAF6EF] dark:bg-[#0C1322]"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] bg-[#FAF6EF] dark:bg-[#0C1322] flex items-center justify-center text-3xl">
                          {EMOJI[cat.name] || '🛒'}
                        </div>
                      )}
                      <div className="p-3">
                        <div className="font-display font-bold text-sm text-[#092558] dark:text-white leading-snug line-clamp-2">
                          {label}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
                          {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : activeLooseCats.length === 0 ? (
            <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-6 text-center text-sm text-[#64748B] dark:text-slate-400">
              {lang === 'hi'
                ? 'खोज के अनुसार कोई कैटेगरी नहीं मिली।'
                : 'No matching grocery categories found.'}
            </div>
          ) : null}
        </div>
      ) : activeRestCats.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-6 text-center text-sm text-[#64748B] dark:text-slate-400">
          {lang === 'hi'
            ? 'इस रेस्टोरेंट में कोई मिलान करने वाली कैटेगरी नहीं मिली।'
            : 'No matching categories found for this restaurant.'}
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
                className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] dark:hover:border-[#3B82F6] overflow-hidden text-center shadow-sm transition-all cursor-pointer flex flex-col"
              >
                {cat.imageUrl && !brokenImages[imgKey] ? (
                  <img
                    src={cat.imageUrl}
                    alt={label}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => onImageError(imgKey)}
                    className="w-full aspect-[4/3] object-cover bg-[#FAF6EF] dark:bg-[#0C1322]"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] bg-[#FAF6EF] dark:bg-[#0C1322] flex items-center justify-center text-3xl">
                    {EMOJI[cat.name] || '🍴'}
                  </div>
                )}
                <div className="p-3">
                  <div className="font-display font-bold text-sm text-[#092558] dark:text-white leading-snug line-clamp-2">
                    {label}
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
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
  smartCombos = [],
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
  onAddCombo,
  onChangeComboQty,
  onApplyPromotionalOffer,
  onBrowseGrocery,
  onBrowseRestaurants,
}: {
  lang: LangCode;
  storeSettings: StoreSettingsState;
  activePromotionalOffers?: PromotionalOffer[];
  smartCombos?: EvaluatedSmartCombo[];
  discountedEntries: Array<{
    shopId: string;
    shopName: string;
    isAvailable: boolean;
    isShopClosed: boolean;
    item: GroceryCatalogItem | LiveRestaurantFood;
    displayName: string;
    photo?: string;
    offerBadge?: string;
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
  onAddCombo?: (comboId: string) => void;
  onChangeComboQty?: (comboId: string, delta: number) => void;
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
      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#092558] dark:text-white">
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
                className="bg-white dark:bg-[#131C2E] rounded-[20px] border-2 border-[#E2C896] dark:border-[#63502A] p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  {offer.bannerUrl && (
                    <img
                      src={offer.bannerUrl}
                      alt={offer.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-2xl object-cover border border-[#EAE4D8] dark:border-[#22304A] shrink-0"
                    />
                  )}
                  <div className="min-w-0 space-y-1 flex-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#16A34A] text-white text-[11px] font-extrabold tabular-nums">
                      {discountText}
                    </span>
                    <h2 className="font-display font-extrabold text-base text-[#092558] dark:text-white leading-snug">
                      {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                    </h2>
                    {(offer.description || offer.descriptionHi) && (
                      <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                        {lang === 'hi'
                          ? offer.descriptionHi || offer.description
                          : offer.description || offer.descriptionHi}
                      </p>
                    )}
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                  {offer.couponCode ? (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(offer.offerId, offer.couponCode!)}
                      className="px-3.5 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-dashed border-[#FF8500] text-[#092558] dark:text-white font-display font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{offer.couponCode}</span>
                      {copiedCodeId === offer.offerId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#FF8500]" />
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-[#15803D] dark:text-[#22C55E]">
                      {lang === 'hi' ? 'चेकआउट में स्वतः लागू करें' : 'Auto-apply in cart'}
                    </span>
                  )}

                  {onApplyPromotionalOffer && (
                    <button
                      type="button"
                      onClick={() => onApplyPromotionalOffer(offer)}
                      className="px-4 py-1.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#071D46] text-white text-xs font-bold cursor-pointer"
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
        <div className="rounded-[20px] bg-gradient-to-r from-[#092558] to-[#1B3261] dark:from-[#091120] dark:to-[#131C2E] border border-transparent dark:border-[#22304A] text-white p-4 shadow-sm flex items-center justify-between gap-3">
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
        <div className="rounded-[20px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] p-4 text-sm text-[#092558] dark:text-white font-medium">
          {lang === 'hi'
            ? storeSettings.announcementHi || storeSettings.announcementEn
            : storeSettings.announcementEn || storeSettings.announcementHi}
        </div>
      )}

      {/* Active Smart Combos inside Offers */}
      {smartCombos.length > 0 && onAddCombo && onChangeComboQty && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FF8500] shrink-0" />
            <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#092558] dark:text-white">
              {lang === 'hi' ? 'स्मार्ट कॉम्बो डील्स' : 'Smart Combos'}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {smartCombos.map((evalCombo) => (
              <SmartComboCard
                key={evalCombo.combo.comboId}
                lang={lang}
                evaluated={evalCombo}
                cartQty={cart[`combo|${evalCombo.combo.comboId}|Full`] || 0}
                onAdd={(comboId) => onAddCombo(comboId)}
                onChangeQty={(comboId, delta) => onChangeComboQty(comboId, delta)}
              />
            ))}
          </div>
        </section>
      )}

      {discountedEntries.length === 0 &&
      activePromotionalOffers.length === 0 &&
      smartCombos.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-6 text-center space-y-3">
          <Tag className="w-8 h-8 text-[#FFBF24] mx-auto" />
          <div className="font-display font-bold text-base text-[#092558] dark:text-white">
            {lang === 'hi'
              ? 'अभी कोई सक्रिय ऑफ़र उपलब्ध नहीं है'
              : 'No active offers right now'}
          </div>
          <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-sm mx-auto">
            {lang === 'hi'
              ? 'आप हमारा पूरा किराना और रेस्टोरेंट मेनू देख सकते हैं।'
              : 'Browse our fresh grocery catalog and local restaurant menus anytime.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBrowseGrocery}
              className="px-4 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'किराना देखें' : 'Browse Grocery'}
            </button>
            <button
              type="button"
              onClick={onBrowseRestaurants}
              className="px-4 py-2.5 rounded-full bg-[#FFBF24] text-[#092558] text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'रेस्टोरेंट देखें' : 'Browse Restaurants'}
            </button>
          </div>
        </div>
      ) : discountedEntries.length > 0 ? (
        <div className="space-y-2.5">
          <h2 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
            {lang === 'hi' ? 'ऑफ़र में शामिल आइटम' : 'Products on Offer'}
          </h2>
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
                  offerBadge={entry.offerBadge}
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
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#092558] dark:text-white">
          {lang === 'hi' ? 'मेरी विशलिस्ट' : 'Saved Wishlist'}
        </h1>
        <span className="text-xs font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
          {entries.length} {lang === 'hi' ? 'आइटम' : 'saved'}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] rounded-[20px] border border-[#EAE4D8] dark:border-[#22304A] p-6 text-center space-y-3">
          <Heart className="w-8 h-8 text-rose-500 mx-auto" />
          <div className="font-display font-bold text-base text-[#092558] dark:text-white">
            {lang === 'hi' ? 'आपकी विशलिस्ट खाली है' : 'Your wishlist is empty'}
          </div>
          <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-sm mx-auto">
            {lang === 'hi'
              ? 'अपने पसंदीदा किराना या रेस्टोरेंट डिश को सेव करने के लिए ❤️ आइकन दबाएँ।'
              : 'Tap the heart icon on any grocery product or dish to save it here for quick ordering.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBrowseGrocery}
              className="px-4 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'किराना देखें' : 'Browse Grocery'}
            </button>
            <button
              type="button"
              onClick={onBrowseRestaurants}
              className="px-4 py-2.5 rounded-full bg-[#FFBF24] text-[#092558] text-xs font-bold cursor-pointer"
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
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#131C2E] w-full md:max-w-md rounded-t-[28px] md:rounded-[24px] border-t md:border border-[#EAE4D8] dark:border-[#22304A] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 max-h-[82dvh] overflow-y-auto shadow-2xl nm-fade-up">
        <div className="w-10 h-1.5 bg-[#EAE4D8] dark:bg-[#22304A] rounded-full mx-auto -mt-1 md:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-extrabold text-base text-[#092558] dark:text-white">
            <SlidersHorizontal className="w-4 h-4 text-[#092558] dark:text-[#60A5FA]" />
            <span>{lang === 'hi' ? 'फ़िल्टर और क्रम' : 'Filter & Sort'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="w-9 h-9 rounded-full bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sort */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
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
                className={`py-2.5 px-2 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                  filterState.sortBy === val
                    ? 'bg-[#092558] dark:bg-[#1B3261] text-white'
                    : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 border border-[#EAE4D8] dark:border-[#22304A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2">
          <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
            <span className="text-xs font-bold text-[#092558] dark:text-slate-200">
              {lang === 'hi' ? 'केवल उपलब्ध आइटम दिखाएँ' : 'In Stock / Available Only'}
            </span>
            <input
              type="checkbox"
              checked={filterState.inStockOnly}
              onChange={(e) =>
                onChangeFilter({ ...filterState, inStockOnly: e.target.checked })
              }
              className="w-4 h-4 accent-[#092558] dark:accent-[#3B82F6]"
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] cursor-pointer">
            <span className="text-xs font-bold text-[#092558] dark:text-slate-200">
              {lang === 'hi' ? 'केवल छूट वाले आइटम' : 'Discounted Items Only'}
            </span>
            <input
              type="checkbox"
              checked={filterState.discountedOnly}
              onChange={(e) =>
                onChangeFilter({ ...filterState, discountedOnly: e.target.checked })
              }
              className="w-4 h-4 accent-[#092558] dark:accent-[#3B82F6]"
            />
          </label>
        </div>

        {/* Category Jump */}
        {categories && categories.length > 0 && onSelectCategory && (
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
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
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#092558] dark:bg-[#1B3261] text-white'
                      : 'bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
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
            className="flex-1 h-11 rounded-full border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 font-display font-bold text-xs cursor-pointer"
          >
            {lang === 'hi' ? 'रीसेट करें' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white font-display font-bold text-xs cursor-pointer"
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
            active ? 'stroke-[2.4] fill-current' : 'stroke-[1.9]'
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
      className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-white dark:bg-[#091120] rounded-t-[24px] border-t border-[#EAE4D8] dark:border-[#1E2B45] shadow-[0_-6px_24px_rgba(9,37,88,0.10)] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)] pb-[env(safe-area-inset-bottom)] transition-colors"
    >
      <div className="grid grid-cols-5 h-[64px]">
        {items.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'text-[#092558] dark:text-white'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-8 h-1 rounded-b-full bg-[#D4A44A] dark:bg-[#FFBF24]"
                />
              )}
              <span className="relative flex items-center justify-center">
                {tab.icon(active)}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FFBF24] text-[#092558] text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] leading-tight tracking-tight ${
                  active
                    ? 'font-extrabold text-[#092558] dark:text-white'
                    : 'font-medium text-[#64748B] dark:text-slate-400'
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
