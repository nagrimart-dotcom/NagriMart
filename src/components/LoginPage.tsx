import React, { useState } from 'react';
import {
  ChevronRight,
  Globe,
  HelpCircle,
  Home,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { LangCode, useAuth } from '../contexts/AuthContext';
import { WHATSAPP_NUMBER } from '../data/nagriData';
import heroFoodImg from '../assets/images/hero_food_grocery_3d_1796461809036.jpg';
import { NagriBrandLogo } from './NagriBrandLogo';
import { ThemeSwitcher } from './ThemeSwitcher';

interface LoginPageProps {
  lang: LangCode;
  onToggleLang: () => void;
  onContinueAsGuest: () => void;
}

function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]\d{9}$/.test(digits.slice(1))) {
    return digits.slice(1);
  }
  return null;
}

const COPY = {
  en: {
    signInTab: 'Sign In',
    createTab: 'Create Account',
    heroTitleCreateStart: 'Create your',
    heroTitleSignInStart: 'Welcome back to',
    heroDescCreate: 'Order delicious food and fresh groceries with ease!',
    heroDescSignIn:
      'Sign in with Google to auto-fill your saved phone number and delivery address at checkout.',
    signInHelperTitle: 'Sign in with your Google account',
    signInHelperDesc:
      'Existing NagriMart customers can sign in directly with Google—your saved phone, street, locality, and order history load automatically.',
    phoneLabel: 'Phone Number',
    phonePh: 'e.g. 9876543210',
    streetLabel: 'Street / House No.',
    streetPh: 'e.g. Ward 4, Near Bus Stand',
    localityLabel: 'Locality / Area',
    localityPh: 'e.g. Main Market, Nagri',
    googleBtn: 'Continue with Google',
    signingIn: 'Connecting to Google...',
    whatsappBrowseBtn: 'Browse Menu & Order on WhatsApp',
    securityText: 'Your information is safe and secure with NagriMart.',
    alreadyHaveAccount: 'Already have an account?',
    newToNagriMart: 'New to NagriMart?',
    viewMenu: 'View Menu',
    errInvalidPhone: 'Please enter a valid 10-digit Indian mobile number (e.g. 9876543210).',
    errMissingStreet: 'Please enter your street, house number, or nearby landmark.',
    errMissingLocality: 'Please enter your locality or area name.',
  },
  hi: {
    signInTab: 'साइन इन',
    createTab: 'नया अकाउंट',
    heroTitleCreateStart: 'बनाएँ अपना',
    heroTitleSignInStart: 'स्वागत है आपके',
    heroDescCreate: 'स्वादिष्ट खाना और ताज़ा किराना आसानी से ऑर्डर करें!',
    heroDescSignIn:
      'ऑर्डर करते समय अपना सेव किया गया फ़ोन नंबर और पता अपने आप भरने के लिए Google से साइन इन करें।',
    signInHelperTitle: 'अपने Google अकाउंट से साइन इन करें',
    signInHelperDesc:
      'मौजूदा ग्राहक सीधे Google से साइन इन कर सकते हैं—आपका सेव किया गया नंबर, गली, मोहल्ला और पुराने ऑर्डर अपने आप लोड हो जाएँगे।',
    phoneLabel: 'मोबाइल नंबर',
    phonePh: 'जैसे 9876543210',
    streetLabel: 'गली / मकान नंबर',
    streetPh: 'जैसे वार्ड 4, बस स्टैंड के पास',
    localityLabel: 'मोहल्ला / क्षेत्र',
    localityPh: 'जैसे मेन मार्केट, नगरी',
    googleBtn: 'Google से जारी रखें',
    signingIn: 'Google से जुड़ रहा है...',
    whatsappBrowseBtn: 'मेनू देखें और WhatsApp पर ऑर्डर करें',
    securityText: 'आपकी जानकारी NagriMart के साथ पूरी तरह सुरक्षित है।',
    alreadyHaveAccount: 'क्या आपका पहले से अकाउंट है?',
    newToNagriMart: 'NagriMart पर नए हैं?',
    viewMenu: 'मेनू देखें',
    errInvalidPhone: 'कृपया एक मान्य 10-अंकीय भारतीय मोबाइल नंबर दर्ज करें (जैसे 9876543210)।',
    errMissingStreet: 'कृपया अपनी गली, मकान नंबर या लैंडमार्क दर्ज करें।',
    errMissingLocality: 'कृपया अपना मोहल्ला या क्षेत्र दर्ज करें।',
  },
} as const;

