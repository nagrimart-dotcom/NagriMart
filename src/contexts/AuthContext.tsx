import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';

export type LangCode = 'en' | 'hi';

export interface InitialContactDetails {
  phone?: string;
  street?: string;
  locality?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  phone?: string;
  street?: string;
  locality?: string;
  address?: string;
  preferredLang: LangCode;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: (
    preferredLang: LangCode,
    initialDetails?: InitialContactDetails
  ) => Promise<void>;
  signOut: () => Promise<void>;
  updateUserProfile: (patch: {
    displayName?: string;
    phone?: string;
    street?: string;
    locality?: string;
    address?: string;
    preferredLang?: LangCode;
  }) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatLocation(street?: string, locality?: string, fallbackAddress?: string): string {
  const s = (street || '').trim();
  const l = (locality || '').trim();
  if (s && l) return `${s}, ${l}`.slice(0, 300);
  if (s) return s.slice(0, 300);
  if (l) return l.slice(0, 300);
  return (fallbackAddress || '').trim().slice(0, 300);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const pendingInitialRef = useRef<InitialContactDetails | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const userPath = `users/${nextUser.uid}`;
      try {
        const snap = await getDoc(doc(db, 'users', nextUser.uid));
        if (snap.exists()) {
          const data = snap.data();
          const street = typeof data.street === 'string' ? data.street : '';
          const locality = typeof data.locality === 'string' ? data.locality : '';
          const address = formatLocation(
            street,
            locality,
            typeof data.address === 'string' ? data.address : ''
          );
          setProfile({
            uid: nextUser.uid,
            displayName: String(data.displayName || nextUser.displayName || 'Customer'),
            email: String(data.email || nextUser.email || ''),
            photoURL:
              typeof data.photoURL === 'string'
                ? data.photoURL
                : nextUser.photoURL || undefined,
            phone: typeof data.phone === 'string' ? data.phone : '',
            street,
            locality,
            address,
            preferredLang: data.preferredLang === 'hi' ? 'hi' : 'en',
          });
        } else {
          const savedLang: LangCode =
            typeof window !== 'undefined' && window.localStorage.getItem('nm_lang') === 'hi'
              ? 'hi'
              : 'en';
          const init = pendingInitialRef.current;
          pendingInitialRef.current = null;
          const phone = (init?.phone || '').trim().slice(0, 20);
          const street = (init?.street || '').trim().slice(0, 150);
          const locality = (init?.locality || '').trim().slice(0, 150);
          const address = formatLocation(street, locality);

          const newProfile = {
            uid: nextUser.uid,
            displayName: (nextUser.displayName || 'Nagri Mart Customer').slice(0, 100),
            email: (nextUser.email || '').slice(0, 160),
            ...(nextUser.photoURL ? { photoURL: nextUser.photoURL.slice(0, 500) } : {}),
            phone,
            street,
            locality,
            address,
            preferredLang: savedLang,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(doc(db, 'users', nextUser.uid), newProfile);
          setProfile({
            uid: nextUser.uid,
            displayName: newProfile.displayName,
            email: newProfile.email,
            photoURL: newProfile.photoURL,
            phone,
            street,
            locality,
            address,
            preferredLang: savedLang,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async (
    preferredLang: LangCode,
    initialDetails?: InitialContactDetails
  ) => {
    setAuthError(null);
    setAuthLoading(true);
    pendingInitialRef.current = initialDetails || null;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const u = cred.user;
      const userRef = doc(db, 'users', u.uid);
      const userPath = `users/${u.uid}`;
      try {
        const snap = await getDoc(userRef);
        const phone = (initialDetails?.phone || '').trim().slice(0, 20);
        const street = (initialDetails?.street || '').trim().slice(0, 150);
        const locality = (initialDetails?.locality || '').trim().slice(0, 150);
        const address = formatLocation(street, locality);

        if (!snap.exists()) {
          const payload = {
            uid: u.uid,
            displayName: (u.displayName || 'Nagri Mart Customer').slice(0, 100),
            email: (u.email || '').slice(0, 160),
            ...(u.photoURL ? { photoURL: u.photoURL.slice(0, 500) } : {}),
            phone,
            street,
            locality,
            address,
            preferredLang,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, payload);
          setProfile({
            uid: u.uid,
            displayName: payload.displayName,
            email: payload.email,
            photoURL: payload.photoURL,
            phone,
            street,
            locality,
            address,
            preferredLang,
          });
        } else if (phone || street || locality) {
          const existingData = snap.data();
          const nextPhone = phone || String(existingData.phone || '');
          const nextStreet = street || String(existingData.street || '');
          const nextLocality = locality || String(existingData.locality || '');
          const nextAddress = formatLocation(
            nextStreet,
            nextLocality,
            String(existingData.address || '')
          );
          await updateDoc(userRef, {
            phone: nextPhone,
            street: nextStreet,
            locality: nextLocality,
            address: nextAddress,
            updatedAt: serverTimestamp(),
          });
          setProfile({
            uid: u.uid,
            displayName: String(existingData.displayName || u.displayName || 'Customer'),
            email: String(existingData.email || u.email || ''),
            photoURL:
              typeof existingData.photoURL === 'string'
                ? existingData.photoURL
                : u.photoURL || undefined,
            phone: nextPhone,
            street: nextStreet,
            locality: nextLocality,
            address: nextAddress,
            preferredLang: existingData.preferredLang === 'hi' ? 'hi' : 'en',
          });
        }
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.WRITE, userPath);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Please allow popups in your browser to sign in with Google.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Could not sign in with Google.');
      }
    } finally {
      pendingInitialRef.current = null;
      setAuthLoading(false);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
  };

  const updateUserProfile = async (patch: {
    displayName?: string;
    phone?: string;
    street?: string;
    locality?: string;
    address?: string;
    preferredLang?: LangCode;
  }) => {
    if (!user) return;
    const userPath = `users/${user.uid}`;
    const safeDisplayName =
      (patch.displayName ?? profile?.displayName ?? user.displayName ?? 'Customer')
        .trim()
        .slice(0, 100) || 'Customer';
    const safePhone = (patch.phone ?? profile?.phone ?? '').trim().slice(0, 20);
    const safeStreet = (patch.street ?? profile?.street ?? '').trim().slice(0, 150);
    const safeLocality = (patch.locality ?? profile?.locality ?? '').trim().slice(0, 150);
    const safeAddress = formatLocation(
      safeStreet,
      safeLocality,
      patch.address ?? profile?.address ?? ''
    );
    const safeLang: LangCode = patch.preferredLang ?? profile?.preferredLang ?? 'en';

    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: safeDisplayName,
        phone: safePhone,
        street: safeStreet,
        locality: safeLocality,
        address: safeAddress,
        preferredLang: safeLang,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: safeDisplayName,
              phone: safePhone,
              street: safeStreet,
              locality: safeLocality,
              address: safeAddress,
              preferredLang: safeLang,
            }
          : null
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authLoading,
        authError,
        signInWithGoogle,
        signOut,
        updateUserProfile,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
