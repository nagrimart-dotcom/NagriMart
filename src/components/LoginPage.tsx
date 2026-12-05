import React, { useState } from 'react';
import { BANNER_LOGO_URL, BG_PATTERN_URL } from '../data/nagriData';
import { LangCode, useAuth } from '../contexts/AuthContext';

interface LoginPageProps {
  lang: LangCode;
  onToggleLang: () => void;
  onContinueAsGuest: () => void;
}

const COPY = {
  en: {
    signInTab: 'Sign in',
    createTab: 'Create account',
    signInTitle: 'Welcome back to Nagri Mart',
    createTitle: 'Create your Nagri Mart account',
    signInSub:
      'Sign in with Google to auto-fill your name, phone number, and street/locality when ordering on WhatsApp.',
    createSub:
      'Enter your phone number and delivery location (street & locality), then create your account with Google.',
    phoneLabel: 'Phone number',
    phonePh: 'e.g. 9876543210',
    streetLabel: 'Street / House No.',
    streetPh: 'e.g. Ward 4, Near Bus Stand',
    localityLabel: 'Locality / Area',
    localityPh: 'e.g. Main Market, Nagri',
    googleBtnSignIn: 'Continue with Google',
    googleBtnCreate: 'Create account with Google',
    signingIn: 'Connecting to Google...',
    guestBtn: 'Browse menu as guest',
    benefit1Title: 'Saved location & phone',
    benefit1Desc: 'Your name, phone number, and street/locality load automatically at checkout.',
    benefit2Title: 'Ready-to-send WhatsApp orders',
    benefit2Desc: 'Every item from grocery and restaurants is formatted clearly with your details.',
    benefit3Title: 'Order history',
    benefit3Desc: 'Review items and totals from every order you send on WhatsApp.',
  },
  hi: {
    signInTab: 'साइन इन',
    createTab: 'नया अकाउंट',
    signInTitle: 'नागरी मार्ट में आपका स्वागत है',
    createTitle: 'नागरी मार्ट पर नया अकाउंट बनाएँ',
    signInSub:
      'WhatsApp पर ऑर्डर करते समय नाम, फ़ोन नंबर और गली/मोहल्ले का पता अपने आप भरने के लिए Google से साइन इन करें।',
    createSub:
      'अपना फ़ोन नंबर और लोकेशन (गली व मोहल्ला) भरें, फिर Google से अकाउंट बनाएँ।',
    phoneLabel: 'मोबाइल नंबर',
    phonePh: 'जैसे 9876543210',
    streetLabel: 'गली / मकान नंबर',
    streetPh: 'जैसे वार्ड 4, बस स्टैंड के पास',
    localityLabel: 'मोहल्ला / क्षेत्र',
    localityPh: 'जैसे मेन मार्केट, नगरी',
    googleBtnSignIn: 'Google से जारी रखें',
    googleBtnCreate: 'Google से अकाउंट बनाएँ',
    signingIn: 'Google से जुड़ रहा है...',
    guestBtn: 'बिना लॉगिन मेनू देखें',
    benefit1Title: 'सेव किया गया पता और फ़ोन',
    benefit1Desc: 'ऑर्डर करते समय आपका नाम, फ़ोन नंबर और गली/मोहल्ला अपने आप जुड़ जाता है।',
    benefit2Title: 'WhatsApp पर पूरा ऑर्डर मैसेज',
    benefit2Desc: 'नाम, नंबर, लोकेशन और किराना/रेस्टोरेंट आइटम साफ लाइन में भेजे जाते हैं।',
    benefit3Title: 'ऑर्डर हिस्ट्री',
    benefit3Desc: 'WhatsApp पर भेजे गए अपने सभी पुराने ऑर्डर एक जगह देखें।',
  },
} as const;

