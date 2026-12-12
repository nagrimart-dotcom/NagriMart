import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Copy,
  Edit3,
  KeyRound,
  Mail,
  Power,
  RefreshCw,
  Send,
  ShieldAlert,
  Store,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  isRestaurantOwnerRole,
  isSuperAdminEmail,
  isValidAdminEmail,
  normalizeAdminEmail,
} from '../../config/admins';
import { LangCode, useAuth } from '../../contexts/AuthContext';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import {
  DEFAULT_RESTAURANT_CLOSE_MINUTES,
  DEFAULT_RESTAURANT_CLOSE_TIME,
  DEFAULT_RESTAURANT_OPEN_MINUTES,
  DEFAULT_RESTAURANT_OPEN_TIME,
  IST_TIMEZONE,
} from '../../utils/businessHours';

interface RestaurantOwnerRecord {
  email: string;
  label: string;
  restaurantId: string;
  isActive: boolean;
  canViewOrders: boolean;
  inviteStatus: 'pending' | 'accepted';
  inviteToken?: string;
  inviteVersion: number;
  acceptedUid?: string;
  lastInvitedText?: string;
  acceptedText?: string;
  addedByEmail: string;
}

interface InvitationPreview {
  email: string;
  restaurantId: string;
  restaurantName: string;
  inviteUrl: string;
  subject: string;
  body: string;
}

function generateInviteToken(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `inv_${Date.now()}_${rand}`.slice(0, 48);
}

