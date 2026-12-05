import { ArrowRight, HelpCircle } from 'lucide-react';
import type { LangCode } from '../contexts/AuthContext';
import heroFoodImg from '../assets/images/hero_food_grocery_3d_1796461809036.jpg';
import restaurantsPlateImg from '../assets/images/card_restaurants_plate_3d_1796461808584.jpg';
import groceryCartImg from '../assets/images/card_grocery_cart_3d_1796461809310.jpg';
import scooterDeliveryImg from '../assets/images/banner_scooter_delivery_3d_1796461809632.jpg';

interface HomeSectionProps {
  lang: LangCode;
  restaurantCount: number;
  groceryCount: number;
  isSignedIn: boolean;
  onSelectRestaurants: () => void;
  onSelectGrocery: () => void;
  onOpenHowToOrder: () => void;
  onOpenLogin: () => void;
}

export function HomeSection({
  lang,
  restaurantCount,
  groceryCount,
  isSignedIn,
  onSelectRestaurants,
  onSelectGrocery,
  onOpenHowToOrder,
  onOpenLogin,
}: HomeSectionProps) {
  const restCountText =
    lang === 'hi'
      ? `${restaurantCount} स्थानीय रेस्टोरेंट`
      : `${restaurantCount} local ${restaurantCount === 1 ? 'restaurant' : 'restaurants'}`;

  const groceryCountText =
    lang === 'hi'
      ? `${groceryCount} दैनिक उत्पाद उपलब्ध`
      : `${groceryCount} grocery ${groceryCount === 1 ? 'product' : 'products'}`;

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-7">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#FFF7E9] via-[#FFF3DC] to-[#FFE4B8] border border-[#F2DFC0] shadow-[0_14px_36px_rgba(9,44,104,0.08)]">
        {/* Decorative warm orange curved backdrop sweep */}
        <svg
          viewBox="0 0 1200 420"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M520,420 C760,345 930,185 1200,45 L1200,420 Z"
            fill="#FF8500"
            fillOpacity="0.22"
          />
          <path
            d="M680,420 C880,360 1030,245 1200,130 L1200,420 Z"
            fill="#FF8500"
            fillOpacity="0.88"
          />
        </svg>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center px-5 sm:px-8 lg:px-12 py-5 sm:py-7 lg:py-8">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7 space-y-3 sm:space-y-4">
            <h1
              className="font-display font-extrabold text-[#092C68] tracking-tight leading-[1.1]"
              style={{
                fontSize: 'clamp(1.95rem, 4.3vw, 3.65rem)',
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

            <p className="text-base sm:text-lg lg:text-xl text-[#4D4D4D] leading-relaxed max-w-xl font-medium">
              {lang === 'hi'
                ? 'स्थानीय रेस्टोरेंट या रोज़मर्रा का किराना चुनें और सीधे WhatsApp पर अपना ऑर्डर भेजें।'
                : 'Choose local restaurants or daily groceries and place your order directly on WhatsApp.'}
            </p>

            {!isSignedIn && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="text-sm sm:text-base font-semibold text-[#092C68] underline underline-offset-4 hover:text-[#FF8500] transition-colors cursor-pointer"
                >
                  {lang === 'hi'
                    ? 'पता सेव करने के लिए Google से साइन इन करें'
                    : 'Sign in with Google to auto-fill your delivery location'}
                </button>
              </div>
            )}
          </div>

          {/* Right Hero 3D Food + Grocery Illustration */}
          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-[440px] lg:max-w-[460px] rounded-2xl overflow-hidden shadow-[0_12px_28px_rgba(9,44,104,0.14)] nm-float bg-[#FFF3DC]">
              <img
                src={heroFoodImg}
                alt={
                  lang === 'hi'
                    ? 'बर्गर, ड्रिंक और ताज़ी सब्ज़ियों से भरा नागरी मार्ट ग्रॉसरी बैग'
                    : 'Fresh burger, cold drink, and NagriMart grocery bag with vegetables'
                }
                referrerPolicy="no-referrer"
                className="w-full aspect-[4/3] lg:max-h-[290px] object-cover block"
              />
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY CARDS: Restaurants & Grocery */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 nm-fade-up">
        {/* Restaurants Category Card */}
        <button
          type="button"
          onClick={onSelectRestaurants}
          className="group w-full bg-white rounded-2xl sm:rounded-[26px] border-2 border-[#FFD9AE] hover:border-[#FF8500] p-4 sm:p-6 lg:p-7 shadow-[0_10px_28px_rgba(255,133,0,0.10)] hover:shadow-[0_14px_34px_rgba(255,133,0,0.18)] transition-all duration-200 hover:-translate-y-0.5 text-left flex items-center gap-4 sm:gap-6 cursor-pointer"
        >
          <div className="w-20 h-20 sm:w-28 sm:h-28 lg:w-32 lg:h-32 shrink-0 rounded-2xl overflow-hidden bg-white flex items-center justify-center">
            <img
              src={restaurantsPlateImg}
              alt={lang === 'hi' ? 'प्लेट, काँटा और चाकू' : 'Plate, fork, and knife'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
            />
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="font-display font-extrabold text-xl sm:text-2xl lg:text-[28px] text-[#092C68] tracking-tight">
              {lang === 'hi' ? 'रेस्टोरेंट' : 'Restaurants'}
            </h2>
            <p className="text-sm sm:text-base text-[#555555] mt-1 leading-snug">
              {lang === 'hi'
                ? 'स्थानीय रेस्टोरेंट से स्वादिष्ट खाना देखें और मँगवाएँ।'
                : 'Explore delicious food from local restaurants.'}
            </p>
            <div className="text-sm sm:text-[15px] font-bold text-[#FF8500] mt-2 tabular-nums">
              {restCountText}
            </div>
          </div>

          <span
            aria-hidden="true"
            className="w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-full bg-[#FF8500] group-hover:bg-[#e67700] text-white flex items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
          >
            <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </span>
        </button>

        {/* Grocery Category Card */}
        <button
          type="button"
          onClick={onSelectGrocery}
          className="group w-full bg-white rounded-2xl sm:rounded-[26px] border-2 border-[#BFE0FF] hover:border-[#1685E8] p-4 sm:p-6 lg:p-7 shadow-[0_10px_28px_rgba(22,133,232,0.10)] hover:shadow-[0_14px_34px_rgba(22,133,232,0.18)] transition-all duration-200 hover:-translate-y-0.5 text-left flex items-center gap-4 sm:gap-6 cursor-pointer"
        >
          <div className="w-20 h-20 sm:w-28 sm:h-28 lg:w-32 lg:h-32 shrink-0 rounded-2xl overflow-hidden bg-white flex items-center justify-center">
            <img
              src={groceryCartImg}
              alt={
                lang === 'hi'
                  ? 'ताज़ी सब्ज़ियों, दूध और ब्रेड से भरी शॉपिंग कार्ट'
                  : 'Shopping cart filled with fresh vegetables, milk, and daily essentials'
              }
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
            />
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="font-display font-extrabold text-xl sm:text-2xl lg:text-[28px] text-[#092C68] tracking-tight">
              {lang === 'hi' ? 'किराना' : 'Grocery'}
            </h2>
            <p className="text-sm sm:text-base text-[#555555] mt-1 leading-snug">
              {lang === 'hi'
                ? 'पास की दुकान से रोज़मर्रा का जरूरी सामान मँगवाएँ।'
                : 'Get your daily essentials from nearby stores.'}
            </p>
            <div className="text-sm sm:text-[15px] font-bold text-[#1685E8] mt-2 tabular-nums">
              {groceryCountText}
            </div>
          </div>

          <span
            aria-hidden="true"
            className="w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-full bg-[#1685E8] group-hover:bg-[#0e72cc] text-white flex items-center justify-center shrink-0 shadow-sm transition-transform duration-200 group-hover:translate-x-0.5"
          >
            <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </span>
        </button>
      </section>

      {/* HOW TO ORDER BANNER */}
      <section className="nm-fade-up">
        <button
          type="button"
          onClick={onOpenHowToOrder}
          className="group w-full rounded-2xl sm:rounded-[26px] border-2 border-[#BFE0FF] hover:border-[#1685E8] bg-gradient-to-r from-[#E4F2FF] via-[#EBF5FF] to-[#DFF0FF] shadow-[0_10px_28px_rgba(22,133,232,0.10)] hover:shadow-[0_14px_34px_rgba(22,133,232,0.16)] transition-all duration-200 hover:-translate-y-0.5 overflow-hidden text-left flex flex-col sm:flex-row items-stretch sm:items-center justify-between cursor-pointer"
        >
          <div className="flex items-center gap-4 sm:gap-5 px-5 sm:px-8 py-4 sm:py-5 flex-1 min-w-0">
            <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-[#092C68] text-white flex items-center justify-center shrink-0 shadow-sm">
              <HelpCircle className="w-6 h-6" />
            </div>

            <div className="h-11 w-px bg-[#092C68]/15 hidden sm:block shrink-0" />

            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-lg sm:text-xl lg:text-2xl text-[#092C68]">
                {lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order?'}
              </h2>
              <div className="inline-flex items-center gap-2 text-sm sm:text-base font-medium text-[#092C68]/85 mt-0.5">
                <span>
                  {lang === 'hi' ? 'आसान स्टेप्स में सीखें' : 'Learn in simple steps'}
                </span>
                <ArrowRight className="w-4 h-4 text-[#092C68] transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </div>
          </div>

          {/* Right Delivery Scooter Illustration — clean 16:9 ratio, uncropped on phone and desktop */}
          <div className="w-full sm:w-64 lg:w-72 aspect-[16/9] shrink-0 relative overflow-hidden bg-[#DFF0FF]">
            <img
              src={scooterDeliveryImg}
              alt={
                lang === 'hi'
                  ? 'ऑरेंज स्कूटर पर नागरी मार्ट डिलीवरी राइडर'
                  : 'NagriMart delivery rider on an orange scooter'
              }
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-center block group-hover:scale-[1.03] transition-transform duration-200"
            />
            <div
              aria-hidden="true"
              className="hidden sm:block absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#EBF5FF] to-transparent pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="sm:hidden absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#EBF5FF] to-transparent pointer-events-none"
            />
          </div>
        </button>
      </section>
    </div>
  );
}
