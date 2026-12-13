import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, LogOut, Trash2, X } from 'lucide-react';
import { formatLocation, LangCode, useAuth } from '../contexts/AuthContext';
import {
  cancelCustomerOrder,
  deleteAllRecentOrderHistory,
  OrderStatus,
  SavedOrder,
  syncAndPruneRecentOrders,
} from '../services/recentOrders';
import { ThemeSwitcher } from './ThemeSwitcher';
import { useStoreConfig } from '../contexts/StoreConfigContext';

export type { OrderStatus, SavedOrder };

interface AccountModalProps {
  lang: LangCode;
  onClose: () => void;
  onLangSync: (lang: LangCode) => void;
}

export function AccountModal({ lang, onClose, onLangSync }: AccountModalProps) {
  const { user, profile, updateUserProfile, signOut } = useAuth();
  const { activeDeliveryAreas, findActiveDeliveryAreaByName } = useStoreConfig();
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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingHistory, setDeletingHistory] = useState(false);
  const [historySuccessMsg, setHistorySuccessMsg] = useState('');
  const langRef = useRef(lang);
  langRef.current = lang;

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
      setModalError(null);
      try {
        const list = await syncAndPruneRecentOrders(user.uid);
        if (!active) return;
        setOrders(list);
      } catch (err) {
        console.error('Failed to load recent orders:', err);
        if (active) {
          setModalError(
            langRef.current === 'hi'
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
  }, [user]);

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
    try {
      await cancelCustomerOrder(user.uid, orderId);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o))
      );
    } catch (err) {
      console.error(`Failed to cancel orders/${orderId}:`, err);
      setModalError(
        lang === 'hi'
          ? 'ऑर्डर रद्द नहीं हो सका। कृपया पुनः प्रयास करें।'
          : 'Could not cancel this order right now. Please try again.'
      );
    } finally {
      setCancellingId(null);
    }
  };

  const handleConfirmDeleteAllHistory = async () => {
    if (!user || deletingHistory) return;
    setDeletingHistory(true);
    setModalError(null);
    setHistorySuccessMsg('');
    try {
      await deleteAllRecentOrderHistory(user.uid);
      setOrders([]);
      setShowDeleteConfirm(false);
      setHistorySuccessMsg(
        lang === 'hi'
          ? 'ऑर्डर इतिहास सफलतापूर्वक हटा दिया गया है।'
          : 'Order history deleted successfully.'
      );
    } catch (err) {
      console.error('Failed to delete recent order history:', err);
      setShowDeleteConfirm(false);
      setModalError(
        lang === 'hi'
          ? 'ऑर्डर इतिहास हटाया नहीं जा सका। कृपया पुनः प्रयास करें।'
          : 'Could not delete your recent order history right now. Please try again.'
      );
    } finally {
      setDeletingHistory(false);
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
        if (e.target === e.currentTarget && !showDeleteConfirm) onClose();
      }}
    >
      <div className="bg-[#FAF6EF] dark:bg-[#0C1322] w-full sm:max-w-xl max-h-[88dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#EAE4D8] dark:border-[#22304A]">
          <div className="flex items-center gap-3 min-w-0">
            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border-2 border-[#D4A44A]/70 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#092558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] text-white font-display font-bold flex items-center justify-center shrink-0">
                {(profile?.displayName || 'N').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-[#092558] dark:text-white truncate">
                {profile?.displayName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] truncate">{profile?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] flex items-center justify-center text-slate-500 dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Theme & Appearance Selector */}
        <div className="mt-4 p-4 rounded-[20px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A]">
          <ThemeSwitcher lang={lang} variant="settings" />
        </div>

        {/* Saved Delivery Details */}
        {modalError && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-[14px] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200"
          >
            {modalError}
          </div>
        )}
        <form onSubmit={handleSaveProfile} className="mt-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-[#092558] dark:text-white">
            {lang === 'hi' ? 'डिलीवरी लोकेशन और संपर्क' : 'Saved Location & Contact'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                {lang === 'hi' ? 'पूरा नाम' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-base sm:text-sm text-[#092558] dark:text-white focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                {lang === 'hi' ? 'मोबाइल नंबर' : 'Phone Number'}
              </label>
              <input
                type="tel"
                maxLength={20}
                placeholder="+91 ..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-base sm:text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                {lang === 'hi' ? 'गली / मकान नंबर' : 'Street / House No.'}
              </label>
              <input
                type="text"
                maxLength={150}
                placeholder={lang === 'hi' ? 'वार्ड / गली / लैंडमार्क' : 'Street / House No.'}
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-base sm:text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                {lang === 'hi' ? 'डिलीवरी गाँव / क्षेत्र' : 'Delivery Village / Area'}
              </label>
              <select
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-base sm:text-sm text-[#092558] dark:text-white focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
              >
                <option value="">
                  {lang === 'hi' ? '-- गाँव / क्षेत्र चुनें --' : '-- Select Village / Area --'}
                </option>
                {activeDeliveryAreas.map((area) => (
                  <option key={area.areaId} value={area.name}>
                    {area.name} ({area.distanceKm} km · ₹{area.deliveryCharge})
                  </option>
                ))}
                {locality.trim() && !findActiveDeliveryAreaByName(locality) && (
                  <option value={locality}>
                    {locality} ({lang === 'hi' ? 'अभी उपलब्ध नहीं' : 'Currently unavailable'})
                  </option>
                )}
              </select>
            </div>
          </div>
          {combinedPreview && (
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'WhatsApp पर पता: ' : 'WhatsApp Location: '}
              <span className="font-medium text-[#092558] dark:text-slate-200">{combinedPreview}</span>
            </p>
          )}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{savedMsg}</span>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white border border-transparent dark:border-[#D4A44A] text-xs font-semibold hover:bg-[#092154] dark:hover:bg-[#23407A] transition-colors disabled:opacity-60 cursor-pointer"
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

        {/* Recent Orders */}
        <div className="mt-6 pt-5 border-t border-[#EAE4D8] dark:border-[#22304A]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display font-bold text-sm text-[#092558] dark:text-white">
                {lang === 'hi' ? 'आपके पिछले ऑर्डर' : 'Your Recent Orders'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {lang === 'hi'
                  ? 'पिछले 30 दिनों का इतिहास स्वचालित रूप से सुरक्षित रहता है'
                  : 'Automatically keeps orders from the last 30 days'}
              </p>
            </div>
            {!ordersLoading && orders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHistorySuccessMsg('');
                  setShowDeleteConfirm(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-red-950/40 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/70 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'सारा इतिहास हटाएं' : 'Delete All History'}</span>
              </button>
            )}
          </div>

          {historySuccessMsg && (
            <div
              role="status"
              className="mb-3 flex items-center gap-2 rounded-[14px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{historySuccessMsg}</span>
            </div>
          )}

          {ordersLoading ? (
            <p className="text-sm text-slate-500 dark:text-[#94A3B8] py-4">
              {lang === 'hi' ? 'ऑर्डर लोड हो रहे हैं...' : 'Loading your orders...'}
            </p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#94A3B8] py-4 bg-white dark:bg-[#131C2E] rounded-[16px] border border-[#EAE4D8] dark:border-[#22304A] px-4">
              {lang === 'hi'
                ? 'कोई हालिया ऑर्डर इतिहास नहीं मिला।'
                : 'No recent order history found.'}
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[18px] p-3.5 text-sm"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
                      {ord.createdAt
                        ? ord.createdAt.toDate().toLocaleString()
                        : lang === 'hi'
                        ? 'हालिया ऑर्डर'
                        : 'Recent order'}
                      {' · '}
                      {ord.itemCount}{' '}
                      {lang === 'hi' ? 'आइटम' : ord.itemCount === 1 ? 'item' : 'items'}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        ord.status === 'cancelled'
                          ? 'text-red-700 dark:text-red-400'
                          : ord.status === 'delivered'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ord.status === 'preparing' || ord.status === 'confirmed'
                          ? 'text-[#092558] dark:text-[#60A5FA]'
                          : 'text-emerald-700 dark:text-emerald-400'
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
                  {(ord.deliveryAreaName || ord.phone || ord.address) && (
                    <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-1.5">
                      {[
                        ord.deliveryAreaName
                          ? `${ord.deliveryAreaName}${
                              ord.deliveryDistanceKm !== undefined
                                ? ` (${ord.deliveryDistanceKm} km)`
                                : ''
                            }`
                          : '',
                        ord.phone,
                        ord.address,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                  <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed mb-2">
                    {ord.itemsSummary}
                  </p>
                  {ord.offerDiscount !== undefined && ord.offerDiscount > 0 && (
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5 tabular-nums">
                      {ord.couponCode
                        ? lang === 'hi'
                          ? `कूपन छूट (${ord.couponCode}): -₹${ord.offerDiscount}`
                          : `Coupon (${ord.couponCode}): -₹${ord.offerDiscount}`
                        : lang === 'hi'
                        ? `ऑफ़र छूट: -₹${ord.offerDiscount}`
                        : `Offer Discount: -₹${ord.offerDiscount}`}
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                    <span className="font-display font-bold text-[#092558] dark:text-white tabular-nums">
                      {lang === 'hi' ? 'कुल' : 'Total'}: ₹{ord.total}
                    </span>
                    {ord.status === 'sent_to_whatsapp' && (
                      <button
                        type="button"
                        disabled={cancellingId === ord.id}
                        onClick={() => handleCancelOrder(ord.id)}
                        className="text-xs font-semibold text-red-700 dark:text-red-400 hover:underline cursor-pointer disabled:opacity-50"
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

        <div className="mt-6 pt-4 border-t border-[#EAE4D8] dark:border-[#22304A] flex justify-end">
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-sm font-semibold text-[#092558] dark:text-slate-100 hover:border-red-300 dark:hover:border-red-700 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
          </button>
        </div>
      </div>

      {/* Delete All History Confirmation Popup */}
      {showDeleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-history-dialog-title"
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingHistory) {
              setShowDeleteConfirm(false);
            }
          }}
        >
          <div className="bg-[#FAF6EF] dark:bg-[#131C2E] w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[12px] bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 flex items-center justify-center text-red-700 dark:text-red-300 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4
                  id="delete-history-dialog-title"
                  className="font-display font-bold text-base text-[#092558] dark:text-white"
                >
                  {lang === 'hi' ? 'सारा इतिहास हटाएं' : 'Delete All History'}
                </h4>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  {lang === 'hi'
                    ? 'क्या आप वाकई अपना सारा हालिया ऑर्डर इतिहास हटाना चाहते हैं? यह क्रिया पूर्ववत नहीं की जा सकती।'
                    : 'Are you sure you want to delete all your recent order history? This action cannot be undone.'}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <button
                type="button"
                disabled={deletingHistory}
                onClick={() => setShowDeleteConfirm(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-sm font-semibold text-[#092558] dark:text-slate-200 hover:bg-[#F7EFE3] dark:hover:bg-[#1E2B45] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingHistory}
                onClick={handleConfirmDeleteAllHistory}
                className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-red-700 text-white text-sm font-semibold hover:bg-red-800 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {deletingHistory
                  ? lang === 'hi'
                    ? 'हटाया जा रहा है...'
                    : 'Deleting...'
                  : lang === 'hi'
                  ? 'हाँ, सब हटाएं'
                  : 'Yes, Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
