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
  X,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import { LiveRestaurant, useStoreConfig } from '../../contexts/StoreConfigContext';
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
  sortOrder: string;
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
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LiveRestaurant | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const openAddForm = () => {
    setFeedback(null);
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
      sortOrder: String(allRestaurants.length + 1),
    });
  };

  const openEditForm = (r: LiveRestaurant) => {
    setFeedback(null);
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
      sortOrder: String(r.sortOrder),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !isSuperAdmin) return;
    if (!formState.name.trim()) {
      setFeedback({ type: 'err', text: lang === 'hi' ? 'रेस्टोरेंट का नाम आवश्यक है।' : 'Restaurant name is required.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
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
        sortOrder: Number(formState.sortOrder) || 10,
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
      setFormState(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save restaurant.',
      });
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

  const handleDelete = async () => {
    if (!confirmDelete || !isSuperAdmin) return;
    setBusyId(confirmDelete.id);
    setFeedback(null);
    try {
      await deleteRestaurant(confirmDelete.id, confirmDelete.isCustom);
      setFeedback({
        type: 'ok',
        text: lang === 'hi'
          ? `"${confirmDelete.name}" हटा दिया गया ✓`
          : `Deleted "${confirmDelete.name}" ✓`,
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
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092C68]">
            {lang === 'hi'
              ? `रेस्टोरेंट प्रबंधन (${allRestaurants.length})`
              : `Restaurant Management (${allRestaurants.length})`}
          </h3>
          <p className="text-xs text-[#666666]">
            {lang === 'hi'
              ? 'नए रेस्टोरेंट जोड़ें, लोगो/कवर इमेज बदलें, और खोलने/बंद करने की स्थिति नियंत्रित करें।'
              : 'Add restaurants, edit logos & cover photos, toggle open/closed status, or manage their food menus.'}
          </p>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={openAddForm}
            className="px-4 py-2.5 rounded-2xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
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
          className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {formState && isSuperAdmin && (
        <form
          onSubmit={handleSave}
          className="bg-white border-2 border-[#092C68] rounded-2xl p-4 sm:p-5 space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display font-extrabold text-base text-[#092C68]">
              {formState.restaurantId
                ? lang === 'hi'
                  ? 'रेस्टोरेंट संपादित करें'
                  : 'Edit Restaurant'
                : lang === 'hi'
                ? 'नया रेस्टोरेंट जोड़ें'
                : 'Create Restaurant'}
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
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'रेस्टोरेंट नाम (English) *' : 'Restaurant Name (English) *'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="e.g., Spice Corner"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
              </label>
              <input
                type="text"
                maxLength={100}
                value={formState.nameHi}
                onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                placeholder="स्पाइस कॉर्नर"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'संपर्क फ़ोन / WhatsApp' : 'Contact Phone (Optional)'}
              </label>
              <input
                type="tel"
                maxLength={25}
                value={formState.phone}
                onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                placeholder="+91 98..."
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'क्रम संख्या (Sort Order)' : 'Display Order'}
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={formState.sortOrder}
                onChange={(e) => setFormState({ ...formState, sortOrder: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              {lang === 'hi' ? 'पता / लोकेशन' : 'Address / Location (Optional)'}
            </label>
            <input
              type="text"
              maxLength={200}
              value={formState.address}
              onChange={(e) => setFormState({ ...formState, address: e.target.value })}
              placeholder="Main Market, Nagri"
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              {lang === 'hi' ? 'विवरण / व्यंजन प्रकार' : 'Description / Cuisine Summary'}
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder="Pure Veg Family Restaurant · Chinese, North Indian, Pizza..."
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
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
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
              <input
                type="checkbox"
                checked={formState.isOpen}
                onChange={(e) => setFormState({ ...formState, isOpen: e.target.checked })}
                className="w-4 h-4 accent-[#092C68]"
              />
              <span>{lang === 'hi' ? 'अभी खुला है (Open for Orders)' : 'Currently Open for Orders'}</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
              <input
                type="checkbox"
                checked={formState.enabled}
                onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                className="w-4 h-4 accent-[#092C68]"
              />
              <span>{lang === 'hi' ? 'वेबसाइट पर दिखाएँ (Enabled)' : 'Visible on Website (Enabled)'}</span>
            </label>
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

      {confirmDelete && (
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-red-900">
            <span className="font-bold">
              {lang === 'hi' ? 'रेस्टोरेंट हटाने की पुष्टि करें: ' : 'Confirm Delete Restaurant: '}
            </span>
            <span>"{confirmDelete.name}"</span>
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
              disabled={busyId === confirmDelete.id}
              onClick={() => void handleDelete()}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {lang === 'hi' ? 'हाँ, हटाएँ' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {allRestaurants.map((r) => {
          const isBusy = busyId === r.id;
          return (
            <div
              key={r.id}
              className={`bg-white border rounded-2xl overflow-hidden transition-colors ${
                !r.enabled
                  ? 'border-slate-300 opacity-80'
                  : r.isOpen
                  ? 'border-[#EADFCB]'
                  : 'border-amber-300'
              }`}
            >
              {r.coverImageUrl && (
                <div className="w-full h-28 bg-[#FFF7E9] border-b border-[#EADFCB] overflow-hidden">
                  <img
                    src={r.coverImageUrl}
                    alt={r.name}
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
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-full object-contain bg-white border border-[#EADFCB] shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#FFF7E9] text-[#FF8500] border border-[#FFD9AE] flex items-center justify-center shrink-0">
                        <Utensils className="w-6 h-6" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-base text-[#092C68] truncate">
                        {lang === 'hi' ? r.nameHi || r.name : r.name}
                      </div>
                      <div className="text-xs text-[#666666] mt-0.5 tabular-nums flex flex-wrap items-center gap-1.5">
                        <span>
                          {r.allMenu.length} {lang === 'hi' ? 'डिशेज़' : 'food items'}
                        </span>
                        {!r.enabled && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-[10px]">
                            Disabled
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-[#092C68] mt-1 inline-flex items-center gap-1 flex-wrap tabular-nums">
                        <Clock className="w-3 h-3 text-[#FF8500] shrink-0" />
                        <span>
                          {lang === 'hi'
                            ? r.scheduleStatus.scheduleLabelHi
                            : r.scheduleStatus.scheduleLabelEn}
                        </span>
                        {r.scheduleStatus.isManualOverride && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-extrabold text-[9px] uppercase">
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50 ${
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 shrink-0 border ${
                        r.isOpen
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-700'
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
                  <p className="text-xs text-[#555555] line-clamp-2">{r.description}</p>
                )}

                {(r.phone || r.address) && (
                  <div className="flex flex-wrap gap-3 text-[11px] text-[#666666]">
                    {r.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#FF8500]" />
                        {r.phone}
                      </span>
                    )}
                    {r.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#092C68]" />
                        {r.address}
                      </span>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-[#EADFCB] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onManageFood(r.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#FFF7E9] hover:bg-[#FFEAD0] text-[#092C68] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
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
                        className="p-1.5 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-[#092C68] cursor-pointer"
                      >
                        {r.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(r)}
                        title="Edit restaurant"
                        className="p-1.5 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-[#092C68] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(r)}
                        title="Delete restaurant"
                        className="p-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