export function AdminRestaurantOwnersManager({ lang }: { lang: LangCode }) {
  const { user, isSuperAdmin } = useAuth();
  const { allRestaurants } = useStoreConfig();

  const [owners, setOwners] = useState<RestaurantOwnerRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Create form state
  const [selectedRestId, setSelectedRestId] = useState<string>(allRestaurants[0]?.id || '');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerLabel, setOwnerLabel] = useState('');
  const [isActiveOnCreate, setIsActiveOnCreate] = useState(true);
  const [canViewOrdersOnCreate, setCanViewOrdersOnCreate] = useState(false);

  // Inline change-email & delete confirmation states
  const [editingEmailFor, setEditingEmailFor] = useState<string | null>(null);
  const [replacementEmail, setReplacementEmail] = useState('');
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(null);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [invitePreview, setInvitePreview] = useState<InvitationPreview | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedRestId && allRestaurants.length > 0) {
      setSelectedRestId(allRestaurants[0].id);
    }
  }, [allRestaurants, selectedRestId]);

  useEffect(() => {
    if (!user || !isSuperAdmin) {
      setOwners([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'admins'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: RestaurantOwnerRecord[] = [];
        snap.docs.forEach((d) => {
          const data = d.data();
          if (!isRestaurantOwnerRole(data.role)) return;
          const restId = typeof data.restaurantId === 'string' ? data.restaurantId.trim() : '';
          if (!restId) return;
          list.push({
            email: normalizeAdminEmail(String(data.email || d.id)),
            label: typeof data.label === 'string' ? data.label : '',
            restaurantId: restId,
            isActive: data.isActive !== false,
            canViewOrders: Boolean(data.canViewOrders),
            inviteStatus: data.inviteStatus === 'accepted' ? 'accepted' : 'pending',
            inviteToken: typeof data.inviteToken === 'string' ? data.inviteToken : undefined,
            inviteVersion: typeof data.inviteVersion === 'number' ? data.inviteVersion : 1,
            acceptedUid: typeof data.acceptedUid === 'string' ? data.acceptedUid : undefined,
            lastInvitedText: data.lastInvitedAt?.toDate
              ? data.lastInvitedAt.toDate().toLocaleString()
              : data.invitedAt?.toDate
              ? data.invitedAt.toDate().toLocaleString()
              : undefined,
            acceptedText: data.acceptedAt?.toDate
              ? data.acceptedAt.toDate().toLocaleString()
              : undefined,
            addedByEmail: typeof data.addedByEmail === 'string' ? data.addedByEmail : '',
          });
        });
        list.sort((a, b) => a.restaurantId.localeCompare(b.restaurantId) || a.email.localeCompare(b.email));
        setOwners(list);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to load restaurant owners:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [user, isSuperAdmin]);

  const restaurantMap = useMemo(() => {
    const map: Record<string, (typeof allRestaurants)[number]> = {};
    allRestaurants.forEach((r) => {
      map[r.id] = r;
    });
    return map;
  }, [allRestaurants]);

  const filteredOwners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return owners;
    return owners.filter((o) => {
      const rName = restaurantMap[o.restaurantId]?.name || o.restaurantId;
      return `${o.email} ${o.label} ${rName} ${o.restaurantId}`.toLowerCase().includes(q);
    });
  }, [owners, searchQuery, restaurantMap]);

  if (!isSuperAdmin || !user) return null;

  const buildInvitePreview = (
    email: string,
    restaurantId: string,
    token: string
  ): InvitationPreview => {
    const rest = restaurantMap[restaurantId];
    const restaurantName = rest ? rest.name : restaurantId;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://nagrimart.app';
    const inviteUrl = `${origin}/restaurant-admin/${restaurantId}?invite=${encodeURIComponent(token)}`;
    const subject = `Nagri Mart Restaurant Owner Invitation - ${restaurantName}`;
    const body = [
      `Hello,`,
      ``,
      `You have been invited as the Restaurant Owner Admin for "${restaurantName}" on Nagri Mart.`,
      ``,
      `Assigned Gmail Account: ${email}`,
      `Dashboard Link: ${inviteUrl}`,
      ``,
      `How to Sign In:`,
      `1. Open the dashboard link above.`,
      `2. Click "Continue with Google" and sign in strictly with ${email}.`,
      `3. Your "${restaurantName} Admin" dashboard will open automatically.`,
      ``,
      `- Nagri Mart Super Admin`,
    ].join('\n');

    return {
      email,
      restaurantId,
      restaurantName,
      inviteUrl,
      subject,
      body,
    };
  };

  const syncRestaurantOwnerField = async (
    restaurantId: string,
    nextOwnerEmail: string | null,
    nextOwnerUid?: string | null
  ) => {
    const restRef = doc(db, 'restaurants', restaurantId);
    const live = restaurantMap[restaurantId];
    try {
      const snap = await getDoc(restRef);
      if (snap.exists()) {
        await updateDoc(restRef, {
          ownerEmail: nextOwnerEmail || '',
          ownerUserId: nextOwnerUid || '',
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else if (live && nextOwnerEmail) {
        await setDoc(restRef, {
          restaurantId: live.id,
          name: live.name.slice(0, 100),
          nameHi: (live.nameHi || '').slice(0, 100),
          isOpen: live.isOpen,
          openTime: live.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
          closeTime: live.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
          openMinutes: live.openMinutes ?? DEFAULT_RESTAURANT_OPEN_MINUTES,
          closeMinutes: live.closeMinutes ?? DEFAULT_RESTAURANT_CLOSE_MINUTES,
          timezone: IST_TIMEZONE,
          scheduleEnabled: true,
          manualOverride: live.manualOverride || 'auto',
          enabled: live.enabled,
          deleted: false,
          isCustom: live.isCustom,
          sortOrder: live.sortOrder,
          ownerEmail: nextOwnerEmail,
          ownerUserId: nextOwnerUid || '',
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal metadata sync
    }
  };

  const handleCreateOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const normalized = normalizeAdminEmail(ownerEmail);

    if (!selectedRestId || !restaurantMap[selectedRestId]) {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'कृपया एक मान्य रेस्टोरेंट चुनें।' : 'Please select an existing restaurant.',
      });
      return;
    }

    if (!isValidAdminEmail(normalized)) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया रेस्टोरेंट मालिक का मान्य Gmail पता दर्ज करें।'
            : 'Please enter a valid Gmail address for the restaurant owner.',
      });
      return;
    }

    if (isSuperAdminEmail(normalized)) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'प्राइमरी सुपर एडमिन ईमेल को रेस्टोरेंट मालिक के रूप में असाइन नहीं किया जा सकता।'
            : 'Cannot assign the protected primary Super Admin email as a restaurant owner.',
      });
      return;
    }

    setBusyKey('create');
    const adminPath = `admins/${normalized}`;
    try {
      const existingSnap = await getDoc(doc(db, 'admins', normalized));
      if (existingSnap.exists()) {
        setFeedback({
          type: 'err',
          text:
            lang === 'hi'
              ? `${normalized} पहले से एडमिन/ओनर सूची में पंजीकृत है।`
              : `${normalized} is already registered in admins/owners.`,
        });
        setBusyKey(null);
        return;
      }

      const token = generateInviteToken();
      await setDoc(doc(db, 'admins', normalized), {
        email: normalized,
        label: ownerLabel.trim().slice(0, 80),
        role: 'restaurant_owner',
        restaurantId: selectedRestId,
        isActive: isActiveOnCreate,
        canViewOrders: canViewOrdersOnCreate,
        inviteStatus: 'pending',
        inviteToken: token,
        inviteVersion: 1,
        invitedAt: serverTimestamp(),
        lastInvitedAt: serverTimestamp(),
        addedByUid: user.uid,
        addedByEmail: normalizeAdminEmail(user.email),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await syncRestaurantOwnerField(selectedRestId, normalized, '');

      const preview = buildInvitePreview(normalized, selectedRestId, token);
      setInvitePreview(preview);
      setCopiedInvite(false);
      setOwnerEmail('');
      setOwnerLabel('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${preview.restaurantName} के लिए मालिक अकाउंट (${normalized}) बनाया गया और निमंत्रण तैयार है ✓`
            : `Restaurant Owner account created for ${preview.restaurantName} (${normalized}) and invitation is ready ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to create restaurant owner account.',
      });
      handleFirestoreError(err, OperationType.CREATE, adminPath);
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleActive = async (owner: RestaurantOwnerRecord) => {
    setBusyKey(`active_${owner.email}`);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'admins', owner.email), {
        isActive: !owner.isActive,
        updatedAt: serverTimestamp(),
      });
      setFeedback({
        type: 'ok',
        text: !owner.isActive
          ? lang === 'hi'
            ? `${owner.email} सक्रिय किया गया ✓`
            : `Activated access for ${owner.email} ✓`
          : lang === 'hi'
          ? `${owner.email} अस्थायी रूप से बंद किया गया ✓`
          : `Deactivated access for ${owner.email} ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update active status.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleTogglePermission = async (
    owner: RestaurantOwnerRecord,
    field: 'canViewOrders'
  ) => {
    setBusyKey(`${field}_${owner.email}`);
    setFeedback(null);
    const nextVal = !owner[field];
    try {
      await updateDoc(doc(db, 'admins', owner.email), {
        [field]: nextVal,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update permission.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleResendInvite = async (owner: RestaurantOwnerRecord) => {
    setBusyKey(`invite_${owner.email}`);
    setFeedback(null);
    try {
      const token = generateInviteToken();
      await updateDoc(doc(db, 'admins', owner.email), {
        inviteStatus: 'pending',
        inviteToken: token,
        inviteVersion: (owner.inviteVersion || 1) + 1,
        lastInvitedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setInvitePreview(buildInvitePreview(owner.email, owner.restaurantId, token));
      setCopiedInvite(false);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${owner.email} के लिए नया निमंत्रण लिंक रीसेट और तैयार किया गया ✓`
            : `Invitation reset and ready to send to ${owner.email} ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not reset invitation.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleChangeEmail = async (e: React.FormEvent, owner: RestaurantOwnerRecord) => {
    e.preventDefault();
    setFeedback(null);
    const nextEmail = normalizeAdminEmail(replacementEmail);
    if (!isValidAdminEmail(nextEmail) || isSuperAdminEmail(nextEmail)) {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'कृपया एक नया मान्य Gmail दर्ज करें।' : 'Please enter a valid new Gmail address.',
      });
      return;
    }
    if (nextEmail === owner.email) {
      setEditingEmailFor(null);
      return;
    }

    setBusyKey(`email_${owner.email}`);
    try {
      const oldSnap = await getDoc(doc(db, 'admins', owner.email));
      const newSnap = await getDoc(doc(db, 'admins', nextEmail));
      if (newSnap.exists()) {
        setFeedback({
          type: 'err',
          text:
            lang === 'hi'
              ? `${nextEmail} पहले से उपयोग में है।`
              : `${nextEmail} is already assigned in admins.`,
        });
        setBusyKey(null);
        return;
      }

      const oldData = oldSnap.exists() ? oldSnap.data() : {};
      const token = generateInviteToken();
      const batch = writeBatch(db);
      batch.set(doc(db, 'admins', nextEmail), {
        email: nextEmail,
        label: owner.label,
        role: 'restaurant_owner',
        restaurantId: owner.restaurantId,
        isActive: owner.isActive,
        canViewOrders: owner.canViewOrders,
        inviteStatus: 'pending',
        inviteToken: token,
        inviteVersion: (owner.inviteVersion || 1) + 1,
        invitedAt: oldData.invitedAt || serverTimestamp(),
        lastInvitedAt: serverTimestamp(),
        addedByUid: user.uid,
        addedByEmail: normalizeAdminEmail(user.email),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'admins', owner.email));
      await batch.commit();

      await syncRestaurantOwnerField(owner.restaurantId, nextEmail, '');

      setEditingEmailFor(null);
      setReplacementEmail('');
      setInvitePreview(buildInvitePreview(nextEmail, owner.restaurantId, token));
      setCopiedInvite(false);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `असाइन किया गया ईमेल ${owner.email} से बदलकर ${nextEmail} कर दिया गया ✓`
            : `Assigned email changed from ${owner.email} to ${nextEmail}. Previous email access revoked ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to change assigned email.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveOwner = async (owner: RestaurantOwnerRecord) => {
    setBusyKey(`del_${owner.email}`);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'admins', owner.email));
      await syncRestaurantOwnerField(owner.restaurantId, '', '');
      setConfirmRemoveEmail(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${owner.email} की रेस्टोरेंट ओनर पहुँच हटा दी गई ✓`
            : `Removed restaurant owner access for ${owner.email} ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not remove owner access.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyInvite = async () => {
    if (!invitePreview) return;
    try {
      await navigator.clipboard.writeText(invitePreview.body);
      setCopiedInvite(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedInvite(false);
      }, 2500);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
            {lang === 'hi'
              ? 'रेस्टोरेंट ओनर प्रबंधन (Restaurant Owner Management)'
              : 'Restaurant Owner Management'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
            {lang === 'hi'
              ? 'केवल सुपर एडमिन रेस्टोरेंट मालिक Gmail असाइन, आमंत्रित, सक्रिय/बंद और ऑर्डर अनुमति नियंत्रित कर सकते हैं।'
              : 'Create restaurant owner accounts, assign Gmail logins, send invitations, toggle order access, or revoke access instantly.'}
          </p>
        </div>
        <div className="px-3.5 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-xs font-extrabold text-[#092558] dark:text-white tabular-nums shrink-0">
          {owners.filter((o) => o.isActive).length} {lang === 'hi' ? 'सक्रिय ओनर' : 'Active Owners'} / {owners.length}
        </div>
      </div>

      {/* Create Restaurant Owner Account Form */}
      <form
        onSubmit={handleCreateOwner}
        className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-4 transition-colors"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#FF8500]" />
          <h4 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
            {lang === 'hi' ? 'नया रेस्टोरेंट ओनर अकाउंट बनाएँ' : 'Create Restaurant Owner Account'}
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'रेस्टोरेंट चुनें *' : 'Select Existing Restaurant *'}
            </label>
            <select
              required
              value={selectedRestId}
              onChange={(e) => setSelectedRestId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            >
              {allRestaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'hi' ? r.nameHi || r.name : r.name} ({r.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'मालिक का Gmail पता *' : "Restaurant Owner's Gmail *"}
            </label>
            <input
              type="email"
              required
              maxLength={160}
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="foodievilla@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'मालिक का नाम / नोट' : 'Owner Name / Note (Optional)'}
            </label>
            <input
              type="text"
              maxLength={80}
              value={ownerLabel}
              onChange={(e) => setOwnerLabel(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे: राहुल शर्मा' : 'e.g., Rahul Sharma'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isActiveOnCreate}
              onChange={(e) => setIsActiveOnCreate(e.target.checked)}
              className="w-4 h-4 accent-[#0A2558] dark:accent-[#D4A44A]"
            />
            <span>{lang === 'hi' ? 'तुरंत सक्रिय करें (Active)' : 'Active Immediately'}</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={canViewOrdersOnCreate}
              onChange={(e) => setCanViewOrdersOnCreate(e.target.checked)}
              className="w-4 h-4 accent-[#0A2558] dark:accent-[#D4A44A]"
            />
            <span>
              {lang === 'hi'
                ? 'रेस्टोरेंट ऑर्डर देखने की अनुमति दें'
                : 'Enable Restaurant Orders Tab'}
            </span>
          </label>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3.5 py-2.5 rounded-2xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-200'
            }`}
          >
            {feedback.text}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busyKey === 'create'}
            className="px-5 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>
              {busyKey === 'create'
                ? lang === 'hi'
                  ? 'बनाया जा रहा है...'
                  : 'Creating...'
                : lang === 'hi'
                ? 'ओनर अकाउंट बनाएँ व निमंत्रण भेजें'
                : 'Create Owner & Send Invitation'}
            </span>
          </button>
        </div>
      </form>

      {/* Email Invitation Action Card */}
      {invitePreview && (
        <div className="bg-[#FAF6EF] dark:bg-[#182235] border-2 border-[#092558] dark:border-[#D4A44A] rounded-[20px] p-4 sm:p-5 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#092558] dark:text-[#D4A44A] shrink-0" />
              <div>
                <h4 className="font-display font-extrabold text-sm text-[#092558] dark:text-white">
                  {lang === 'hi'
                    ? `${invitePreview.restaurantName} के लिए ईमेल निमंत्रण तैयार है`
                    : `Invitation Email Ready for ${invitePreview.restaurantName}`}
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  {lang === 'hi'
                    ? `असाइन किया गया Gmail: ${invitePreview.email}`
                    : `Assigned Gmail: ${invitePreview.email}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInvitePreview(null)}
              className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-[#131C2E] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <pre className="text-xs text-[#092558] dark:text-slate-200 bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] rounded-2xl p-3.5 whitespace-pre-wrap font-sans">
            {invitePreview.body}
          </pre>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`mailto:${encodeURIComponent(invitePreview.email)}?subject=${encodeURIComponent(
                invitePreview.subject
              )}&body=${encodeURIComponent(invitePreview.body)}`}
              className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>
                {lang === 'hi' ? 'ईमेल ऐप में निमंत्रण भेजें' : 'Send Invitation Email'}
              </span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="px-4 py-2 rounded-full bg-white dark:bg-[#131C2E] border border-[#092558] dark:border-[#D4A44A] text-[#092558] dark:text-white hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>
                {copiedInvite
                  ? lang === 'hi'
                    ? 'कॉपी हो गया ✓'
                    : 'Copied Invitation ✓'
                  : lang === 'hi'
                  ? 'निमंत्रण व लिंक कॉपी करें'
                  : 'Copy Invite & Link'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Existing Restaurant Owners List */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-3 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h4 className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white">
            {lang === 'hi'
              ? `असाइन किए गए रेस्टोरेंट ओनर्स (${owners.length})`
              : `Assigned Restaurant Owners (${owners.length})`}
          </h4>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'hi' ? 'रेस्टोरेंट या Gmail खोजें...' : 'Search restaurant or Gmail...'}
            className="w-full sm:w-64 px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
          />
        </div>

        {loading ? (
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] py-4 text-center">
            {lang === 'hi' ? 'ओनर सूची लोड हो रही है...' : 'Loading restaurant owners...'}
          </p>
        ) : filteredOwners.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-600 dark:text-[#94A3B8] bg-[#FAF6EF] dark:bg-[#182235] rounded-2xl border border-[#EAE4D8] dark:border-[#22304A]">
            {lang === 'hi'
              ? 'अभी कोई रेस्टोरेंट ओनर अकाउंट नहीं जोड़ा गया है।'
              : 'No restaurant owner accounts assigned yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOwners.map((owner) => {
              const rest = restaurantMap[owner.restaurantId];
              const restName = rest
                ? lang === 'hi'
                  ? rest.nameHi || rest.name
                  : rest.name
                : owner.restaurantId;
              const isEditingThisEmail = editingEmailFor === owner.email;
              const isConfirmingRemove = confirmRemoveEmail === owner.email;

              return (
                <div
                  key={owner.email}
                  className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-colors ${
                    owner.isActive
                      ? 'bg-[#FAF6EF] dark:bg-[#182235] border-[#EAE4D8] dark:border-[#22304A]'
                      : 'bg-slate-50 dark:bg-[#0C1322]/70 border-slate-300 dark:border-[#22304A] opacity-85'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/60 text-white text-xs font-extrabold">
                          <Store className="w-3 h-3" />
                          <span>{restName}</span>
                        </span>
                        <span className="font-display font-bold text-sm text-[#092558] dark:text-white break-all">
                          {owner.email}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            owner.isActive
                              ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700/50'
                              : 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-700/50'
                          }`}
                        >
                          {owner.isActive ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>
                            {owner.isActive
                              ? lang === 'hi'
                                ? 'सक्रिय'
                                : 'Active'
                              : lang === 'hi'
                              ? 'निष्क्रिय'
                              : 'Deactivated'}
                          </span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            owner.inviteStatus === 'accepted'
                              ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-700/50'
                              : 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-700/50'
                          }`}
                        >
                          {owner.inviteStatus === 'accepted'
                            ? lang === 'hi'
                              ? 'साइन-इन सत्यापित'
                              : 'Invite Accepted'
                            : lang === 'hi'
                            ? 'निमंत्रण लंबित'
                            : 'Invite Pending'}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] flex flex-wrap gap-x-3 gap-y-0.5">
                        {owner.label && (
                          <span>
                            {lang === 'hi' ? 'नाम:' : 'Owner:'} {owner.label}
                          </span>
                        )}
                        <span>ID: {owner.restaurantId}</span>
                        {owner.lastInvitedText && (
                          <span>
                            {lang === 'hi' ? 'अंतिम निमंत्रण:' : 'Invited:'} {owner.lastInvitedText}
                          </span>
                        )}
                        {owner.acceptedText && (
                          <span>
                            {lang === 'hi' ? 'स्वीकृत:' : 'Accepted:'} {owner.acceptedText}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Owner Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busyKey === `active_${owner.email}`}
                        onClick={() => void handleToggleActive(owner)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors ${
                          owner.isActive
                            ? 'bg-white dark:bg-[#131C2E] border border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/30'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>
                          {owner.isActive
                            ? lang === 'hi'
                              ? 'निष्क्रिय करें'
                              : 'Deactivate'
                            : lang === 'hi'
                            ? 'सक्रिय करें'
                            : 'Activate'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyKey === `invite_${owner.email}`}
                        onClick={() => void handleResendInvite(owner)}
                        className="px-3 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'निमंत्रण पुनः भेजें' : 'Resend / Reset Invite'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingEmailFor(isEditingThisEmail ? null : owner.email);
                          setReplacementEmail('');
                        }}
                        className="px-3 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'ईमेल बदलें' : 'Change Email'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmRemoveEmail(isConfirmingRemove ? null : owner.email)
                        }
                        className="px-3 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-red-200 dark:border-red-800/60 hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'हटाएँ' : 'Remove'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Granular Super Admin Permission Toggles */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-[#94A3B8] inline-flex items-center gap-1">
                      <KeyRound className="w-3 h-3" />
                      <span>{lang === 'hi' ? 'ओनर अनुमतियाँ:' : 'Owner Permissions:'}</span>
                    </span>

                    <button
                      type="button"
                      disabled={busyKey === `canViewOrders_${owner.email}`}
                      onClick={() => void handleTogglePermission(owner, 'canViewOrders')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors ${
                        owner.canViewOrders
                          ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700/50 text-blue-800 dark:text-blue-200'
                          : 'bg-white dark:bg-[#131C2E] border-slate-200 dark:border-[#22304A] text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <ClipboardList className="w-3 h-3" />
                      <span>
                        {lang === 'hi' ? 'रेस्टोरेंट ऑर्डर:' : 'Restaurant Orders:'}{' '}
                        {owner.canViewOrders ? 'ENABLED' : 'HIDDEN'}
                      </span>
                    </button>
                  </div>

                  {/* Change Assigned Email Form */}
                  {isEditingThisEmail && (
                    <form
                      onSubmit={(e) => void handleChangeEmail(e, owner)}
                      className="bg-white dark:bg-[#131C2E] border border-[#092558] dark:border-[#D4A44A] rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                    >
                      <input
                        type="email"
                        required
                        maxLength={160}
                        value={replacementEmail}
                        onChange={(e) => setReplacementEmail(e.target.value)}
                        placeholder={
                          lang === 'hi' ? 'नया Gmail पता दर्ज करें...' : 'Enter new Gmail address...'
                        }
                        className="flex-1 px-3.5 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={busyKey === `email_${owner.email}`}
                          className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {lang === 'hi' ? 'ईमेल अपडेट करें' : 'Save New Email'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingEmailFor(null)}
                          className="px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Confirm Remove Access */}
                  {isConfirmingRemove && (
                    <div className="bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-700/60 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-xs text-red-900 dark:text-red-200 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                        <span>
                          {lang === 'hi'
                            ? `${owner.email} की ${restName} एडमिन पहुँच तुरंत हटाएँ?`
                            : `Revoke ${owner.email} access to ${restName} immediately?`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveEmail(null)}
                          className="px-3 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-red-200 dark:border-red-800/60 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                        >
                          {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `del_${owner.email}`}
                          onClick={() => void handleRemoveOwner(owner)}
                          className="px-3.5 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {lang === 'hi' ? 'हाँ, हटाएँ' : 'Yes, Revoke Access'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
