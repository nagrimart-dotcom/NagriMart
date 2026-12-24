import React, { useEffect, useMemo } from 'react';
import { ArrowRight, Clock, Megaphone, Sparkles, Store, Utensils } from 'lucide-react';
import type { LangCode } from '../contexts/AuthContext';
import type { SponsoredAd } from '../contexts/MarketingContext';
import type { LiveRestaurant, LiveRestaurantFood } from '../contexts/StoreConfigContext';
import type { EvaluatedSmartCombo } from '../data/smartComboData';
import { resolveRestaurantDisplayRegularPrice } from '../utils/displayPrice';
import { FoodDietBadgeOverlay } from './FoodDietBadgeOverlay';
import { HeroFloatingCarousel } from './HeroFloatingCarousel';
import { SmartComboCard } from './SmartComboCard';
import restaurantsPlateImg from '../assets/images/card_restaurants_plate_3d_1796461808584.jpg';
import groceryCartImg from '../assets/images/card_grocery_cart_3d_1796461809310.jpg';
import streetFoodPlatterImg from '../assets/images/card_street_food_3d_1797408876143.jpg';
import { MORNING_BREAKFAST_CARD_IMG } from '../data/morningBreakfastCatalogData';

interface HomeSectionProps {
  lang: LangCode;
  restaurantCount: number;
  groceryCount: number;
  streetFoodCount: number;
  breakfastCount: number;
  isSignedIn: boolean;
  onSelectRestaurants: () => void;
  onSelectGrocery: () => void;
  onSelectStreetFood: () => void;
  onSelectBreakfast: () => void;
  onOpenLogin: () => void;
  homepageBannerAds?: SponsoredAd[];
  featuredProductAds?: SponsoredAd[];
  featuredRestaurantAds?: SponsoredAd[];
  liveRestaurants?: LiveRestaurant[];
  cart?: Record<string, number>;
  onTrackAdImpression?: (adId: string) => void;
  onTrackAdClick?: (adId: string) => void;
  onAddToCart?: (shopItem: string, size: 'Half' | 'Full') => void;
  onChangeQty?: (cartKey: string, delta: number) => void;
  onSelectRestaurantById?: (restaurantId: string) => void;
  onOpenSponsoredItem?: (ad: SponsoredAd) => void;
  smartCombos?: EvaluatedSmartCombo[];
  onAddCombo?: (comboId: string) => void;
  onChangeComboQty?: (comboId: string, delta: number) => void;
  onOpenOffers?: () => void;
}

