import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  EffectiveOfferStatus,
  getEffectiveOfferStatus,
  OfferDiscountType,
  OfferScope,
  PromotionalOffer,
  useMarketing,
} from '../../contexts/MarketingContext';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';

interface AdminOffersManagerProps {
  lang: LangCode;
}

function toLocalDateTimeInput(ms: number): string {
  const d = new Date(ms || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(val: string, fallbackMs: number): number {
  const parsed = Date.parse(val);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

export function AdminOffersManager({ lang }: AdminOffersManagerProps) {
  const {
    allRestaurants,
    allGroceryItems,
    allLooseGroceryItems,
    clearLegacyFoodDisplayPrices,
  } = useStoreConfig();
  const {
    allOffers,
    nowMs,
    saveOfferAdmin,
    toggleOfferActiveAdmin,
    deleteOfferAdmin,
  } = useMarketing();

  const [showForm, setShowForm] = useState(false);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionHi, setDescriptionHi] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [discountType, setDiscountType] = useState<OfferDiscountType>('percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('100');
  const [minOrderAmount, setMinOrderAmount] = useState('199');
  const [scope, setScope] = useState<OfferScope>('all_orders');
  const [selectedRestIds, setSelectedRestIds] = useState<string[]>([]);
  const [selectedProductKeys, setSelectedProductKeys] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [maxUsageLimit, setMaxUsageLimit] = useState('0');
  const [perCustomerLimit, setPerCustomerLimit] = useState('1');
  const [startStr, setStartStr] = useState(() => toLocalDateTimeInput(Date.now()));
  const [endStr, setEndStr] = useState(() => toLocalDateTimeInput(Date.now() + 7 * 86_400_000));
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [cleaningLegacy, setCleaningLegacy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const legacyDisplayPriceCount = useMemo(
    () =>
      allRestaurants.reduce(
        (sum, r) =>
          sum +
          r.allMenu.filter((m) => m.rawDisplayPrice !== undefined && m.rawDisplayPrice > 0)
            .length,
        0
      ),
    [allRestaurants]
  );

  const allProductOptions = useMemo(() => {
    const out: Array<{ key: string; label: string; group: string }> = [];
    allRestaurants.forEach((r) => {
      r.allMenu.forEach((item) => {
        out.push({
          key: `${r.id}|${item.id}`,
          label: `${item.n}${item.nh ? ` (${item.nh})` : ''}`,
          group: r.name,
        });
      });
    });
    allGroceryItems.forEach((g) => {
      out.push({
        key: `grocery|${g.id}`,
        label: `${g.n}${g.nh ? ` (${g.nh})` : ''}`,
        group: 'Grocery',
      });
    });
    allLooseGroceryItems.forEach((lg) => {
      out.push({
        key: `grocery|${lg.id}`,
        label: `${lg.n}${lg.nh ? ` (${lg.nh})` : ''}`,
        group: 'Loose Grocery',
      });
    });
    return out;
  }, [allRestaurants, allGroceryItems, allLooseGroceryItems]);

  const filteredProductOptions = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = q
      ? allProductOptions.filter(
          (p) =>
            p.label.toLowerCase().includes(q) || p.group.toLowerCase().includes(q)
        )
      : allProductOptions;
    return list.slice(0, 60);
  }, [allProductOptions, productSearch]);

  const resetForm = () => {
    setEditingOfferId(null);
    setTitle('');
    setTitleHi('');
    setDescription('');
    setDescriptionHi('');
    setBannerUrl('');
    setDiscountType('percentage');
    setDiscountValue('15');
    setMaxDiscountAmount('100');
    setMinOrderAmount('199');
    setScope('all_orders');
    setSelectedRestIds([]);
    setSelectedProductKeys([]);
    setProductSearch('');
    setCouponCode('');
    setMaxUsageLimit('0');
    setPerCustomerLimit('1');
    setStartStr(toLocalDateTimeInput(Date.now()));
    setEndStr(toLocalDateTimeInput(Date.now() + 7 * 86_400_000));
    setIsActive(true);
    setFormError(null);
  };

  const closeForm = () => {
    resetForm();
    setShowForm(false);
    setAnchorEl(null);
  };

  const openEditOffer = (offer: PromotionalOffer, e?: React.MouseEvent<HTMLButtonElement>) => {
    setFormError(null);
    const cardEl = (e?.currentTarget.closest('[data-admin-card]') as HTMLElement | null) || e?.currentTarget || null;
    setAnchorEl(cardEl);
    setEditingOfferId(offer.offerId);
    setTitle(offer.title);
    setTitleHi(offer.titleHi || '');
    setDescription(offer.description || '');
    setDescriptionHi(offer.descriptionHi || '');
    setBannerUrl(offer.bannerUrl || '');
    setDiscountType(offer.discountType);
    setDiscountValue(String(offer.discountValue));
    setMaxDiscountAmount(offer.maxDiscountAmount ? String(offer.maxDiscountAmount) : '');
    setMinOrderAmount(String(offer.minOrderAmount));
    setScope(offer.scope);
    setSelectedRestIds(offer.applicableRestaurantIds || []);
    setSelectedProductKeys(offer.applicableProductKeys || []);
    setCouponCode(offer.couponCode || '');
    setMaxUsageLimit(String(offer.maxUsageLimit || 0));
    setPerCustomerLimit(String(offer.perCustomerLimit || 0));
    setStartStr(toLocalDateTimeInput(offer.startAtMs || Date.now()));
    setEndStr(toLocalDateTimeInput(offer.expiresAtMs || Date.now() + 7 * 86_400_000));
    setIsActive(offer.isActive);
    setShowForm(true);
  };

  const toggleRestaurantId = (restId: string) => {
    setSelectedRestIds((prev) =>
      prev.includes(restId) ? prev.filter((x) => x !== restId) : [...prev, restId]
    );
  };

  const toggleProductKey = (key: string) => {
    setSelectedProductKeys((prev) =>
      prev.includes(key)
        ? prev.filter((x) => x !== key)
        : prev.length >= 50
        ? prev
        : [...prev, key]
    );
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (scope === 'selected_restaurants' && selectedRestIds.length === 0) {
      setFormError(
        lang === 'hi'
          ? 'कृपया कम से कम एक रेस्टोरेंट चुनें।'
          : 'Please select at least one restaurant for this offer.'
      );
      return;
    }
    if (scope === 'selected_products' && selectedProductKeys.length === 0) {
      setFormError(
        lang === 'hi'
          ? 'कृपया कम से कम एक प्रोडक्ट या डिश चुनें।'
          : 'Please select at least one product or dish.'
      );
      return;
    }

    setBusy(true);
    setFormError(null);
    setFeedback(null);
    try {
      const startAtMs = fromLocalDateTimeInput(startStr, Date.now());
      const expiresAtMs = Math.max(
        startAtMs + 3600_000,
        fromLocalDateTimeInput(endStr, startAtMs + 7 * 86_400_000)
      );

      await saveOfferAdmin({
        offerId: editingOfferId || undefined,
        title: title.trim(),
        titleHi: titleHi.trim(),
        description: description.trim(),
        descriptionHi: descriptionHi.trim(),
        bannerUrl: bannerUrl.trim(),
        discountType,
        discountValue: Number(discountValue) || 0,
        maxDiscountAmount:
          discountType === 'percentage' && Number(maxDiscountAmount) > 0
            ? Number(maxDiscountAmount)
            : undefined,
        minOrderAmount: Number(minOrderAmount) || 0,
        scope,
        applicableRestaurantIds: scope === 'selected_restaurants' ? selectedRestIds : [],
        applicableProductKeys: scope === 'selected_products' ? selectedProductKeys : [],
        couponCode: couponCode.trim().toUpperCase(),
        maxUsageLimit: Number(maxUsageLimit) || 0,
        perCustomerLimit: Number(perCustomerLimit) || 0,
        startAtMs,
        expiresAtMs,
        isActive,
      });

      setFeedback({
        type: 'ok',
        text: editingOfferId
          ? lang === 'hi'
            ? 'ऑफ़र अपडेट किया गया ✓'
            : 'Offer updated ✓'
          : lang === 'hi'
          ? 'नया ऑफ़र बनाया गया ✓'
          : 'New promotional offer published ✓',
      });
      closeForm();
    } catch {
      setFormError(lang === 'hi' ? 'ऑफ़र सेव करने में त्रुटि।' : 'Failed to save offer.');
    } finally {
      setBusy(false);
    }
  };

  const offerStatusBadge = (status: EffectiveOfferStatus) => {
    const map: Record<EffectiveOfferStatus, { cls: string; en: string; hi: string }> = {
      active: {
        cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/50',
        en: 'Active',
        hi: 'सक्रिय',
      },
      scheduled: {
        cls: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-700/50',
        en: 'Scheduled',
        hi: 'निर्धारित',
      },
      expired: {
        cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
        en: 'Expired',
        hi: 'समाप्त',
      },
      exhausted: {
        cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700/50',
        en: 'Limit Reached',
        hi: 'सीमा पूरी',
      },
      inactive: {
        cls: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-700/50',
        en: 'Disabled',
        hi: 'बंद',
      },
    };
    const s = map[status];
    return (
      <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${s.cls}`}>
        {lang === 'hi' ? s.hi : s.en}
      </span>
    );
  };

  const scopeLabel = (offer: PromotionalOffer) => {
    switch (offer.scope) {
      case 'all_orders':
        return lang === 'hi' ? 'सभी ऑर्डर' : 'All Orders';
      case 'all_restaurants':
        return lang === 'hi' ? 'सभी रेस्टोरेंट' : 'All Restaurants';
      case 'grocery_only':
        return lang === 'hi' ? 'केवल किराना' : 'Grocery Only';
      case 'selected_restaurants':
        return `${lang === 'hi' ? 'चुने गए रेस्टोरेंट' : 'Selected Restaurants'} (${offer.applicableRestaurantIds.length})`;
      case 'selected_products':
        return `${lang === 'hi' ? 'चुने गए उत्पाद' : 'Selected Products'} (${offer.applicableProductKeys.length})`;
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#FF8500]" />
            <span>{lang === 'hi' ? 'ऑफ़र और कूपन प्रबंधन' : 'Offers & Coupon Management'}</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
            {lang === 'hi'
              ? 'प्रतिशत या फ्लैट छूट, कूपन कोड, न्यूनतम ऑर्डर और समय-सीमा के साथ प्रमोशनल ऑफ़र बनाएँ।'
              : 'Create percentage or flat discounts, optional coupon codes, restaurant/product scopes, and automatic expiry dates.'}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            if (showForm && !editingOfferId) {
              closeForm();
            } else {
              resetForm();
              setAnchorEl(e.currentTarget);
              setShowForm(true);
            }
          }}
          className="px-5 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'hi' ? 'नया ऑफ़र बनाएँ' : 'Create New Offer'}</span>
        </button>
      </div>

      {legacyDisplayPriceCount > 0 && (
        <div className="bg-amber-50 dark:bg-[#1A1916] border border-amber-300 dark:border-[#63502A] rounded-[20px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#FF8500] shrink-0 mt-0.5" />
            <div>
              <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
                {lang === 'hi'
                  ? `डेटाबेस में ${legacyDisplayPriceCount} पुरानी डिश कीमतों पर लिगेसी डिस्काउंट चिह्न मौजूद हैं`
                  : `${legacyDisplayPriceCount} dish records still carry legacy strikethrough displayPrice metadata`}
              </div>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                {lang === 'hi'
                  ? 'ग्राहक वेबसाइट अब इन्हें नहीं दिखाती। सेलिंग कीमत बदले बिना डेटाबेस से लिगेसी फ़ील्ड साफ़ करें।'
                  : 'Customer storefront already shows real selling prices. Click to remove legacy displayPrice fields from Firestore without altering any product selling prices.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={cleaningLegacy}
            onClick={async () => {
              setCleaningLegacy(true);
              setFeedback(null);
              try {
                const cleared = await clearLegacyFoodDisplayPrices();
                setFeedback({
                  type: 'ok',
                  text:
                    lang === 'hi'
                      ? `${cleared} डिश से लिगेसी डिस्काउंट हटाया गया ✓`
                      : `Cleaned legacy displayPrice metadata from ${cleared} food record(s) without changing any selling price ✓`,
                });
              } catch {
                setFeedback({
                  type: 'err',
                  text: 'Failed to clean legacy displayPrice fields.',
                });
              } finally {
                setCleaningLegacy(false);
              }
            }}
            className="px-4 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
          >
            {cleaningLegacy
              ? lang === 'hi'
                ? 'साफ़ हो रहा है...'
                : 'Cleaning...'
              : lang === 'hi'
              ? 'लिगेसी डेटा साफ़ करें'
              : 'Clear Legacy Discounts'}
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* CREATE / EDIT POPOVER */}
      <ContextualEditPopover
        isOpen={showForm}
        anchorEl={anchorEl}
        widthPx={660}
        onClose={closeForm}
        title={
          editingOfferId
            ? lang === 'hi'
              ? 'ऑफ़र संपादित करें'
              : 'Edit Offer'
            : lang === 'hi'
            ? 'नया प्रमोशनल ऑफ़र'
            : 'New Promotional Offer'
        }
      >
        <form onSubmit={handleSaveOffer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'ऑफ़र शीर्षक (English)*' : 'Offer Title (English)*'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekend Feast — 20% Off"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'ऑफ़र शीर्षक (हिन्दी)' : 'Offer Title (Hindi)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                placeholder="वीकेंड स्पेशल — 20% छूट"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण (English)' : 'Description (English)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Save up to ₹100 on orders above ₹199"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण (हिन्दी)' : 'Description (Hindi)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={descriptionHi}
                onChange={(e) => setDescriptionHi(e.target.value)}
                placeholder="₹199+ के ऑर्डर पर ₹100 तक की बचत"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
          </div>

          <ImageUploadField
            lang={lang}
            label={lang === 'hi' ? 'ऑफ़र बैनर इमेज (वैकल्पिक)' : 'Offer Banner Image (optional)'}
            folder="offers"
            entityKey={editingOfferId || 'new_offer'}
            value={bannerUrl}
            onChange={setBannerUrl}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'छूट का प्रकार' : 'Discount Type'}
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as OfferDiscountType)}
                className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                <option value="percentage">{lang === 'hi' ? 'प्रतिशत (%)' : 'Percentage (%)'}</option>
                <option value="fixed">{lang === 'hi' ? 'फ्लैट राशि (₹)' : 'Flat Amount (₹)'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {discountType === 'percentage'
                  ? lang === 'hi'
                    ? 'छूट (%)'
                    : 'Discount (%)'
                  : lang === 'hi'
                  ? 'फ्लैट छूट (₹)'
                  : 'Flat Off (₹)'}
              </label>
              <input
                type="number"
                required
                min={1}
                max={discountType === 'percentage' ? 100 : 100000}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            {discountType === 'percentage' && (
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'अधिकतम छूट (₹)' : 'Max Cap (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  placeholder="0 = No cap"
                  className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'न्यूनतम ऑर्डर (₹)' : 'Min Order (₹)'}
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कूपन कोड (वैकल्पिक)' : 'Coupon Code (optional)'}
              </label>
              <input
                type="text"
                maxLength={30}
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="NAGRI20"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold uppercase text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कुल उपयोग सीमा (0 = असीमित)' : 'Max Total Uses (0 = unlimited)'}
              </label>
              <input
                type="number"
                min={0}
                value={maxUsageLimit}
                onChange={(e) => setMaxUsageLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'प्रति ग्राहक सीमा (0 = असीमित)' : 'Per Customer Limit (0 = unl.)'}
              </label>
              <input
                type="number"
                min={0}
                value={perCustomerLimit}
                onChange={(e) => setPerCustomerLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
          </div>

          {/* Scope + Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'लागू क्षेत्र (Scope)' : 'Applies To'}
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as OfferScope)}
                className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                <option value="all_orders">{lang === 'hi' ? 'सभी ऑर्डर' : 'All Orders (Store-wide)'}</option>
                <option value="all_restaurants">{lang === 'hi' ? 'सभी रेस्टोरेंट' : 'All Restaurants Only'}</option>
                <option value="selected_restaurants">{lang === 'hi' ? 'चुने गए रेस्टोरेंट' : 'Selected Restaurants'}</option>
                <option value="selected_products">{lang === 'hi' ? 'चुने गए उत्पाद / डिश' : 'Selected Products / Dishes'}</option>
                <option value="grocery_only">{lang === 'hi' ? 'केवल किराना' : 'Grocery Only'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'शुरू होने की तिथि' : 'Start Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={startStr}
                onChange={(e) => setStartStr(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'समाप्ति तिथि' : 'Expiry Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
          </div>

          {scope === 'selected_restaurants' && (
            <div className="p-3.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-2">
              <div className="text-xs font-bold text-[#092558] dark:text-white">
                {lang === 'hi' ? 'रेस्टोरेंट चुनें:' : 'Select Participating Restaurants:'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {allRestaurants.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-xs font-semibold text-[#092558] dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedRestIds.includes(r.id)}
                      onChange={() => toggleRestaurantId(r.id)}
                      className="accent-[#092558] dark:accent-[#D4A44A]"
                    />
                    <span className="truncate">{lang === 'hi' ? r.nameHi || r.name : r.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {scope === 'selected_products' && (
            <div className="p-3.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#092558] dark:text-white">
                  {lang === 'hi'
                    ? `चुने गए उत्पाद (${selectedProductKeys.length}/50)`
                    : `Select Eligible Products (${selectedProductKeys.length}/50)`}
                </div>
                <div className="relative sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder={lang === 'hi' ? 'प्रोडक्ट खोजें...' : 'Search item or restaurant...'}
                    className="w-full pl-8 pr-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
                  />
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                {filteredProductOptions.map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-xs text-[#092558] dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedProductKeys.includes(opt.key)}
                      onChange={() => toggleProductKey(opt.key)}
                      className="accent-[#092558] dark:accent-[#D4A44A]"
                    />
                    <span className="truncate font-semibold">{opt.label}</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] shrink-0">({opt.group})</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {formError && (
            <p className="text-xs font-semibold px-3 py-2 rounded-2xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-300">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
              />
              <span>{lang === 'hi' ? 'ऑफ़र सक्रिय है' : 'Offer is Active'}</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-slate-600 dark:text-[#94A3B8] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white font-display font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : editingOfferId
                  ? lang === 'hi'
                    ? 'ऑफ़र अपडेट करें'
                    : 'Update Offer'
                  : lang === 'hi'
                  ? 'ऑफ़र सेव करें'
                  : 'Publish Offer'}
              </button>
            </div>
          </div>
        </form>
      </ContextualEditPopover>

      {/* OFFERS LIST */}
      {allOffers.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-[#FF8500] mx-auto" />
          <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
            {lang === 'hi' ? 'अभी कोई ऑफ़र नहीं बनाया गया है।' : 'No promotional offers created yet.'}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {allOffers.map((offer) => {
            const effStatus = getEffectiveOfferStatus(offer, nowMs);
            const isEditing = showForm && editingOfferId === offer.offerId;
            return (
              <div
                key={offer.offerId}
                data-admin-card="offer"
                className={`border rounded-[20px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isEditing
                    ? 'border-[#092558] dark:border-[#D4A44A] ring-2 ring-[#092558]/20 dark:ring-[#D4A44A]/30 bg-[#FAF6EF] dark:bg-[#182235]'
                    : effStatus === 'active'
                    ? 'bg-white dark:bg-[#131C2E] border-emerald-300 dark:border-emerald-700/60'
                    : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {offer.bannerUrl && (
                    <img
                      src={offer.bannerUrl}
                      alt={offer.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-2xl object-cover border border-[#EAE4D8] dark:border-[#22304A] shrink-0"
                    />
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {offerStatusBadge(effStatus)}
                      <span className="px-2 py-0.5 rounded-md bg-[#0A2558] dark:bg-[#1B3261] text-white text-[11px] font-extrabold tabular-nums">
                        {offer.discountType === 'percentage'
                          ? `${offer.discountValue}% OFF${
                              offer.maxDiscountAmount ? ` (max ₹${offer.maxDiscountAmount})` : ''
                            }`
                          : `₹${offer.discountValue} OFF`}
                      </span>
                      {offer.couponCode && (
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF6EF] dark:bg-[#182235] border border-dashed border-[#FF8500] text-[#FF8500] text-[11px] font-extrabold tracking-wide">
                          {offer.couponCode}
                        </span>
                      )}
                    </div>

                    <div className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
                      {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                    </div>
                    {(offer.description || offer.descriptionHi) && (
                      <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                        {lang === 'hi'
                          ? offer.descriptionHi || offer.description
                          : offer.description || offer.descriptionHi}
                      </p>
                    )}
                    <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                      <span>{scopeLabel(offer)}</span>
                      <span>
                        {lang === 'hi' ? 'न्यूनतम ऑर्डर:' : 'Min order:'} ₹{offer.minOrderAmount}
                      </span>
                      <span>
                        {lang === 'hi' ? 'उपयोग:' : 'Used:'} {offer.usedCount}
                        {offer.maxUsageLimit > 0 ? `/${offer.maxUsageLimit}` : ''}
                      </span>
                      <span>
                        {lang === 'hi' ? 'समाप्ति:' : 'Expires:'}{' '}
                        {new Date(offer.expiresAtMs).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => void toggleOfferActiveAdmin(offer.offerId, !offer.isActive)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                      offer.isActive
                        ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200'
                        : 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {offer.isActive
                      ? lang === 'hi'
                        ? 'निष्क्रिय करें'
                        : 'Disable'
                      : lang === 'hi'
                      ? 'सक्रिय करें'
                      : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => openEditOffer(offer, e)}
                    className={`px-3.5 py-1.5 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      isEditing
                        ? 'bg-[#0A2558] dark:bg-[#1B3261] border-[#0A2558] dark:border-[#D4A44A] text-white'
                        : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'बदलें' : 'Edit'}</span>
                  </button>
                  {confirmDeleteId === offer.offerId ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteOfferAdmin(offer.offerId);
                            setConfirmDeleteId(null);
                          } catch {
                            setFeedback({
                              type: 'err',
                              text:
                                lang === 'hi'
                                  ? 'ऑफ़र हटाने में त्रुटि।'
                                  : 'Failed to delete offer.',
                            });
                          }
                        }}
                        className="px-3 py-1.5 rounded-full bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'हटाएँ' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                      >
                        {lang === 'hi' ? 'नहीं' : 'No'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(offer.offerId)}
                      className="p-2 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-400 cursor-pointer"
                      aria-label="Delete offer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
