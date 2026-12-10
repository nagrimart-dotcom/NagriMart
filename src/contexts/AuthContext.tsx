import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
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
import { syncAndPruneRecentOrders } from '../services/recentOrders';
import {
  AdminRole,
  isRestaurantOwnerRole,
  isStaticAdminEmail,
  isSuperAdminEmail,
  isValidAdminEmail,
  normalizeAdminEmail,
} from '../config/admins';

export type LangCode = 'en' | 'hi';

export interface InitialContactDetails {
  phone?: string;
  street?: string;
  locality?: string;
  preferredLang?: LangCode;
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
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isRestaurantAdmin: boolean;
  adminRestaurantId: string | null;
  adminRole: AdminRole | null;
  ownerCanViewOrders: boolean;
  ownerUidVerified: boolean;
  ownerUidMismatchReason: string | null;
  isRestaurantOwnerDisabled: boolean;
  disabledOwnerRestaurantId: string | null;
  adminReady: boolean;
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

const PENDING_SIGNUP_KEY = 'nm_pending_signup';
const AuthContext = createContext<AuthContextValue | null>(null);

export function formatLocation(street?: string, locality?: string, fallbackAddress?: string): string {
  const s = (street || '').trim();
  const l = (locality || '').trim();
  if (s && l) return `${s}, ${l}`.slice(0, 300);
  if (s) return s.slice(0, 300);
  if (l) return l.slice(0, 300);
  return (fallbackAddress || '').trim().slice(0, 300);
}

function savePendingDetails(details?: InitialContactDetails | null) {
  try {
    if (details && (details.phone || details.street || details.locality || details.preferredLang)) {
      sessionStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(details));
    } else {
      sessionStorage.removeItem(PENDING_SIGNUP_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

function consumePendingDetails(): InitialContactDetails | null {
  try {
    const raw = sessionStorage.getItem(PENDING_SIGNUP_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_SIGNUP_KEY);
    return JSON.parse(raw) as InitialContactDetails;
  } catch {
    return null;
  }
}

function getCurrentLang(): LangCode {
  try {
    return localStorage.getItem('nm_lang') === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

function formatAuthError(err: unknown, lang: LangCode): string {
  console.error('Firebase Authentication Error:', err);
  const code = (err as { code?: string })?.code || '';
  const message = err instanceof Error ? err.message : String(err || '');
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (code === 'auth/unauthorized-domain' || message.includes('auth/unauthorized-domain')) {
    return lang === 'hi'
      ? `यह वेबसाइट डोमेन (${host}) अभी Google साइन-इन के लिए अधिकृत नहीं है। कृपया Firebase Console → Authentication → Settings → Authorized domains में "${host}" जोड़ें और पेज रीफ्रेश करें।`
      : `Google Sign-In is not enabled for "${host}" yet. Please add "${host}" to Firebase Console → Authentication → Settings → Authorized domains, then refresh and try again.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return lang === 'hi'
      ? 'साइन-इन पूरा होने से पहले विंडो बंद हो गई। कृपया दोबारा प्रयास करें।'
      : 'Google sign-in was closed before completing. Please try again.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return lang === 'hi'
      ? 'एक साइन-इन विंडो पहले से खुली है। कृपया एक बार बटन दबाएँ और प्रतीक्षा करें।'
      : 'Another sign-in window is already in progress. Please click once and wait.';
  }
  if (code === 'auth/popup-blocked') {
    return lang === 'hi'
      ? 'आपके ब्राउज़र या ऐड-ब्लॉकर (जैसे Brave Shields) ने Google साइन-इन पॉपअप रोक दिया। कृपया पॉपअप की अनुमति दें और पुनः प्रयास करें।'
      : 'Your browser or ad-blocker (such as Brave Shields) blocked the Google sign-in window. Please allow popups for this site and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return lang === 'hi'
      ? 'नेटवर्क त्रुटि के कारण Google से जुड़ नहीं सके। अपना इंटरनेट या प्राइवेसी शील्ड जाँचें और पुनः प्रयास करें।'
      : 'Could not reach Google due to a network or privacy-blocker issue. Please check your connection or Shields and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return lang === 'hi'
      ? 'इस प्रोजेक्ट में Google साइन-इन अभी चालू नहीं है।'
      : 'Google Sign-In is currently disabled in Firebase Authentication settings.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return lang === 'hi'
      ? 'यह ईमेल पहले से किसी अन्य साइन-इन तरीके से जुड़ा हुआ है।'
      : 'An account already exists with this email using a different sign-in method.';
  }
  if (code === 'auth/user-disabled') {
    return lang === 'hi'
      ? 'यह अकाउंट अस्थायी रूप से बंद कर दिया गया है।'
      : 'This account has been disabled. Please contact Nagri Mart support.';
  }
  if (code === 'auth/too-many-requests') {
    return lang === 'hi'
      ? 'बहुत अधिक प्रयास किए गए हैं। कृपया कुछ देर बाद दोबारा कोशिश करें।'
      : 'Too many sign-in attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/web-storage-unsupported') {
    return lang === 'hi'
      ? 'आपके ब्राउज़र में कुकीज़/स्टोरेज बंद है। कृपया इसे चालू करें या दूसरे ब्राउज़र से प्रयास करें।'
      : 'Browser storage or cookies are blocked. Please enable cookies for this site and try again.';
  }

  return lang === 'hi'
    ? 'अभी Google से साइन इन नहीं हो सका। कृपया पुनः प्रयास करें या बिना लॉगिन मेनू देखें।'
    : 'We could not complete Google Sign-In right now. Please try again or browse the menu as a guest.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isRestaurantAdmin, setIsRestaurantAdmin] = useState(false);
  const [adminRestaurantId, setAdminRestaurantId] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [ownerCanViewOrders, setOwnerCanViewOrders] = useState(false);
  const [ownerUidVerified, setOwnerUidVerified] = useState(true);
  const [ownerUidMismatchReason, setOwnerUidMismatchReason] = useState<string | null>(null);
  const [isRestaurantOwnerDisabled, setIsRestaurantOwnerDisabled] = useState(false);
  const [disabledOwnerRestaurantId, setDisabledOwnerRestaurantId] = useState<string | null>(null);
  const [adminReady, setAdminReady] = useState(false);
  const syncInFlightUidRef = useRef<string | null>(null);

  const syncUserProfile = async (
    u: User,
    explicitInitial?: InitialContactDetails | null
  ): Promise<UserProfile> => {
    const userRef = doc(db, 'users', u.uid);
    const userPath = `users/${u.uid}`;
    const pending = explicitInitial ?? consumePendingDetails();
    const fallbackLang: LangCode = pending?.preferredLang || getCurrentLang();

    try {
      const snap = await getDoc(userRef);
      const inputPhone = (pending?.phone || '').trim().slice(0, 20);
      const inputStreet = (pending?.street || '').trim().slice(0, 150);
      const inputLocality = (pending?.locality || '').trim().slice(0, 150);

      if (!snap.exists()) {
        const address = formatLocation(inputStreet, inputLocality);
        const newPayload = {
          uid: u.uid,
          displayName: (u.displayName || 'Nagri Mart Customer').slice(0, 100),
          email: (u.email || '').slice(0, 160),
          ...(u.photoURL ? { photoURL: u.photoURL.slice(0, 500) } : {}),
          phone: inputPhone,
          street: inputStreet,
          locality: inputLocality,
          address,
          preferredLang: fallbackLang,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newPayload);
        return {
          uid: u.uid,
          displayName: newPayload.displayName,
          email: newPayload.email,
          photoURL: newPayload.photoURL,
          phone: inputPhone,
          street: inputStreet,
          locality: inputLocality,
          address,
          preferredLang: fallbackLang,
        };
      }

      const data = snap.data();
      const existingStreet = typeof data.street === 'string' ? data.street : '';
      const existingLocality = typeof data.locality === 'string' ? data.locality : '';
      const existingPhone = typeof data.phone === 'string' ? data.phone : '';
      const existingAddress = typeof data.address === 'string' ? data.address : '';

      const nextPhone = inputPhone || existingPhone;
      const nextStreet = inputStreet || existingStreet;
      const nextLocality = inputLocality || existingLocality;
      const nextAddress = formatLocation(nextStreet, nextLocality, existingAddress);
      const resolvedLang: LangCode = data.preferredLang === 'hi' ? 'hi' : 'en';

      if (
        (inputPhone && inputPhone !== existingPhone) ||
        (inputStreet && inputStreet !== existingStreet) ||
        (inputLocality && inputLocality !== existingLocality)
      ) {
        await updateDoc(userRef, {
          phone: nextPhone,
          street: nextStreet,
          locality: nextLocality,
          address: nextAddress,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        uid: u.uid,
        displayName: String(data.displayName || u.displayName || 'Customer'),
        email: String(data.email || u.email || ''),
        photoURL:
          typeof data.photoURL === 'string' ? data.photoURL : u.photoURL || undefined,
        phone: nextPhone,
        street: nextStreet,
        locality: nextLocality,
        address: nextAddress,
        preferredLang: resolvedLang,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, userPath);
    }
  };

  useEffect(() => {
    let active = true;
    let hasPendingRedirect = false;
    try {
      hasPendingRedirect = sessionStorage.getItem('nm_oauth_redirect_pending') === '1';
    } catch {
      hasPendingRedirect = false;
    }
    let redirectSettled = !hasPendingRedirect;
    let authStateSeen = false;

    const maybeMarkReady = () => {
      if (active && redirectSettled && authStateSeen) {
        setAuthReady(true);
      }
    };

    getRedirectResult(auth)
      .then((cred) => {
        if (!active) return;
        if (cred?.user) {
          setUser(cred.user);
        }
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(formatAuthError(err, getCurrentLang()));
      })
      .finally(() => {
        try {
          sessionStorage.removeItem('nm_oauth_redirect_pending');
        } catch {
          // ignore
        }
        redirectSettled = true;
        maybeMarkReady();
      });

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      authStateSeen = true;
      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        maybeMarkReady();
        return;
      }

      if (syncInFlightUidRef.current === nextUser.uid) {
        redirectSettled = true;
        setAuthReady(true);
        return;
      }

      syncInFlightUidRef.current = nextUser.uid;
      try {
        const synced = await syncUserProfile(nextUser);
        if (active) setProfile(synced);
        if (nextUser.emailVerified) {
          void syncAndPruneRecentOrders(nextUser.uid).catch((err) => {
            console.warn('Background recent order retention check failed:', err);
          });
        }
      } catch (err) {
        console.error('Failed to load or create user profile:', err);
        if (active) {
          setProfile({
            uid: nextUser.uid,
            displayName: (nextUser.displayName || 'Nagri Mart Customer').slice(0, 100),
            email: (nextUser.email || '').slice(0, 160),
            photoURL: nextUser.photoURL || undefined,
            phone: '',
            street: '',
            locality: '',
            address: '',
            preferredLang: getCurrentLang(),
          });
        }
      } finally {
        syncInFlightUidRef.current = null;
        redirectSettled = true;
        if (active) setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.email || !user.emailVerified) {
      setIsSuperAdmin(false);
      setIsAdmin(false);
      setIsRestaurantAdmin(false);
      setAdminRestaurantId(null);
      setAdminRole(null);
      setOwnerCanViewOrders(false);
      setOwnerUidVerified(true);
      setOwnerUidMismatchReason(null);
      setIsRestaurantOwnerDisabled(false);
      setDisabledOwnerRestaurantId(null);
      setAdminReady(true);
      return;
    }

    const email = normalizeAdminEmail(user.email);
    const primarySuperAdmin = isSuperAdminEmail(email);

    if (primarySuperAdmin) {
      setIsSuperAdmin(true);
      setIsAdmin(true);
      setIsRestaurantAdmin(false);
      setAdminRestaurantId(null);
      setAdminRole('super_admin');
      setOwnerCanViewOrders(true);
      setOwnerUidVerified(true);
      setOwnerUidMismatchReason(null);
      setIsRestaurantOwnerDisabled(false);
      setDisabledOwnerRestaurantId(null);
      setAdminReady(true);
      return;
    }

    if (!isValidAdminEmail(email)) {
      setIsSuperAdmin(false);
      setIsAdmin(false);
      setIsRestaurantAdmin(false);
      setAdminRestaurantId(null);
      setAdminRole(null);
      setOwnerCanViewOrders(false);
      setOwnerUidVerified(true);
      setOwnerUidMismatchReason(null);
      setIsRestaurantOwnerDisabled(false);
      setDisabledOwnerRestaurantId(null);
      setAdminReady(true);
      return;
    }

    setAdminReady(false);
    const adminDocRef = doc(db, 'admins', email);
    const unsubAdmin = onSnapshot(
      adminDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const rawRole = data?.role;
          const activeFlag = data?.isActive !== false;
          const restId =
            typeof data?.restaurantId === 'string' && data.restaurantId.trim()
              ? data.restaurantId.trim()
              : null;
          const ownerRole = isRestaurantOwnerRole(rawRole);
          const existingAcceptedUid =
            typeof data?.acceptedUid === 'string' ? data.acceptedUid.trim() : '';

          if (ownerRole && restId && !activeFlag) {
            setIsAdmin(false);
            setIsSuperAdmin(false);
            setIsRestaurantAdmin(false);
            setAdminRestaurantId(null);
            setAdminRole(null);
            setOwnerCanViewOrders(false);
            setOwnerUidVerified(false);
            setOwnerUidMismatchReason(null);
            setIsRestaurantOwnerDisabled(true);
            setDisabledOwnerRestaurantId(restId);
          } else if (
            ownerRole &&
            restId &&
            activeFlag &&
            existingAcceptedUid &&
            existingAcceptedUid !== user.uid
          ) {
            console.warn('[AuthContext] Restaurant owner UID mismatch detected', {
              authenticatedUid: user.uid,
              expectedAcceptedUid: existingAcceptedUid,
              assignedRestaurantId: restId,
            });
            setIsAdmin(false);
            setIsSuperAdmin(false);
            setIsRestaurantAdmin(false);
            setAdminRestaurantId(null);
            setAdminRole(null);
            setOwnerCanViewOrders(false);
            setOwnerUidVerified(false);
            setOwnerUidMismatchReason(
              `Firebase UID (${user.uid}) does not match the bound owner UID for restaurant "${restId}".`
            );
            setIsRestaurantOwnerDisabled(false);
            setDisabledOwnerRestaurantId(null);
          } else if (ownerRole && restId && activeFlag) {
            setIsAdmin(true);
            setIsSuperAdmin(false);
            setIsRestaurantAdmin(true);
            setAdminRestaurantId(restId);
            setAdminRole('restaurant_owner');
            setOwnerCanViewOrders(Boolean(data?.canViewOrders));
            setOwnerUidVerified(true);
            setOwnerUidMismatchReason(null);
            setIsRestaurantOwnerDisabled(false);
            setDisabledOwnerRestaurantId(null);
            console.info('[AuthContext] Authenticated Restaurant Owner resolved', {
              authenticatedUid: user.uid,
              authenticatedRole: 'restaurant_owner',
              assignedRestaurantId: restId,
              acceptedUidPresent: Boolean(existingAcceptedUid),
            });
            if (!existingAcceptedUid || data?.inviteStatus !== 'accepted') {
              void updateDoc(adminDocRef, {
                inviteStatus: 'accepted',
                acceptedUid: user.uid,
                acceptedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }).catch((bindErr) => {
                console.warn('[AuthContext] Failed to bind acceptedUid on admin record', {
                  authenticatedUid: user.uid,
                  assignedRestaurantId: restId,
                  code: (bindErr as { code?: string })?.code || 'unknown',
                });
              });
            }
          } else if (!activeFlag) {
            setIsAdmin(false);
            setIsSuperAdmin(false);
            setIsRestaurantAdmin(false);
            setAdminRestaurantId(null);
            setAdminRole(null);
            setOwnerCanViewOrders(false);
            setOwnerUidVerified(true);
            setOwnerUidMismatchReason(null);
            setIsRestaurantOwnerDisabled(false);
            setDisabledOwnerRestaurantId(null);
          } else {
            const role: AdminRole = rawRole === 'super_admin' ? 'super_admin' : 'staff';
            setIsAdmin(true);
            setIsSuperAdmin(role === 'super_admin');
            setIsRestaurantAdmin(false);
            setAdminRestaurantId(null);
            setAdminRole(role);
            setOwnerCanViewOrders(true);
            setOwnerUidVerified(true);
            setOwnerUidMismatchReason(null);
            setIsRestaurantOwnerDisabled(false);
            setDisabledOwnerRestaurantId(null);
          }
        } else if (isStaticAdminEmail(email)) {
          setIsAdmin(true);
          setIsSuperAdmin(false);
          setIsRestaurantAdmin(false);
          setAdminRestaurantId(null);
          setAdminRole('staff');
          setOwnerCanViewOrders(true);
          setOwnerUidVerified(true);
          setOwnerUidMismatchReason(null);
          setIsRestaurantOwnerDisabled(false);
          setDisabledOwnerRestaurantId(null);
        } else {
          setIsAdmin(false);
          setIsSuperAdmin(false);
          setIsRestaurantAdmin(false);
          setAdminRestaurantId(null);
          setAdminRole(null);
          setOwnerCanViewOrders(false);
          setOwnerUidVerified(true);
          setOwnerUidMismatchReason(null);
          setIsRestaurantOwnerDisabled(false);
          setDisabledOwnerRestaurantId(null);
        }
        setAdminReady(true);
      },
      (err) => {
        console.error('Failed to verify admin status:', err);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setIsRestaurantAdmin(false);
        setAdminRestaurantId(null);
        setAdminRole(null);
        setOwnerCanViewOrders(false);
        setOwnerUidVerified(false);
        setOwnerUidMismatchReason(null);
        setIsRestaurantOwnerDisabled(false);
        setDisabledOwnerRestaurantId(null);
        setAdminReady(true);
      }
    );

    return () => unsubAdmin();
  }, [authReady, user]);

  const signInWithGoogle = async (
    preferredLang: LangCode,
    initialDetails?: InitialContactDetails
  ) => {
    setAuthError(null);
    setAuthLoading(true);
    const mergedInitial: InitialContactDetails = {
      ...initialDetails,
      preferredLang,
    };
    savePendingDetails(mergedInitial);

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      syncInFlightUidRef.current = cred.user.uid;
      try {
        const synced = await syncUserProfile(cred.user, mergedInitial);
        consumePendingDetails();
        setProfile(synced);
      } finally {
        syncInFlightUidRef.current = null;
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const isTopLevel = typeof window !== 'undefined' && window.self === window.top;

      // In standalone browsers (mobile, Brave, strict popup blockers), fall back to redirect flow
      if (
        isTopLevel &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/internal-error')
      ) {
        try {
          try {
            sessionStorage.setItem('nm_oauth_redirect_pending', '1');
          } catch {
            // ignore
          }
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          try {
            sessionStorage.removeItem('nm_oauth_redirect_pending');
          } catch {
            // ignore
          }
          consumePendingDetails();
          setAuthError(formatAuthError(redirectErr, preferredLang));
          return;
        }
      }

      consumePendingDetails();
      setAuthError(formatAuthError(err, preferredLang));
    } finally {
      setAuthLoading(false);
    }
  };

  const signOut = useCallback(async () => {
    consumePendingDetails();
    await firebaseSignOut(auth);
    setProfile(null);
  }, []);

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

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogleRef = useRef(signInWithGoogle);
  signInWithGoogleRef.current = signInWithGoogle;
  const stableSignInWithGoogle = useCallback<AuthContextValue['signInWithGoogle']>(
    (preferredLang, initialDetails) => signInWithGoogleRef.current(preferredLang, initialDetails),
    []
  );

  const updateUserProfileRef = useRef(updateUserProfile);
  updateUserProfileRef.current = updateUserProfile;
  const stableUpdateUserProfile = useCallback<AuthContextValue['updateUserProfile']>(
    (patch) => updateUserProfileRef.current(patch),
    []
  );

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      authReady,
      authLoading,
      authError,
      isAdmin,
      isSuperAdmin,
      isRestaurantAdmin,
      adminRestaurantId,
      adminRole,
      ownerCanViewOrders,
      ownerUidVerified,
      ownerUidMismatchReason,
      isRestaurantOwnerDisabled,
      disabledOwnerRestaurantId,
      adminReady,
      signInWithGoogle: stableSignInWithGoogle,
      signOut,
      updateUserProfile: stableUpdateUserProfile,
      clearAuthError,
    }),
    [
      user,
      profile,
      authReady,
      authLoading,
      authError,
      isAdmin,
      isSuperAdmin,
      isRestaurantAdmin,
      adminRestaurantId,
      adminRole,
      ownerCanViewOrders,
      ownerUidVerified,
      ownerUidMismatchReason,
      isRestaurantOwnerDisabled,
      disabledOwnerRestaurantId,
      adminReady,
      stableSignInWithGoogle,
      signOut,
      stableUpdateUserProfile,
      clearAuthError,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