export const HomeSection = React.memo(function HomeSection({
  lang,
  restaurantCount,
  groceryCount,
  streetFoodCount,
  breakfastCount,
  isSignedIn,
  onSelectRestaurants,
  onSelectGrocery,
  onSelectStreetFood,
  onSelectBreakfast,
  onOpenLogin,
  homepageBannerAds = [],
  featuredProductAds = [],
  featuredRestaurantAds = [],
  liveRestaurants = [],
  cart = {},
  onTrackAdImpression,
  onTrackAdClick,
  onAddToCart,
  onChangeQty,
  onSelectRestaurantById,
  onOpenSponsoredItem,
  smartCombos = [],
  onAddCombo,
  onChangeComboQty,
  onOpenOffers,
}: HomeSectionProps) {
  useEffect(() => {
    if (!onTrackAdImpression) return;
    homepageBannerAds.forEach((ad) => onTrackAdImpression(ad.adId));
    featuredProductAds.forEach((ad) => onTrackAdImpression(ad.adId));
    featuredRestaurantAds.forEach((ad) => onTrackAdImpression(ad.adId));
  }, [homepageBannerAds, featuredProductAds, featuredRestaurantAds, onTrackAdImpression]);

  const { liveRestaurantById, liveDishByKey } = useMemo(() => {
    const restMap = new Map<string, LiveRestaurant>();
    const dishMap = new Map<string, LiveRestaurantFood>();
    for (const r of liveRestaurants) {
      restMap.set(r.id, r);
      for (const m of r.menu) {
        dishMap.set(`${r.id}|${m.id}`, m);
      }
    }
    return { liveRestaurantById: restMap, liveDishByKey: dishMap };
  }, [liveRestaurants]);

  const restCountText =
    lang === 'hi'
      ? `${restaurantCount} स्थानीय रेस्टोरेंट`
      : `${restaurantCount} local ${restaurantCount === 1 ? 'restaurant' : 'restaurants'}`;

  const groceryCountText =
    lang === 'hi'
      ? `${groceryCount} दैनिक उत्पाद उपलब्ध`
      : `${groceryCount} grocery ${groceryCount === 1 ? 'product' : 'products'}`;

  const streetFoodCountText =
    lang === 'hi'
      ? `${streetFoodCount} आइटम`
      : `${streetFoodCount} ${streetFoodCount === 1 ? 'item' : 'items'}`;

  const breakfastCountText =
    lang === 'hi'
      ? `${breakfastCount} आइटम`
      : `${breakfastCount} ${breakfastCount === 1 ? 'item' : 'items'}`;

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-7">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden rounded-[24px] sm:rounded-[28px] bg-gradient-to-br from-[#FAF6EF] via-[#F7EEDB] to-[#FFE4B8] dark:from-[#091120] dark:via-[#111C33] dark:to-[#182848] border border-[#EAE4D8] dark:border-[#22304A] shadow-[0_14px_36px_rgba(9,37,88,0.08)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)]">
        {/* Decorative warm orange/gold curved backdrop sweep */}
        <svg
          viewBox="0 0 1200 420"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M520,420 C760,345 930,185 1200,45 L1200,420 Z"
            fill="#FF8500"
            className="opacity-20 dark:opacity-15"
          />
          <path
            d="M680,420 C880,360 1030,245 1200,130 L1200,420 Z"
            fill="#FF8500"
            className="opacity-85 dark:opacity-35"
          />
        </svg>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center px-5 sm:px-8 lg:px-10 xl:px-12 py-5 sm:py-7 lg:py-8">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7 min-w-0 space-y-3 sm:space-y-4">
            <h1
              className="font-display font-extrabold text-[#092558] dark:text-white tracking-tight leading-[1.12]"
              style={{
                fontSize: 'clamp(1.75rem, 3.8vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              {lang === 'hi' ? (
                <>
                  आप क्या <span className="text-[#FF8500]">ऑर्डर</span> करना चाहेंगे?
                </>
              ) : (
                <>
                  What would you like to{' '}
                  <span className="text-[#FF8500]">order?</span>
                </>
              )}
            </h1>

            <p className="text-sm sm:text-base lg:text-lg xl:text-xl text-[#4D4D4D] dark:text-slate-300 leading-relaxed max-w-xl font-medium">
              {lang === 'hi'
                ? 'स्थानीय रेस्टोरेंट या रोज़मर्रा का किराना चुनें और सीधे WhatsApp पर अपना ऑर्डर भेजें।'
                : 'Choose local restaurants or daily groceries and place your order directly on WhatsApp.'}
            </p>

            {!isSignedIn && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="text-sm sm:text-base font-semibold text-[#092558] dark:text-[#FFBF24] underline underline-offset-4 hover:text-[#FF8500] transition-colors cursor-pointer text-left"
                >
                  {lang === 'hi'
                    ? 'पता सेव करने के लिए Google से साइन इन करें'
                    : 'Sign in with Google to auto-fill your delivery location'}
                </button>
              </div>
            )}
          </div>

          {/* Right Hero Floating Promotional Carousel */}
          <div className="lg:col-span-5 min-w-0 flex items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-[440px] lg:max-w-[460px] rounded-[20px] overflow-hidden shadow-[0_12px_28px_rgba(9,37,88,0.14)] dark:shadow-[0_14px_32px_rgba(0,0,0,0.45)] nm-float bg-[#FFF3DC] dark:bg-[#131C2E] border border-transparent dark:border-[#22304A]">
              <HeroFloatingCarousel lang={lang} />
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY CARDS: Restaurants, Street Food, Morning Breakfast & Grocery */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5 items-stretch nm-fade-up">
        {/* Restaurants Category Card */}
        <button
          type="button"
          onClick={onSelectRestaurants}
          className="group w-full h-full min-w-0 bg-white dark:bg-[#131C2E] rounded-[22px] sm:rounded-[26px] border-2 border-[#FFD9AE] dark:border-[#63502A] hover:border-[#FF8500] p-4 sm:p-5 lg:p-6 shadow-[0_10px_28px_rgba(255,133,0,0.10)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] hover:shadow-[0_14px_34px_rgba(255,133,0,0.18)] transition-all duration-200 hover:-translate-y-0.5 text-left flex flex-row md:flex-col items-center md:items-start gap-3.5 sm:gap-5 md:gap-4 cursor-pointer overflow-hidden"
        >
          <div className="w-[72px] h-[72px] sm:w-24 sm:h-24 md:w-20 md:h-20 lg:w-24 lg:h-24 shrink-0 rounded-2xl overflow-hidden bg-white dark:bg-[#0C1322] p-1 flex items-center justify-center">
            <img
              src={restaurantsPlateImg}
              alt={lang === 'hi' ? 'प्लेट, काँटा और चाकू' : 'Plate, fork, and knife'}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-xl group-hover:scale-105 transition-transform duration-200"
            />
          </div>

          <div className="flex-1 min-w-0 w-full flex flex-col justify-between md:h-full">
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-lg sm:text-xl lg:text-2xl text-[#092558] dark:text-white tracking-tight leading-tight">
                {lang === 'hi' ? 'रेस्टोरेंट' : 'Restaurants'}
              </h2>
              <p className="text-xs sm:text-sm lg:text-[15px] text-[#64748B] dark:text-slate-300 mt-1 leading-snug">
                {lang === 'hi'
                  ? 'स्थानीय रेस्टोरेंट से स्वादिष्ट खाना देखें और मँगवाएँ।'
                  : 'Explore delicious food from local restaurants.'}
              </p>
            </div>
            <div className="mt-2 md:mt-4 md:pt-1 w-full flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm lg:text-[15px] font-bold text-[#FF8500] tabular-nums leading-tight">
                {restCountText}
              </span>
              <span
                aria-hidden="true"
                className="hidden md:flex w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#FF8500] group-hover:bg-[#e67700] text-white items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
              >
                <ArrowRight className="w-5 h-5" />
              </span>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="flex md:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#FF8500] group-hover:bg-[#e67700] text-white items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
          >
            <ArrowRight className="w-5 h-5" />
          </span>
        </button>

        {/* Street Food Category Card */}
        <button
          type="button"
          onClick={onSelectStreetFood}
          className="group w-full h-full min-w-0 bg-white dark:bg-[#131C2E] rounded-[22px] sm:rounded-[26px] border-2 border-[#F472B6]/85 dark:border-[#DB2777]/80 hover:border-[#EC4899] p-4 sm:p-5 lg:p-6 shadow-[0_10px_28px_rgba(236,72,153,0.10)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] hover:shadow-[0_14px_34px_rgba(236,72,153,0.18)] transition-all duration-200 hover:-translate-y-0.5 text-left flex flex-row md:flex-col items-center md:items-start gap-3.5 sm:gap-5 md:gap-4 cursor-pointer overflow-hidden"
        >
          <div className="w-[72px] h-[72px] sm:w-24 sm:h-24 md:w-20 md:h-20 lg:w-24 lg:h-24 shrink-0 rounded-2xl overflow-hidden bg-white dark:bg-[#0C1322] p-1 flex items-center justify-center">
            <img
              src={streetFoodPlatterImg}
              alt={
                lang === 'hi'
                  ? 'पानी पूरी, मोमोज, समोसा और कचौरी की स्ट्रीट फूड थाली'
                  : 'Indian street food platter with Pani Puri, Momos, Samosa, and Kachori'
              }
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-xl group-hover:scale-105 transition-transform duration-200"
            />
          </div>

          <div className="flex-1 min-w-0 w-full flex flex-col justify-between md:h-full">
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-lg sm:text-xl lg:text-2xl text-[#092558] dark:text-white tracking-tight leading-tight">
                {lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food'}
              </h2>
              <p className="text-xs sm:text-sm lg:text-[15px] text-[#64748B] dark:text-slate-300 mt-1 leading-snug">
                {lang === 'hi'
                  ? 'मोमोज, पानी पूरी, समोसा और अन्य स्वादिष्ट स्नैक्स।'
                  : 'Tasty snacks like Momos, Pani Puri, Samosa & more.'}
              </p>
            </div>
            <div className="mt-2 md:mt-4 md:pt-1 w-full flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm lg:text-[15px] font-bold text-[#EC4899] dark:text-[#F472B6] tabular-nums leading-tight">
                {streetFoodCountText}
              </span>
              <span
                aria-hidden="true"
                className="hidden md:flex w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#EC4899] group-hover:bg-[#DB2777] text-white items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
              >
                <ArrowRight className="w-5 h-5" />
              </span>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="flex md:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#EC4899] group-hover:bg-[#DB2777] text-white items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
          >
            <ArrowRight className="w-5 h-5" />
          </span>
        </button>

        {/* Morning Breakfast Category Card */}
        <button
          type="button"
          onClick={onSelectBreakfast}
          className="group w-full h-full min-w-0 bg-white dark:bg-[#131C2E] rounded-[22px] sm:rounded-[26px] border-2 border-[#FDE047] dark:border-[#FACC15] hover:border-[#EAB308] p-4 sm:p-5 lg:p-6 shadow-[0_10px_28px_rgba(250,204,21,0.12)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] hover:shadow-[0_14px_34px_rgba(250,204,21,0.22)] transition-all duration-200 hover:-translate-y-0.5 text-left flex flex-row md:flex-col items-center md:items-start gap-3.5 sm:gap-5 md:gap-4 cursor-pointer overflow-hidden"
        >
          <div className="w-[72px] h-[72px] sm:w-24 sm:h-24 md:w-20 md:h-20 lg:w-24 lg:h-24 shrink-0 rounded-2xl overflow-hidden bg-white dark:bg-[#0C1322] p-1 flex items-center justify-center">
            <img
              src={MORNING_BREAKFAST_CARD_IMG}
              alt={
                lang === 'hi'
                  ? 'इडली, डोसा, पोहा, सांभर वड़ा और ढोकला की सुबह के नाश्ते की थाली'
                  : 'Indian morning breakfast platter with Idli, Dosa, Poha, Sambar Vada, and Dhokla'
              }
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-xl group-hover:scale-105 transition-transform duration-200"
            />
          </div>

          <div className="flex-1 min-w-0 w-full flex flex-col justify-between md:h-full">
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-lg sm:text-xl lg:text-2xl text-[#092558] dark:text-white tracking-tight leading-tight">
                {lang === 'hi' ? 'सुबह का नाश्ता' : 'Morning Breakfast'}
              </h2>
              <p className="text-xs sm:text-sm lg:text-[15px] text-[#64748B] dark:text-slate-300 mt-1 leading-snug">
                {lang === 'hi'
                  ? 'स्वादिष्ट भारतीय नाश्ते के साथ अपने दिन की शुरुआत करें।'
                  : 'Start your day with delicious Indian breakfast.'}
              </p>
            </div>
            <div className="mt-2 md:mt-4 md:pt-1 w-full flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm lg:text-[15px] font-bold text-[#CA8A04] dark:text-[#FACC15] tabular-nums leading-tight">
                {breakfastCountText}
              </span>
              <span
                aria-hidden="true"
                className="hidden md:flex w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#FACC15] group-hover:bg-[#EAB308] text-[#092558] items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
              >
                <ArrowRight className="w-5 h-5" />
              </span>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="flex md:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#FACC15] group-hover:bg-[#EAB308] text-[#092558] items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
          >
            <ArrowRight className="w-5 h-5" />
          </span>
        </button>

        {/* Grocery Category Card */}
        <button
          type="button"
          onClick={onSelectGrocery}
          className="group w-full h-full min-w-0 bg-white dark:bg-[#131C2E] rounded-[22px] sm:rounded-[26px] border-2 border-[#BFE0FF] dark:border-[#223B66] hover:border-[#1685E8] dark:hover:border-[#3B82F6] p-4 sm:p-5 lg:p-6 shadow-[0_10px_28px_rgba(22,133,232,0.10)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] hover:shadow-[0_14px_34px_rgba(22,133,232,0.18)] transition-all duration-200 hover:-translate-y-0.5 text-left flex flex-row md:flex-col items-center md:items-start gap-3.5 sm:gap-5 md:gap-4 cursor-pointer overflow-hidden"
        >
          <div className="w-[72px] h-[72px] sm:w-24 sm:h-24 md:w-20 md:h-20 lg:w-24 lg:h-24 shrink-0 rounded-2xl overflow-hidden bg-white dark:bg-[#0C1322] p-1 flex items-center justify-center">
            <img
              src={groceryCartImg}
              alt={
                lang === 'hi'
                  ? 'ताज़ी सब्ज़ियों, दूध और ब्रेड से भरी शॉपिंग कार्ट'
                  : 'Shopping cart filled with fresh vegetables, milk, and daily essentials'
              }
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-xl group-hover:scale-105 transition-transform duration-200"
            />
          </div>

          <div className="flex-1 min-w-0 w-full flex flex-col justify-between md:h-full">
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-lg sm:text-xl lg:text-2xl text-[#092558] dark:text-white tracking-tight leading-tight">
                {lang === 'hi' ? 'किराना' : 'Grocery'}
              </h2>
              <p className="text-xs sm:text-sm lg:text-[15px] text-[#64748B] dark:text-slate-300 mt-1 leading-snug">
                {lang === 'hi'
                  ? 'पास की दुकान से रोज़मर्रा का जरूरी सामान मँगवाएँ।'
                  : 'Get your daily essentials from nearby stores.'}
              </p>
            </div>
            <div className="mt-2 md:mt-4 md:pt-1 w-full flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm lg:text-[15px] font-bold text-[#1685E8] dark:text-[#60A5FA] tabular-nums leading-tight">
                {groceryCountText}
              </span>
              <span
                aria-hidden="true"
                className="hidden md:flex w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#1685E8] group-hover:bg-[#0e72cc] text-white items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
              >
                <ArrowRight className="w-5 h-5" />
              </span>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="flex md:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1685E8] group-hover:bg-[#0e72cc] text-white items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
          >
            <ArrowRight className="w-5 h-5" />
          </span>
        </button>
      </section>

      {/* HOMEPAGE PROMOTIONAL SPONSORED BANNERS */}
      {homepageBannerAds.length > 0 && (
        <section className="space-y-3 nm-fade-up" aria-label="Sponsored Promotions">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {homepageBannerAds.map((ad) => {
              const liveRest = liveRestaurantById.get(ad.restaurantId);
              const imgSrc = ad.bannerImageUrl || ad.itemImageUrl || liveRest?.coverImageUrl || liveRest?.logo;
              const headline =
                ad.bannerHeadline ||
                (ad.itemName
                  ? `${lang === 'hi' ? ad.itemNameHi || ad.itemName : ad.itemName} — ${
                      lang === 'hi' ? ad.restaurantNameHi || ad.restaurantName : ad.restaurantName
                    }`
                  : lang === 'hi'
                  ? ad.restaurantNameHi || ad.restaurantName
                  : ad.restaurantName);
              const subcopy =
                ad.bannerSubcopy ||
                (lang === 'hi'
                  ? `${ad.restaurantNameHi || ad.restaurantName} से ताज़ा और स्वादिष्ट ऑर्डर करें`
                  : `Order fresh specials from ${ad.restaurantName}`);

              return (
                <div
                  key={ad.adId}
                  className="relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#092558] via-[#12397D] to-[#1A4B9B] dark:from-[#091120] dark:via-[#111C33] dark:to-[#1B3261] text-white border border-[#092558] dark:border-[#22304A] shadow-[0_10px_28px_rgba(9,37,88,0.16)] p-4 sm:p-5 flex items-center justify-between gap-4"
                >
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FF8500] text-white text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                        <Megaphone className="w-3 h-3" />
                        <span>{lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}</span>
                      </span>
                      <span className="text-xs font-bold text-[#FFBF24] truncate">
                        {lang === 'hi' ? ad.restaurantNameHi || ad.restaurantName : ad.restaurantName}
                      </span>
                    </div>

                    <h3 className="font-display font-extrabold text-base sm:text-lg leading-snug text-white">
                      {headline}
                    </h3>
                    <p className="text-xs text-white/85 line-clamp-2">{subcopy}</p>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onTrackAdClick?.(ad.adId);
                          if (ad.itemId && onOpenSponsoredItem) {
                            onOpenSponsoredItem(ad);
                          } else {
                            onSelectRestaurantById?.(ad.restaurantId);
                          }
                        }}
                        className="px-4 py-2 rounded-full bg-[#FFBF24] hover:bg-[#f2b214] text-[#092558] font-display font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <span>{lang === 'hi' ? 'अभी ऑर्डर करें' : 'Order Now'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {imgSrc && (
                    <div className="w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 rounded-2xl bg-white dark:bg-[#0C1322] p-1.5 shrink-0 overflow-hidden shadow-md">
                      <img
                        src={imgSrc}
                        alt={headline}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* DEDICATED FEATURED PRODUCTS SECTION (Sponsored Products) */}
      {featuredProductAds.length > 0 && (
        <section className="space-y-3 sm:space-y-4 nm-fade-up">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-extrabold text-lg sm:text-2xl text-[#092558] dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'विशेष प्रायोजित व्यंजन' : 'Featured Products'}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
                {lang === 'hi'
                  ? 'नागरी के स्थानीय रेस्टोरेंट से चुनिंदा लोकप्रिय व्यंजन'
                  : 'Promoted dishes from local Nagri restaurants'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {featuredProductAds.map((ad) => {
              const liveRest = liveRestaurantById.get(ad.restaurantId);
              const liveDish = ad.itemId
                ? liveDishByKey.get(`${ad.restaurantId}|${ad.itemId}`)
                : undefined;
              const isAvailable = Boolean(
                liveRest && liveRest.isOpen && liveDish && liveDish.available && liveDish.enabled
              );

              const displayName =
                lang === 'hi'
                  ? liveDish?.nh || ad.itemNameHi || liveDish?.n || ad.itemName || ad.restaurantName
                  : liveDish?.n || ad.itemName || ad.restaurantName;
              const restTitle =
                lang === 'hi'
                  ? liveRest?.nameHi || ad.restaurantNameHi || liveRest?.name || ad.restaurantName
                  : liveRest?.name || ad.restaurantName;
              const photo =
                liveDish?.imageUrl ||
                (liveDish && liveRest?.photos[String(liveDish.id)]) ||
                ad.itemImageUrl ||
                liveRest?.logo;
              const priceHalf = liveDish?.h ?? ad.itemHalfPrice;
              const priceFull = liveDish?.f ?? ad.itemPrice;
              const fullRegularPrice = liveDish
                ? resolveRestaurantDisplayRegularPrice({
                    sellingPrice: priceFull,
                    manualRegularPrice: liveDish.regularPrice,
                    manualDiscountPrice: liveDish.discountPrice,
                    globalRegularPrice: liveDish.globalRegularPrice,
                  })
                : undefined;
              const halfRegularPrice =
                liveDish &&
                priceHalf &&
                typeof liveDish.globalHalfRegularPrice === 'number' &&
                liveDish.globalHalfRegularPrice > priceHalf
                  ? liveDish.globalHalfRegularPrice
                  : undefined;
              const itemKey = `${ad.restaurantId}|${ad.itemId || ''}`;
              const fullQty = ad.itemId ? cart[`${itemKey}|Full`] || 0 : 0;
              const halfQty = ad.itemId ? cart[`${itemKey}|Half`] || 0 : 0;

              return (
                <article
                  key={ad.adId}
                  className="bg-white dark:bg-[#131C2E] rounded-[20px] border-2 border-[#E2C896] dark:border-[#63502A] hover:border-[#FF8500] shadow-[0_8px_20px_rgba(9,37,88,0.07)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.35)] overflow-hidden flex flex-col justify-between transition-all"
                >
                  <div>
                    <div className="p-2 pb-0">
                      <div className="relative aspect-[4/3] w-full rounded-[14px] bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            onTrackAdClick?.(ad.adId);
                            if (onOpenSponsoredItem) {
                              onOpenSponsoredItem(ad);
                            } else {
                              onSelectRestaurantById?.(ad.restaurantId);
                            }
                          }}
                          className="w-full h-full flex items-center justify-center p-1.5 cursor-pointer"
                        >
                          {photo ? (
                            <img
                              src={photo}
                              alt={displayName}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className={`w-full h-full object-contain rounded-[10px] ${
                                isAvailable ? '' : 'grayscale opacity-65'
                              }`}
                            />
                          ) : (
                            <Utensils className="w-8 h-8 text-[#FF8500]" />
                          )}
                        </button>

                        {/* Clearly Visible Sponsored Badge */}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#092558] dark:bg-[#1B3261] text-[#FFBF24] text-[9px] font-extrabold uppercase tracking-wide shadow-sm">
                          {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                        </span>

                        <FoodDietBadgeOverlay
                          classification={liveDish?.vegClassification}
                          size="md"
                          hasBottomBanner={!isAvailable}
                        />

                        {!isAvailable && (
                          <div className="absolute inset-x-0 bottom-0 bg-red-700/90 text-white text-[10px] font-bold text-center py-0.5">
                            {liveRest && !liveRest.isOpen
                              ? lang === 'hi'
                                ? 'रेस्टोरेंट बंद'
                                : 'Closed'
                              : lang === 'hi'
                              ? 'उपलब्ध नहीं'
                              : 'Unavailable'}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-3 pt-2.5 pb-1 space-y-1">
                      <h3 className="font-display font-bold text-xs sm:text-sm text-[#092558] dark:text-white line-clamp-2 leading-snug">
                        {displayName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          onTrackAdClick?.(ad.adId);
                          onSelectRestaurantById?.(ad.restaurantId);
                        }}
                        className="text-[11px] font-semibold text-[#FF8500] hover:underline truncate block text-left cursor-pointer"
                      >
                        {restTitle}
                      </button>
                      {liveRest && !liveRest.isOpen && (
                        <div className="text-[10px] font-semibold text-red-600 dark:text-red-400 truncate tabular-nums">
                          {lang === 'hi'
                            ? liveRest.scheduleStatus.nextOpenTimeTextHi
                            : liveRest.scheduleStatus.nextOpenTimeTextEn}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-3 pt-1 space-y-2">
                    <div className="space-y-0.5 tabular-nums">
                      <div className="flex items-baseline gap-1.5 flex-wrap text-xs sm:text-sm font-extrabold text-[#092558] dark:text-white">
                        {priceHalf ? (
                          <>
                            <span>₹{priceHalf}</span>
                            {halfRegularPrice && (
                              <span className="text-[11px] font-normal line-through text-[#64748B] dark:text-slate-400">
                                ₹{halfRegularPrice}
                              </span>
                            )}
                            <span className="text-[#64748B] dark:text-slate-400">/</span>
                            <span>₹{priceFull ?? '--'}</span>
                            {fullRegularPrice && (
                              <span className="text-[11px] font-normal line-through text-[#64748B] dark:text-slate-400">
                                ₹{fullRegularPrice}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span>₹{priceFull ?? '--'}</span>
                            {fullRegularPrice && (
                              <span className="text-[11px] font-normal line-through text-[#64748B] dark:text-slate-400">
                                ₹{fullRegularPrice}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {!isAvailable || !ad.itemId || !onAddToCart ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTrackAdClick?.(ad.adId);
                          onSelectRestaurantById?.(ad.restaurantId);
                        }}
                        className="w-full h-9 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'मेनू देखें' : 'View Menu'}
                      </button>
                    ) : priceHalf ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onTrackAdClick?.(ad.adId);
                            onAddToCart(itemKey, 'Half');
                          }}
                          className={`py-1.5 rounded-full text-[10px] font-bold tabular-nums cursor-pointer ${
                            halfQty > 0
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-[#FAF6EF] dark:bg-[#182235] border border-[#092558]/20 dark:border-[#2C4166] text-[#092558] dark:text-slate-200'
                          }`}
                        >
                          {lang === 'hi' ? 'हाफ' : 'Half'} ₹{priceHalf} {halfQty > 0 ? `(${halfQty})` : '+'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onTrackAdClick?.(ad.adId);
                            onAddToCart(itemKey, 'Full');
                          }}
                          className={`py-1.5 rounded-full text-[10px] font-bold tabular-nums cursor-pointer ${
                            fullQty > 0
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-[#0A2558] dark:bg-[#1B3261] text-white'
                          }`}
                        >
                          {lang === 'hi' ? 'फुल' : 'Full'} ₹{priceFull ?? '--'} {fullQty > 0 ? `(${fullQty})` : '+'}
                        </button>
                      </div>
                    ) : fullQty > 0 && onChangeQty ? (
                      <div className="w-full h-9 rounded-full bg-[#16A34A] text-white flex items-center justify-between px-2">
                        <button
                          type="button"
                          onClick={() => onChangeQty(`${itemKey}|Full`, -1)}
                          className="w-7 h-7 font-bold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="text-xs font-extrabold tabular-nums">{fullQty}</span>
                        <button
                          type="button"
                          onClick={() => onChangeQty(`${itemKey}|Full`, 1)}
                          className="w-7 h-7 font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onTrackAdClick?.(ad.adId);
                          onAddToCart(itemKey, 'Full');
                        }}
                        className="w-full h-9 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#24407A] border border-transparent dark:border-[#D4A44A]/35 text-white font-display font-bold text-xs cursor-pointer"
                      >
                        {lang === 'hi' ? 'जोड़ें +' : '+ Add'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* FEATURED RESTAURANTS HIGHLIGHT */}
      {featuredRestaurantAds.length > 0 && (
        <section className="space-y-3 nm-fade-up">
          <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#092558] dark:text-white flex items-center gap-2">
            <Store className="w-5 h-5 text-[#FF8500]" />
            <span>{lang === 'hi' ? 'प्रायोजित रेस्टोरेंट' : 'Featured Restaurants'}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {featuredRestaurantAds.map((ad) => {
              const liveRest = liveRestaurantById.get(ad.restaurantId);
              const title =
                lang === 'hi'
                  ? liveRest?.nameHi || ad.restaurantNameHi || ad.restaurantName
                  : liveRest?.name || ad.restaurantName;
              const logo = liveRest?.coverImageUrl || liveRest?.logo || ad.bannerImageUrl;

              return (
                <button
                  key={ad.adId}
                  type="button"
                  onClick={() => {
                    onTrackAdClick?.(ad.adId);
                    onSelectRestaurantById?.(ad.restaurantId);
                  }}
                  className="bg-white dark:bg-[#131C2E] rounded-[20px] border-2 border-[#E2C896] dark:border-[#63502A] hover:border-[#FF8500] p-4 text-left flex items-center gap-3.5 shadow-sm transition-all cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-2xl bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shrink-0 flex items-center justify-center">
                    {logo ? (
                      <img
                        src={logo}
                        alt={title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Store className="w-7 h-7 text-[#FF8500]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#092558] dark:bg-[#1B3261] text-[#FFBF24] text-[10px] font-extrabold uppercase">
                        {lang === 'hi' ? 'प्रायोजित' : 'Sponsored'}
                      </span>
                      {liveRest && (
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            liveRest.isOpen
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                              : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800'
                          }`}
                        >
                          {liveRest.isOpen
                            ? lang === 'hi'
                              ? 'खुला (OPEN)'
                              : 'OPEN'
                            : lang === 'hi'
                            ? 'बंद (CLOSED)'
                            : 'CLOSED'}
                        </span>
                      )}
                    </div>
                    <div className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                      {title}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                      {ad.bannerHeadline ||
                        liveRest?.description ||
                        (lang === 'hi' ? 'मेनू देखें और ऑर्डर करें' : 'Tap to explore full menu')}
                    </div>
                    {liveRest && (
                      <div className="text-[11px] font-semibold text-[#092558] dark:text-slate-300 mt-1 flex items-center gap-1 max-w-full min-w-0 tabular-nums">
                        <Clock className="w-3 h-3 text-[#FF8500] shrink-0" />
                        <span className="truncate">
                          {liveRest.isOpen
                            ? lang === 'hi'
                              ? liveRest.scheduleStatus.scheduleLabelHi
                              : liveRest.scheduleStatus.scheduleLabelEn
                            : lang === 'hi'
                            ? liveRest.scheduleStatus.nextOpenTimeTextHi
                            : liveRest.scheduleStatus.nextOpenTimeTextEn}
                        </span>
                      </div>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#FF8500] shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* SMART COMBOS SECTION */}
      {smartCombos.length > 0 && onAddCombo && onChangeComboQty && (
        <section className="space-y-3 sm:space-y-4 nm-fade-up" aria-label="Smart Combos">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="font-display font-extrabold text-lg sm:text-2xl text-[#092558] dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#FF8500] shrink-0" />
                <span>{lang === 'hi' ? 'स्मार्ट कॉम्बो डील्स' : 'Smart Combos'}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
                {lang === 'hi'
                  ? 'किराना और रेस्टोरेंट के एक साथ विशेष बचत बंडल'
                  : 'Curated multi-shop value bundles with instant combo savings'}
              </p>
            </div>
            {onOpenOffers && (
              <button
                type="button"
                onClick={onOpenOffers}
                className="text-xs sm:text-sm font-display font-bold text-[#FF8500] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{lang === 'hi' ? 'सभी ऑफ़र देखें' : 'View All Offers'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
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
    </div>
  );
});
