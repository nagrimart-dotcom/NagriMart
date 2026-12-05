import React, { useEffect, useMemo, useState } from 'react';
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
} from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Package,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import {
  isSuperAdminEmail,
  isValidAdminEmail,
  normalizeAdminEmail,
  SUPER_ADMIN_EMAIL,
} from '../config/admins';
import { LangCode, useAuth } from '../contexts/AuthContext';
import {
  GroceryCatalogItem,
  useStoreConfig,
} from '../contexts/StoreConfigContext';
import { CAT_HI, GROCERY_PHOTOS, RESTAURANTS } from '../data/nagriData';
import { db, handleFirestoreError, OperationType } from '../firebase';

interface AdminEntry {
  email: string;
  label?: string;
  addedByEmail?: string;
}

interface AdminDashboardModalProps {
  lang: LangCode;
  onClose: () => void;
}

type AdminTab = 'products' | 'review' | 'store' | 'admins';

export function AdminDashboardModal({ lang, onClose }: AdminDashboardModalProps) {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const {
    groceryCatalog,
    groceryOverrides,
    storeSettings,
    updateGroceryProduct,
    resetGroceryProduct,
    updateStoreSettings,
  } = useStoreConfig();

  const [activeTab, setActiveTab] = useState<AdminTab>('products');

  // Product editor state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'all' | 'out' | 'edited'>('all');
  const [editingPrices, setEditingPrices] = useState<Record<string, string>>({});
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [productFeedback, setProductFeedback] = useState<string | null>(null);

  // Store settings editor state
  const [closedMsgEn, setClosedMsgEn] = useState(storeSettings.closedMessageEn);
  const [closedMsgHi, setClosedMsgHi] = useState(storeSettings.closedMessageHi);
  const [savingStore, setSavingStore] = useState(false);
  const [storeFeedback, setStoreFeedback] = useState<string | null>(null);

  // Admin management state
  const [adminList, setAdminList] = useState<AdminEntry[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [adminActionBusy, setAdminActionBusy] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setClosedMsgEn(storeSettings.closedMessageEn);
    setClosedMsgHi(storeSettings.closedMessageHi);
  }, [storeSettings.closedMessageEn, storeSettings.closedMessageHi]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    setAdminsLoading(true);
    const q = query(collection(db, 'admins'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AdminEntry[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              email: normalizeAdminEmail(String(data.email || d.id)),
              label: typeof data.label === 'string' ? data.label : '',
              addedByEmail:
                typeof data.addedByEmail === 'string' ? data.addedByEmail : '',
            };
          })
          .filter((entry) => entry.email && !isSuperAdminEmail(entry.email));
        list.sort((a, b) => a.email.localeCompare(b.email));
        setAdminList(list);
        setAdminsLoading(false);
      },
      (err) => {
        console.error('Failed to load admins list:', err);
        setAdminsLoading(false);
      }
    );
    return () => unsub();
  }, [user, isAdmin]);

  const categories = useMemo(() => {
    return ['ALL', ...new Set(groceryCatalog.map((item) => item.c))];
  }, [groceryCatalog]);

  const stats = useMemo(() => {
    const total = groceryCatalog.length;
    const outOfStock = groceryCatalog.filter((x) => !x.available).length;
    const edited = Object.keys(groceryOverrides).length;
    return {
      total,
      inStock: total - outOfStock,
      outOfStock,
      edited,
    };
  }, [groceryCatalog, groceryOverrides]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groceryCatalog.filter((item) => {
      if (categoryFilter !== 'ALL' && item.c !== categoryFilter) return false;
      if (stockFilter === 'out' && item.available) return false;
      if (stockFilter === 'edited' && !item.hasOverride) return false;
      if (!q) return true;
      return `${item.n} ${item.nh || ''} ${item.c}`.toLowerCase().includes(q);
    });
  }, [groceryCatalog, searchQuery, categoryFilter, stockFilter]);

  const menuReviewItems = useMemo(() => {
    const out: Array<{
      shopName: string;
      id: number;
      name: string;
      category: string;
      price: number | null;
      needsPriceReview: boolean;
      priceNote: string;
    }> = [];
    for (const shop of RESTAURANTS) {
      for (const item of shop.menu) {
        if (item.needsPriceReview || item.f === null || item.f === undefined || item.priceNote) {
          out.push({
            shopName: shop.name,
            id: item.id,
            name: item.n,
            category: item.c,
            price: item.f ?? null,
            needsPriceReview: Boolean(item.needsPriceReview || item.f === null || item.f === undefined),
            priceNote: item.priceNote || '',
          });
        }
      }
    }
    out.sort((a, b) => Number(b.needsPriceReview) - Number(a.needsPriceReview));
    return out;
  }, []);

  if (!user || !isAdmin) {
    return null;
  }

  const handleToggleStock = async (item: GroceryCatalogItem) => {
    const idKey = String(item.id);
    setBusyProductId(idKey);
    setProductFeedback(null);
    try {
      const nextPriceRaw = editingPrices[idKey];
      const parsedPrice =
        nextPriceRaw !== undefined && nextPriceRaw.trim() !== ''
          ? Number(nextPriceRaw)
          : Number(item.f ?? 0);
      const safePrice =
        Number.isFinite(parsedPrice) && parsedPrice >= 0
          ? parsedPrice
          : Number(item.f ?? 0);
      await updateGroceryProduct(idKey, {
        available: !item.available,
        price: safePrice,
        stockNote: editingNotes[idKey] ?? item.stockNote ?? '',
      });
    } catch (err) {
      console.error('Failed to toggle product availability:', err);
      setProductFeedback(
        lang === 'hi'
          ? 'स्टॉक स्टेटस अपडेट नहीं हो सका। कृपया पुनः प्रयास करें।'
          : 'Could not update product availability. Please try again.'
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleSaveProductDetails = async (item: GroceryCatalogItem) => {
    const idKey = String(item.id);
    const rawPrice = editingPrices[idKey] ?? String(item.f ?? 0);
    const parsedPrice = Number(rawPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      setProductFeedback(
        lang === 'hi'
          ? 'कृपया 0 से 100000 के बीच मान्य कीमत दर्ज करें।'
          : 'Please enter a valid price between ₹0 and ₹100,000.'
      );
      return;
    }

    setBusyProductId(idKey);
    setProductFeedback(null);
    try {
      await updateGroceryProduct(idKey, {
        available: item.available,
        price: parsedPrice,
        stockNote: editingNotes[idKey] ?? item.stockNote ?? '',
      });
      setProductFeedback(
        lang === 'hi'
          ? `"${item.nh || item.n}" सेव हो गया ✓`
          : `Saved "${item.n}" ✓`
      );
    } catch (err) {
      console.error('Failed to save grocery product:', err);
      setProductFeedback(
        lang === 'hi'
          ? 'प्रोडक्ट सेव नहीं हो सका।'
          : 'Could not save product changes.'
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleResetProduct = async (item: GroceryCatalogItem) => {
    const idKey = String(item.id);
    setBusyProductId(idKey);
    setProductFeedback(null);
    try {
      await resetGroceryProduct(idKey);
      setEditingPrices((prev) => {
        const next = { ...prev };
        delete next[idKey];
        return next;
      });
      setEditingNotes((prev) => {
        const next = { ...prev };
        delete next[idKey];
        return next;
      });
      setProductFeedback(
        lang === 'hi'
          ? `"${item.nh || item.n}" डिफ़ॉल्ट पर रीसेट हो गया ✓`
          : `Reset "${item.n}" to default ✓`
      );
    } catch (err) {
      console.error('Failed to reset product override:', err);
      setProductFeedback(
        lang === 'hi'
          ? 'प्रोडक्ट रीसेट नहीं हो सका।'
          : 'Could not reset product.'
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleToggleStoreOrdering = async (nextEnabled: boolean) => {
    setSavingStore(true);
    setStoreFeedback(null);
    try {
      await updateStoreSettings({
        orderingEnabled: nextEnabled,
        closedMessageEn: closedMsgEn,
        closedMessageHi: closedMsgHi,
      });
      setStoreFeedback(
        nextEnabled
          ? lang === 'hi'
            ? 'स्टोर ऑर्डरिंग चालू हो गई है ✓'
            : 'Store ordering is now OPEN ✓'
          : lang === 'hi'
          ? 'स्टोर ऑर्डरिंग अस्थायी रूप से बंद कर दी गई है ✓'
          : 'Store ordering is now PAUSED ✓'
      );
    } catch (err) {
      console.error('Failed to toggle store ordering:', err);
      setStoreFeedback(
        lang === 'hi'
          ? 'स्टोर सेटिंग सेव नहीं हो सकी।'
          : 'Could not update store ordering status.'
      );
    } finally {
      setSavingStore(false);
    }
  };

  const handleSaveStoreMessages = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    setStoreFeedback(null);
    try {
      await updateStoreSettings({
        orderingEnabled: storeSettings.orderingEnabled,
        closedMessageEn: closedMsgEn,
        closedMessageHi: closedMsgHi,
      });
      setStoreFeedback(
        lang === 'hi'
          ? 'स्टोर संदेश सेव हो गए ✓'
          : 'Store pause notices saved ✓'
      );
    } catch (err) {
      console.error('Failed to save store messages:', err);
      setStoreFeedback(
        lang === 'hi'
          ? 'संदेश सेव नहीं हो सके।'
          : 'Could not save store notices.'
      );
    } finally {
      setSavingStore(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeAdminEmail(newAdminEmail);
    setAdminFeedback(null);

    if (!isValidAdminEmail(normalized)) {
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया एक मान्य Gmail/ईमेल पता दर्ज करें।'
            : 'Please enter a valid email address (for example, friend@gmail.com).',
      });
      return;
    }

    if (isSuperAdminEmail(normalized)) {
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? `${SUPER_ADMIN_EMAIL} पहले से प्रोटेक्टेड सुपर-एडमिन है।`
            : `${SUPER_ADMIN_EMAIL} is already the protected super-admin.`,
      });
      return;
    }

    setAdminActionBusy(true);
    const adminPath = `admins/${normalized}`;
    try {
      const existingSnap = await getDoc(doc(db, 'admins', normalized));
      if (existingSnap.exists()) {
        setAdminFeedback({
          type: 'err',
          text:
            lang === 'hi'
              ? `${normalized} पहले से एडमिन लिस्ट में शामिल है।`
              : `${normalized} is already in the admin list.`,
        });
        setAdminActionBusy(false);
        return;
      }

      await setDoc(doc(db, 'admins', normalized), {
        email: normalized,
        label: newAdminLabel.trim().slice(0, 80),
        addedByUid: user.uid,
        addedByEmail: normalizeAdminEmail(user.email),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewAdminEmail('');
      setNewAdminLabel('');
      setAdminFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${normalized} को एडमिन बना दिया गया ✓`
            : `Added ${normalized} as an admin ✓`,
      });
    } catch (err) {
      console.error('Failed to add admin:', err);
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'एडमिन जोड़ने में त्रुटि हुई।'
            : 'Could not add this admin right now.',
      });
      handleFirestoreError(err, OperationType.CREATE, adminPath);
    } finally {
      setAdminActionBusy(false);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    const normalized = normalizeAdminEmail(email);
    if (isSuperAdminEmail(normalized)) return;

    setAdminActionBusy(true);
    setAdminFeedback(null);
    const adminPath = `admins/${normalized}`;
    try {
      await deleteDoc(doc(db, 'admins', normalized));
      setAdminFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${normalized} को एडमिन लिस्ट से हटा दिया गया ✓`
            : `Removed ${normalized} from admins ✓`,
      });
    } catch (err) {
      console.error('Failed to remove admin:', err);
      setAdminFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'एडमिन हटाने में त्रुटि हुई।'
            : 'Could not remove admin.',
      });
      handleFirestoreError(err, OperationType.DELETE, adminPath);
    } finally {
      setAdminActionBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFF7E9] w-full sm:max-w-5xl xl:max-w-6xl h-[92dvh] sm:h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-3xl border border-[#EADFCB] shadow-2xl overflow-hidden nm-fade-up">
        {/* Top Admin Header */}
        <div className="bg-[#092C68] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FF8500] text-white flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-base sm:text-lg truncate">
                  {lang === 'hi' ? 'नागरी मार्ट एडमिन पैनल' : 'NagriMart Store Manager'}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-bold">
                  {isSuperAdmin
                    ? lang === 'hi'
                      ? 'सुपर एडमिन'
                      : 'Super Admin'
                    : lang === 'hi'
                    ? 'एडमिन'
                    : 'Admin'}
                </span>
              </div>
              <p className="text-xs text-white/75 truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin panel"
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white border-b border-[#EADFCB] px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'products'
                ? 'bg-[#092C68] text-white'
                : 'bg-[#FFF7E9] text-[#092C68] hover:bg-[#FFEAD0]'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>
              {lang === 'hi' ? 'किराना स्टॉक व दाम' : 'Grocery Products'} ({stats.total})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('review')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'review'
                ? 'bg-[#092C68] text-white'
                : 'bg-[#FFF7E9] text-[#092C68] hover:bg-[#FFEAD0]'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-[#FF8500]" />
            <span>
              {lang === 'hi' ? 'मेनू समीक्षा' : 'Menu Review'} ({menuReviewItems.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('store')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'store'
                ? 'bg-[#092C68] text-white'
                : 'bg-[#FFF7E9] text-[#092C68] hover:bg-[#FFEAD0]'
            }`}
          >
            {storeSettings.orderingEnabled ? (
              <PlayCircle className="w-4 h-4 text-emerald-500" />
            ) : (
              <PauseCircle className="w-4 h-4 text-[#FF8500]" />
            )}
            <span>{lang === 'hi' ? 'स्टोर ऑर्डरिंग' : 'Store Status'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('admins')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'admins'
                ? 'bg-[#092C68] text-white'
                : 'bg-[#FFF7E9] text-[#092C68] hover:bg-[#FFEAD0]'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'एडमिन प्रबंधन' : 'Manage Admins'}</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {/* TAB 1: GROCERY PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-4">
              {/* Live Stock Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="bg-white border border-[#EADFCB] rounded-2xl p-3">
                  <div className="text-[11px] font-semibold text-[#666666]">
                    {lang === 'hi' ? 'कुल प्रोडक्ट' : 'Total Products'}
                  </div>
                  <div className="font-display font-extrabold text-xl text-[#092C68] tabular-nums mt-0.5">
                    {stats.total}
                  </div>
                </div>
                <div className="bg-white border border-emerald-200 rounded-2xl p-3">
                  <div className="text-[11px] font-semibold text-emerald-700">
                    {lang === 'hi' ? 'उपलब्ध' : 'In Stock'}
                  </div>
                  <div className="font-display font-extrabold text-xl text-emerald-700 tabular-nums mt-0.5">
                    {stats.inStock}
                  </div>
                </div>
                <div className="bg-white border border-red-200 rounded-2xl p-3">
                  <div className="text-[11px] font-semibold text-red-700">
                    {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
                  </div>
                  <div className="font-display font-extrabold text-xl text-red-700 tabular-nums mt-0.5">
                    {stats.outOfStock}
                  </div>
                </div>
                <div className="bg-white border border-[#BFE0FF] rounded-2xl p-3">
                  <div className="text-[11px] font-semibold text-[#1685E8]">
                    {lang === 'hi' ? 'संपादित' : 'Live Overrides'}
                  </div>
                  <div className="font-display font-extrabold text-xl text-[#1685E8] tabular-nums mt-0.5">
                    {stats.edited}
                  </div>
                </div>
              </div>

              {/* Search & Filters */}
              <div className="bg-white border border-[#EADFCB] rounded-2xl p-3 sm:p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="relative sm:col-span-6">
                    <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        lang === 'hi'
                          ? 'प्रोडक्ट का नाम खोजें...'
                          : 'Search grocery product...'
                      }
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      aria-label="Filter by category"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat === 'ALL'
                            ? lang === 'hi'
                              ? 'सभी कैटेगरी'
                              : 'All Categories'
                            : lang === 'hi'
                            ? CAT_HI[cat] || cat
                            : cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={stockFilter}
                      onChange={(e) =>
                        setStockFilter(e.target.value as 'all' | 'out' | 'edited')
                      }
                      aria-label="Filter by stock status"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                    >
                      <option value="all">
                        {lang === 'hi' ? 'सभी आइटम' : 'All Items'}
                      </option>
                      <option value="out">
                        {lang === 'hi' ? 'केवल आउट ऑफ स्टॉक' : 'Out of Stock Only'}
                      </option>
                      <option value="edited">
                        {lang === 'hi' ? 'केवल बदले हुए' : 'Modified Only'}
                      </option>
                    </select>
                  </div>
                </div>

                {productFeedback && (
                  <p className="text-xs font-semibold text-[#092C68] bg-[#FFF7E9] px-3 py-2 rounded-xl border border-[#EADFCB]">
                    {productFeedback}
                  </p>
                )}
              </div>

              {/* Product List */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {filteredProducts.length === 0 ? (
                  <div className="lg:col-span-2 bg-white border border-[#EADFCB] rounded-2xl p-8 text-center text-base text-[#666666]">
                    {lang === 'hi'
                      ? 'इस फ़िल्टर में कोई प्रोडक्ट नहीं मिला।'
                      : 'No products match this filter.'}
                  </div>
                ) : (
                  filteredProducts.map((item) => {
                    const idKey = String(item.id);
                    const photo = GROCERY_PHOTOS[idKey];
                    const priceInput = editingPrices[idKey] ?? String(item.f ?? 0);
                    const noteInput = editingNotes[idKey] ?? item.stockNote ?? '';
                    const isBusy = busyProductId === idKey;

                    return (
                      <div
                        key={item.id}
                        className={`bg-white border rounded-2xl p-3 sm:p-4 transition-colors ${
                          item.available
                            ? 'border-[#EADFCB]'
                            : 'border-red-300 bg-red-50/40'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {photo ? (
                              <img
                                src={photo}
                                alt={item.n}
                                referrerPolicy="no-referrer"
                                className={`w-12 h-12 rounded-xl object-cover border border-[#EADFCB] shrink-0 ${
                                  item.available ? '' : 'grayscale opacity-60'
                                }`}
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-[#FFF7E9] flex items-center justify-center shrink-0">
                                🛒
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="font-display font-bold text-base text-[#092C68] truncate">
                                {lang === 'hi' ? item.nh || item.n : item.n}
                              </div>
                              <div className="text-xs sm:text-sm text-[#666666] flex flex-wrap items-center gap-2 mt-0.5">
                                <span>
                                  {lang === 'hi' ? CAT_HI[item.c] || item.c : item.c}
                                </span>
                                {item.originalPrice !== null && (
                                  <span className="tabular-nums">
                                    · {lang === 'hi' ? 'डिफ़ॉल्ट' : 'Default'}: ₹
                                    {item.originalPrice}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Stock Quick Toggle */}
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleStock(item)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                                item.available
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-red-600 hover:bg-red-700 text-white'
                              }`}
                            >
                              {item.available ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>
                                    {lang === 'hi' ? 'स्टॉक में है' : 'In Stock'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>
                                    {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
                                  </span>
                                </>
                              )}
                            </button>

                            {item.hasOverride && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleResetProduct(item)}
                                title={lang === 'hi' ? 'रीसेट करें' : 'Reset to default'}
                                className="p-2 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-[#666666] hover:text-[#092C68] cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Inline Price & Note Editor */}
                        <div className="mt-3 pt-3 border-t border-[#EADFCB]/70 flex flex-wrap items-center gap-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[#092C68]">₹</span>
                            <input
                              type="number"
                              min={0}
                              max={100000}
                              step="1"
                              value={priceInput}
                              onChange={(e) =>
                                setEditingPrices((prev) => ({
                                  ...prev,
                                  [idKey]: e.target.value,
                                }))
                              }
                              aria-label={`Price for ${item.n}`}
                              className="w-24 px-2.5 py-1.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm font-bold text-[#092C68] tabular-nums outline-none focus:border-[#092C68]"
                            />
                          </div>

                          <input
                            type="text"
                            maxLength={120}
                            value={noteInput}
                            onChange={(e) =>
                              setEditingNotes((prev) => ({
                                ...prev,
                                [idKey]: e.target.value,
                              }))
                            }
                            placeholder={
                              lang === 'hi'
                                ? 'वैकल्पिक नोट (जैसे पैक साइज)...'
                                : 'Optional note (e.g. Fresh batch / Pack size)...'
                            }
                            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                          />

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveProductDetails(item)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {isBusy
                              ? lang === 'hi'
                                ? 'सेव हो रहा है...'
                                : 'Saving...'
                              : lang === 'hi'
                              ? 'कीमत सेव करें'
                              : 'Save Price'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: STORE ORDERING CONTROLS */}
          {activeTab === 'store' && (
            <div className="space-y-4 max-w-2xl">
              <div
                className={`rounded-2xl border-2 p-5 bg-white ${
                  storeSettings.orderingEnabled
                    ? 'border-emerald-300'
                    : 'border-[#FF8500]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                      {lang === 'hi' ? 'ग्राहक ऑर्डरिंग स्थिति' : 'Customer Ordering Status'}
                    </div>
                    <h3 className="font-display font-extrabold text-xl text-[#092C68] mt-1">
                      {storeSettings.orderingEnabled
                        ? lang === 'hi'
                          ? 'ऑर्डर स्वीकार किए जा रहे हैं'
                          : 'Store is OPEN for Orders'
                        : lang === 'hi'
                        ? 'ऑर्डरिंग अस्थायी रूप से बंद है'
                        : 'Store Ordering is PAUSED'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#666666] mt-1">
                      {storeSettings.orderingEnabled
                        ? lang === 'hi'
                          ? 'सभी ग्राहक कार्ट में सामान जोड़कर WhatsApp ऑर्डर भेज सकते हैं।'
                          : 'Customers can add items and send orders directly on WhatsApp.'
                        : lang === 'hi'
                        ? 'ग्राहकों को बंद होने का संदेश दिखेगा और WhatsApp चेकआउट बटन बंद रहेगा।'
                        : 'Customers see a paused notice banner and WhatsApp checkout is temporarily disabled.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={savingStore}
                    onClick={() =>
                      void handleToggleStoreOrdering(!storeSettings.orderingEnabled)
                    }
                    className={`px-5 py-3 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 transition-colors ${
                      storeSettings.orderingEnabled
                        ? 'bg-[#FF8500] hover:bg-[#e57800] text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {storeSettings.orderingEnabled ? (
                      <>
                        <PauseCircle className="w-4 h-4" />
                        <span>
                          {lang === 'hi' ? 'ऑर्डरिंग रोकें' : 'Pause Ordering'}
                        </span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-4 h-4" />
                        <span>
                          {lang === 'hi' ? 'ऑर्डरिंग चालू करें' : 'Resume Ordering'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleSaveStoreMessages}
                className="bg-white border border-[#EADFCB] rounded-2xl p-5 space-y-4"
              >
                <div>
                  <h4 className="font-display font-bold text-sm text-[#092C68]">
                    {lang === 'hi'
                      ? 'ऑर्डर बंद होने पर दिखने वाला संदेश'
                      : 'Paused Store Notice (Shown to Customers)'}
                  </h4>
                  <p className="text-xs text-[#666666] mt-0.5">
                    {lang === 'hi'
                      ? 'जब स्टोर अस्थायी रूप से बंद हो तो यह संदेश होम और कार्ट में दिखाई देगा।'
                      : 'Displayed on the storefront banner and checkout sheet whenever ordering is paused.'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#092C68] mb-1">
                    English Notice
                  </label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={closedMsgEn}
                    onChange={(e) => setClosedMsgEn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#092C68] mb-1">
                    हिन्दी संदेश (Hindi Notice)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={closedMsgHi}
                    onChange={(e) => setClosedMsgHi(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                </div>

                {storeFeedback && (
                  <p className="text-xs font-semibold text-[#092C68] bg-[#FFF7E9] px-3 py-2 rounded-xl border border-[#EADFCB]">
                    {storeFeedback}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingStore}
                    className="px-5 py-2.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {savingStore
                      ? lang === 'hi'
                        ? 'सेव हो रहा है...'
                        : 'Saving...'
                      : lang === 'hi'
                      ? 'संदेश सेव करें'
                      : 'Save Store Notices'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: MANAGE ADMINS */}
          {activeTab === 'admins' && (
            <div className="space-y-4 max-w-2xl">
              {/* Protected Super Admin */}
              <div className="bg-white border-2 border-[#092C68] rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF8500]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'hi'
                          ? 'प्रोटेक्टेड प्राइमरी सुपर एडमिन'
                          : 'Protected Primary Super Admin'}
                      </span>
                    </div>
                    <div className="font-display font-extrabold text-base text-[#092C68] mt-1 break-all">
                      {SUPER_ADMIN_EMAIL}
                    </div>
                    <p className="text-xs text-[#666666] mt-0.5">
                      {lang === 'hi'
                        ? 'इस अकाउंट को कभी हटाया या लॉक नहीं किया जा सकता।'
                        : 'Always has full admin access and cannot be removed or locked out.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Add Extra Admin Form */}
              <form
                onSubmit={handleAddAdmin}
                className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <h3 className="font-display font-bold text-sm text-[#092C68]">
                  {lang === 'hi'
                    ? 'नया एडमिन Gmail जोड़ें'
                    : 'Add Approved Admin Gmail'}
                </h3>
                <p className="text-xs text-[#666666]">
                  {lang === 'hi'
                    ? 'अपने दोस्त या टीम सदस्य का Gmail जोड़ें — बिना कोड बदले वे तुरंत इस एडमिन पैनल का उपयोग कर सकेंगे।'
                    : 'Add your friend’s or partner’s Gmail anytime. Once they sign in with Google, they immediately get Store Manager access.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="friend@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={newAdminLabel}
                    onChange={(e) => setNewAdminLabel(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'नाम / भूमिका (वैकल्पिक)'
                        : 'Name or note (optional)'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-base sm:text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                </div>

                {adminFeedback && (
                  <p
                    className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                      adminFeedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {adminFeedback.text}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={adminActionBusy}
                    className="px-5 py-2.5 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {adminActionBusy
                        ? lang === 'hi'
                          ? 'जोड़ा जा रहा है...'
                          : 'Adding...'
                        : lang === 'hi'
                        ? 'एडमिन जोड़ें'
                        : 'Add Admin'}
                    </span>
                  </button>
                </div>
              </form>

              {/* Dynamic Firestore Admins List */}
              <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-3">
                <h4 className="font-display font-bold text-sm text-[#092C68]">
                  {lang === 'hi'
                    ? 'अतिरिक्त स्वीकृत एडमिन'
                    : 'Additional Approved Admins'}
                </h4>

                {adminsLoading ? (
                  <p className="text-xs text-[#666666] py-2">
                    {lang === 'hi' ? 'लोड हो रहा है...' : 'Loading admins...'}
                  </p>
                ) : adminList.length === 0 ? (
                  <p className="text-xs text-[#666666] py-2">
                    {lang === 'hi'
                      ? 'अभी कोई अतिरिक्त एडमिन नहीं जोड़ा गया है।'
                      : 'No additional admin Gmails added yet.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {adminList.map((entry) => (
                      <div
                        key={entry.email}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FFF7E9] border border-[#EADFCB]"
                      >
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-[#092C68] break-all">
                            {entry.email}
                          </div>
                          <div className="text-[11px] text-[#666666] mt-0.5">
                            {[
                              entry.label,
                              entry.addedByEmail
                                ? `${lang === 'hi' ? 'द्वारा जोड़ा गया:' : 'Added by'} ${entry.addedByEmail}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={adminActionBusy}
                          onClick={() => void handleRemoveAdmin(entry.email)}
                          className="px-3 py-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'हटाएँ' : 'Remove'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: MENU PRICE & TRANSCRIPTION REVIEW */}
          {activeTab === 'review' && (
            <div className="space-y-4 max-w-3xl">
              <div className="bg-white border border-amber-300 rounded-2xl p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-[#092C68]">
                      {lang === 'hi'
                        ? 'मेनू कीमत और विवरण समीक्षा सूची'
                        : 'Menu Price & Verification Review Queue'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#666666] mt-1">
                      {lang === 'hi'
                        ? 'नीचे वे आइटम हैं जिनमें CSV में कीमत खाली थी या मैन्युअल सत्यापन नोट शामिल है।'
                        : 'Items imported from the restaurant CSV with missing/blank prices or verification notes are flagged here for manual review.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {menuReviewItems.map((row) => (
                  <div
                    key={`${row.shopName}_${row.id}`}
                    className={`bg-white border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      row.needsPriceReview ? 'border-amber-400 bg-amber-50/40' : 'border-[#EADFCB]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-sm sm:text-base text-[#092C68]">
                          {row.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-[#EADFCB] text-[11px] font-bold text-[#092C68]">
                          {row.shopName} · {row.category}
                        </span>
                        {row.needsPriceReview && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 text-[11px] font-bold">
                            {lang === 'hi' ? 'कीमत खाली है — समीक्षा आवश्यक' : 'Blank price — Manual review required'}
                          </span>
                        )}
                      </div>
                      {row.priceNote && (
                        <p className="text-xs text-[#555555] mt-1">{row.priceNote}</p>
                      )}
                    </div>
                    <div className="text-sm font-extrabold tabular-nums shrink-0 text-[#092C68]">
                      {row.price !== null ? `₹${row.price}` : lang === 'hi' ? 'कीमत निर्धारित नहीं' : 'No base price'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
