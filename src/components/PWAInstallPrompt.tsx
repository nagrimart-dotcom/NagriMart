import React, { useEffect, useState } from 'react';
import { Download, PlusSquare, RefreshCw, Share, Smartphone, X } from 'lucide-react';
import { LangCode } from '../contexts/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallPromptProps {
  lang: LangCode;
}

const COPY = {
  en: {
    title: 'Install NagriMart App',
    subtitle: 'Quick home-screen access for fast local food & grocery ordering.',
    iosSubtitle: 'Add NagriMart to your iPhone or iPad Home Screen for an app-like experience.',
    installBtn: 'Install App',
    installing: 'Opening...',
    iosBtn: 'How to Install',
    laterBtn: 'Maybe Later',
    cancelledNote: 'Installation was cancelled. You can tap Install App to try again.',
    refreshNote: 'Please refresh the page to reopen your browser install prompt.',
    refreshBtn: 'Refresh Page',
    iosTitle: 'Install on iPhone / iPad',
    iosStep1: 'Tap the Share button in Safari at the bottom or top bar.',
    iosStep2: 'Scroll down and tap "Add to Home Screen".',
    iosStep3: 'Tap "Add" to place NagriMart on your Home Screen.',
    gotIt: 'Got it',
    closeAria: 'Close install popup',
    menuBtnLabel: 'Install NagriMart App',
  },
  hi: {
    title: 'NagriMart ऐप इंस्टॉल करें',
    subtitle: 'स्थानीय खाना और किराना तेज़ी से ऑर्डर करने के लिए होम स्क्रीन पर जोड़ें।',
    iosSubtitle: 'ऐप जैसे अनुभव के लिए NagriMart को अपने iPhone या iPad की होम स्क्रीन पर जोड़ें।',
    installBtn: 'ऐप इंस्टॉल करें',
    installing: 'खुल रहा है...',
    iosBtn: 'इंस्टॉल करने का तरीका',
    laterBtn: 'बाद में',
    cancelledNote: 'इंस्टॉलेशन रद्द हो गया। दोबारा कोशिश करने के लिए ऐप इंस्टॉल करें दबाएँ।',
    refreshNote: 'ब्राउज़र इंस्टॉल प्रॉम्प्ट दोबारा खोलने के लिए कृपया पेज रिफ्रेश करें।',
    refreshBtn: 'पेज रिफ्रेश करें',
    iosTitle: 'iPhone / iPad पर इंस्टॉल करें',
    iosStep1: 'Safari में नीचे या ऊपर दिख रहे Share बटन पर टैप करें।',
    iosStep2: 'नीचे स्क्रॉल करें और "Add to Home Screen" चुनें।',
    iosStep3: 'होम स्क्रीन पर NagriMart जोड़ने के लिए "Add" पर टैप करें।',
    gotIt: 'समझ गया',
    closeAria: 'इंस्टॉल पॉपअप बंद करें',
    menuBtnLabel: 'NagriMart ऐप इंस्टॉल करें',
  },
} as const;

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({ lang }) => {
  const {
    canPromptNatively,
    isIOSEligible,
    isInstalled,
    wasCancelled,
    needsRefreshToRetry,
    isPrompting,
    shouldAutoShowPopup,
    triggerInstall,
    dismissPopupPermanently,
  } = usePWAInstall();

  const [readyToReveal, setReadyToReveal] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!shouldAutoShowPopup) {
      setReadyToReveal(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setReadyToReveal(true);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [shouldAutoShowPopup]);

  if (isInstalled || !shouldAutoShowPopup || !readyToReveal) {
    return null;
  }

  const c = COPY[lang];

  const handlePrimaryInstall = async () => {
    if (canPromptNatively) {
      await triggerInstall();
      return;
    }
    if (isIOSEligible) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <aside
        role="dialog"
        aria-label={c.title}
        aria-live="polite"
        data-testid="pwa-install-popup"
        className="fixed bottom-[82px] md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[376px] z-40 rounded-[20px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] shadow-[0_18px_46px_rgba(9,37,88,0.22)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.5)] p-4 nm-fade-up"
      >
        <button
          type="button"
          onClick={dismissPopupPermanently}
          aria-label={c.closeAria}
          data-testid="pwa-install-close"
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full text-slate-500 dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white hover:bg-[#FAF6EF] dark:hover:bg-[#182235] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-7">
          <img
            src="/favicon-192x192.png"
            alt="NagriMart"
            width={48}
            height={48}
            className="w-12 h-12 rounded-[14px] shrink-0 border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] object-contain"
          />
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-sm sm:text-[15px] text-[#092558] dark:text-white leading-snug">
              {c.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5 leading-relaxed">
              {isIOSEligible && !canPromptNatively ? c.iosSubtitle : c.subtitle}
            </p>
          </div>
        </div>

        {wasCancelled && (
          <p
            data-testid="pwa-cancelled-notice"
            className="mt-2.5 rounded-[12px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] px-3 py-2 text-[11px] font-medium text-[#7a4b12] dark:text-[#FFBF24] leading-snug"
          >
            {needsRefreshToRetry ? c.refreshNote : c.cancelledNote}
          </p>
        )}

        <div className="mt-3.5 flex items-center gap-2">
          {needsRefreshToRetry ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 h-10 px-4 rounded-full bg-[#FF8500] hover:bg-[#e57800] active:scale-[0.99] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>{c.refreshBtn}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isPrompting}
              onClick={handlePrimaryInstall}
              data-testid="pwa-install-primary"
              className="flex-1 h-10 px-4 rounded-full bg-[#FF8500] hover:bg-[#e57800] active:scale-[0.99] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              {isIOSEligible && !canPromptNatively ? (
                <Smartphone className="w-4 h-4 shrink-0" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>
                {isPrompting
                  ? c.installing
                  : isIOSEligible && !canPromptNatively
                  ? c.iosBtn
                  : c.installBtn}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={dismissPopupPermanently}
            data-testid="pwa-install-later"
            className="h-10 px-3.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45] text-slate-700 dark:text-slate-200 font-display font-semibold text-xs sm:text-sm transition-colors cursor-pointer shrink-0"
          >
            {c.laterBtn}
          </button>
        </div>
      </aside>

      {showIOSGuide && (
        <IOSInstallModal
          lang={lang}
          onClose={() => setShowIOSGuide(false)}
          onDone={() => {
            setShowIOSGuide(false);
            dismissPopupPermanently();
          }}
        />
      )}
    </>
  );
};

interface PWAInstallMenuButtonProps {
  lang: LangCode;
  onTriggered?: () => void;
}

export const PWAInstallMenuButton: React.FC<PWAInstallMenuButtonProps> = ({
  lang,
  onTriggered,
}) => {
  const {
    canPromptNatively,
    isIOSEligible,
    isInstalled,
    isPrompting,
    triggerInstall,
  } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never show a fake installation button when already installed or unsupported
  if (isInstalled || (!canPromptNatively && !isIOSEligible)) {
    return (
      <>
        {showIOSGuide && (
          <IOSInstallModal
            lang={lang}
            onClose={() => setShowIOSGuide(false)}
            onDone={() => setShowIOSGuide(false)}
          />
        )}
      </>
    );
  }

  const c = COPY[lang];

  const handleClick = async () => {
    if (canPromptNatively) {
      await triggerInstall();
      onTriggered?.();
      return;
    }
    if (isIOSEligible) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={isPrompting}
        onClick={handleClick}
        data-testid="pwa-install-menu-btn"
        className="w-full px-4 py-3 rounded-[14px] flex items-center gap-3 font-display font-semibold text-sm text-[#092558] dark:text-white bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45] transition-colors cursor-pointer disabled:opacity-60"
      >
        <Download className="w-4 h-4 text-[#FF8500] shrink-0" />
        <span>{isPrompting ? c.installing : c.menuBtnLabel}</span>
      </button>

      {showIOSGuide && (
        <IOSInstallModal
          lang={lang}
          onClose={() => setShowIOSGuide(false)}
          onDone={() => {
            setShowIOSGuide(false);
            onTriggered?.();
          }}
        />
      )}
    </>
  );
};

function IOSInstallModal({
  lang,
  onClose,
  onDone,
}: {
  lang: LangCode;
  onClose: () => void;
  onDone: () => void;
}) {
  const c = COPY[lang];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      className="fixed inset-0 z-[70] bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF6EF] dark:bg-[#131C2E] w-full sm:max-w-sm rounded-t-[24px] sm:rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EAE4D8] dark:border-[#22304A]">
          <div className="flex items-center gap-2.5">
            <img
              src="/favicon-192x192.png"
              alt="NagriMart"
              width={36}
              height={36}
              className="w-9 h-9 rounded-[10px] border border-[#EAE4D8] dark:border-[#22304A]"
            />
            <h3 id="ios-install-title" className="font-display font-bold text-base text-[#092558] dark:text-white">
              {c.iosTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={c.closeAria}
            className="w-8 h-8 rounded-full text-slate-500 dark:text-[#94A3B8] hover:bg-[#EAE4D8]/60 dark:hover:bg-[#182235] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="mt-4 space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
          <li className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-full bg-[#EAF3FF] dark:bg-[#182235] text-[#092558] dark:text-[#60A5FA] flex items-center justify-center shrink-0 mt-0.5">
              <Share className="w-3.5 h-3.5" />
            </span>
            <span>{c.iosStep1}</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-full bg-[#FFF2DF] dark:bg-[#2A2013] text-[#FF8500] flex items-center justify-center shrink-0 mt-0.5">
              <PlusSquare className="w-3.5 h-3.5" />
            </span>
            <span>{c.iosStep2}</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-full bg-[#092558] dark:bg-[#1B3261] text-white font-display font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <span>{c.iosStep3}</span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onDone}
          className="mt-5 w-full h-10 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] hover:bg-[#081d47] dark:hover:bg-[#23407A] text-white font-display font-bold text-sm transition-colors cursor-pointer"
        >
          {c.gotIt}
        </button>
      </div>
    </div>
  );
}
