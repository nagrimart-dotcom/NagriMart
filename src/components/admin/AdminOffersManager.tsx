import React, { useMemo, useState } from 'react';
import {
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
  const { allRestaurants, allGroceryItems, allLooseGroceryItems } = useStoreConfig();
  const {
    allOffers,
    nowMs,
    saveOfferAdmin,
    toggleOfferActiveAdmin,
    deleteOfferAdmin,
  } = useMarketing();

  const [showForm, setShowForm] = useState(false);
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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
  };

  const openEditOffer = (offer: PromotionalOffer) => {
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
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया कम से कम एक रेस्टोरेंट चुनें।'
            : 'Please select at least one restaurant for this offer.',
      });
      return;
    }
    if (scope === 'selected_products' && selectedProductKeys.length === 0) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया कम से कम एक प्रोडक्ट या डिश चुनें।'
            : 'Please select at least one product or dish.',
      });
      return;
    }

    setBusy(true);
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
      resetForm();
      setShowForm(false);
    } catch {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'ऑफ़र सेव करने में त्रुटि।' : 'Failed to save offer.',
      });
    } finally {
      setBusy(false);
    }
  };

  const offerStatusBadge = (status: EffectiveOfferStatus) => {
    const map: Record<EffectiveOfferStatus, { cls: string; en: string; hi: string }> = {
      active: { cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', en: 'Active', hi: 'सक्रिय' },
      scheduled: { cls: 'bg-blue-100 text-blue-800 border-blue-200', en: 'Scheduled', hi: 'निर्धारित' },
      expired: { cls: 'bg-slate-100 text-slate-700 border-slate-300', en: 'Expired', hi: 'समाप्त' },
      exhausted: { cls: 'bg-amber-100 text-amber-900 border-amber-300', en: 'Limit Reached', hi: 'सीमा पूरी' },
      inactive: { cls: 'bg-orange-100 text-orange-800 border-orange-200', en: 'Disabled', hi: 'बंद' },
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
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092C68] flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#FF8500]" />
            <span>{lang === 'hi' ? 'ऑफ़र और कूपन प्रबंधन' : 'Offers & Coupon Management'}</span>
          </h3>
          <p className="text-xs text-[#666666] mt-0.5">
            {lang === 'hi'
              ? 'प्रतिशत या फ्लैट छूट, कूपन कोड, न्यूनतम ऑर्डर और समय-सीमा के साथ प्रमोशनल ऑफ़र बनाएँ।'
              : 'Create percentage or flat discounts, optional coupon codes, restaurant/product scopes, and automatic expiry dates.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showForm && !editingOfferId) {
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="px-4 py-2.5 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'hi' ? 'नया ऑफ़र बनाएँ' : 'Create New Offer'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* CREATE / EDIT FORM */}
      {showForm && (
        <form
          onSubmit={handleSaveOffer}
          className="bg-white border-2 border-[#092C68]/20 rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EADFCB]">
            <h4 className="font-display font-extrabold text-base text-[#092C68]">
              {editingOfferId
                ? lang === 'hi'
                  ? 'ऑफ़र संपादित करें'
                  : 'Edit Offer'
                : lang === 'hi'
                ? 'नया प्रमोशनल ऑफ़र'
                : 'New Promotional Offer'}
            </h4>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="text-xs font-bold text-[#666666] hover:text-[#092C68] cursor-pointer"
            >
              {lang === 'hi' ? 'बंद करें' : 'Close'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'ऑफ़र शीर्षक (English)*' : 'Offer Title (English)*'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekend Feast — 20% Off"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'ऑफ़र शीर्षक (हिन्दी)' : 'Offer Title (Hindi)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                placeholder="वीकेंड स्पेशल — 20% छूट"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'विवरण (English)' : 'Description (English)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Save up to ₹100 on orders above ₹199"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'विवरण (हिन्दी)' : 'Description (Hindi)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={descriptionHi}
                onChange={(e) => setDescriptionHi(e.target.value)}
                placeholder="₹199+ के ऑर्डर पर ₹100 तक की बचत"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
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
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'छूट का प्रकार' : 'Discount Type'}
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as OfferDiscountType)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68] outline-none"
              >
                <option value="percentage">{lang === 'hi' ? 'प्रतिशत (%)' : 'Percentage (%)'}</option>
                <option value="fixed">{lang === 'hi' ? 'फ्लैट राशि (₹)' : 'Flat Amount (₹)'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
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
                className="w-full px-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
              />
            </div>
            {discountType === 'percentage' && (
              <div>
                <label className="block text-xs font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'अधिकतम छूट (₹)' : 'Max Cap (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  placeholder="0 = No cap"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'न्यूनतम ऑर्डर (₹)' : 'Min Order (₹)'}
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'कूपन कोड (वैकल्पिक)' : 'Coupon Code (optional)'}
              </label>
              <input
                type="text"
                maxLength={30}
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="NAGRI20"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold uppercase text-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'कुल उपयोग सीमा (0 = असीमित)' : 'Max Total Uses (0 = unlimited)'}
              </label>
              <input
                type="number"
                min={0}
                value={maxUsageLimit}
                onChange={(e) => setMaxUsageLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'प्रति ग्राहक सीमा (0 = असीमित)' : 'Per Customer Limit (0 = unl.)'}
              </label>
              <input
                type="number"
                min={0}
                value={perCustomerLimit}
                onChange={(e) => setPerCustomerLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
              />
            </div>
          </div>

          {/* Scope + Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'लागू क्षेत्र (Scope)' : 'Applies To'}
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as OfferScope)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68] outline-none"
              >
                <option value="all_orders">{lang === 'hi' ? 'सभी ऑर्डर' : 'All Orders (Store-wide)'}</option>
                <option value="all_restaurants">{lang === 'hi' ? 'सभी रेस्टोरेंट' : 'All Restaurants Only'}</option>
                <option value="selected_restaurants">{lang === 'hi' ? 'चुने गए रेस्टोरेंट' : 'Selected Restaurants'}</option>
                <option value="selected_products">{lang === 'hi' ? 'चुने गए उत्पाद / डिश' : 'Selected Products / Dishes'}</option>
                <option value="grocery_only">{lang === 'hi' ? 'केवल किराना' : 'Grocery Only'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'शुरू होने की तिथि' : 'Start Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={startStr}
                onChange={(e) => setStartStr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'समाप्ति तिथि' : 'Expiry Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68] outline-none"
              />
            </div>
          </div>

          {scope === 'selected_restaurants' && (
            <div className="p-3.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] space-y-2">
              <div className="text-xs font-bold text-[#092C68]">
                {lang === 'hi' ? 'रेस्टोरेंट चुनें:' : 'Select Participating Restaurants:'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {allRestaurants.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center gap-2 p-2 rounded-lg bg-white border border-[#EADFCB] text-xs font-semibold text-[#092C68] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedRestIds.includes(r.id)}
                      onChange={() => toggleRestaurantId(r.id)}
                      className="accent-[#092C68]"
                    />
                    <span className="truncate">{lang === 'hi' ? r.nameHi || r.name : r.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {scope === 'selected_products' && (
            <div className="p-3.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#092C68]">
                  {lang === 'hi'
                    ? `चुने गए उत्पाद (${selectedProductKeys.length}/50)`
                    : `Select Eligible Products (${selectedProductKeys.length}/50)`}
                </div>
                <div className="relative sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#666666] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder={lang === 'hi' ? 'प्रोडक्ट खोजें...' : 'Search item or restaurant...'}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#EADFCB] bg-white text-xs text-[#092C68] outline-none"
                  />
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                {filteredProductOptions.map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2 p-2 rounded-lg bg-white border border-[#EADFCB] text-xs text-[#092C68] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedProductKeys.includes(opt.key)}
                      onChange={() => toggleProductKey(opt.key)}
                      className="accent-[#092C68]"
                    />
                    <span className="truncate font-semibold">{opt.label}</span>
                    <span className="text-[10px] text-[#777777] shrink-0">({opt.group})</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#092C68]"
              />
              <span>{lang === 'hi' ? 'ऑफ़र सक्रिय है' : 'Offer is Active'}</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-50"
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
        </form>
      )}

      {/* OFFERS LIST */}
      {allOffers.length === 0 ? (
        <div className="bg-white border border-[#EADFCB] rounded-2xl p-8 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-[#FF8500] mx-auto" />
          <div className="font-display font-bold text-sm text-[#092C68]">
            {lang === 'hi' ? 'अभी कोई ऑफ़र नहीं बनाया गया है।' : 'No promotional offers created yet.'}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {allOffers.map((offer) => {
            const effStatus = getEffectiveOfferStatus(offer, nowMs);
            return (
              <div
                key={offer.offerId}
                className={`bg-white border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  effStatus === 'active' ? 'border-emerald-300' : 'border-[#EADFCB]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {offer.bannerUrl && (
                    <img
                      src={offer.bannerUrl}
                      alt={offer.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-[#EADFCB] shrink-0"
                    />
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {offerStatusBadge(effStatus)}
                      <span className="px-2 py-0.5 rounded-md bg-[#092C68] text-white text-[11px] font-extrabold tabular-nums">
                        {offer.discountType === 'percentage'
                          ? `${offer.discountValue}% OFF${
                              offer.maxDiscountAmount ? ` (max ₹${offer.maxDiscountAmount})` : ''
                            }`
                          : `₹${offer.discountValue} OFF`}
                      </span>
                      {offer.couponCode && (
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF7E9] border border-dashed border-[#FF8500] text-[#FF8500] text-[11px] font-extrabold tracking-wide">
                          {offer.couponCode}
                        </span>
                      )}
                    </div>

                    <div className="font-display font-extrabold text-sm sm:text-base text-[#092C68]">
                      {lang === 'hi' ? offer.titleHi || offer.title : offer.title}
                    </div>
                    {(offer.description || offer.descriptionHi) && (
                      <p className="text-xs text-[#666666]">
                        {lang === 'hi'
                          ? offer.descriptionHi || offer.description
                          : offer.description || offer.descriptionHi}
                      </p>
                    )}
                    <div className="text-[11px] text-[#666666] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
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
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      offer.isActive
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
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
                    onClick={() => openEditOffer(offer)}
                    className="px-3 py-1.5 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-[#092C68] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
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
                        className="px-2.5 py-1.5 rounded-xl bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'हटाएँ' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-xl border border-[#EADFCB] bg-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'नहीं' : 'No'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(offer.offerId)}
                      className="p-2 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 cursor-pointer"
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
