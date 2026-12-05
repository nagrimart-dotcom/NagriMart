/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AuthProvider, LangCode, useAuth } from './contexts/AuthContext';
import { StoreConfigProvider } from './contexts/StoreConfigContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { Storefront } from './components/Storefront';
import { AccountModal } from './components/AccountModal';
import { CompleteProfileModal } from './components/CompleteProfileModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';

function NagriMartApp() {
  const { user, profile, authReady, isAdmin, adminReady, updateUserProfile } =
    useAuth();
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
    if (user) {
      setGuestMode(false);
    } else {
      setSkippedProfilePrompt(false);
      setShowAdminModal(false);
    }
  }, [user]);

  // Guard direct `/admin` route access strictly for verified approved admins
  useEffect(() => {
    if (!authReady || !adminReady || typeof window === 'undefined') return;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (cleanPath === '/admin') {
      if (user && isAdmin) {
        setShowAdminModal(true);
      } else {
        setShowAdminModal(false);
        window.history.replaceState({ v: 'home' }, '', '/');
      }
    }
  }, [authReady, adminReady, user, isAdmin]);

  const handleOpenAdmin = () => {
    if (!user || !isAdmin) return;
    setShowAdminModal(true);
    if (typeof window !== 'undefined' && window.location.pathname !== '/admin') {
      window.history.pushState({ v: 'admin' }, '', '/admin');
    }
  };

  const handleCloseAdmin = () => {
    setShowAdminModal(false);
    if (typeof window !== 'undefined' && window.location.pathname === '/admin') {
      window.history.replaceState({ v: 'home' }, '', '/');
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
      <div className="min-h-screen bg-[#fff7ea] flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#0b2a6b] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-[#7a6a5a]">Loading Nagri Mart...</p>
        </div>
      </div>
    );
  }

  if (!user && !guestMode) {
    return (
      <LoginPage
        lang={lang}
        onToggleLang={handleToggleLang}
        onContinueAsGuest={() => setGuestMode(true)}
      />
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
      <Storefront
        lang={lang}
        onToggleLang={handleToggleLang}
        onOpenLogin={() => setGuestMode(false)}
        onOpenAccount={() => setShowAccountModal(true)}
        onOpenAdmin={handleOpenAdmin}
      />
      {needsContactOnboarding && (
        <CompleteProfileModal
          lang={lang}
          onDone={() => setSkippedProfilePrompt(true)}
        />
      )}
      {showAccountModal && (
        <AccountModal
          lang={lang}
          onClose={() => setShowAccountModal(false)}
          onLangSync={(next) => setLang(next)}
        />
      )}
      {showAdminModal && user && isAdmin && (
        <AdminDashboardModal lang={lang} onClose={handleCloseAdmin} />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StoreConfigProvider>
          <NagriMartApp />
        </StoreConfigProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
