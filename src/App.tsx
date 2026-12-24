/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { AuthProvider, LangCode, useAuth } from './contexts/AuthContext';
import { StoreConfigProvider } from './contexts/StoreConfigContext';
import { MarketingProvider } from './contexts/MarketingContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { OfflineIndicator } from './components/OfflineIndicator';

const Storefront = lazy(() =>
  import('./components/Storefront').then((m) => ({ default: m.Storefront }))
);
const AccountModal = lazy(() =>
  import('./components/AccountModal').then((m) => ({ default: m.AccountModal }))
);
const CompleteProfileModal = lazy(() =>
  import('./components/CompleteProfileModal').then((m) => ({
    default: m.CompleteProfileModal,
  }))
);
const AdminDashboardModal = lazy(() =>
  import('./components/AdminDashboardModal').then((m) => ({
    default: m.AdminDashboardModal,
  }))
);

function AppChunkFallback() {
  return (
    <div className="min-h-screen bg-[#FAF6EF] dark:bg-[#0C1322] flex items-center justify-center p-6">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-[#092558] dark:border-[#3B82F6] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-medium text-[#64748B] dark:text-slate-400">
          Loading Nagri Mart...
        </p>
      </div>
    </div>
  );
}

function parseAdminRoute(pathname: string):
  | { kind: 'none' }
  | { kind: 'super_admin' }
  | { kind: 'restaurant_admin'; restaurantId: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin') {
    return { kind: 'super_admin' };
  }
  const parts = clean.split('/').filter(Boolean);
  if (parts[0] === 'restaurant-admin') {
    return {
      kind: 'restaurant_admin',
      restaurantId: parts[1] ? decodeURIComponent(parts[1]) : '',
    };
  }
  return { kind: 'none' };
}

