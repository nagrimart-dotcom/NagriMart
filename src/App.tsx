/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AuthProvider, LangCode, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { Storefront } from './components/Storefront';
import { AccountModal } from './components/AccountModal';
import { CompleteProfileModal } from './components/CompleteProfileModal';

function NagriMartApp() {
  const { user, profile, authReady, updateUserProfile } = useAuth();
  const [lang, setLang] = useState<LangCode>(() => {
    try {
      return localStorage.getItem('nm_lang') === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });
  const [guestMode, setGuestMode] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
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
    }
  }, [user]);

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
    Boolean(user && profile && !skippedProfilePrompt && (!profile.phone?.trim() || !profile.address?.trim()));

  return (
    <>
      <Storefront
        lang={lang}
        onToggleLang={handleToggleLang}
        onOpenLogin={() => setGuestMode(false)}
        onOpenAccount={() => setShowAccountModal(true)}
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
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NagriMartApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