export function LoginPage({ lang, onToggleLang, onContinueAsGuest }: LoginPageProps) {
  const { signInWithGoogle, authLoading, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState<'signin' | 'create'>('create');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [locality, setLocality] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);

  const c = COPY[lang];

  const switchMode = (nextMode: 'signin' | 'create') => {
    setMode(nextMode);
    setValidationError(null);
    clearAuthError();
  };

  const handleGoogleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    clearAuthError();

    try {
      sessionStorage.setItem('nm_post_login_redirect', '1');
    } catch {
      // ignore storage errors
    }

    if (mode === 'create') {
      const normalizedPhone = normalizeIndianPhone(phone);
      if (!normalizedPhone) {
        setValidationError(c.errInvalidPhone);
        return;
      }
      if (!street.trim()) {
        setValidationError(c.errMissingStreet);
        return;
      }
      if (!locality.trim()) {
        setValidationError(c.errMissingLocality);
        return;
      }

      await signInWithGoogle(lang, {
        phone: normalizedPhone,
        street: street.trim(),
        locality: locality.trim(),
      });
      return;
    }

    await signInWithGoogle(lang);
  };

  const activeError = validationError || authError;

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-slate-100 overflow-x-clip">
      {/* Navy Navigation Header matching Storefront curved design */}
      <header className="sticky top-0 z-30 w-full bg-[#092558] dark:bg-[#091120] border-b border-transparent dark:border-[#1E2B45] rounded-b-[24px] text-white shadow-[0_4px_18px_rgba(9,37,88,0.18)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 h-14 md:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Hamburger + NagriMart Brand */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              aria-label={lang === 'hi' ? 'मेनू खोलें' : 'Open menu'}
              className="w-10 h-10 rounded-[12px] bg-white/10 hover:bg-white/20 flex items-center justify-center text-white active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <NagriBrandLogo
              lang={lang}
              customLogoSrc="/assets/aistudio/Picsart_26-12-05_15-03-12-700_7399692b.png"
              mobileCompact
            />
          </div>

          {/* Right: Language Toggle + View Menu CTA */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label={lang === 'hi' ? 'Switch to English' : 'हिन्दी में बदलें'}
              className="h-9 md:h-10 px-2.5 sm:px-4 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs md:text-sm font-bold flex items-center justify-center transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? (
                <>
                  <span className="sm:hidden">EN</span>
                  <span className="hidden sm:inline">English</span>
                </>
              ) : (
                <>
                  <span className="sm:hidden">हिं</span>
                  <span className="hidden sm:inline">हिन्दी</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onContinueAsGuest}
              className="h-9 md:h-10 px-3 sm:px-5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-xs md:text-sm flex items-center justify-center shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {c.viewMenu}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Navigation Drawer */}
      {showDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDrawer(false);
          }}
        >
          <aside className="w-80 max-w-[85vw] bg-white dark:bg-[#131C2E] h-full flex flex-col justify-between shadow-2xl border-r border-[#EAE4D8] dark:border-[#22304A] nm-fade-up">
            <div className="overflow-y-auto">
              <div className="bg-[#092558] dark:bg-[#091120] border-b border-transparent dark:border-[#1E2B45] text-white px-5 py-4 flex items-center justify-between gap-3">
                <NagriBrandLogo lang={lang} />
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-[12px] bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-4 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    switchMode('signin');
                  }}
                  className={`w-full px-4 py-3 rounded-[14px] flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-[#FAF6EF] dark:bg-[#1B3261] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
                  }`}
                >
                  <User className="w-4 h-4 text-[#092558] dark:text-[#60A5FA]" />
                  <span>{c.signInTab}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    switchMode('create');
                  }}
                  className={`w-full px-4 py-3 rounded-[14px] flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    mode === 'create'
                      ? 'bg-[#FAF6EF] dark:bg-[#1B3261] text-[#092558] dark:text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
                  }`}
                >
                  <UserPlus className="w-4 h-4 text-[#FF8500]" />
                  <span>{c.createTab}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    onContinueAsGuest();
                  }}
                  className="w-full px-4 py-3 rounded-[14px] flex items-center gap-3 font-display font-semibold text-sm text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235] transition-colors cursor-pointer"
                >
                  <Utensils className="w-4 h-4 text-[#FF8500]" />
                  <span>{c.viewMenu}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    onToggleLang();
                  }}
                  className="w-full px-4 py-3 rounded-[14px] flex items-center gap-3 font-display font-semibold text-sm text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235] transition-colors cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-[#1685E8] dark:text-[#60A5FA]" />
                  <span>{lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}</span>
                </button>

                <div className="pt-2">
                  <ThemeSwitcher lang={lang} variant="sidebar" />
                </div>

                <div className="my-3 border-t border-[#EAE4D8] dark:border-[#22304A]" />

                <div className="px-4 py-3 rounded-[14px] bg-[#EAF3FF] dark:bg-[#182235] border border-transparent dark:border-[#22304A] text-xs text-[#092558] dark:text-slate-200 flex items-start gap-2.5">
                  <HelpCircle className="w-4 h-4 text-[#1685E8] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                  <span>{c.securityText}</span>
                </div>
              </nav>
            </div>

            <div className="p-4 border-t border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322]">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-full bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>+91 62636 08042</span>
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Main Hero + Overlapping Authentication Card */}
      <main className="flex-1 w-full">
        {/* Hero Banner with Cream/Dark Navy Backdrop, Orange Decorative Curves & 3D Food/Grocery Illustration */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#FAF6EF] via-[#FFF3DC] to-[#F7E8CC] dark:from-[#0C1322] dark:via-[#111B2E] dark:to-[#16223A] border-b border-[#EAE4D8] dark:border-[#22304A]">
          {/* Decorative Orange Sweeps matching reference */}
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0,0 L260,0 C175,62 90,104 0,132 Z" fill="#FF8500" fillOpacity="0.92" />
            <path
              d="M640,420 C880,350 1120,200 1440,55 L1440,420 Z"
              fill="#FF8500"
              fillOpacity="0.22"
            />
            <path
              d="M840,420 C1060,365 1230,255 1440,145 L1440,420 Z"
              fill="#FF8500"
              fillOpacity="0.88"
            />
          </svg>

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-12 sm:pt-9 sm:pb-16 lg:pt-10 lg:pb-20">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-center">
              {/* Left Copy */}
              <div className="md:col-span-6 lg:col-span-7 space-y-2.5 sm:space-y-4">
                <h1
                  className="font-display font-extrabold text-[#092558] dark:text-white tracking-tight leading-[1.08]"
                  style={{
                    fontSize: 'clamp(1.85rem, 4vw, 3.35rem)',
                    textWrap: 'balance',
                  }}
                >
                  {mode === 'create' ? c.heroTitleCreateStart : c.heroTitleSignInStart}{' '}
                  <br className="hidden sm:inline" />
                  <span className="text-[#092558] dark:text-white">
                    {lang === 'hi' ? 'नागरी' : 'Nagri'}
                  </span>
                  <span className="text-[#FF8500]">
                    {lang === 'hi' ? 'मार्ट' : 'Mart'}
                  </span>{' '}
                  {lang === 'hi' ? 'अकाउंट' : 'account'}
                </h1>

                <p className="text-sm sm:text-lg lg:text-xl text-slate-600 dark:text-[#94A3B8] font-medium max-w-lg leading-relaxed">
                  {mode === 'create' ? c.heroDescCreate : c.heroDescSignIn}
                </p>

                {/* Subtle hand-drawn orange accent stroke matching reference */}
                <svg
                  viewBox="0 0 180 18"
                  className="w-36 sm:w-44 h-4 text-[#FF8500]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 13 C52 5, 118 4, 175 9"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* Right Illustration: Burger, Vegetables, Milk Bottle & NagriMart Bag */}
              <div className="md:col-span-6 lg:col-span-5 flex justify-center md:justify-end">
                <div className="w-full max-w-[300px] sm:max-w-[380px] lg:max-w-[430px] rounded-[20px] overflow-hidden shadow-[0_14px_32px_rgba(9,37,88,0.14)] dark:shadow-[0_14px_32px_rgba(0,0,0,0.45)] border border-[#EAE4D8] dark:border-[#22304A] nm-float bg-[#FFF3DC] dark:bg-[#131C2E]">
                  <img
                    src={heroFoodImg}
                    alt={
                      lang === 'hi'
                        ? 'ताज़ी सब्ज़ियों, दूध और बर्गर के साथ NagriMart बैग'
                        : 'NagriMart grocery bag with fresh vegetables, milk bottle, and burger'
                    }
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] max-h-[210px] sm:max-h-[260px] object-cover block"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Centered Rounded Authentication Card overlapping Hero */}
        <div className="relative z-20 max-w-2xl mx-auto px-3 sm:px-6 -mt-8 sm:-mt-12 pb-10 sm:pb-14">
          <form
            onSubmit={handleGoogleAuth}
            className="bg-white dark:bg-[#131C2E] rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] shadow-[0_18px_46px_rgba(9,37,88,0.12)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.45)] p-5 sm:p-8 nm-fade-up"
          >
            {/* Tabs: Sign In / Create Account */}
            <div
              role="tablist"
              aria-label={lang === 'hi' ? 'अकाउंट विकल्प' : 'Authentication options'}
              className="max-w-md mx-auto grid grid-cols-2 gap-1.5 p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => switchMode('signin')}
                className={`py-2.5 px-3 sm:px-4 rounded-full font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border border-transparent dark:border-[#D4A44A] shadow-sm'
                    : 'bg-transparent text-[#092558] dark:text-slate-300 hover:bg-white/70 dark:hover:bg-[#182235]'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>{c.signInTab}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'create'}
                onClick={() => switchMode('create')}
                className={`py-2.5 px-3 sm:px-4 rounded-full font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  mode === 'create'
                    ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border border-transparent dark:border-[#D4A44A] shadow-sm'
                    : 'bg-transparent text-[#092558] dark:text-slate-300 hover:bg-white/70 dark:hover:bg-[#182235]'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>{c.createTab}</span>
              </button>
            </div>

            {/* Mode Content */}
            {mode === 'create' ? (
              <div className="space-y-4 mb-6">
                <div>
                  <label
                    htmlFor="nm-reg-phone"
                    className="block font-display font-bold text-xs sm:text-sm text-[#092558] dark:text-slate-200 mb-1.5"
                  >
                    {c.phoneLabel} <span className="text-[#FF8500]">*</span>
                  </label>
                  <div className="flex items-stretch rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] overflow-hidden focus-within:border-[#092558] dark:focus-within:border-[#D4A44A] focus-within:ring-2 focus-within:ring-[#092558]/10 transition-all">
                    <span className="w-11 sm:w-12 bg-[#EAF3FF] dark:bg-[#182235] text-[#092558] dark:text-[#60A5FA] flex items-center justify-center border-r border-[#EAE4D8] dark:border-[#22304A] shrink-0">
                      <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <input
                      id="nm-reg-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={20}
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                      placeholder={c.phonePh}
                      className="w-full px-3.5 py-3 bg-transparent text-base text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="nm-reg-street"
                    className="block font-display font-bold text-xs sm:text-sm text-[#092558] dark:text-slate-200 mb-1.5"
                  >
                    {c.streetLabel} <span className="text-[#FF8500]">*</span>
                  </label>
                  <div className="flex items-stretch rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] overflow-hidden focus-within:border-[#092558] dark:focus-within:border-[#D4A44A] focus-within:ring-2 focus-within:ring-[#092558]/10 transition-all">
                    <span className="w-11 sm:w-12 bg-[#EAF3FF] dark:bg-[#182235] text-[#092558] dark:text-[#60A5FA] flex items-center justify-center border-r border-[#EAE4D8] dark:border-[#22304A] shrink-0">
                      <Home className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <input
                      id="nm-reg-street"
                      type="text"
                      autoComplete="street-address"
                      maxLength={150}
                      value={street}
                      onChange={(e) => {
                        setStreet(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                      placeholder={c.streetPh}
                      className="w-full px-3.5 py-3 bg-transparent text-base text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="nm-reg-locality"
                    className="block font-display font-bold text-xs sm:text-sm text-[#092558] dark:text-slate-200 mb-1.5"
                  >
                    {c.localityLabel} <span className="text-[#FF8500]">*</span>
                  </label>
                  <div className="flex items-stretch rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] overflow-hidden focus-within:border-[#092558] dark:focus-within:border-[#D4A44A] focus-within:ring-2 focus-within:ring-[#092558]/10 transition-all">
                    <span className="w-11 sm:w-12 bg-[#EAF3FF] dark:bg-[#182235] text-[#092558] dark:text-[#60A5FA] flex items-center justify-center border-r border-[#EAE4D8] dark:border-[#22304A] shrink-0">
                      <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <input
                      id="nm-reg-locality"
                      type="text"
                      maxLength={150}
                      value={locality}
                      onChange={(e) => {
                        setLocality(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                      placeholder={c.localityPh}
                      className="w-full px-3.5 py-3 bg-transparent text-base text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="mb-6 rounded-[18px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] p-4 sm:p-5 text-center space-y-1.5">
                <h2 className="font-display font-bold text-base sm:text-lg text-[#092558] dark:text-white">
                  {c.signInHelperTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed max-w-md mx-auto">
                  {c.signInHelperDesc}
                </p>
              </div>
            )}

            {/* Validation or Auth Error Banner */}
            {activeError && (
              <div
                role="alert"
                className="mb-4 p-3.5 rounded-[14px] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs sm:text-sm font-medium text-red-800 dark:text-red-200"
              >
                {activeError}
              </div>
            )}

            {/* Primary Navy Google Authentication Button */}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[50px] flex items-center justify-center gap-3 px-5 py-3 rounded-full bg-[#0A2558] dark:bg-[#1B3261] hover:bg-[#081d47] dark:hover:bg-[#23407A] border border-transparent dark:border-[#D4A44A] active:scale-[0.99] text-white font-display font-bold text-sm sm:text-base shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {authLoading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
              ) : (
                <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                </span>
              )}
              <span>{authLoading ? c.signingIn : c.googleBtn}</span>
            </button>

            {/* OR Divider */}
            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#EAE4D8] dark:bg-[#22304A]" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {lang === 'hi' ? 'या' : 'OR'}
              </span>
              <div className="h-px flex-1 bg-[#EAE4D8] dark:bg-[#22304A]" />
            </div>

            {/* Orange Action Button: Browse Storefront & Order via WhatsApp */}
            <button
              type="button"
              onClick={onContinueAsGuest}
              className="w-full min-h-[50px] flex items-center justify-center gap-2.5 px-5 py-3 rounded-full bg-[#FF8500] hover:bg-[#e57800] active:scale-[0.99] text-white font-display font-bold text-sm sm:text-base shadow-sm transition-all cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span>{c.whatsappBrowseBtn}</span>
            </button>

            {/* Light Blue Security Information Banner */}
            <div className="mt-5 rounded-[14px] bg-[#EAF3FF] dark:bg-[#182235] border border-transparent dark:border-[#22304A] px-4 py-3 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-medium text-[#092558] dark:text-slate-200">
              <ShieldCheck className="w-5 h-5 text-[#1685E8] dark:text-[#60A5FA] shrink-0" />
              <span>{c.securityText}</span>
            </div>

            {/* Bottom Account Mode Toggle Link */}
            <div className="mt-5 text-center text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8]">
              {mode === 'create' ? (
                <>
                  <span>{c.alreadyHaveAccount} </span>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-display font-bold text-[#092558] dark:text-[#FFBF24] hover:text-[#FF8500] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>{c.signInTab}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <span>{c.newToNagriMart} </span>
                  <button
                    type="button"
                    onClick={() => switchMode('create')}
                    className="font-display font-bold text-[#092558] dark:text-[#FFBF24] hover:text-[#FF8500] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>{c.createTab}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      </main>

      {/* Curved Navy & Orange Footer Decoration */}
      <footer className="mt-auto relative overflow-hidden">
        <div className="w-full overflow-hidden leading-none bg-[#FAF6EF] dark:bg-[#0C1322]">
          <svg
            viewBox="0 0 1440 80"
            preserveAspectRatio="none"
            className="w-full h-10 sm:h-14 block"
            aria-hidden="true"
          >
            <path d="M0,22 C360,74 860,6 1440,48 L1440,80 L0,80 Z" fill="#FF8500" />
            <path
              d="M0,40 C400,82 920,16 1440,60 L1440,80 L0,80 Z"
              className="fill-[#092558] dark:fill-[#091120]"
            />
          </svg>
        </div>

        <div className="bg-[#092558] dark:bg-[#091120] text-white/90 px-4 sm:px-6 py-4 text-center space-y-2.5">
          <div className="max-w-3xl mx-auto rounded-[14px] bg-white/10 border border-white/15 px-3.5 py-2 text-xs text-white/90 leading-snug">
            {lang === 'hi'
              ? 'यदि वेबसाइट ठीक से काम नहीं कर रही है, तो कृपया पेज को रिफ्रेश करें और दोबारा कोशिश करें।'
              : 'If the website is not working properly, please refresh the page and try again.'}
          </div>
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm">
            <span className="font-display font-bold text-white">NagriMart</span>
            <span className="hidden sm:inline text-white/40">·</span>
            <span>{lang === 'hi' ? 'WhatsApp ऑर्डरिंग' : 'WhatsApp Ordering'}</span>
            <span className="hidden sm:inline text-white/40">·</span>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#FF8500] hover:underline tabular-nums"
            >
              +91 62636 08042
            </a>
            <span className="hidden sm:inline text-white/40">·</span>
            <span className="text-white/75">© {new Date().getFullYear()} NagriMart</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
