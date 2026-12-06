import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { LogOut, X } from 'lucide-react';
import { db } from '../firebase';
import { formatLocation, LangCode, useAuth } from '../contexts/AuthContext';

export type OrderStatus =
  | 'sent_to_whatsapp'
  | 'confirmed'
  | 'preparing'
  | 'delivered'
  | 'cancelled';

export interface SavedOrder {
  id: string;
  customerName: string;
  phone?: string;
  address?: string;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  deliveryCharge: number;
  total: number;
  hasCustomItems: boolean;
  status: OrderStatus;
  createdAt?: Timestamp | null;
}

interface AccountModalProps {
  lang: LangCode;
  onClose: () => void;
  onLangSync: (lang: LangCode) => void;
}

export function AccountModal({ lang, onClose, onLangSync }: AccountModalProps) {
  const { user, profile, updateUserProfile, signOut } = useAuth();
  const [name, setName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [street, setStreet] = useState(profile?.street || '');
  const [locality, setLocality] = useState(profile?.locality || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [orders, setOrders] = useState<SavedOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    setName(profile?.displayName || '');
    setPhone(profile?.phone || '');
    setStreet(profile?.street || '');
    setLocality(profile?.locality || '');
  }, [profile]);

  useEffect(() => {
    let active = true;
    async function loadOrders() {
      if (!user) {
        setOrdersLoading(false);
        return;
      }
      setOrdersLoading(true);
      try {
        const q = query(
          collection(db, 'orders'),
          where('userId', '==', user.uid),
          limit(25)
        );
        const snap = await getDocs(q);
        if (!active) return;
        const list: SavedOrder[] = snap.docs.map((d) => {
          const data = d.data();
          const rawStatus = String(data.status || 'sent_to_whatsapp');
          const status: OrderStatus =
            rawStatus === 'confirmed' ||
            rawStatus === 'preparing' ||
            rawStatus === 'delivered' ||
            rawStatus === 'cancelled'
              ? rawStatus
              : 'sent_to_whatsapp';
          return {
            id: d.id,
            customerName: String(data.customerName || ''),
            phone: typeof data.phone === 'string' ? data.phone : '',
            address: typeof data.address === 'string' ? data.address : '',
            itemsSummary: String(data.itemsSummary || ''),
            itemCount: Number(data.itemCount || 0),
            subtotal: Number(data.subtotal || 0),
            deliveryCharge: Number(data.deliveryCharge || 0),
            total: Number(data.total || 0),
            hasCustomItems: Boolean(data.hasCustomItems),
            status,
            createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
          };
        });
        list.sort((a, b) => {
          const ta = a.createdAt?.toMillis() || 0;
          const tb = b.createdAt?.toMillis() || 0;
          return tb - ta;
        });
        setOrders(list);
      } catch (err) {
        console.error('Failed to load orders:', err);
        if (active) {
          setModalError(
            lang === 'hi'
              ? 'पिछले ऑर्डर लोड नहीं हो सके। कृपया कुछ देर बाद प्रयास करें।'
              : 'Could not load your past orders right now.'
          );
        }
      } finally {
        if (active) setOrdersLoading(false);
      }
    }
    void loadOrders();
    return () => {
      active = false;
    };
  }, [user, lang]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setModalError(null);
    try {
      await updateUserProfile({
        displayName: name,
        phone,
        street,
        locality,
        preferredLang: lang,
      });
      onLangSync(lang);
      setSavedMsg(lang === 'hi' ? 'प्रोफ़ाइल सेव हो गई ✓' : 'Profile saved ✓');
    } catch (err) {
      console.error('Failed to update profile:', err);
      setModalError(
        lang === 'hi'
          ? 'प्रोफ़ाइल सेव नहीं हो सकी। कृपया इंटरनेट जाँचें और फिर प्रयास करें।'
          : 'Could not save your profile right now. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!user) return;
    setCancellingId(orderId);
    setModalError(null);
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o))
      );
    } catch (err) {
      console.error(`Failed to cancel ${path}:`, err);
      setModalError(
        lang === 'hi'
          ? 'ऑर्डर रद्द नहीं हो सका। कृपया पुनः प्रयास करें।'
          : 'Could not cancel this order right now. Please try again.'
      );
    } finally {
      setCancellingId(null);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onClose();
  };

  if (!user) return null;

  const combinedPreview = formatLocation(street, locality, profile?.address);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#fffaf3] w-full sm:max-w-xl max-h-[88dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#eadfce] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#eadfce]">
          <div className="flex items-center gap-3 min-w-0">
            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border border-[#eadfce] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#0b2a6b] text-white font-display font-bold flex items-center justify-center shrink-0">
                {(profile?.displayName || 'N').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-[#0b2a6b] truncate">
                {profile?.displayName}
              </h2>
              <p className="text-xs text-[#7a6a5a] truncate">{profile?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-xl border border-[#eadfce] bg-white flex items-center justify-center text-[#7a6a5a] hover:text-[#2a1d12] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Saved Delivery Details */}
        {modalError && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {modalError}
          </div>
        )}
        <form onSubmit={handleSaveProfile} className="mt-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-[#0b2a6b]">
            {lang === 'hi' ? 'डिलीवरी लोकेशन और संपर्क' : 'Saved Location & Contact'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#7a6a5a] mb-1">
                {lang === 'hi' ? 'पूरा नाम' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#7a6a5a] mb-1">
                {lang === 'hi' ? 'मोबाइल नंबर' : 'Phone Number'}
              </label>
              <input
                type="tel"
                maxLength={20}
                placeholder="+91 ..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#7a6a5a] mb-1">
                {lang === 'hi' ? 'गली / मकान नंबर' : 'Street / House No.'}
              </label>
              <input
                type="text"
                maxLength={150}
                placeholder={lang === 'hi' ? 'वार्ड / गली / लैंडमार्क' : 'Street / House No.'}
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#7a6a5a] mb-1">
                {lang === 'hi' ? 'मोहल्ला / क्षेत्र' : 'Locality / Area'}
              </label>
              <input
                type="text"
                maxLength={150}
                placeholder={lang === 'hi' ? 'मेन मार्केट, नगरी' : 'Locality / Area'}
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-sm text-[#2a1d12] focus:border-[#0b2a6b] outline-none"
              />
            </div>
          </div>
          {combinedPreview && (
            <p className="text-xs text-[#7a6a5a]">
              {lang === 'hi' ? 'WhatsApp पर पता: ' : 'WhatsApp Location: '}
              <span className="font-medium text-[#2a1d12]">{combinedPreview}</span>
            </p>
          )}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs font-semibold text-[#3d7a3a]">{savedMsg}</span>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#0b2a6b] text-white text-xs font-semibold hover:bg-[#092154] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? lang === 'hi'
                  ? 'सेव हो रहा है...'
                  : 'Saving...'
                : lang === 'hi'
                ? 'जानकारी सेव करें'
                : 'Save Details'}
            </button>
          </div>
        </form>

        {/* Past Orders */}
        <div className="mt-6 pt-5 border-t border-[#eadfce]">
          <h3 className="font-display font-bold text-sm text-[#0b2a6b] mb-3">
            {lang === 'hi' ? 'आपके पिछले ऑर्डर' : 'Your Recent Orders'}
          </h3>
          {ordersLoading ? (
            <p className="text-sm text-[#7a6a5a] py-4">
              {lang === 'hi' ? 'ऑर्डर लोड हो रहे हैं...' : 'Loading your orders...'}
            </p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-[#7a6a5a] py-4 bg-white rounded-xl border border-[#eadfce] px-4">
              {lang === 'hi'
                ? 'अभी तक कोई ऑर्डर नहीं मिला। WhatsApp पर पहला ऑर्डर भेजें!'
                : 'No saved orders yet. Orders you send on WhatsApp will appear here.'}
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white border border-[#eadfce] rounded-xl p-3.5 text-sm"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs text-[#7a6a5a]">
                      {ord.createdAt
                        ? ord.createdAt.toDate().toLocaleString()
                        : lang === 'hi'
                        ? 'हालिया ऑर्डर'
                        : 'Recent order'}
                      {' · '}
                      {ord.itemCount} {lang === 'hi' ? 'आइटम' : ord.itemCount === 1 ? 'item' : 'items'}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        ord.status === 'cancelled'
                          ? 'text-red-700'
                          : ord.status === 'delivered'
                          ? 'text-emerald-700'
                          : ord.status === 'preparing' || ord.status === 'confirmed'
                          ? 'text-[#092C68]'
                          : 'text-[#3d7a3a]'
                      }`}
                    >
                      {ord.status === 'cancelled'
                        ? lang === 'hi'
                          ? 'रद्द किया गया'
                          : 'Cancelled'
                        : ord.status === 'delivered'
                        ? lang === 'hi'
                          ? 'डिलीवर हो गया'
                          : 'Delivered'
                        : ord.status === 'preparing'
                        ? lang === 'hi'
                          ? 'तैयार हो रहा है'
                          : 'Preparing'
                        : ord.status === 'confirmed'
                        ? lang === 'hi'
                          ? 'कन्फ़र्म हो गया'
                          : 'Confirmed'
                        : lang === 'hi'
                        ? 'WhatsApp पर भेजा गया'
                        : 'Sent to WhatsApp'}
                    </span>
                  </div>
                  {(ord.phone || ord.address) && (
                    <p className="text-xs text-[#7a6a5a] mb-1.5">
                      {[ord.phone, ord.address].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <p className="text-xs text-[#2a1d12] whitespace-pre-line leading-relaxed mb-2">
                    {ord.itemsSummary}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-[#eadfce]">
                    <span className="font-display font-bold text-[#0b2a6b] tabular-nums">
                      {lang === 'hi' ? 'कुल' : 'Total'}: ₹{ord.total}
                    </span>
                    {ord.status === 'sent_to_whatsapp' && (
                      <button
                        type="button"
                        disabled={cancellingId === ord.id}
                        onClick={() => handleCancelOrder(ord.id)}
                        className="text-xs font-semibold text-red-700 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {cancellingId === ord.id
                          ? lang === 'hi'
                            ? 'रद्द हो रहा है...'
                            : 'Cancelling...'
                          : lang === 'hi'
                          ? 'ऑर्डर रद्द करें'
                          : 'Cancel order'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-[#eadfce] flex justify-end">
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#eadfce] bg-white text-sm font-semibold text-[#2a1d12] hover:border-red-300 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
