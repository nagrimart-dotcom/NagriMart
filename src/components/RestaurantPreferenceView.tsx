import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Sparkles, Utensils } from 'lucide-react';
import type { LangCode } from '../contexts/AuthContext';
import nonVegComingSoonImg from '../assets/images/nonveg_coming_soon_3d_1797052867717.jpg';

const VEG_SYMBOL_SRC = '/assets/aistudio/nagri_mart_veg_symbol_67ed698c.png';
const NON_VEG_SYMBOL_SRC = '/assets/aistudio/nagri_mart_nonveg_symbol_af02ba79.png';

interface RestaurantPreferenceSelectorProps {
  lang: LangCode;
  vegCount: number;
  nonVegEnabled: boolean;
  nonVegCount: number;
  onSelectVeg: () => void;
  onSelectNonVeg: () => void;
}

export const RestaurantPreferenceSelector = React.memo(function RestaurantPreferenceSelector({
  lang,
  vegCount,
  nonVegEnabled,
  nonVegCount,
  onSelectVeg,
  onSelectNonVeg,
}: RestaurantPreferenceSelectorProps) {
  const [brokenSymbols, setBrokenSymbols] = useState<Record<string, boolean>>({});

  const vegRestLabel =
    lang === 'hi'
      ? `${vegCount} शुद्ध शाकाहारी रेस्टोरेंट उपलब्ध`
      : `${vegCount} Pure Veg ${vegCount === 1 ? 'Restaurant' : 'Restaurants'} Live`;

  const nonVegActive = nonVegEnabled && nonVegCount > 0;
  const nonVegStatusText = nonVegActive
    ? lang === 'hi'
      ? `${nonVegCount} नॉन-वेज रेस्टोरेंट उपलब्ध`
      : `${nonVegCount} Non-Veg ${nonVegCount === 1 ? 'Restaurant' : 'Restaurants'} Live`
    : lang === 'hi'
    ? 'जल्द आ रहा है · भविष्य के लिए तैयार'
    : 'Coming Soon';

  return (
    <section className="max-w-4xl mx-auto py-2 sm:py-4 space-y-5 sm:space-y-6 nm-fade-up">
      {/* Header Prompt */}
      <div className="space-y-1.5 text-center sm:text-left">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#16A34A] dark:text-[#22C55E]">
          <Utensils className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'रेस्टोरेंट डाइनिंग' : 'Nagri Mart Restaurants'}</span>
        </div>
        <h1
          className="font-display text-2xl sm:text-3xl font-extrabold text-[#092558] dark:text-white tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          {lang === 'hi' ? 'अपनी भोजन पसंद चुनें' : 'Choose Your Food Preference'}
        </h1>
        <p className="text-sm sm:text-base text-[#64748B] dark:text-[#94A3B8] max-w-2xl">
          {lang === 'hi'
            ? 'रेस्टोरेंट देखने के लिए शुद्ध शाकाहारी (VEG) या नॉन-वेज (NON-VEG) श्रेणी चुनें।'
            : 'Select VEG or NON-VEG every time you browse restaurants to view the right kitchens for your meal.'}
        </p>
      </div>

      {/* Two Food Preference Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
        {/* VEG CARD — Visual Priority */}
        <button
          type="button"
          onClick={onSelectVeg}
          className="group relative bg-white dark:bg-[#131C2E] rounded-[24px] border-2 border-[#16A34A]/65 dark:border-[#22C55E]/60 hover:border-[#16A34A] dark:hover:border-[#22C55E] p-5 sm:p-6 text-left shadow-[0_12px_30px_rgba(22,163,74,0.12)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.45)] hover:shadow-[0_16px_36px_rgba(22,163,74,0.20)] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A]"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] bg-emerald-50 dark:bg-white p-2.5 border border-[#16A34A]/25 shadow-xs flex items-center justify-center shrink-0">
                {!brokenSymbols.veg ? (
                  <img
                    src={VEG_SYMBOL_SRC}
                    alt="Vegetarian symbol"
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenSymbols((p) => ({ ...p, veg: true }))}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-10 h-10 border-4 border-[#16A34A] rounded-sm flex items-center justify-center"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#16A34A]" />
                  </span>
                )}
              </div>

              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/70 text-[#15803D] dark:text-[#22C55E] text-[11px] font-extrabold tracking-wide">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'hi' ? 'लोकप्रिय विकल्प' : 'Recommended'}</span>
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-2xl sm:text-[26px] text-[#092558] dark:text-white tracking-tight">
                  VEG
                </h2>
                {lang === 'hi' && (
                  <span className="text-sm font-bold text-[#15803D] dark:text-[#22C55E]">
                    (शाकाहारी)
                  </span>
                )}
              </div>
              <p className="font-display font-semibold text-base text-[#15803D] dark:text-[#22C55E]">
                {lang === 'hi' ? 'शुद्ध शाकाहारी भोजन' : 'Pure Vegetarian Food'}
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                {lang === 'hi'
                  ? 'नागरी मार्ट के सत्यापित 100% शुद्ध शाकाहारी रेस्टोरेंट से ताज़ा भोजन ऑर्डर करें।'
                  : 'Browse verified 100% pure vegetarian restaurants and order freshly cooked dishes.'}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-bold text-[#15803D] dark:text-[#22C55E] tabular-nums">
              {vegRestLabel}
            </span>
            <span className="h-10 px-4 sm:px-5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] group-hover:bg-[#16A34A] dark:group-hover:bg-[#16A34A] border border-transparent dark:border-[#D4A44A]/50 text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors shrink-0">
              <span>{lang === 'hi' ? 'रेस्टोरेंट देखें' : 'Browse Veg'}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </button>

        {/* NON-VEG CARD */}
        <button
          type="button"
          onClick={onSelectNonVeg}
          className="group relative bg-white dark:bg-[#131C2E] rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] hover:border-red-400/70 dark:hover:border-red-500/60 p-5 sm:p-6 text-left shadow-[0_8px_22px_rgba(9,37,88,0.06)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] hover:shadow-[0_12px_28px_rgba(220,38,38,0.10)] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-2 focus-visible:outline-red-500"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] bg-red-50/70 dark:bg-white p-2.5 border border-red-200 dark:border-red-300/60 shadow-xs flex items-center justify-center shrink-0">
                {!brokenSymbols.nonveg ? (
                  <img
                    src={NON_VEG_SYMBOL_SRC}
                    alt="Non-Vegetarian symbol"
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenSymbols((p) => ({ ...p, nonveg: true }))}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-10 h-10 border-4 border-red-600 rounded-sm flex items-center justify-center"
                  >
                    <span className="w-5 h-5 rounded-full bg-red-600" />
                  </span>
                )}
              </div>

              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide border ${
                  nonVegActive
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700/70 text-[#15803D] dark:text-[#22C55E]'
                    : 'bg-[#FAF6EF] dark:bg-[#1B2740] border-[#EAE4D8] dark:border-[#2C4270] text-[#B45309] dark:text-[#FFBF24]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {nonVegActive
                    ? lang === 'hi'
                      ? 'सक्रिय'
                      : 'Active'
                    : lang === 'hi'
                    ? 'जल्द आ रहा है'
                    : 'Coming Soon'}
                </span>
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-2xl sm:text-[26px] text-[#092558] dark:text-white tracking-tight">
                  NON-VEG
                </h2>
                {lang === 'hi' && (
                  <span className="text-sm font-bold text-red-600 dark:text-red-400">
                    (मांसाहारी)
                  </span>
                )}
              </div>
              <p className="font-display font-semibold text-base text-red-700 dark:text-red-400">
                {lang === 'hi' ? 'मांसाहारी भोजन' : 'Non-Vegetarian Food'}
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                {nonVegActive
                  ? lang === 'hi'
                    ? 'स्थानीय नॉन-वेज रेस्टोरेंट से स्वादिष्ट व्यंजन चुनें और ऑर्डर करें।'
                    : 'Explore local non-vegetarian kitchens and order freshly prepared meals.'
                  : lang === 'hi'
                  ? 'यह श्रेणी भविष्य के रेस्टोरेंट पार्टनर्स के लिए तैयार है और जल्द शुरू होगी।'
                  : 'Planned for upcoming local restaurant partners joining Nagri Mart soon.'}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {nonVegStatusText}
            </span>
            <span className="h-10 px-4 sm:px-5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] group-hover:bg-[#0A2558] dark:group-hover:bg-[#1B3261] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-white group-hover:text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors shrink-0">
              <span>
                {nonVegActive
                  ? lang === 'hi'
                    ? 'रेस्टोरेंट देखें'
                    : 'Browse Non-Veg'
                  : lang === 'hi'
                  ? 'जानकारी देखें'
                  : 'Explore'}
              </span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </button>
      </div>
    </section>
  );
});

interface NonVegComingSoonViewProps {
  lang: LangCode;
  onBackToRestaurantSelection: () => void;
}

export const NonVegComingSoonView = React.memo(function NonVegComingSoonView({
  lang,
  onBackToRestaurantSelection,
}: NonVegComingSoonViewProps) {
  const [imgBroken, setImgBroken] = useState(false);

  return (
    <section className="max-w-2xl mx-auto py-3 sm:py-6 nm-fade-up">
      <div className="bg-white dark:bg-[#131C2E] rounded-[24px] sm:rounded-[28px] border border-[#EAE4D8] dark:border-[#22304A] shadow-[0_12px_32px_rgba(9,37,88,0.08)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] p-5 sm:p-8 text-center space-y-5">
        {/* Coming Soon Label + Official Non-Veg Symbol */}
        <div className="flex items-center justify-center gap-2.5 flex-wrap">
          <span className="w-8 h-8 rounded-lg bg-white p-1 border border-red-300 shadow-xs inline-flex items-center justify-center shrink-0">
            <img
              src={NON_VEG_SYMBOL_SRC}
              alt="Non-Vegetarian symbol"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </span>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#E2C896] dark:border-[#63502A] text-[#B45309] dark:text-[#FFBF24] font-display font-extrabold text-xs uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'जल्द आ रहा है' : 'Coming Soon'}</span>
          </span>
        </div>

        {/* Food-themed Illustration */}
        <div className="w-full max-w-[320px] mx-auto rounded-[20px] bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] p-2 overflow-hidden shadow-sm">
          {!imgBroken ? (
            <img
              src={nonVegComingSoonImg}
              alt={
                lang === 'hi'
                  ? 'नागरी मार्ट पर जल्द आने वाले नॉन-वेज व्यंजन'
                  : 'Savory grilled food platter illustration for upcoming Non-Veg restaurants'
              }
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgBroken(true)}
              className="w-full aspect-[4/3] object-cover rounded-[14px]"
            />
          ) : (
            <div className="w-full aspect-[4/3] rounded-[14px] bg-gradient-to-br from-[#FAF6EF] to-[#FFE4B8] dark:from-[#131C2E] dark:to-[#1B2740] flex flex-col items-center justify-center gap-2 text-[#FF8500]">
              <Utensils className="w-12 h-12" />
            </div>
          )}
        </div>

        {/* Heading & Friendly Copy */}
        <div className="space-y-2.5 max-w-lg mx-auto">
          <h1
            className="font-display text-2xl sm:text-3xl font-extrabold text-[#092558] dark:text-white tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {lang === 'hi'
              ? 'नॉन-वेज भोजन जल्द ही आ रहा है!'
              : 'Non-Veg Food Is Coming Soon!'}
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            {lang === 'hi'
              ? 'हम नागरी मार्ट पर और अधिक भोजन विकल्प लाने पर काम कर रहे हैं। जल्द ही आप स्थानीय रेस्टोरेंट से स्वादिष्ट नॉन-वेज व्यंजन देख और ऑर्डर कर सकेंगे।'
              : "We're working on bringing more food options to Nagri Mart. Soon, you'll be able to explore and order delicious non-vegetarian food from local restaurants."}
          </p>
        </div>

        {/* Back to Restaurant Selection Button */}
        <div className="pt-2 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onBackToRestaurantSelection}
            className="h-11 px-6 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] border border-transparent dark:border-[#D4A44A]/60 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'रेस्टोरेंट पसंद पर वापस जाएँ' : 'Back to Restaurant'}</span>
          </button>

          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            {lang === 'hi'
              ? 'शुद्ध शाकाहारी रेस्टोरेंट अभी ऑर्डर के लिए उपलब्ध हैं।'
              : 'Pure vegetarian restaurants are open and ready for orders right now.'}
          </p>
        </div>
      </div>
    </section>
  );
});
