import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  MapPin,
  Phone,
  Plus,
  Trash2,
  Utensils,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import { LiveRestaurant, RestaurantFoodType, useStoreConfig } from '../../contexts/StoreConfigContext';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';
import { RestaurantTimingsSection } from './RestaurantTimingsSection';

interface AdminRestaurantManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
  onManageFood: (restaurantId: string) => void;
}

interface RestaurantFormState {
  restaurantId?: string;
  isCustom: boolean;
  name: string;
  nameHi: string;
  description: string;
  phone: string;
  address: string;
  logoUrl: string;
  logoChanged: boolean;
  coverImageUrl: string;
  coverChanged: boolean;
  isOpen: boolean;
  enabled: boolean;
  foodType: RestaurantFoodType;
  sortOrder: string;
  commissionRate: string;
}

export function AdminRestaurantManager({
  lang,
  isSuperAdmin,
  onManageFood,
}: AdminRestaurantManagerProps) {
  const {
    allRestaurants,
    upsertRestaurant,
    toggleRestaurantOpen,
    deleteRestaurant,
  } = useStoreConfig();

  const [formState, setFormState] = useState<RestaurantFormState | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LiveRestaurant | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const closeForm = () => {
    setFormState(null);
    setAnchorEl(null);
    setFormError(null);
  };

  const openAddForm = (e?: React.MouseEvent<HTMLButtonElement>) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDelete(null);
    setAnchorEl(e?.currentTarget || null);
    setFormState({
      isCustom: true,
      name: '',
      nameHi: '',
      description: '',
      phone: '',
      address: '',
      logoUrl: '',
      logoChanged: true,
      coverImageUrl: '',
      coverChanged: true,
      isOpen: true,
      enabled: true,
      foodType: 'veg',
      sortOrder: String(allRestaurants.length + 1),
      commissionRate: '',
    });
  };

  const openEditForm = (r: LiveRestaurant, e?: React.MouseEvent<HTMLButtonElement>) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDelete(null);
    const cardEl = (e?.currentTarget.closest('[data-admin-card]') as HTMLElement | null) || e?.currentTarget || null;
    setAnchorEl(cardEl);
    setFormState({
      restaurantId: r.id,
      isCustom: r.isCustom,
      name: r.name,
      nameHi: r.nameHi || '',
      description: r.description || '',
      phone: r.phone || '',
      address: r.address || '',
      logoUrl: r.logo || '',
      logoChanged: false,
      coverImageUrl: r.coverImageUrl || '',
      coverChanged: false,
      isOpen: r.isOpen,
      enabled: r.enabled,
      foodType: r.foodType || 'veg',
      sortOrder: String(r.sortOrder),
      commissionRate:
        r.commissionRate !== undefined ? String(r.commissionRate) : '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !isSuperAdmin) return;
    if (!formState.name.trim()) {
      setFormError(lang === 'hi' ? 'रेस्टोरेंट का नाम आवश्यक है।' : 'Restaurant name is required.');
      return;
    }

    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const parsedComm =
        formState.commissionRate.trim() !== '' && Number.isFinite(Number(formState.commissionRate))
          ? Math.max(0, Math.min(100, Number(formState.commissionRate)))
          : undefined;
      await upsertRestaurant({
        restaurantId: formState.restaurantId,
        isCustom: formState.isCustom,
        name: formState.name,
        nameHi: formState.nameHi,
        description: formState.description,
        phone: formState.phone,
        address: formState.address,
        logoUrl: formState.logoUrl,
        hasExplicitLogoUrl: formState.logoChanged,
        coverImageUrl: formState.coverImageUrl,
        hasExplicitCoverUrl: formState.coverChanged,
        isOpen: formState.isOpen,
        enabled: formState.enabled,
        foodType: formState.foodType,
        sortOrder: Number(formState.sortOrder) || 10,
        ...(parsedComm !== undefined ? { commissionRate: parsedComm } : {}),
      });
      setFeedback({
        type: 'ok',
        text: formState.restaurantId
          ? lang === 'hi'
            ? `"${formState.name}" अपडेट हो गया ✓`
            : `Updated "${formState.name}" ✓`
          : lang === 'hi'
          ? `नया रेस्टोरेंट "${formState.name}" जुड़ गया ✓`
          : `Added restaurant "${formState.name}" ✓`,
      });
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save restaurant.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOpen = async (r: LiveRestaurant) => {
    setBusyId(r.id);
    setFeedback(null);
    try {
      await toggleRestaurantOpen(r.id, !r.isOpen);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update open status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEnabled = async (r: LiveRestaurant) => {
    if (!isSuperAdmin) return;
    setBusyId(r.id);
    setFeedback(null);
    try {
      await upsertRestaurant({
        restaurantId: r.id,
        isCustom: r.isCustom,
        name: r.name,
        nameHi: r.nameHi,
        description: r.description,
        phone: r.phone,
        address: r.address,
        isOpen: r.isOpen,
        enabled: !r.enabled,
        foodType: r.foodType,
        sortOrder: r.sortOrder,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to toggle restaurant visibility.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (target: LiveRestaurant) => {
    if (!isSuperAdmin) return;
    setBusyId(target.id);
    setFeedback(null);
    try {
      await deleteRestaurant(target.id, target.isCustom);
      setFeedback({
        type: 'ok',
        text: lang === 'hi'
          ? `"${target.name}" हटा दिया गया ✓`
          : `Deleted "${target.name}" ✓`,
      });
      setConfirmDelete(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete restaurant.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
            {lang === 'hi'
              ? `रेस्टोरेंट प्रबंधन (${allRestaurants.length})`
              : `Restaurant Management (${allRestaurants.length})`}
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
            {lang === 'hi'
              ? 'नए रेस्टोरेंट जोड़ें, लोगो/कवर इमेज बदलें, और खोलने/बंद करने की स्थिति नियंत्रित करें।'
              : 'Add restaurants, edit logos & cover photos, toggle open/closed status, or manage their food menus.'}
          </p>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={(e) => openAddForm(e)}
            className="px-5 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया रेस्टोरेंट जोड़ें' : 'Add New Restaurant'}</span>
          </button>
        )}
      </div>

      {isSuperAdmin && (
        <RestaurantTimingsSection
          lang={lang}
          restaurants={allRestaurants}
        />
      )}

      {feedback && (
        <p
          className={`text-xs font-semibold px-3.5 py-2.5 rounded-2xl border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <ContextualEditPopover
        isOpen={Boolean(formState && isSuperAdmin)}
        anchorEl={anchorEl}
        widthPx={640}
        onClose={closeForm}
        title={
          formState?.restaurantId
            ? lang === 'hi'
              ? 'रेस्टोरेंट संपादित करें'
              : 'Edit Restaurant'
            : lang === 'hi'
            ? 'नया रेस्टोरेंट जोड़ें'
            : 'Create Restaurant'
        }
      >
        {formState && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'रेस्टोरेंट नाम (English) *' : 'Restaurant Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g., Spice Corner"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={formState.nameHi}
                  onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                  placeholder="स्पाइस कॉर्नर"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'संपर्क फ़ोन / WhatsApp' : 'Contact Phone (Optional)'}
                </label>
                <input
                  type="tel"
                  maxLength={25}
                  value={formState.phone}
                  onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                  placeholder="+91 98..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'क्रम संख्या (Sort Order)' : 'Display Order'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={formState.sortOrder}
                  onChange={(e) => setFormState({ ...formState, sortOrder: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              {isSuperAdmin && (
                <div>
                  <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'भोजन श्रेणी (Veg / Non-Veg)' : 'Restaurant Food Type'}
                  </label>
                  <select
                    value={formState.foodType}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        foodType: e.target.value === 'non_veg' ? 'non_veg' : 'veg',
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  >
                    <option value="veg">
                      {lang === 'hi' ? 'शुद्ध शाकाहारी (Pure Veg)' : 'Pure Veg'}
                    </option>
                    <option value="non_veg">
                      {lang === 'hi' ? 'नॉन-वेज (Non-Veg Section)' : 'Non-Veg Section'}
                    </option>
                  </select>
                </div>
              )}

              {isSuperAdmin && (
                <div>
                  <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi'
                      ? 'कॉम्बो कमीशन % (वैकल्पिक)'
                      : 'Smart Combo Commission % (Optional)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={formState.commissionRate}
                    onChange={(e) => setFormState({ ...formState, commissionRate: e.target.value })}
                    placeholder={lang === 'hi' ? 'डिफ़ॉल्ट उपयोग करें' : 'Use platform default'}
                    className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'पता / लोकेशन' : 'Address / Location (Optional)'}
              </label>
              <input
                type="text"
                maxLength={200}
                value={formState.address}
                onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                placeholder="Main Market, Nagri"
                className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण / व्यंजन प्रकार' : 'Description / Cuisine Summary'}
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                placeholder="Pure Veg Family Restaurant · Chinese, North Indian, Pizza..."
                className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ImageUploadField
                lang={lang}
                label={lang === 'hi' ? 'रेस्टोरेंट लोगो (Logo)' : 'Restaurant Logo'}
                folder="restaurants"
                entityKey={`${formState.restaurantId || formState.name || 'rest'}_logo`}
                value={formState.logoUrl}
                onChange={(url) =>
                  setFormState({ ...formState, logoUrl: url, logoChanged: true })
                }
                maxDimension={512}
              />

              <ImageUploadField
                lang={lang}
                label={lang === 'hi' ? 'कवर इमेज (Cover Photo)' : 'Cover Image (Optional)'}
                folder="restaurants"
                entityKey={`${formState.restaurantId || formState.name || 'rest'}_cover`}
                value={formState.coverImageUrl}
                onChange={(url) =>
                  setFormState({ ...formState, coverImageUrl: url, coverChanged: true })
                }
                maxDimension={900}
              />
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isOpen}
                  onChange={(e) => setFormState({ ...formState, isOpen: e.target.checked })}
                  className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{lang === 'hi' ? 'अभी खुला है (Open for Orders)' : 'Currently Open for Orders'}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.enabled}
                  onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                  className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{lang === 'hi' ? 'वेबसाइट पर दिखाएँ (Enabled)' : 'Visible on Website (Enabled)'}</span>
              </label>
            </div>

            {formError && (
              <p className="text-xs font-semibold px-3 py-2 rounded-2xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-slate-600 dark:text-[#94A3B8] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'रेस्टोरेंट सेव करें'
                  : 'Save Restaurant'}
              </button>
            </div>
          </form>
        )}
      </ContextualEditPopover>

      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
        {allRestaurants.map((r) => {
          const isBusy = busyId === r.id;
          const isEditing = formState?.restaurantId === r.id;
          const isConfirmingDelete = confirmDelete?.id === r.id;
          return (
            <div
              key={r.id}
              data-admin-card="restaurant"
              className={`border rounded-[20px] overflow-hidden transition-colors ${
                isEditing
                  ? 'border-[#092558] dark:border-[#D4A44A] ring-2 ring-[#092558]/20 dark:ring-[#D4A44A]/30 bg-[#FAF6EF] dark:bg-[#182235] shadow-sm'
                  : !r.enabled
                  ? 'bg-white dark:bg-[#131C2E] border-slate-300 dark:border-slate-700 opacity-80'
                  : r.isOpen
                  ? 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A]'
                  : 'bg-white dark:bg-[#131C2E] border-amber-300 dark:border-amber-700/60'
              }`}
            >
              {r.coverImageUrl && (
                <div className="w-full h-28 bg-[#FAF6EF] dark:bg-[#0C1322] border-b border-[#EAE4D8] dark:border-[#22304A] overflow-hidden">
                  <img
                    src={r.coverImageUrl}
                    alt={r.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {r.logo ? (
                      <img
                        src={r.logo}
                        alt={r.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-full object-contain bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#FAF6EF] dark:bg-[#182235] text-[#FF8500] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center shrink-0">
                        <Utensils className="w-6 h-6" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-base text-[#092558] dark:text-white truncate">
                        {lang === 'hi' ? r.nameHi || r.name : r.name}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5 tabular-nums flex flex-wrap items-center gap-1.5">
                        <span>
                          {r.allMenu.length} {lang === 'hi' ? 'डिशेज़' : 'food items'}
                        </span>
                        {!r.enabled && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
                            Disabled
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-[#092558] dark:text-slate-200 mt-1 inline-flex items-center gap-1 flex-wrap tabular-nums">
                        <Clock className="w-3 h-3 text-[#FF8500] shrink-0" />
                        <span>
                          {lang === 'hi'
                            ? r.scheduleStatus.scheduleLabelHi
                            : r.scheduleStatus.scheduleLabelEn}
                        </span>
                        {r.scheduleStatus.isManualOverride && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 font-extrabold text-[9px] uppercase">
                            {lang === 'hi' ? 'मैनुअल' : 'Override'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isSuperAdmin ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleOpen(r)}
                      title={
                        lang === 'hi'
                          ? r.scheduleStatus.nextActionHi
                          : r.scheduleStatus.nextActionEn
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50 ${
                        r.isOpen
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-red-600 hover:bg-red-700 text-white'
                      }`}
                    >
                      {r.isOpen ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{r.isOpen ? (lang === 'hi' ? 'खुला (OPEN)' : 'OPEN') : (lang === 'hi' ? 'बंद (CLOSED)' : 'CLOSED')}</span>
                    </button>
                  ) : (
                    <span
                      title={
                        lang === 'hi'
                          ? r.scheduleStatus.nextActionHi
                          : r.scheduleStatus.nextActionEn
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 shrink-0 border ${
                        r.isOpen
                          ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300'
                          : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {r.isOpen ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{r.isOpen ? (lang === 'hi' ? 'खुला (OPEN)' : 'OPEN') : (lang === 'hi' ? 'बंद (CLOSED)' : 'CLOSED')}</span>
                    </span>
                  )}
                </div>

                {r.description && (
                  <p className="text-xs text-slate-600 dark:text-[#94A3B8] line-clamp-2">{r.description}</p>
                )}

                {(r.phone || r.address) && (
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {r.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#FF8500]" />
                        {r.phone}
                      </span>
                    )}
                    {r.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#092558] dark:text-[#D4A44A]" />
                        {r.address}
                      </span>
                    )}
                  </div>
                )}

                <div className="pt-2.5 border-t border-[#EAE4D8] dark:border-[#22304A] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onManageFood(r.id)}
                    className="px-3.5 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F7E8CC] dark:hover:bg-[#22304A] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Utensils className="w-3.5 h-3.5 text-[#FF8500]" />
                    <span>{lang === 'hi' ? 'मेनू आइटम मैनेज करें' : 'Manage Food Menu'}</span>
                  </button>

                  {isSuperAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleEnabled(r)}
                        title={r.enabled ? 'Disable (hide)' : 'Enable (show)'}
                        className="p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200 cursor-pointer"
                      >
                        {r.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => openEditForm(r, e)}
                        title="Edit restaurant"
                        className={`p-1.5 rounded-full border cursor-pointer ${
                          isEditing
                            ? 'bg-[#0A2558] dark:bg-[#1B3261] border-[#0A2558] dark:border-[#D4A44A] text-white'
                            : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200'
                        }`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(isConfirmingDelete ? null : r)}
                        title="Delete restaurant"
                        className="p-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {isConfirmingDelete && isSuperAdmin && (
                  <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700/50 rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-red-900 dark:text-red-200">
                      {lang === 'hi' ? `"${r.name}" हटाएँ?` : `Delete "${r.name}"?`}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(null)}
                        className="px-3 py-1 rounded-full bg-white dark:bg-[#182235] border border-red-200 dark:border-red-700/50 text-[11px] font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                      >
                        {lang === 'hi' ? 'नहीं' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(r)}
                        className="px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {lang === 'hi' ? 'हाँ, हटाएँ' : 'Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