export function LoginPage({ lang, onToggleLang, onContinueAsGuest }: LoginPageProps) {
  const { signInWithGoogle, authLoading, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState<'signin' | 'create'>('create');
  const [bannerOk, setBannerOk] = useState(true);
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [locality, setLocality] = useState('');
  const c = COPY[lang];

  const handleGoogleAuth = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await signInWithGoogle(
      lang,
      mode === 'create'
        ? {
            phone: phone.trim(),
            street: street.trim(),
            locality: locality.trim(),
          }
        : undefined
    );
  };

  return (
    <div
      className="min-h-screen w-full relative flex flex-col justify-between bg-[#fff7ea] text-[#2a1d12]"
      style={{
        backgroundImage: `linear-gradient(rgba(255, 247, 234, 0.88), rgba(255, 247, 234, 0.94)), url(${BG_PATTERN_URL})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
      }}
    >
      <header className="w-full bg-[#0b2a6b] text-white px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
        <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0">
          {lang === 'hi' ? 'नागरी मार्ट' : 'Nagri Mart'}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="px-3 py-1.5 rounded-lg border border-white/25 text-xs font-semibold hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'hi' ? 'English' : 'हिन्दी'}
          </button>
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="px-3.5 py-1.5 rounded-lg bg-[#ff8a00] text-white text-xs font-semibold hover:bg-[#e57c00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'hi' ? 'मेनू देखें' : 'View Menu'}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            {bannerOk ? (
              <div className="mb-6 bg-white/90 border border-[#eadfce] rounded-2xl p-4 inline-flex items-center justify-center max-w-xs">
                <img
                  src={BANNER_LOGO_URL}
                  alt="Nagri Mart"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerOk(false)}
                  className="w-full max-w-[240px] h-auto object-contain"
                />
              </div>
            ) : (
              <div className="mb-6 font-display text-3xl font-extrabold text-[#0b2a6b]">
                Nagri Mart
              </div>
            )}

            <h1
              className="font-display text-3xl sm:text-4xl font-extrabold text-[#0b2a6b] tracking-tight mb-3"
              style={{ textWrap: 'balance' }}
            >
              {mode === 'signin' ? c.signInTitle : c.createTitle}
            </h1>
            <p className="text-base text-[#7a6a5a] leading-relaxed mb-8 max-w-lg">
              {mode === 'signin' ? c.signInSub : c.createSub}
            </p>

            <div className="space-y-4 border-t border-[#eadfce] pt-6">
              <div>
                <h2 className="font-display font-semibold text-sm text-[#0b2a6b]">
                  01. {c.benefit1Title}
                </h2>
                <p className="text-sm text-[#7a6a5a] mt-0.5">{c.benefit1Desc}</p>
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-[#0b2a6b]">
                  02. {c.benefit2Title}
                </h2>
                <p className="text-sm text-[#7a6a5a] mt-0.5">{c.benefit2Desc}</p>
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-[#0b2a6b]">
                  03. {c.benefit3Title}
                </h2>
                <p className="text-sm text-[#7a6a5a] mt-0.5">{c.benefit3Desc}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-center">
            <form
              onSubmit={handleGoogleAuth}
              className="w-full bg-white border border-[#eadfce] rounded-2xl p-6 sm:p-8 shadow-sm"
            >
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#fff7ea] border border-[#eadfce] rounded-xl mb-6">
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setMode('signin');
                  }}
                  className={`py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-[#0b2a6b] text-white'
                      : 'text-[#7a6a5a] hover:text-[#2a1d12]'
                  }`}
                >
                  {c.signInTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setMode('create');
                  }}
                  className={`py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'create'
                      ? 'bg-[#0b2a6b] text-white'
                      : 'text-[#7a6a5a] hover:text-[#2a1d12]'
                  }`}
                >
                  {c.createTab}
                </button>
              </div>

              {mode === 'create' && (
                <div className="space-y-3 mb-5">
                  <div>
                    <label className="block text-xs font-semibold text-[#0b2a6b] mb-1">
                      {c.phoneLabel}
                    </label>
                    <input
                      type="tel"
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={c.phonePh}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0b2a6b] mb-1">
                      {c.streetLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={150}
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder={c.streetPh}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0b2a6b] mb-1">
                      {c.localityLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={150}
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      placeholder={c.localityPh}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
                    />
                  </div>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[48px] flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-white border-2 border-[#0b2a6b] text-[#0b2a6b] font-display font-bold text-base hover:bg-[#0b2a6b] hover:text-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                <span>
                  {authLoading
                    ? c.signingIn
                    : mode === 'signin'
                    ? c.googleBtnSignIn
                    : c.googleBtnCreate}
                </span>
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#eadfce]" />
                <span className="text-xs text-[#7a6a5a]">
                  {lang === 'hi' ? 'या' : 'or'}
                </span>
                <div className="h-px flex-1 bg-[#eadfce]" />
              </div>

              <button
                type="button"
                onClick={onContinueAsGuest}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#fff7ea] border border-[#eadfce] text-[#2a1d12] font-semibold text-sm hover:border-[#ff8a00] transition-colors cursor-pointer"
              >
                {c.guestBtn}
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="w-full text-center py-4 px-4 text-xs text-[#7a6a5a] border-t border-[#eadfce] bg-white/70">
        Nagri Mart · WhatsApp Ordering · +91 62636 08042
      </footer>
    </div>
  );
}