function NagriMartApp() {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    isSuperAdmin,
    isRestaurantAdmin,
    adminRestaurantId,
    isRestaurantOwnerDisabled,
    adminReady,
    updateUserProfile,
  } = useAuth();
  const [lang, setLang] = useState<LangCode>(() => {
    try {
      return localStorage.getItem('nm_lang') === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });
  const [guestMode, setGuestMode] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [skippedProfilePrompt, setSkippedProfilePrompt] = useState(false);
  const [accessBanner, setAccessBanner] = useState<string | null>(null);

  const sawSignedOutRef = useRef(false);
  const handledLoginUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (profile?.preferredLang) {
      setLang(profile.preferredLang);
    }
  }, [profile?.preferredLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('nm_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      setGuestMode(false);
    } else {
      sawSignedOutRef.current = true;
      handledLoginUidRef.current = null;
      setSkippedProfilePrompt(false);
      setShowAdminModal(false);
    }
  }, [authReady, user]);

  // Notice when an assigned Restaurant Owner account has been deactivated by Super Admin
  useEffect(() => {
    if (!authReady || !adminReady) return;
    if (user && isRestaurantOwnerDisabled) {
      setShowAdminModal(false);
      setAccessBanner(
        lang === 'hi'
          ? 'आपका रेस्टोरेंट ओनर एक्सेस सुपर एडमिन द्वारा निष्क्रिय कर दिया गया है।'
          : 'Your Restaurant Owner Admin access is currently deactivated by NagriMart Super Admin.'
      );
      if (typeof window !== 'undefined') {
        const route = parseAdminRoute(window.location.pathname);
        if (route.kind !== 'none') {
          window.history.replaceState({ v: 'home' }, '', '/');
        }
      }
    }
  }, [authReady, adminReady, user, isRestaurantOwnerDisabled, lang]);

  // Automatic role-based redirect after login (Super Admin -> Super Admin Dashboard, Owner -> Restaurant Dashboard)
  useEffect(() => {
    if (!authReady || !adminReady || !user) return;
    if (handledLoginUidRef.current === user.uid) return;

    let hasRedirectFlag = false;
    try {
      hasRedirectFlag = sessionStorage.getItem('nm_post_login_redirect') === '1';
    } catch {
      hasRedirectFlag = false;
    }

    if (!sawSignedOutRef.current && !hasRedirectFlag) {
      return;
    }

    handledLoginUidRef.current = user.uid;
    try {
      sessionStorage.removeItem('nm_post_login_redirect');
    } catch {
      // ignore
    }

    if (isRestaurantOwnerDisabled) {
      return;
    }

    if (isSuperAdmin) {
      setAccessBanner(null);
      setShowAdminModal(true);
      if (typeof window !== 'undefined' && window.location.pathname !== '/admin') {
        window.history.replaceState({ v: 'admin' }, '', '/admin');
      }
    } else if (isRestaurantAdmin && adminRestaurantId) {
      setAccessBanner(null);
      setShowAdminModal(true);
      const targetUrl = `/restaurant-admin/${encodeURIComponent(adminRestaurantId)}`;
      if (typeof window !== 'undefined' && window.location.pathname !== targetUrl) {
        window.history.replaceState({ v: 'restaurant-admin' }, '', targetUrl);
      }
    }
  }, [
    authReady,
    adminReady,
    user,
    isSuperAdmin,
    isRestaurantAdmin,
    adminRestaurantId,
    isRestaurantOwnerDisabled,
  ]);

  // Strict route guard for `/admin` and `/restaurant-admin/:restaurantId`
  const verifyCurrentRoute = useCallback(() => {
    if (!authReady || !adminReady || typeof window === 'undefined') return;
    const route = parseAdminRoute(window.location.pathname);
    if (route.kind === 'none') return;

    if (!user || isRestaurantOwnerDisabled || !isAdmin) {
      setShowAdminModal(false);
      window.history.replaceState({ v: 'home' }, '', '/');
      if (user) {
        setAccessBanner(
          isRestaurantOwnerDisabled
            ? lang === 'hi'
              ? 'आपका रेस्टोरेंट ओनर एक्सेस निष्क्रिय है।'
              : 'Access Denied: Your Restaurant Owner account is deactivated.'
            : lang === 'hi'
            ? 'अस्वीकृत: आपके पास इस एडमिन पेज की अनुमति नहीं है।'
            : 'Access Denied: You do not have permission to open this admin dashboard.'
        );
      }
      return;
    }

    if (route.kind === 'super_admin') {
      if (isSuperAdmin || !isRestaurantAdmin) {
        setShowAdminModal(true);
      } else {
        // Restaurant owner tried manually visiting Super Admin /admin URL
        setShowAdminModal(false);
        window.history.replaceState({ v: 'home' }, '', '/');
        setAccessBanner(
          lang === 'hi'
            ? 'अस्वीकृत: रेस्टोरेंट ओनर सुपर एडमिन पैनल नहीं खोल सकते।'
            : 'Access Denied: Restaurant Owners cannot access the Super Admin panel.'
        );
      }
      return;
    }

    if (route.kind === 'restaurant_admin') {
      if (isSuperAdmin) {
        setShowAdminModal(true);
        return;
      }
      if (
        isRestaurantAdmin &&
        adminRestaurantId &&
        (!route.restaurantId || route.restaurantId === adminRestaurantId)
      ) {
        const canonical = `/restaurant-admin/${encodeURIComponent(adminRestaurantId)}`;
        if (window.location.pathname !== canonical) {
          window.history.replaceState({ v: 'restaurant-admin' }, '', canonical);
        }
        setShowAdminModal(true);
      } else {
        // Restaurant owner or staff tried manually changing URL / restaurant ID
        setShowAdminModal(false);
        window.history.replaceState({ v: 'home' }, '', '/');
        setAccessBanner(
          lang === 'hi'
            ? 'अस्वीकृत: आप किसी दूसरे रेस्टोरेंट का एडमिन डैशबोर्ड नहीं खोल सकते।'
            : 'Access Denied: You cannot access another restaurant admin dashboard.'
        );
      }
    }
  }, [
    authReady,
    adminReady,
    user,
    isAdmin,
    isSuperAdmin,
    isRestaurantAdmin,
    adminRestaurantId,
    isRestaurantOwnerDisabled,
    lang,
  ]);

  useEffect(() => {
    verifyCurrentRoute();
  }, [verifyCurrentRoute]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPop = () => {
      const route = parseAdminRoute(window.location.pathname);
      if (route.kind === 'none') {
        setShowAdminModal(false);
      } else {
        verifyCurrentRoute();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [verifyCurrentRoute]);

  const handleOpenAdmin = () => {
    if (!user || !isAdmin || isRestaurantOwnerDisabled) return;
    setAccessBanner(null);
    setShowAdminModal(true);
    if (typeof window !== 'undefined') {
      if (isRestaurantAdmin && !isSuperAdmin && adminRestaurantId) {
        const target = `/restaurant-admin/${encodeURIComponent(adminRestaurantId)}`;
        if (window.location.pathname !== target) {
          window.history.pushState({ v: 'restaurant-admin' }, '', target);
        }
      } else if (window.location.pathname !== '/admin') {
        window.history.pushState({ v: 'admin' }, '', '/admin');
      }
    }
  };

  const handleCloseAdmin = () => {
    setShowAdminModal(false);
    if (typeof window !== 'undefined') {
      const route = parseAdminRoute(window.location.pathname);
      if (route.kind !== 'none') {
        window.history.replaceState({ v: 'home' }, '', '/');
      }
    }
  };

  const handleToggleLang = () => {
    const next: LangCode = lang === 'hi' ? 'en' : 'hi';
    setLang(next);
    if (user) {
      void updateUserProfile({ preferredLang: next });
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF6EF] dark:bg-[#0C1322] flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#092558] dark:border-[#3B82F6] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-[#64748B] dark:text-slate-400">
            Loading Nagri Mart...
          </p>
        </div>
      </div>
    );
  }

  if (!user && !guestMode) {
    return (
      <>
        <OfflineIndicator lang={lang} />
        <LoginPage
          lang={lang}
          onToggleLang={handleToggleLang}
          onContinueAsGuest={() => setGuestMode(true)}
        />
        <PWAInstallPrompt lang={lang} />
      </>
    );
  }

  const needsContactOnboarding =
    Boolean(
      user &&
        profile &&
        !skippedProfilePrompt &&
        (!profile.phone?.trim() || !profile.address?.trim())
    );

  return (
    <>
      {accessBanner && (
        <div
          role="alert"
          className="bg-red-600 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 sticky top-0 z-50 shadow-md"
        >
          <div className="flex items-center gap-2 max-w-6xl mx-auto">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{accessBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setAccessBanner(null)}
            aria-label="Dismiss alert"
            className="p-1 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <Suspense fallback={<AppChunkFallback />}>
        <Storefront
          lang={lang}
          onToggleLang={handleToggleLang}
          onOpenLogin={() => setGuestMode(false)}
          onOpenAccount={() => setShowAccountModal(true)}
          onOpenAdmin={handleOpenAdmin}
        />
      </Suspense>
      {needsContactOnboarding && (
        <Suspense fallback={null}>
          <CompleteProfileModal
            lang={lang}
            onDone={() => setSkippedProfilePrompt(true)}
          />
        </Suspense>
      )}
      {showAccountModal && (
        <Suspense fallback={null}>
          <AccountModal
            lang={lang}
            onClose={() => setShowAccountModal(false)}
            onLangSync={(next) => setLang(next)}
          />
        </Suspense>
      )}
      {showAdminModal && user && isAdmin && !isRestaurantOwnerDisabled && (
        <Suspense fallback={<AppChunkFallback />}>
          <AdminDashboardModal lang={lang} onClose={handleCloseAdmin} />
        </Suspense>
      )}
      <OfflineIndicator lang={lang} />
      <PWAInstallPrompt lang={lang} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <StoreConfigProvider>
            <MarketingProvider>
              <NagriMartApp />
            </MarketingProvider>
          </StoreConfigProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
