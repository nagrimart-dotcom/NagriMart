import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  Edit3,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { LangCode } from '../../contexts/AuthContext';
import { LiveFoodAddon, useStoreConfig } from '../../contexts/StoreConfigContext';
import { DEFAULT_BISLERI_IMAGE_URL } from '../../data/foodAddonsData';
import { ImageUploadField } from './ImageUploadField';

interface AdminFoodAddonsManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
  lockedRestaurantId?: string;
}

interface AddonFormState {
  addonId?: string;
  name: string;
  nameHi: string;
  brand: string;
  size: string;
  category: string;
  price: string;
  imageUrl: string;
  isActive: boolean;
  stockQty: string;
  allowAllRestaurants: boolean;
  allowedRestaurantIds: string[];
}

export function AdminFoodAddonsManager({
  lang,
  isSuperAdmin,
  lockedRestaurantId,
}: AdminFoodAddonsManagerProps) {
  const {
    allFoodAddons,
    allRestaurants,
    getAddonStateForRestaurant,
    upsertFoodAddon,
    deleteFoodAddon,
    setRestaurantAddonAvailability,
  } = useStoreConfig();

  const isPartnerScoped = Boolean(lockedRestaurantId) && !isSuperAdmin;

  const [editingForm, setEditingForm] = useState<AddonFormState | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  const visibleRestaurants = useMemo(() => {
    if (lockedRestaurantId) {
      return allRestaurants.filter((r) => r.id === lockedRestaurantId);
    }
    return allRestaurants;
  }, [allRestaurants, lockedRestaurantId]);

  const openCreateForm = () => {
    if (!isSuperAdmin) return;
    setFeedback(null);
    setEditingForm({
      name: '',
      nameHi: '',
      brand: '',
      size: '1 Litre',
      category: 'Restaurant Add-on',
      price: '20',
      imageUrl: DEFAULT_BISLERI_IMAGE_URL,
      isActive: true,
      stockQty: '100',
      allowAllRestaurants: true,
      allowedRestaurantIds: [],
    });
  };

  const openEditForm = (addon: LiveFoodAddon) => {
    if (!isSuperAdmin) return;
    setFeedback(null);
    setEditingForm({
      addonId: addon.addonId,
      name: addon.name,
      nameHi: addon.nameHi || '',
      brand: addon.brand,
      size: addon.size,
      category: addon.category || 'Restaurant Add-on',
      price: String(addon.price),
      imageUrl: addon.imageUrl || DEFAULT_BISLERI_IMAGE_URL,
      isActive: addon.isActive,
      stockQty: String(addon.stockQty),
      allowAllRestaurants: addon.allowAllRestaurants,
      allowedRestaurantIds: [...addon.allowedRestaurantIds],
    });
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !editingForm) return;
    setFeedback(null);

    const parsedPrice = Number(editingForm.price);
    const parsedStock = Number(editingForm.stockQty);
    if (!editingForm.name.trim() || !editingForm.brand.trim() || !editingForm.size.trim()) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'नाम, ब्रांड और साइज़ भरना ज़रूरी है।'
            : 'Product name, brand, and size are required.',
      });
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 10000) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया सही विक्रय मूल्य (₹0 - ₹10000) दर्ज करें।'
            : 'Please enter a valid selling price (₹0 – ₹10000).',
      });
      return;
    }

    setBusyKey('save_form');
    try {
      await upsertFoodAddon({
        addonId: editingForm.addonId,
        name: editingForm.name.trim(),
        nameHi: editingForm.nameHi.trim(),
        brand: editingForm.brand.trim(),
        size: editingForm.size.trim(),
        category: editingForm.category.trim() || 'Restaurant Add-on',
        price: parsedPrice,
        imageUrl: editingForm.imageUrl.trim(),
        hasExplicitImageUrl: true,
        isActive: editingForm.isActive,
        stockQty: Number.isFinite(parsedStock) ? Math.max(0, Math.round(parsedStock)) : 100,
        allowAllRestaurants: editingForm.allowAllRestaurants,
        allowedRestaurantIds: editingForm.allowedRestaurantIds,
      });
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? 'फ़ूड ऐड-ऑन सफलतापूर्वक सेव हो गया।'
            : 'Food add-on saved and synced live.',
      });
      setEditingForm(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save add-on.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleGlobalActive = async (addon: LiveFoodAddon) => {
    if (!isSuperAdmin) return;
    setBusyKey(`active_${addon.addonId}`);
    setFeedback(null);
    try {
      await upsertFoodAddon({
        addonId: addon.addonId,
        name: addon.name,
        nameHi: addon.nameHi,
        brand: addon.brand,
        size: addon.size,
        category: addon.category,
        price: addon.price,
        imageUrl: addon.imageUrl,
        hasExplicitImageUrl: true,
        isActive: !addon.isActive,
        stockQty: addon.stockQty,
        allowAllRestaurants: addon.allowAllRestaurants,
        allowedRestaurantIds: addon.allowedRestaurantIds,
        sortOrder: addon.sortOrder,
      });
      setFeedback({
        type: 'ok',
        text: !addon.isActive
          ? lang === 'hi'
            ? `${addon.name} अब सक्रिय है।`
            : `${addon.name} activated.`
          : lang === 'hi'
          ? `${addon.name} निष्क्रिय किया गया।`
          : `${addon.name} deactivated.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update status.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteAddon = async (addon: LiveFoodAddon) => {
    if (!isSuperAdmin) return;
    setBusyKey(`del_${addon.addonId}`);
    setFeedback(null);
    try {
      await deleteFoodAddon(addon.addonId, addon.isBuiltin);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${addon.name} हटाया गया।`
            : `${addon.name} removed.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete add-on.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleRestaurantState = async (
    restaurantId: string,
    addonId: string,
    nextAvailable: boolean,
    explicitStock?: number
  ) => {
    const key = `rest_${restaurantId}_${addonId}`;
    setBusyKey(key);
    setFeedback(null);
    try {
      await setRestaurantAddonAvailability(
        restaurantId,
        addonId,
        nextAvailable,
        explicitStock
      );
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? 'रेस्टोरेंट ऐड-ऑन स्थिति अपडेट हो गई।'
            : 'Restaurant add-on availability updated.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update restaurant availability.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-[14px] bg-[#E8F4FF] dark:bg-[#1B2D4E] text-[#1685E8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
              {isPartnerScoped
                ? lang === 'hi'
                  ? 'पानी की बोतल ऐड-ऑन (उपलब्धता व स्टॉक)'
                  : 'Water Bottle Add-ons (Availability & Stock)'
                : lang === 'hi'
                ? 'फ़ूड ऐड-ऑन (यूनिवर्सल पानी की बोतल)'
                : 'Food Add-ons (Universal Water Bottle)'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5 leading-relaxed">
              {isPartnerScoped
                ? lang === 'hi'
                  ? 'मूल्य, ब्रांड और फ़ोटो सुपर एडमिन द्वारा नियंत्रित हैं। आप केवल अपने रेस्टोरेंट में इसकी उपलब्धता व स्टॉक बदल सकते हैं।'
                  : 'Price, brand, product name, size, and image are managed centrally by Super Admin. You can control availability and stock for your restaurant below.'
                : lang === 'hi'
                ? 'कार्ट में "Complete Your Meal" के रूप में केवल रेस्टोरेंट फूड ऑर्डर के साथ दिखता है। किराना या डेयरी के साथ कभी नहीं दिखता।'
                : 'Shown in the cart under "Complete Your Meal" strictly for restaurant food orders — never on grocery or dairy orders.'}
            </p>
          </div>
        </div>

        {isSuperAdmin && !isPartnerScoped && (
          <button
            type="button"
            onClick={openCreateForm}
            className="px-4 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नई पानी की बोतल जोड़ें' : 'Add Water Bottle'}</span>
          </button>
        )}
      </div>

      {isPartnerScoped && (
        <div className="bg-[#F7E8CC]/70 dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] rounded-[16px] px-4 py-3 flex items-center gap-2.5 text-xs text-[#092558] dark:text-amber-200">
          <Lock className="w-4 h-4 text-[#FF8500] shrink-0" />
          <span>
            {lang === 'hi'
              ? 'कीमत, ब्रांड, साइज़ और प्रोडक्ट इमेज केवल सुपर एडमिन बदल सकते हैं।'
              : 'Central selling price, brand, product name, size, and image are locked to Super Admin.'}
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`px-4 py-3 rounded-[16px] border text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Super Admin Create / Edit Form */}
      {isSuperAdmin && editingForm && (
        <form
          onSubmit={handleSaveForm}
          className="bg-white dark:bg-[#131C2E] border-2 border-[#092558] dark:border-[#D4A44A] rounded-[22px] p-4 sm:p-5 space-y-4 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
              {editingForm.addonId
                ? lang === 'hi'
                  ? 'ऐड-ऑन उत्पाद संपादित करें'
                  : 'Edit Add-on Product'
                : lang === 'hi'
                ? 'नया ब्रांडेड पानी बोतल ऐड-ऑन जोड़ें'
                : 'Add New Branded Water Bottle Add-on'}
            </h4>
            <button
              type="button"
              onClick={() => setEditingForm(null)}
              className="p-1.5 rounded-full hover:bg-[#FAF6EF] dark:hover:bg-[#182235] text-slate-500 cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'उत्पाद का नाम*' : 'Product Name*'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editingForm.name}
                onChange={(e) => setEditingForm((f) => (f ? { ...f, name: e.target.value } : f))}
                placeholder="e.g., Bisleri Packaged Drinking Water"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'हिंदी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={editingForm.nameHi}
                onChange={(e) => setEditingForm((f) => (f ? { ...f, nameHi: e.target.value } : f))}
                placeholder="बिसलेरी पैकेज्ड ड्रिंकिंग वाटर"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'ब्रांड*' : 'Brand*'}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={editingForm.brand}
                onChange={(e) => setEditingForm((f) => (f ? { ...f, brand: e.target.value } : f))}
                placeholder="Bisleri / Kinley / Aquafina"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'बोतल साइज़*' : 'Bottle Size*'}
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={editingForm.size}
                onChange={(e) => setEditingForm((f) => (f ? { ...f, size: e.target.value } : f))}
                placeholder="1 Litre / 500 ml"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विक्रय मूल्य (₹)*' : 'Selling Price (₹)*'}
              </label>
              <input
                type="number"
                required
                min={0}
                max={10000}
                step="0.01"
                value={editingForm.price}
                onChange={(e) => setEditingForm((f) => (f ? { ...f, price: e.target.value } : f))}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'ग्लोबल स्टॉक मात्रा' : 'Global Stock Qty'}
              </label>
              <input
                type="number"
                required
                min={0}
                max={100000}
                value={editingForm.stockQty}
                onChange={(e) => setEditingForm((f) => (f ? { ...f, stockQty: e.target.value } : f))}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558]"
              />
            </div>
          </div>

          <ImageUploadField
            lang={lang}
            label={lang === 'hi' ? 'उत्पाद फ़ोटो (रियल बोतल इमेज)' : 'Product Photograph (Actual Bottle)'}
            folder="addons"
            entityKey={editingForm.addonId || editingForm.brand || 'water_bottle'}
            value={editingForm.imageUrl}
            onChange={(nextUrl) =>
              setEditingForm((f) =>
                f
                  ? {
                      ...f,
                      imageUrl: nextUrl || DEFAULT_BISLERI_IMAGE_URL,
                    }
                  : f
              )
            }
          />

          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'या इमेज पाथ / URL दर्ज करें' : 'Or Image Path / HTTPS URL'}
            </label>
            <input
              type="text"
              maxLength={1000}
              value={editingForm.imageUrl}
              onChange={(e) => setEditingForm((f) => (f ? { ...f, imageUrl: e.target.value } : f))}
              placeholder={DEFAULT_BISLERI_IMAGE_URL}
              className="w-full px-3.5 py-2 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none"
            />
          </div>

          <div className="p-3.5 rounded-[16px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#092558] dark:text-white">
                {lang === 'hi' ? 'रेस्टोरेंट पात्रता (Eligibility)' : 'Restaurant Eligibility Control'}
              </span>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingForm.isActive}
                  onChange={(e) =>
                    setEditingForm((f) => (f ? { ...f, isActive: e.target.checked } : f))
                  }
                  className="w-4 h-4 accent-[#16A34A]"
                />
                <span>{lang === 'hi' ? 'सक्रिय (Active)' : 'Product Active'}</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer text-[#092558] dark:text-slate-200">
                <input
                  type="radio"
                  name="addon_rest_scope"
                  checked={editingForm.allowAllRestaurants}
                  onChange={() =>
                    setEditingForm((f) => (f ? { ...f, allowAllRestaurants: true } : f))
                  }
                />
                <span>
                  {lang === 'hi'
                    ? 'सभी रेस्टोरेंट (मौजूदा और नए)'
                    : 'All Restaurants (Universal)'}
                </span>
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer text-[#092558] dark:text-slate-200">
                <input
                  type="radio"
                  name="addon_rest_scope"
                  checked={!editingForm.allowAllRestaurants}
                  onChange={() =>
                    setEditingForm((f) => (f ? { ...f, allowAllRestaurants: false } : f))
                  }
                />
                <span>
                  {lang === 'hi' ? 'केवल चुने गए रेस्टोरेंट' : 'Selected Restaurants Only'}
                </span>
              </label>
            </div>

            {!editingForm.allowAllRestaurants && (
              <div className="flex flex-wrap gap-2 pt-1">
                {allRestaurants.map((rest) => {
                  const checked = editingForm.allowedRestaurantIds.includes(rest.id);
                  return (
                    <label
                      key={rest.id}
                      className={`px-3 py-1.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        checked
                          ? 'bg-[#0A2558] text-white border-[#0A2558]'
                          : 'bg-white dark:bg-[#0C1322] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() =>
                          setEditingForm((f) => {
                            if (!f) return f;
                            const next = checked
                              ? f.allowedRestaurantIds.filter((id) => id !== rest.id)
                              : [...f.allowedRestaurantIds, rest.id];
                            return { ...f, allowedRestaurantIds: next };
                          })
                        }
                      />
                      <span>{lang === 'hi' ? rest.nameHi || rest.name : rest.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingForm(null)}
              className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyKey === 'save_form'}
              className="px-5 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>
                {busyKey === 'save_form'
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'सेव करें'
                  : 'Save Add-on'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* List of Add-on Products */}
      <div className="space-y-4">
        {allFoodAddons.map((addon) => (
          <div
            key={addon.addonId}
            className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[22px] p-4 sm:p-5 space-y-4 shadow-sm"
          >
            {/* Central Product Summary Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-16 rounded-[14px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] p-1 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src={addon.imageUrl || DEFAULT_BISLERI_IMAGE_URL}
                    alt={addon.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-[#E8F4FF] dark:bg-[#1B2D4E] text-[#092558] dark:text-[#60A5FA] text-[10px] font-extrabold uppercase">
                      {addon.brand}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-bold text-[#092558] dark:text-slate-200">
                      {addon.size}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        addon.isActive
                          ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                          : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {addon.isActive
                        ? lang === 'hi'
                          ? 'सक्रिय'
                          : 'ACTIVE'
                        : lang === 'hi'
                        ? 'निष्क्रिय'
                        : 'INACTIVE'}
                    </span>
                  </div>
                  <div className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                    {lang === 'hi' ? addon.nameHi || addon.name : addon.name}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span className="font-extrabold text-[#092558] dark:text-white">
                      ₹{addon.price}
                    </span>
                    <span>· {addon.category}</span>
                    <span>
                      · {lang === 'hi' ? 'ग्लोबल स्टॉक:' : 'Global Stock:'}{' '}
                      <b className="text-[#092558] dark:text-white">{addon.stockQty}</b>
                    </span>
                    <span>
                      ·{' '}
                      {addon.allowAllRestaurants
                        ? lang === 'hi'
                          ? 'सभी रेस्टोरेंट के लिए पात्र'
                          : 'Universal (All Restaurants)'
                        : lang === 'hi'
                        ? `${addon.allowedRestaurantIds.length} रेस्टोरेंट तक सीमित`
                        : `Restricted (${addon.allowedRestaurantIds.length} restaurants)`}
                    </span>
                  </div>
                </div>
              </div>

              {isSuperAdmin && !isPartnerScoped && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyKey === `active_${addon.addonId}`}
                    onClick={() => void handleToggleGlobalActive(addon)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                      addon.isActive
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-[#182235] border-[#EAE4D8] dark:border-[#22304A] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {addon.isActive ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{addon.isActive ? 'Deactivate' : 'Activate'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(addon)}
                    className="px-3.5 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558] text-[#092558] dark:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'बदलें' : 'Edit'}</span>
                  </button>

                  {!addon.isBuiltin && (
                    <button
                      type="button"
                      disabled={busyKey === `del_${addon.addonId}`}
                      onClick={() => void handleDeleteAddon(addon)}
                      className="px-3 py-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-red-950/30 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'हटाएँ' : 'Delete'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Per-Restaurant Availability & Stock Table */}
            <div className="pt-3 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8] inline-flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-[#FF8500]" />
                  <span>
                    {isPartnerScoped
                      ? lang === 'hi'
                        ? 'मेरे रेस्टोरेंट में उपलब्धता और स्टॉक'
                        : 'Availability & Stock at Your Restaurant'
                      : lang === 'hi'
                      ? 'रेस्टोरेंट-वार उपलब्धता नियंत्रण'
                      : 'Restaurant-Wise Availability Control'}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {visibleRestaurants.map((rest) => {
                  const resolved = getAddonStateForRestaurant(rest.id, addon.addonId);
                  if (!resolved) return null;
                  const draftKey = `${rest.id}__${addon.addonId}`;
                  const draftVal =
                    stockDrafts[draftKey] !== undefined
                      ? stockDrafts[draftKey]
                      : String(resolved.restaurantStockQty);
                  const rowBusy = busyKey === `rest_${rest.id}_${addon.addonId}`;

                  return (
                    <div
                      key={rest.id}
                      className="p-3 rounded-[16px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-sm text-[#092558] dark:text-white truncate">
                            {lang === 'hi' ? rest.nameHi || rest.name : rest.name}
                          </span>
                          {!resolved.isEligibleForRestaurant && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                              {lang === 'hi' ? 'पात्र नहीं (Super Admin)' : 'Restricted'}
                            </span>
                          )}
                          {rest.isCustom && !resolved.restaurantAvailable && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-[#0C1322] text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                              {lang === 'hi' ? 'पुष्टि लंबित' : 'Awaiting Confirmation'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] mt-0.5 tabular-nums">
                          {resolved.canOrderForRestaurant ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              {lang === 'hi'
                                ? `ग्राहकों को उपलब्ध (${resolved.effectiveStockQty} स्टॉक)`
                                : `Visible to customers (Stock: ${resolved.effectiveStockQty})`}
                            </span>
                          ) : (
                            <span>
                              {!addon.isActive
                                ? lang === 'hi'
                                  ? 'सुपर एडमिन द्वारा बंद'
                                  : 'Hidden (Deactivated by Super Admin)'
                                : !resolved.isEligibleForRestaurant
                                ? lang === 'hi'
                                  ? 'पात्रता में नहीं'
                                  : 'Hidden (Not eligible)'
                                : !resolved.restaurantAvailable
                                ? lang === 'hi'
                                  ? 'रेस्टोरेंट में अनुपलब्ध'
                                  : 'Unavailable at restaurant'
                                : lang === 'hi'
                                ? 'स्टॉक 0 है'
                                : 'Out of stock (0)'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center gap-1 bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] rounded-full px-2 py-1">
                          <span className="text-[10px] font-bold text-slate-500 pl-1">
                            {lang === 'hi' ? 'स्टॉक' : 'Qty'}
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={draftVal}
                            onChange={(e) =>
                              setStockDrafts((prev) => ({
                                ...prev,
                                [draftKey]: e.target.value,
                              }))
                            }
                            className="w-14 bg-transparent text-xs font-bold text-center text-[#092558] dark:text-white outline-none tabular-nums"
                          />
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => {
                              const parsed = Number(draftVal);
                              const safeQty = Number.isFinite(parsed)
                                ? Math.max(0, Math.round(parsed))
                                : resolved.restaurantStockQty;
                              void handleToggleRestaurantState(
                                rest.id,
                                addon.addonId,
                                resolved.restaurantAvailable,
                                safeQty
                              );
                            }}
                            className="px-2 py-0.5 rounded-full bg-[#0A2558] text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            {lang === 'hi' ? 'सेव' : 'Save'}
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() =>
                            void handleToggleRestaurantState(
                              rest.id,
                              addon.addonId,
                              !resolved.restaurantAvailable
                            )
                          }
                          className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 ${
                            resolved.restaurantAvailable
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-slate-200 dark:bg-[#0C1322] hover:bg-slate-300 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            {resolved.restaurantAvailable
                              ? lang === 'hi'
                                ? 'उपलब्ध'
                                : 'Available'
                              : lang === 'hi'
                              ? 'बंद'
                              : 'Unavailable'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
