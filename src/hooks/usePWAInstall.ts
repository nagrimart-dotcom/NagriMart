import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

const DISMISSED_KEY = 'nagrimart_pwa_popup_dismissed';
const INSTALLED_KEY = 'nagrimart_pwa_installed';

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isPopupDismissed: boolean;
  wasCancelled: boolean;
  needsRefreshToRetry: boolean;
  isPrompting: boolean;
}

function readStorageFlag(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeStorageFlag(key: string, value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage.setItem(key, '1');
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors in restricted browsing contexts
  }
}

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const matchesMedia =
      typeof window.matchMedia === 'function' &&
      Boolean(
        window.matchMedia('(display-mode: standalone)')?.matches ||
          window.matchMedia('(display-mode: minimal-ui)')?.matches ||
          window.matchMedia('(display-mode: fullscreen)')?.matches
      );
    const matchesIOSStandalone = nav?.standalone === true;
    const matchesAndroidReferrer =
      typeof document !== 'undefined' &&
      typeof document.referrer === 'string' &&
      document.referrer.startsWith('android-app://');
    return Boolean(matchesMedia || matchesIOSStandalone || matchesAndroidReferrer);
  } catch {
    return false;
  }
}

function detectIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const ua = window.navigator?.userAgent || '';
    const platform = window.navigator?.platform || '';
    const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
    const isIPadOS = platform === 'MacIntel' && (window.navigator?.maxTouchPoints || 0) > 1;
    return isAppleMobile || isIPadOS;
  } catch {
    return false;
  }
}

const store: PWAStoreState = {
  deferredPrompt: null,
  isInstalled: detectStandaloneMode() || readStorageFlag(INSTALLED_KEY),
  isIOS: detectIOSDevice(),
  isPopupDismissed: readStorageFlag(DISMISSED_KEY),
  wasCancelled: false,
  needsRefreshToRetry: false,
  isPrompting: false,
};

const listeners = new Set<() => void>();
let listenersInitialized = false;

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

async function checkRelatedInstalledApps() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    getInstalledRelatedApps?: () => Promise<Array<{ platform: string; url?: string }>>;
  };
  if (typeof nav.getInstalledRelatedApps !== 'function') return;
  try {
    const related = await nav.getInstalledRelatedApps();
    if (Array.isArray(related) && related.length > 0) {
      store.isInstalled = true;
      store.deferredPrompt = null;
      writeStorageFlag(INSTALLED_KEY, true);
      notifyListeners();
    }
  } catch {
    // ignore unsupported or cross-origin getInstalledRelatedApps errors
  }
}

export function initPWAListeners(): void {
  if (typeof window === 'undefined' || listenersInitialized) return;
  listenersInitialized = true;

  if (detectStandaloneMode()) {
    store.isInstalled = true;
    writeStorageFlag(INSTALLED_KEY, true);
  }

  void checkRelatedInstalledApps();

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    const bip = event as BeforeInstallPromptEvent;
    store.deferredPrompt = bip;
    // Chromium only fires beforeinstallprompt when the app is NOT currently installed
    store.isInstalled = detectStandaloneMode();
    if (!store.isInstalled) {
      writeStorageFlag(INSTALLED_KEY, false);
    }
    store.needsRefreshToRetry = false;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    store.isInstalled = true;
    store.deferredPrompt = null;
    store.wasCancelled = false;
    store.needsRefreshToRetry = false;
    store.isPopupDismissed = true;
    writeStorageFlag(INSTALLED_KEY, true);
    writeStorageFlag(DISMISSED_KEY, true);
    notifyListeners();
  });

  try {
    if (typeof window.matchMedia === 'function') {
      const standaloneQuery = window.matchMedia('(display-mode: standalone)');
      const handleDisplayModeChange = () => {
        if (detectStandaloneMode()) {
          store.isInstalled = true;
          store.deferredPrompt = null;
          writeStorageFlag(INSTALLED_KEY, true);
          notifyListeners();
        }
      };
      if (standaloneQuery && typeof standaloneQuery.addEventListener === 'function') {
        standaloneQuery.addEventListener('change', handleDisplayModeChange);
      }
    }
  } catch {
    // ignore matchMedia errors in restricted browsing contexts
  }
}

export type TriggerInstallResult =
  | { status: 'accepted' }
  | { status: 'dismissed' }
  | { status: 'unavailable' }
  | { status: 'ios' };

export function usePWAInstall() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    initPWAListeners();
    const onStoreChange = () => setVersion((v) => v + 1);
    listeners.add(onStoreChange);
    // Sync immediately in case listeners changed store prior to mount
    onStoreChange();
    return () => {
      listeners.delete(onStoreChange);
    };
  }, []);

  const dismissPopupPermanently = useCallback(() => {
    store.isPopupDismissed = true;
    store.wasCancelled = false;
    writeStorageFlag(DISMISSED_KEY, true);
    notifyListeners();
  }, []);

  const triggerInstall = useCallback(async (): Promise<TriggerInstallResult> => {
    if (store.isInstalled) {
      return { status: 'accepted' };
    }
    if (store.isIOS && !store.deferredPrompt) {
      return { status: 'ios' };
    }
    const promptEvent = store.deferredPrompt;
    if (!promptEvent || store.isPrompting) {
      return { status: 'unavailable' };
    }

    store.isPrompting = true;
    store.wasCancelled = false;
    notifyListeners();

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;

      if (outcome === 'accepted') {
        store.isInstalled = true;
        store.deferredPrompt = null;
        store.isPopupDismissed = true;
        store.wasCancelled = false;
        store.needsRefreshToRetry = false;
        writeStorageFlag(INSTALLED_KEY, true);
        writeStorageFlag(DISMISSED_KEY, true);
        return { status: 'accepted' };
      }

      // Customer cancelled the native browser install prompt — allow them to try again
      store.wasCancelled = true;
      return { status: 'dismissed' };
    } catch {
      // Chromium rejects calling .prompt() twice on the exact same BeforeInstallPromptEvent instance
      store.deferredPrompt = null;
      store.needsRefreshToRetry = true;
      store.wasCancelled = true;
      return { status: 'unavailable' };
    } finally {
      store.isPrompting = false;
      notifyListeners();
    }
  }, []);

  const canPromptNatively = Boolean(store.deferredPrompt) && !store.isInstalled;
  const isIOSEligible = store.isIOS && !store.isInstalled && !canPromptNatively;
  const shouldAutoShowPopup =
    !store.isInstalled && !store.isPopupDismissed && (canPromptNatively || isIOSEligible);

  return {
    canPromptNatively,
    isIOSEligible,
    isInstalled: store.isInstalled,
    isPopupDismissed: store.isPopupDismissed,
    wasCancelled: store.wasCancelled,
    needsRefreshToRetry: store.needsRefreshToRetry,
    isPrompting: store.isPrompting,
    shouldAutoShowPopup,
    triggerInstall,
    dismissPopupPermanently,
  };
}
