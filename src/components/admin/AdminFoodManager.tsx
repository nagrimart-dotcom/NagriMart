import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  LiveRestaurantFood,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { CAT_HI } from '../../data/nagriData';
import { formatRupeeAmount, getDisplayPriceMetrics } from '../../utils/displayPrice';
import { ImageUploadField } from './ImageUploadField';

interface AdminFoodManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
  initialRestaurantId?: string;
  lockedRestaurantId?: string;
  canManageFoods?: boolean;
}

interface FoodFormState {
  foodDocId?: string;
  itemId?: string;
  isCustom: boolean;
  restaurantId: string;
  name: string;
  nameHi: string;
  description: string;
  category: string;
  price: string;
  halfPrice: string;
  discountPrice: string;
  displayPrice: string;
  unit: string;
  stockQty: string;
  imageUrl: string;
  imageChanged: boolean;
  available: boolean;
  enabled: boolean;
  needsPriceReview: boolean;
  priceNote: string;
}

export function AdminFoodManager({
  lang,
  isSuperAdmin,
  initialRestaurantId,
  lockedRestaurantId,
  canManageFoods = false,
}: AdminFoodManagerProps) {
  const {
    allRestaurants,
    allCategories,
    upsertRestaurantFood,
    toggleFoodStock,
    deleteRestaurantFood,
  } = useStoreConfig();

  const canManage = isSuperAdmin || Boolean(lockedRestaurantId && canManageFoods);
  const canAddOrDelete = isSuperAdmin;
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>(
    lockedRestaurantId || initialRestaurantId || allRestaurants[0]?.id || 'ALL'
  );
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in' | 'out' | 'disabled' | 'review'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [formState, setFormState] = useState<FoodFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LiveRestaurantFood | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (lockedRestaurantId) {
      setSelectedRestaurantId(lockedRestaurantId);
      setCategoryFilter('ALL');
    } else if (initialRestaurantId) {
      setSelectedRestaurantId(initialRestaurantId);
      setCategoryFilter('ALL');
    }
  }, [initialRestaurantId, lockedRestaurantId]);

  const allFoods = useMemo(() => {
    return allRestaurants.flatMap((r) =>
      r.allMenu.map((item) => ({ ...item, restaurantName: r.name }))
    );
  }, [allRestaurants]);

  const categoryOptionsForFilter = useMemo(() => {
    const names = new Set<string>();
    allFoods.forEach((f) => {
      if (selectedRestaurantId === 'ALL' || f.restaurantId === selectedRestaurantId) {
        names.add(f.rawCategory);
      }
    });
    allCategories.forEach((cat) => {
      if (
        cat.scope === 'restaurant' &&
        (selectedRestaurantId === 'ALL' || cat.restaurantId === selectedRestaurantId)
      ) {
        names.add(cat.sourceName);
      }
    });
    return Array.from(names);
  }, [allFoods, allCategories, selectedRestaurantId]);

  const categoryOptionsForForm = useMemo(() => {
    const targetRest = formState?.restaurantId || allRestaurants[0]?.id;
    const names = new Set<string>();
    allFoods.forEach((f) => {
      if (f.restaurantId === targetRest) names.add(f.rawCategory);
    });
    allCategories.forEach((cat) => {
      if (cat.scope === 'restaurant' && cat.restaurantId === targetRest) {
        names.add(cat.sourceName);
      }
    });
    return Array.from(names);
  }, [formState?.restaurantId, allFoods, allCategories, allRestaurants]);

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allFoods.filter((f) => {
      if (selectedRestaurantId !== 'ALL' && f.restaurantId !== selectedRestaurantId) return false;
      if (categoryFilter !== 'ALL' && f.rawCategory !== categoryFilter && f.c !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'in' && !f.available) return false;
      if (statusFilter === 'out' && f.available) return false;
      if (statusFilter === 'disabled' && f.enabled) return false;
      if (statusFilter === 'review' && !f.needsPriceReview) return false;
      if (!q) return true;
      return `${f.n} ${f.nh || ''} ${f.c} ${f.restaurantName} ${f.description || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allFoods, selectedRestaurantId, categoryFilter, statusFilter, searchQuery]);

  const openAddForm = () => {
    if (!canAddOrDelete) return;
    const defaultRestId =
      lockedRestaurantId ||
      (selectedRestaurantId !== 'ALL'
        ? selectedRestaurantId
        : allRestaurants[0]?.id || 'fv');
    const defaultCat =
      allCategories.find(
        (c) => c.scope === 'restaurant' && c.restaurantId === defaultRestId
      )?.sourceName ||
      categoryOptionsForFilter[0] ||
      'Main Course';

    setFeedback(null);
    setFormState({
      isCustom: true,
      restaurantId: defaultRestId,
      name: '',
      nameHi: '',
      description: '',
      category: defaultCat,
      price: '',
      halfPrice: '',
      discountPrice: '',
      displayPrice: '',
      unit: '',
      stockQty: '',
      imageUrl: '',
      imageChanged: true,
      available: true,
      enabled: true,
      needsPriceReview: false,
      priceNote: '',
    });
  };

  const openEditForm = (item: LiveRestaurantFood) => {
    setFeedback(null);
    setFormState({
      foodDocId: item.foodDocId,
      itemId: String(item.id),
      isCustom: item.isCustom,
      restaurantId: item.restaurantId,
      name: item.n,
      nameHi: item.nh || '',
      description: item.description || '',
      category: item.rawCategory || item.c,
      price: String(item.regularPrice ?? item.f ?? 0),
      halfPrice: item.h ? String(item.h) : '',
      discountPrice: item.discountPrice ? String(item.discountPrice) : '',
      displayPrice:
        isSuperAdmin && (item.rawDisplayPrice ?? item.displayPrice)
          ? String(item.rawDisplayPrice ?? item.displayPrice)
          : '',
      unit: item.u || '',
      stockQty: item.stockQty !== undefined ? String(item.stockQty) : '',
      imageUrl: item.imageUrl || '',
      imageChanged: false,
      available: item.available,
      enabled: item.enabled,
      needsPriceReview: Boolean(item.needsPriceReview),
      priceNote: item.priceNote || '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !canManage) return;
    const effectiveRestId = lockedRestaurantId || formState.restaurantId;
    if (!formState.name.trim()) {
      setFeedback({ type: 'err', text: lang === 'hi' ? 'डिश का नाम आवश्यक है।' : 'Food name is required.' });
      return;
    }
    const parsedPrice = Number(formState.price || 0);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      setFeedback({ type: 'err', text: lang === 'hi' ? 'मान्य कीमत दर्ज करें।' : 'Enter a valid regular price (₹0 – ₹100,000).' });
      return;
    }
    const parsedHalf = formState.halfPrice.trim() ? Number(formState.halfPrice) : undefined;
    const parsedDiscount = formState.discountPrice.trim()
      ? Number(formState.discountPrice)
      : undefined;
    if (
      parsedDiscount !== undefined &&
      (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount >= parsedPrice)
    ) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'डिस्काउंट कीमत नियमित कीमत से कम होनी चाहिए।'
            : 'Discounted price must be lower than regular price.',
      });
      return;
    }
    const effectiveSellingPrice =
      parsedDiscount !== undefined && parsedDiscount > 0 && parsedDiscount < parsedPrice
        ? parsedDiscount
        : parsedPrice;
    const parsedDisplayPrice =
      isSuperAdmin && formState.displayPrice.trim()
        ? Number(formState.displayPrice.trim())
        : undefined;
    if (isSuperAdmin && parsedDisplayPrice !== undefined) {
      if (
        !Number.isFinite(parsedDisplayPrice) ||
        parsedDisplayPrice <= 0 ||
        parsedDisplayPrice > 100000
      ) {
        setFeedback({
          type: 'err',
          text:
            lang === 'hi'
              ? 'मान्य डिस्प्ले कीमत दर्ज करें (₹1 – ₹100,000)।'
              : 'Enter a valid Display Price (₹1 – ₹100,000).',
        });
        return;
      }
      if (
        parsedPrice <= 0 ||
        parsedDisplayPrice <= parsedPrice ||
        parsedDisplayPrice <= effectiveSellingPrice
      ) {
        setFeedback({
          type: 'err',
          text:
            lang === 'hi'
              ? 'डिस्प्ले कीमत (मूल कीमत) सेलिंग कीमत से अधिक होनी चाहिए।'
              : 'Display Price must be higher than the existing Selling Price.',
        });
        return;
      }
    }
    const parsedQty = formState.stockQty.trim() ? Number(formState.stockQty) : undefined;

    setSaving(true);
    setFeedback(null);
    try {
      await upsertRestaurantFood({
        foodDocId: formState.foodDocId,
        itemId: formState.itemId,
        isCustom: formState.isCustom,
        restaurantId: effectiveRestId,
        name: formState.name,
        nameHi: formState.nameHi,
        description: formState.description,
        category: formState.category,
        price: parsedPrice,
        halfPrice: parsedHalf,
        discountPrice: parsedDiscount,
        ...(isSuperAdmin
          ? {
              displayPrice: parsedDisplayPrice,
              hasExplicitDisplayPrice: true,
            }
          : {}),
        unit: formState.unit,
        stockQty: parsedQty,
        imageUrl: formState.imageUrl,
        hasExplicitImageUrl: formState.imageChanged,
        available: formState.available,
        enabled: formState.enabled,
        needsPriceReview: formState.needsPriceReview && parsedPrice === 0,
        priceNote: formState.priceNote,
      });
      setFeedback({
        type: 'ok',
        text: formState.foodDocId
          ? lang === 'hi'
            ? `"${formState.name}" अपडेट हो गया ✓`
            : `Updated "${formState.name}" ✓`
          : lang === 'hi'
          ? `नई डिश "${formState.name}" जुड़ गई ✓`
          : `Added "${formState.name}" ✓`,
      });
      setFormState(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save food item.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (item: LiveRestaurantFood) => {
    setBusyId(item.foodDocId);
    setFeedback(null);
    try {
      await toggleFoodStock(item.restaurantId, item.id, !item.available, item.stockQty);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update dish stock.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEnabled = async (item: LiveRestaurantFood) => {
    if (!isSuperAdmin) return;
    if (lockedRestaurantId && item.restaurantId !== lockedRestaurantId) return;
    setBusyId(item.foodDocId);
    setFeedback(null);
    try {
      await upsertRestaurantFood({
        foodDocId: item.foodDocId,
        itemId: String(item.id),
        isCustom: item.isCustom,
        restaurantId: item.restaurantId,
        name: item.n,
        nameHi: item.nh,
        description: item.description,
        category: item.rawCategory,
        price: item.regularPrice,
        halfPrice: item.h ?? undefined,
        discountPrice: item.discountPrice,
        unit: item.u,
        stockQty: item.stockQty,
        available: item.available,
        enabled: !item.enabled,
        needsPriceReview: item.needsPriceReview,
        priceNote: item.priceNote,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to toggle visibility.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !isSuperAdmin) return;
    if (lockedRestaurantId && confirmDelete.restaurantId !== lockedRestaurantId) return;
    setBusyId(confirmDelete.foodDocId);
    setFeedback(null);
    try {
      await deleteRestaurantFood(confirmDelete.foodDocId, confirmDelete.isCustom);
      setFeedback({
        type: 'ok',
        text: lang === 'hi'
          ? `"${confirmDelete.n}" हटा दिया गया ✓`
          : `Deleted "${confirmDelete.n}" ✓`,
      });
      setConfirmDelete(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete food item.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Restaurant Selector Pills + Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {!lockedRestaurantId ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedRestaurantId('ALL');
                setCategoryFilter('ALL');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                selectedRestaurantId === 'ALL'
                  ? 'bg-[#092C68] text-white'
                  : 'bg-white border border-[#EADFCB] text-[#092C68]'
              }`}
            >
              {lang === 'hi' ? 'सभी रेस्टोरेंट' : 'All Restaurants'} ({allFoods.length})
            </button>

            {allRestaurants.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedRestaurantId(r.id);
                  setCategoryFilter('ALL');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  selectedRestaurantId === r.id
                    ? 'bg-[#092C68] text-white'
                    : 'bg-white border border-[#EADFCB] text-[#092C68]'
                }`}
              >
                {lang === 'hi' ? r.nameHi || r.name : r.name} ({r.allMenu.length})
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs font-bold text-[#092C68] bg-white border border-[#EADFCB] rounded-xl px-3.5 py-2">
            {lang === 'hi' ? 'कुल मेनू डिश:' : 'Menu Items:'} {filteredFoods.length}
          </div>
        )}

        {canAddOrDelete && (
          <button
            type="button"
            onClick={openAddForm}
            className="px-4 py-2.5 rounded-2xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया फूड आइटम जोड़ें' : 'Add Food Item'}</span>
          </button>
        )}
      </div>

      {/* Add / Edit Food Form */}
      {formState && canManage && (Boolean(formState.foodDocId) || canAddOrDelete) && (
        <form
          onSubmit={handleSave}
          className="bg-white border-2 border-[#092C68] rounded-2xl p-4 sm:p-5 space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display font-extrabold text-base text-[#092C68]">
              {formState.foodDocId
                ? lang === 'hi'
                  ? 'डिश संपादित करें'
                  : 'Edit Food Item'
                : lang === 'hi'
                ? 'रेस्टोरेंट में नई डिश जोड़ें'
                : 'Add Food Item to Restaurant'}
            </h4>
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="p-1.5 rounded-lg text-[#666666] hover:bg-[#FFF7E9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!lockedRestaurantId && (
              <div>
                <label className="block text-xs font-bold text-[#092C68] mb-1">
                  {lang === 'hi' ? 'रेस्टोरेंट चुनें *' : 'Restaurant *'}
                </label>
                <select
                  disabled={Boolean(formState.foodDocId)}
                  value={formState.restaurantId}
                  onChange={(e) => setFormState({ ...formState, restaurantId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none disabled:opacity-60"
                >
                  {allRestaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'कैटेगरी' : 'Category'} {isSuperAdmin ? '*' : ''}
              </label>
              {isSuperAdmin ? (
                <>
                  <input
                    type="text"
                    required
                    list="nm-rest-cats"
                    maxLength={80}
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    placeholder="e.g., Pizza, Chinese, Main Course"
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                  <datalist id="nm-rest-cats">
                    {categoryOptionsForForm.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </>
              ) : (
                <div className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-slate-50 text-sm font-semibold text-[#092C68] flex items-center justify-between gap-2">
                  <span className="truncate">{lang === 'hi' ? CAT_HI[formState.category] || formState.category : formState.category}</span>
                  <span className="text-[10px] font-bold text-[#666666] shrink-0">
                    {lang === 'hi' ? 'केवल सुपर एडमिन' : 'Super Admin Only'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'डिश का नाम (English) *' : 'Food Name (English) *'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="e.g., Paneer Tikka Pizza"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={formState.nameHi}
                onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                placeholder="पनीर टिक्का पिज़्ज़ा"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'नियमित / फुल कीमत (₹) *' : 'Regular / Full Price (₹) *'}
              </label>
              <input
                type="number"
                required
                min={0}
                max={100000}
                step="1"
                value={formState.price}
                onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'डिस्काउंट कीमत (₹, वैकल्पिक)' : 'Discounted Price (₹, Optional)'}
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                step="1"
                value={formState.discountPrice}
                onChange={(e) => setFormState({ ...formState, discountPrice: e.target.value })}
                placeholder="Optional offer price"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'हाफ प्लेट कीमत (₹, वैकल्पिक)' : 'Half Price (₹, Optional)'}
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                step="1"
                value={formState.halfPrice}
                onChange={(e) => setFormState({ ...formState, halfPrice: e.target.value })}
                placeholder="Leave blank if Full only"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            {isSuperAdmin && (
              <div className="sm:col-span-2 rounded-xl border border-[#FFD9AE] bg-[#FFF9F0] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-[#092C68]">
                    {lang === 'hi'
                      ? 'डिस्प्ले कीमत / पुरानी कीमत (₹, वैकल्पिक · केवल सुपर एडमिन)'
                      : 'Display Price / Original Price (₹, Optional · Super Admin Only)'}
                  </label>
                  {formState.displayPrice.trim() !== '' && (
                    <button
                      type="button"
                      onClick={() => setFormState({ ...formState, displayPrice: '' })}
                      className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                    >
                      {lang === 'hi' ? 'डिस्प्ले कीमत हटाएँ' : 'Remove Display Price'}
                    </button>
                  )}
                </div>

                <input
                  type="number"
                  min={0}
                  max={100000}
                  step="any"
                  value={formState.displayPrice}
                  onChange={(e) => setFormState({ ...formState, displayPrice: e.target.value })}
                  placeholder={
                    lang === 'hi'
                      ? 'कटी हुई मूल कीमत (जैसे 60) — खाली छोड़ें यदि लागू नहीं है'
                      : 'Strikethrough original price (e.g. 60) — leave blank to disable'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-white text-sm font-semibold text-[#092C68] outline-none focus:border-[#092C68]"
                />

                {(() => {
                  const baseP = Number(formState.price || 0);
                  const discP = formState.discountPrice.trim()
                    ? Number(formState.discountPrice)
                    : undefined;
                  const activeSelling =
                    discP !== undefined && Number.isFinite(discP) && discP > 0 && discP < baseP
                      ? discP
                      : baseP;
                  const typedDisplay = formState.displayPrice.trim();
                  if (!typedDisplay) {
                    return (
                      <p className="text-[11px] text-[#666666]">
                        {lang === 'hi'
                          ? 'यह आपकी मौजूदा सेलिंग कीमत को नहीं बदलता। ग्राहक को कटी हुई कीमत और बचत % दिखने के लिए सेलिंग कीमत से अधिक मान दर्ज करें।'
                          : 'Does not modify the selling price. Enter an amount higher than the selling price to display strikethrough MRP & % OFF.'}
                      </p>
                    );
                  }
                  const metrics = getDisplayPriceMetrics(Number(typedDisplay), activeSelling);
                  if (!metrics || baseP <= 0 || Number(typedDisplay) <= baseP) {
                    return (
                      <p className="text-[11px] font-bold text-red-700">
                        {lang === 'hi'
                          ? `अमान्य मान: डिस्प्ले कीमत, सेलिंग कीमत (₹${formatRupeeAmount(activeSelling)}) से अधिक होनी चाहिए।`
                          : `Invalid: Display Price must be greater than Selling Price (₹${formatRupeeAmount(activeSelling)}).`}
                      </p>
                    );
                  }
                  return (
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-extrabold">
                        {metrics.discountPercent}% OFF
                      </span>
                      <span className="font-bold text-emerald-800">
                        {lang === 'hi'
                          ? `ग्राहक बचत: ₹${formatRupeeAmount(metrics.savedAmount)}`
                          : `Customer saves ₹${formatRupeeAmount(metrics.savedAmount)}`}
                      </span>
                      <span className="text-[#666666]">
                        (
                        <span className="line-through">
                          ₹{formatRupeeAmount(metrics.displayPrice)}
                        </span>{' '}
                        → <strong className="text-[#092C68]">₹{formatRupeeAmount(metrics.sellingPrice)}</strong>
                        )
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {isSuperAdmin
                  ? lang === 'hi'
                    ? 'मात्रा / स्टॉक (वैकल्पिक)'
                    : 'Unit / Stock Qty (Optional)'
                  : lang === 'hi'
                  ? 'स्टॉक मात्रा (वैकल्पिक)'
                  : 'Stock Quantity (Optional)'}
              </label>
              {isSuperAdmin ? (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.unit}
                    onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                    placeholder="6 pcs / Plate"
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={formState.stockQty}
                    onChange={(e) => setFormState({ ...formState, stockQty: e.target.value })}
                    placeholder="Qty"
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={formState.stockQty}
                    onChange={(e) => setFormState({ ...formState, stockQty: e.target.value })}
                    placeholder={lang === 'hi' ? 'स्टॉक संख्या (Qty)' : 'Stock Qty'}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
                  />
                  {formState.unit && (
                    <span className="px-2.5 py-2 rounded-xl border border-[#EADFCB] bg-slate-50 text-xs font-semibold text-[#666666] shrink-0">
                      {formState.unit}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              {lang === 'hi' ? 'विवरण (वैकल्पिक)' : 'Dish Description (Optional)'}
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder="Ingredients, spice level, or serving details..."
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
            />
          </div>

          {isSuperAdmin ? (
            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'डिश इमेज' : 'Food Item Image'}
              folder="foods"
              entityKey={`${formState.restaurantId}_${formState.itemId || formState.name || 'food'}`}
              value={formState.imageUrl}
              onChange={(url) =>
                setFormState({ ...formState, imageUrl: url, imageChanged: true })
              }
            />
          ) : (
            <div className="rounded-xl border border-[#EADFCB] bg-[#FFF7E9]/70 p-3 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white border border-[#EADFCB] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                {formState.imageUrl ? (
                  <img
                    src={formState.imageUrl}
                    alt={formState.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-lg">🍽️</span>
                )}
              </div>
              <div className="text-xs text-[#666666]">
                <div className="font-bold text-[#092C68]">
                  {lang === 'hi' ? 'डिश इमेज (केवल देखने के लिए)' : 'Product Image (View Only)'}
                </div>
                <div>
                  {lang === 'hi'
                    ? 'उत्पाद की फोटो केवल नागरी मार्ट सुपर एडमिन द्वारा बदली या अपलोड की जा सकती है।'
                    : 'Product images can only be uploaded or changed by Nagri Mart Super Admin.'}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
              <input
                type="checkbox"
                checked={formState.available}
                onChange={(e) => setFormState({ ...formState, available: e.target.checked })}
                className="w-4 h-4 accent-[#092C68]"
              />
              <span>{lang === 'hi' ? 'उपलब्ध (In Stock)' : 'Available (In Stock)'}</span>
            </label>
            {isSuperAdmin && (
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.enabled}
                  onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                  className="w-4 h-4 accent-[#092C68]"
                />
                <span>{lang === 'hi' ? 'मेनू पर दिखाएँ (Enabled)' : 'Enabled on Menu'}</span>
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="px-4 py-2 rounded-xl border border-[#EADFCB] bg-white text-xs font-bold text-[#666666] cursor-pointer"
            >
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? (lang === 'hi' ? 'सेव हो रहा है...' : 'Saving...') : (lang === 'hi' ? 'डिश सेव करें' : 'Save Food Item')}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-6">
            <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'डिश का नाम खोजें...' : 'Search food dishes...'}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी कैटेगरी' : 'All Categories'}</option>
              {categoryOptionsForFilter.map((c) => (
                <option key={c} value={c}>
                  {lang === 'hi' ? CAT_HI[c] || c : c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'in' | 'out' | 'disabled' | 'review')
              }
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            >
              <option value="all">{lang === 'hi' ? 'सभी स्थितियाँ' : 'All Statuses'}</option>
              <option value="in">{lang === 'hi' ? 'उपलब्ध' : 'Available Only'}</option>
              <option value="out">{lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock Only'}</option>
              <option value="disabled">{lang === 'hi' ? 'निष्क्रिय' : 'Disabled Only'}</option>
              <option value="review">{lang === 'hi' ? 'कीमत समीक्षा' : 'Needs Price Review'}</option>
            </select>
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {isSuperAdmin && confirmDelete && (
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-red-900">
            <span className="font-bold">
              {lang === 'hi' ? 'डिश हटाने की पुष्टि करें: ' : 'Confirm Delete Dish: '}
            </span>
            <span>"{confirmDelete.n}"</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-bold text-[#092C68] cursor-pointer"
            >
              {lang === 'hi' ? 'नहीं' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={busyId === confirmDelete.foodDocId}
              onClick={() => void handleDelete()}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {lang === 'hi' ? 'हाँ, हटाएँ' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Food Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {filteredFoods.length === 0 ? (
          <div className="lg:col-span-2 bg-white border border-[#EADFCB] rounded-2xl p-8 text-center text-sm text-[#666666]">
            {lang === 'hi' ? 'कोई डिश नहीं मिली।' : 'No food items match this filter.'}
          </div>
        ) : (
          filteredFoods.map((item) => {
            const isBusy = busyId === item.foodDocId;
            return (
              <div
                key={item.foodDocId}
                className={`bg-white border rounded-2xl p-3 sm:p-4 flex items-center justify-between gap-3 ${
                  !item.enabled
                    ? 'border-slate-300 bg-slate-50/70 opacity-85'
                    : item.available
                    ? 'border-[#EADFCB]'
                    : 'border-red-300 bg-red-50/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-14 rounded-xl bg-white border border-[#EADFCB] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.n}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-contain ${
                          item.available ? '' : 'grayscale opacity-60'
                        }`}
                      />
                    ) : (
                      <span className="text-xl">🍽️</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display font-bold text-sm sm:text-base text-[#092C68] truncate">
                        {lang === 'hi' ? item.nh || item.n : item.n}
                      </span>
                      {item.needsPriceReview && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Price Review
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#666666] mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#FF8500]">{item.restaurantName}</span>
                      <span>· {lang === 'hi' ? CAT_HI[item.c] || item.c : item.c}</span>
                      {item.h ? (
                        <span className="font-bold text-[#092C68] tabular-nums">
                          · Half ₹{item.h} / Full ₹{item.f ?? item.regularPrice}
                        </span>
                      ) : item.discountPrice ? (
                        <span className="font-bold text-emerald-700 tabular-nums">
                          · ₹{item.discountPrice}{' '}
                          <span className="line-through text-[#888] font-normal">
                            ₹{item.regularPrice}
                          </span>
                        </span>
                      ) : (
                        <span className="font-bold text-[#092C68] tabular-nums">
                          · {item.f !== null && item.f !== undefined ? `₹${item.regularPrice}` : 'Price TBD'}
                        </span>
                      )}
                      {isSuperAdmin && (() => {
                        const dm = getDisplayPriceMetrics(item.displayPrice, item.f);
                        if (!dm) return null;
                        return (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold tabular-nums">
                            <span className="line-through text-[#777]">₹{formatRupeeAmount(dm.displayPrice)}</span>
                            <span>· {dm.discountPercent}% OFF</span>
                          </span>
                        );
                      })()}
                      {item.stockQty !== undefined && (
                        <span className="px-1.5 py-0.5 rounded bg-[#FFF7E9] border border-[#EADFCB] text-[10px] font-bold text-[#092C68] tabular-nums">
                          {lang === 'hi' ? 'स्टॉक:' : 'Qty:'} {item.stockQty}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleStock(item)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                      item.available
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-red-600 hover:bg-red-700 text-white'
                    }`}
                  >
                    {item.available ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{item.available ? 'In Stock' : 'Out'}</span>
                  </button>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleEnabled(item)}
                      title={item.enabled ? 'Disable (hide)' : 'Enable (show)'}
                      className={`p-1.5 rounded-xl border text-xs cursor-pointer ${
                        item.enabled
                          ? 'border-[#EADFCB] bg-white text-[#092C68]'
                          : 'border-amber-300 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {item.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  )}

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      title="Edit food item"
                      className="p-1.5 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-[#092C68] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}

                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(item)}
                      title="Delete food item"
                      className="p-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
