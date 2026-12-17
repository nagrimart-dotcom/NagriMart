import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Layers,
  PackageCheck,
  Plus,
  Search,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  AssignMasterProductEntry,
  LiveCategoryItem,
  LiveStreetFoodMasterProduct,
  LiveStreetFoodVendor,
  StreetFoodCatalogItem,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { CAT_HI } from '../../data/nagriData';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';

const MASTER_CATEGORY_PRESETS = [
  'Pani Puri',
  'Chaat',
  'Fried Snacks',
  'Steamed Snacks',
  'Pizza',
  'Burger',
  'Sandwich',
  'Momos',
  'Rolls & Snacks',
  'Sweet Treats',
];

interface MasterFormState {
  masterProductId?: string;
  name: string;
  nameHi: string;
  category: string;
  unit: string;
  description: string;
  imageUrl: string;
  imageChanged: boolean;
  available: boolean;
  enabled: boolean;
  sortOrder: string;
}

export function StreetFoodMasterCataloguePanel({
  lang,
  isSuperAdmin,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
}) {
  const {
    allStreetFoodMasterProducts,
    streetFoodCategories,
    upsertStreetFoodMasterProduct,
    deleteStreetFoodMasterProduct,
  } = useStoreConfig();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [formState, setFormState] = useState<MasterFormState | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const categoryChoices = useMemo(() => {
    const set = new Set<string>(MASTER_CATEGORY_PRESETS);
    streetFoodCategories.forEach((c) => {
      if (c.sourceName) set.add(c.sourceName);
    });
    allStreetFoodMasterProducts.forEach((m) => {
      if (m.category) set.add(m.category);
    });
    return Array.from(set);
  }, [streetFoodCategories, allStreetFoodMasterProducts]);

  const filteredMasterItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStreetFoodMasterProducts.filter((m) => {
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return `${m.name} ${m.nameHi || ''} ${m.category} ${m.description || ''} ${m.assignedVendorNames.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [allStreetFoodMasterProducts, searchQuery, categoryFilter]);

  const stats = useMemo(() => {
    const total = allStreetFoodMasterProducts.length;
    const assigned = allStreetFoodMasterProducts.filter((m) => m.assignedVendorCount > 0).length;
    const unassigned = total - assigned;
    return { total, assigned, unassigned };
  }, [allStreetFoodMasterProducts]);

  const closeForm = () => {
    setFormState(null);
    setAnchorEl(null);
    setFormError(null);
  };

  const openAdd = (e?: React.MouseEvent<HTMLButtonElement>) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setAnchorEl(e?.currentTarget || null);
    setFormState({
      name: '',
      nameHi: '',
      category: 'Fried Snacks',
      unit: '1 Plate',
      description: '',
      imageUrl: '',
      imageChanged: true,
      available: false,
      enabled: true,
      sortOrder: String(allStreetFoodMasterProducts.length + 1),
    });
  };

  const openEdit = (
    m: LiveStreetFoodMasterProduct,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    const card =
      (e?.currentTarget.closest('[data-admin-card]') as HTMLElement | null) ||
      e?.currentTarget ||
      null;
    setAnchorEl(card);
    setFormState({
      masterProductId: m.masterProductId,
      name: m.name,
      nameHi: m.nameHi || '',
      category: m.category,
      unit: m.unit || '',
      description: m.description || '',
      imageUrl: m.imageUrl || '',
      imageChanged: false,
      available: m.available,
      enabled: m.enabled,
      sortOrder: String(m.sortOrder),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !isSuperAdmin) return;
    if (!formState.name.trim()) {
      setFormError(lang === 'hi' ? 'प्रोडक्ट का नाम आवश्यक है।' : 'Master product name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      await upsertStreetFoodMasterProduct({
        masterProductId: formState.masterProductId,
        name: formState.name.trim(),
        nameHi: formState.nameHi.trim(),
        category: formState.category.trim() || 'Fried Snacks',
        unit: formState.unit.trim(),
        description: formState.description.trim(),
        imageUrl: formState.imageUrl,
        hasExplicitImageUrl: formState.imageChanged,
        available: formState.available,
        enabled: formState.enabled,
        sortOrder: Number(formState.sortOrder) || 50,
      });
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `मास्टर प्रोडक्ट "${formState.name.trim()}" सेव हो गया ✓`
            : `Saved Master Product "${formState.name.trim()}" ✓`,
      });
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save master product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (m: LiveStreetFoodMasterProduct) => {
    if (!isSuperAdmin) return;
    setBusyId(m.masterProductId);
    setFeedback(null);
    try {
      await upsertStreetFoodMasterProduct({
        masterProductId: m.masterProductId,
        name: m.name,
        nameHi: m.nameHi,
        category: m.category,
        unit: m.unit,
        description: m.description,
        available: m.available,
        enabled: !m.enabled,
        sortOrder: m.sortOrder,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to toggle master product visibility.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (m: LiveStreetFoodMasterProduct) => {
    if (!isSuperAdmin) return;
    setBusyId(m.masterProductId);
    setFeedback(null);
    try {
      await deleteStreetFoodMasterProduct(m.masterProductId);
      setConfirmDeleteId(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `मास्टर प्रोडक्ट "${m.name}" हटाया गया ✓`
            : `Removed Master Product "${m.name}" ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete master product.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-2.5 flex-1">
          <div className="bg-white dark:bg-[#131C2E] border border-[#F472B6]/60 dark:border-[#DB2777]/50 rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-[#DB2777] dark:text-[#F472B6]">
              {lang === 'hi' ? 'मास्टर कैटलॉग' : 'Master Catalogue'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums">
              {stats.total}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131C2E] border border-emerald-200 dark:border-emerald-700/50 rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {lang === 'hi' ? 'विक्रेता को आवंटित' : 'Assigned to Vendors'}
            </div>
            <div className="font-display font-extrabold text-xl text-emerald-700 dark:text-emerald-300 tabular-nums">
              {stats.assigned}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131C2E] border border-amber-200 dark:border-amber-700/50 rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              {lang === 'hi' ? 'बिना विक्रेता (Out)' : 'Unassigned (Out of Stock)'}
            </div>
            <div className="font-display font-extrabold text-xl text-amber-700 dark:text-amber-300 tabular-nums">
              {stats.unassigned}
            </div>
          </div>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="px-5 py-3 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया मास्टर प्रोडक्ट जोड़ें' : 'Add Master Product'}</span>
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5 space-y-2.5">
        <div className="text-xs text-slate-600 dark:text-[#94A3B8]">
          {lang === 'hi'
            ? 'मास्टर प्रोडक्ट केंद्रीय कैटलॉग में रहते हैं। जब तक किसी विक्रेता को आवंटित न किए जाएँ, ग्राहकों को "Out of Stock" दिखते हैं। एक ही मास्टर प्रोडक्ट को कई विक्रेताओं के लिए अलग-अलग कीमतों पर जोड़ा जा सकता है।'
            : 'Central Master Catalogue items stay Out of Stock until assigned to at least one vendor. Reuse the same master item & photo across multiple vendors with independent pricing and stock.'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-7">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'मास्टर प्रोडक्ट खोजें...' : 'Search master products...'}
              className="w-full pl-10 pr-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
            />
          </div>
          <div className="sm:col-span-5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी कैटेगरी' : 'All Categories'}</option>
              {categoryChoices.map((cat) => (
                <option key={cat} value={cat}>
                  {lang === 'hi' ? CAT_HI[cat] || cat : cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      <ContextualEditPopover
        isOpen={Boolean(formState && isSuperAdmin)}
        anchorEl={anchorEl}
        onClose={closeForm}
        icon={<Layers className="w-4 h-4 text-[#EC4899] shrink-0" />}
        title={
          formState?.masterProductId
            ? lang === 'hi'
              ? `मास्टर प्रोडक्ट संपादित करें: ${formState.name}`
              : `Edit Master Product: ${formState.name}`
            : lang === 'hi'
            ? 'नया मास्टर प्रोडक्ट बनाएँ'
            : 'Create Master Product'
        }
      >
        {formState && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'प्रोडक्ट नाम (English) *' : 'Product Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g., Samosa"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formState.nameHi}
                  onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                  placeholder="समोसा"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'कैटेगरी *' : 'Category *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={formState.category}
                  onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {MASTER_CATEGORY_PRESETS.slice(0, 6).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFormState({ ...formState, category: cat })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                        formState.category === cat
                          ? 'bg-[#EC4899] border-[#EC4899] text-white'
                          : 'bg-[#FAF6EF] dark:bg-[#182235] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:border-[#EC4899]'
                      }`}
                    >
                      {lang === 'hi' ? CAT_HI[cat] || cat : cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'सर्विंग / यूनिट' : 'Unit / Plate Size'}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={formState.unit}
                  onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                  placeholder="1 Plate"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'क्रम संख्या' : 'Sort Order'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={formState.sortOrder}
                  onChange={(e) => setFormState({ ...formState, sortOrder: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण' : 'Description'}
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                placeholder="Fresh crispy Indian snack..."
                className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
              />
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'मास्टर प्रोडक्ट इमेज' : 'Master Product Photo'}
              folder="street_food_master"
              entityKey={formState.masterProductId || formState.name || 'sf_master'}
              value={formState.imageUrl}
              onChange={(url) =>
                setFormState({ ...formState, imageUrl: url, imageChanged: true })
              }
            />

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.enabled}
                  onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                  className="w-4 h-4 accent-[#EC4899]"
                />
                <span>{lang === 'hi' ? 'कैटलॉग में सक्रिय (Visible)' : 'Visible in Storefront'}</span>
              </label>
            </div>

            {formError && (
              <p className="text-xs font-semibold px-3 py-2 rounded-xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-slate-600 dark:text-[#94A3B8] cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : lang === 'hi' ? 'मास्टर प्रोडक्ट सेव करें' : 'Save Master Product'}
              </button>
            </div>
          </form>
        )}
      </ContextualEditPopover>

      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
        {filteredMasterItems.map((m) => {
          const isEditing = formState?.masterProductId === m.masterProductId;
          const isConfirmingDelete = confirmDeleteId === m.masterProductId;
          const isBusy = busyId === m.masterProductId;
          const hasVendors = m.assignedVendorCount > 0;

          return (
            <div
              key={m.masterProductId}
              data-admin-card="master-sf"
              className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-3.5 space-y-2.5 transition-colors ${
                isEditing
                  ? 'border-[#EC4899] ring-2 ring-[#EC4899]/30'
                  : !m.enabled
                  ? 'border-slate-300 dark:border-slate-700 opacity-75'
                  : hasVendors
                  ? 'border-emerald-200 dark:border-emerald-800/60'
                  : 'border-amber-200 dark:border-amber-800/50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    {m.imageUrl ? (
                      <img
                        src={m.imageUrl}
                        alt={m.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-xl"
                      />
                    ) : (
                      <span className="text-xl">🧆</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                      {lang === 'hi' ? m.nameHi || m.name : m.name}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="font-semibold text-[#DB2777] dark:text-[#F472B6]">
                        {lang === 'hi' ? CAT_HI[m.category] || m.category : m.category}
                      </span>
                      {m.unit && <span>· {m.unit}</span>}
                    </div>
                  </div>
                </div>

                {isSuperAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleEnabled(m)}
                      title={m.enabled ? 'Hide from Storefront' : 'Show on Storefront'}
                      className="p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-[#092558] dark:text-slate-200 cursor-pointer"
                    >
                      {m.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openEdit(m, e)}
                      title="Edit Master Product"
                      className="p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-[#092558] dark:text-slate-200 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteId(isConfirmingDelete ? null : m.masterProductId)
                      }
                      title="Delete Master Product"
                      className="p-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] text-red-700 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {m.description && (
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] line-clamp-2">
                  {m.description}
                </p>
              )}

              <div className="pt-2 border-t border-[#EAE4D8] dark:border-[#22304A] flex flex-wrap items-center justify-between gap-2 text-xs">
                {hasVendors ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {m.assignedVendorCount} {lang === 'hi' ? 'विक्रेता' : 'vendor'}
                      {m.assignedVendorCount > 1 && lang !== 'hi' ? 's' : ''}:{' '}
                      {m.assignedVendorNames.join(', ')}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-bold">
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? 'स्टॉक खत्म · कोई विक्रेता नहीं जुड़ा'
                        : 'Out of Stock · No Vendor Assigned'}
                    </span>
                  </span>
                )}
              </div>

              {isConfirmingDelete && isSuperAdmin && (
                <div className="p-2.5 rounded-2xl bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-700/60 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-red-900 dark:text-red-200 truncate">
                    {lang === 'hi' ? `"${m.name}" हटाएँ?` : `Delete master "${m.name}"?`}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3 py-1 rounded-full bg-white dark:bg-[#182235] border border-red-200 dark:border-red-700/50 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                    >
                      {lang === 'hi' ? 'नहीं' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(m)}
                      className="px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {lang === 'hi' ? 'हटाएँ' : 'Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface AssignDraftRow {
  selected: boolean;
  price: string;
  discountPrice: string;
  stockQty: string;
  available: boolean;
}

export function StreetFoodAssignMasterModal({
  isOpen,
  lang,
  initialVendorId,
  vendors,
  masterProducts,
  allStreetFoodItems,
  onClose,
  onAssignSuccess,
}: {
  isOpen: boolean;
  lang: LangCode;
  initialVendorId: string;
  vendors: LiveStreetFoodVendor[];
  masterProducts: LiveStreetFoodMasterProduct[];
  allStreetFoodItems: StreetFoodCatalogItem[];
  onClose: () => void;
  onAssignSuccess: (vendorId: string, count: number) => void;
}) {
  const { assignMasterProductsToVendor } = useStoreConfig();

  const [targetVendorId, setTargetVendorId] = useState(
    initialVendorId || vendors[0]?.vendorId || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [drafts, setDrafts] = useState<Record<string, AssignDraftRow>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTargetVendorId(initialVendorId || vendors[0]?.vendorId || '');
    setSearchQuery('');
    setCategoryFilter('ALL');
    setError(null);
  }, [isOpen, initialVendorId, vendors]);

  const existingAssignmentsByMasterId = useMemo(() => {
    const map = new Map<string, StreetFoodCatalogItem>();
    allStreetFoodItems.forEach((it) => {
      if (!it.isMasterUnassigned && it.vendorId === targetVendorId && it.masterProductId) {
        map.set(it.masterProductId, it);
      }
    });
    return map;
  }, [allStreetFoodItems, targetVendorId]);

  useEffect(() => {
    if (!isOpen) return;
    const next: Record<string, AssignDraftRow> = {};
    masterProducts.forEach((m) => {
      const existing = existingAssignmentsByMasterId.get(m.masterProductId);
      next[m.masterProductId] = {
        selected: false,
        price: existing ? String(existing.regularPrice ?? existing.f ?? '') : '',
        discountPrice: existing?.discountPrice ? String(existing.discountPrice) : '',
        stockQty: existing?.stockQty !== undefined ? String(existing.stockQty) : '',
        available: existing ? existing.available : true,
      };
    });
    setDrafts(next);
  }, [isOpen, targetVendorId, masterProducts, existingAssignmentsByMasterId]);

  const categoryList = useMemo(() => {
    const set = new Set<string>();
    masterProducts.forEach((m) => {
      if (m.category) set.add(m.category);
    });
    return Array.from(set);
  }, [masterProducts]);

  const filteredMasters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return masterProducts.filter((m) => {
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return `${m.name} ${m.nameHi || ''} ${m.category}`.toLowerCase().includes(q);
    });
  }, [masterProducts, searchQuery, categoryFilter]);

  const selectedIds = useMemo(
    () => Object.entries(drafts).filter(([, row]) => row.selected).map(([id]) => id),
    [drafts]
  );

  if (!isOpen) return null;

  const toggleSelect = (masterId: string) => {
    setError(null);
    setDrafts((prev) => {
      const cur = prev[masterId] || {
        selected: false,
        price: '',
        discountPrice: '',
        stockQty: '',
        available: true,
      };
      return {
        ...prev,
        [masterId]: { ...cur, selected: !cur.selected },
      };
    });
  };

  const updateRow = (masterId: string, patch: Partial<AssignDraftRow>) => {
    setError(null);
    setDrafts((prev) => {
      const cur = prev[masterId] || {
        selected: true,
        price: '',
        discountPrice: '',
        stockQty: '',
        available: true,
      };
      return {
        ...prev,
        [masterId]: { ...cur, ...patch },
      };
    });
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetVendorId) {
      setError(lang === 'hi' ? 'कृपया पहले विक्रेता चुनें।' : 'Please choose a target vendor.');
      return;
    }
    if (selectedIds.length === 0) {
      setError(
        lang === 'hi'
          ? 'कम से कम एक मास्टर प्रोडक्ट चुनें।'
          : 'Select at least one master product to assign.'
      );
      return;
    }

    const entries: AssignMasterProductEntry[] = [];
    for (const masterId of selectedIds) {
      const row = drafts[masterId];
      const master = masterProducts.find((m) => m.masterProductId === masterId);
      const parsedPrice = Number(row?.price);
      if (!row?.price.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
        setError(
          lang === 'hi'
            ? `"${master?.name || masterId}" की मान्य कीमत (₹) दर्ज करें।`
            : `Enter a valid selling price (₹) for "${master?.name || masterId}".`
        );
        return;
      }
      const parsedDiscount = row.discountPrice.trim() ? Number(row.discountPrice) : undefined;
      if (
        parsedDiscount !== undefined &&
        (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount >= parsedPrice)
      ) {
        setError(
          lang === 'hi'
            ? `"${master?.name || masterId}" की डिस्काउंट कीमत नियमित कीमत से कम होनी चाहिए।`
            : `Discount price for "${master?.name || masterId}" must be less than selling price.`
        );
        return;
      }
      const parsedStock = row.stockQty.trim() ? Number(row.stockQty) : undefined;
      entries.push({
        masterProductId: masterId,
        price: parsedPrice,
        discountPrice: parsedDiscount,
        stockQty: parsedStock !== undefined && Number.isFinite(parsedStock) ? parsedStock : undefined,
        available: row.available,
      });
    }

    setSubmitting(true);
    setError(null);
    try {
      const count = await assignMasterProductsToVendor({
        vendorId: targetVendorId,
        entries,
      });
      onAssignSuccess(targetVendorId, count);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign master products.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-[24px] bg-white dark:bg-[#131C2E] border-2 border-[#EC4899]/70 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-between gap-3 bg-[#FDF2F8]/60 dark:bg-[#1D1226]">
          <div className="flex items-center gap-2.5 min-w-0">
            <PackageCheck className="w-5 h-5 text-[#EC4899] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white truncate">
                {lang === 'hi'
                  ? 'मास्टर कैटलॉग से विक्रेता को प्रोडक्ट जोड़ें'
                  : 'Assign Products from Master Catalogue'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] truncate">
                {lang === 'hi'
                  ? 'इमेज या प्रोडक्ट दोहराए बिना कई आइटम चुनें और विक्रेता के हिसाब से कीमत सेट करें।'
                  : 'Multi-select master items & set vendor-specific pricing without duplicating photos.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAssignSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 border-b border-[#EAE4D8] dark:border-[#22304A] grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-[#FAF6EF]/50 dark:bg-[#0C1322]/40">
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'लक्ष्य विक्रेता (Vendor) *' : 'Target Vendor *'}
              </label>
              <select
                value={targetVendorId}
                onChange={(e) => setTargetVendorId(e.target.value)}
                className="w-full px-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
              >
                {vendors.map((v) => (
                  <option key={v.vendorId} value={v.vendorId}>
                    {lang === 'hi' && v.nameHi ? v.nameHi : v.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'प्रोडक्ट खोजें' : 'Search Master Products'}
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Samosa, Pani Puri, Momos..."
                  className="w-full pl-8 pr-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कैटेगरी' : 'Category'}
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
              >
                <option value="ALL">{lang === 'hi' ? 'सभी' : 'All'}</option>
                {categoryList.map((c) => (
                  <option key={c} value={c}>
                    {lang === 'hi' ? CAT_HI[c] || c : c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {filteredMasters.length === 0 ? (
              <div className="text-center py-8 text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                {lang === 'hi' ? 'कोई मास्टर प्रोडक्ट नहीं मिला।' : 'No matching master products found.'}
              </div>
            ) : (
              filteredMasters.map((m) => {
                const row = drafts[m.masterProductId] || {
                  selected: false,
                  price: '',
                  discountPrice: '',
                  stockQty: '',
                  available: true,
                };
                const existing = existingAssignmentsByMasterId.get(m.masterProductId);

                return (
                  <div
                    key={m.masterProductId}
                    className={`rounded-2xl border p-3 transition-colors ${
                      row.selected
                        ? 'border-[#EC4899] bg-[#FDF2F8]/50 dark:bg-[#2A1527]/50'
                        : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={() => toggleSelect(m.masterProductId)}
                          className="w-4 h-4 accent-[#EC4899] shrink-0"
                        />
                        <div className="w-11 h-11 rounded-xl bg-[#FAF6EF] dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shrink-0 flex items-center justify-center">
                          {m.imageUrl ? (
                            <img
                              src={m.imageUrl}
                              alt={m.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>🧆</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-[#092558] dark:text-white truncate flex items-center gap-2">
                            <span>{lang === 'hi' ? m.nameHi || m.name : m.name}</span>
                            {existing && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold">
                                {lang === 'hi' ? 'पहले से जुड़ा (₹' + existing.regularPrice + ')' : 'Assigned (₹' + existing.regularPrice + ')'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                            {lang === 'hi' ? CAT_HI[m.category] || m.category : m.category}
                            {m.unit ? ` · ${m.unit}` : ''}
                          </div>
                        </div>
                      </label>
                    </div>

                    {row.selected && (
                      <div className="mt-3 pt-2.5 border-t border-[#F472B6]/40 dark:border-[#9D174D]/50 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                            {lang === 'hi' ? 'विक्रय मूल्य (₹) *' : 'Selling Price (₹) *'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            step="1"
                            value={row.price}
                            onChange={(e) =>
                              updateRow(m.masterProductId, { price: e.target.value })
                            }
                            placeholder="e.g., 30"
                            className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#EC4899]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                            {lang === 'hi' ? 'डिस्काउंट (₹)' : 'Discount (₹)'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            step="1"
                            value={row.discountPrice}
                            onChange={(e) =>
                              updateRow(m.masterProductId, { discountPrice: e.target.value })
                            }
                            placeholder="Optional"
                            className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#EC4899]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                            {lang === 'hi' ? 'स्टॉक संख्या' : 'Stock Qty'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            step="1"
                            value={row.stockQty}
                            onChange={(e) =>
                              updateRow(m.masterProductId, { stockQty: e.target.value })
                            }
                            placeholder="Optional"
                            className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#EC4899]"
                          />
                        </div>
                        <div className="flex items-end pb-1">
                          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.available}
                              onChange={(e) =>
                                updateRow(m.masterProductId, { available: e.target.checked })
                              }
                              className="w-4 h-4 accent-emerald-600"
                            />
                            <span>{lang === 'hi' ? 'उपलब्ध (In Stock)' : 'In Stock'}</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="p-4 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-2.5 bg-[#FAF6EF]/50 dark:bg-[#0C1322]/40">
            {error && (
              <p className="text-xs font-semibold px-3 py-2 rounded-xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-300">
                {error}
              </p>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#092558] dark:text-slate-200">
                {lang === 'hi'
                  ? `चयनित आइटम: ${selectedIds.length}`
                  : `Selected: ${selectedIds.length} product${selectedIds.length === 1 ? '' : 's'}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting || selectedIds.length === 0}
                  className="px-5 py-2 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? lang === 'hi'
                      ? 'जोड़ा जा रहा है...'
                      : 'Assigning...'
                    : lang === 'hi'
                    ? `विक्रेता को जोड़ें (${selectedIds.length})`
                    : `Assign Selected (${selectedIds.length})`}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface StreetFoodCatFormState {
  categoryId?: string;
  sourceName: string;
  name: string;
  nameHi: string;
  imageUrl: string;
  imageChanged: boolean;
  enabled: boolean;
  sortOrder: string;
}

export function StreetFoodCategoriesAdminPanel({
  lang,
  isSuperAdmin,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
}) {
  const { allCategories, upsertCategory, deleteCategory } = useStoreConfig();

  const sfCategories = useMemo(
    () => allCategories.filter((c) => c.scope === 'street_food'),
    [allCategories]
  );

  const [formState, setFormState] = useState<StreetFoodCatFormState | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LiveCategoryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const closeForm = () => {
    setFormState(null);
    setAnchorEl(null);
    setFormError(null);
  };

  const openAdd = (e?: React.MouseEvent<HTMLButtonElement>) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDelete(null);
    setAnchorEl(e?.currentTarget || null);
    setFormState({
      sourceName: '',
      name: '',
      nameHi: '',
      imageUrl: '',
      imageChanged: true,
      enabled: true,
      sortOrder: String(sfCategories.length + 1),
    });
  };

  const openEdit = (cat: LiveCategoryItem, e?: React.MouseEvent<HTMLButtonElement>) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDelete(null);
    const card =
      (e?.currentTarget.closest('[data-admin-card]') as HTMLElement | null) ||
      e?.currentTarget ||
      null;
    setAnchorEl(card);
    setFormState({
      categoryId: cat.categoryId,
      sourceName: cat.sourceName,
      name: cat.name,
      nameHi: cat.nameHi || '',
      imageUrl: cat.imageUrl || '',
      imageChanged: false,
      enabled: cat.enabled,
      sortOrder: String(cat.sortOrder),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !isSuperAdmin) return;
    if (!formState.name.trim()) {
      setFormError(lang === 'hi' ? 'कैटेगरी नाम आवश्यक है।' : 'Category name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await upsertCategory({
        categoryId: formState.categoryId,
        scope: 'street_food',
        sourceName: formState.sourceName.trim() || formState.name.trim(),
        name: formState.name.trim(),
        nameHi: formState.nameHi.trim(),
        imageUrl: formState.imageUrl,
        hasExplicitImageUrl: formState.imageChanged,
        enabled: formState.enabled,
        sortOrder: Number(formState.sortOrder) || 50,
      });
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `"${formState.name.trim()}" कैटेगरी सेव हो गई ✓`
            : `Saved Street Food category "${formState.name.trim()}" ✓`,
      });
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (cat: LiveCategoryItem) => {
    if (!isSuperAdmin) return;
    try {
      await upsertCategory({
        categoryId: cat.categoryId,
        scope: 'street_food',
        sourceName: cat.sourceName,
        name: cat.name,
        nameHi: cat.nameHi,
        enabled: !cat.enabled,
        sortOrder: cat.sortOrder,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to toggle category visibility.',
      });
    }
  };

  const handleDelete = async (cat: LiveCategoryItem) => {
    if (!isSuperAdmin) return;
    setSaving(true);
    try {
      await deleteCategory(cat);
      setConfirmDelete(null);
      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? `"${cat.name}" हटाई गई ✓` : `Removed "${cat.name}" ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete category.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4">
        <div>
          <h3 className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[#EC4899]" />
            <span>{lang === 'hi' ? 'स्ट्रीट फूड कैटेगरी प्रबंधन' : 'Street Food Categories'}</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
            {lang === 'hi'
              ? 'ग्राहक पेज पर दिखने वाली मुख्य स्ट्रीट फूड कैटेगरी (Pani Puri, Chaat, Fried Snacks, Steamed Snacks आदि) यहाँ से प्रबंधित करें।'
              : 'Manage customer-facing Street Food categories (Pani Puri, Chaat, Fried Snacks, Steamed Snacks & more) and thumbnails.'}
          </p>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2.5 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नई कैटेगरी' : 'Add Category'}</span>
          </button>
        )}
      </div>

      {feedback && (
        <p
          className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <ContextualEditPopover
        isOpen={Boolean(formState && isSuperAdmin)}
        anchorEl={anchorEl}
        widthPx={540}
        onClose={closeForm}
        title={
          formState?.categoryId
            ? lang === 'hi'
              ? 'स्ट्रीट फूड कैटेगरी संपादित करें'
              : 'Edit Street Food Category'
            : lang === 'hi'
            ? 'नई स्ट्रीट फूड कैटेगरी'
            : 'Add Street Food Category'
        }
      >
        {formState && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'नाम (English) *' : 'Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'हिन्दी नाम' : 'Hindi Name'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={formState.nameHi}
                  onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'क्रम' : 'Sort Order'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={formState.sortOrder}
                  onChange={(e) => setFormState({ ...formState, sortOrder: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'कैटेगरी थंबनेल' : 'Category Thumbnail'}
              folder="categories"
              entityKey={formState.categoryId || formState.name || 'sf_cat'}
              value={formState.imageUrl}
              onChange={(url) =>
                setFormState({ ...formState, imageUrl: url, imageChanged: true })
              }
              maxDimension={600}
            />

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={formState.enabled}
                onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                className="w-4 h-4 accent-[#EC4899]"
              />
              <span>{lang === 'hi' ? 'स्टोर पर दिखाएँ (Enabled)' : 'Visible on Storefront'}</span>
            </label>

            {formError && (
              <p className="text-xs font-semibold px-3 py-2 rounded-xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : lang === 'hi' ? 'सेव करें' : 'Save Category'}
              </button>
            </div>
          </form>
        )}
      </ContextualEditPopover>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
        {sfCategories.map((cat) => {
          const isEditing = formState?.categoryId === cat.categoryId;
          const isConfirmingDelete = confirmDelete?.categoryId === cat.categoryId;
          return (
            <div
              key={cat.categoryId}
              data-admin-card="sf-category"
              className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-3.5 space-y-2 transition-colors ${
                isEditing
                  ? 'border-[#EC4899] ring-2 ring-[#EC4899]/25'
                  : cat.enabled
                  ? 'border-[#EAE4D8] dark:border-[#22304A]'
                  : 'border-slate-300 dark:border-slate-700 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center p-1 overflow-hidden shrink-0">
                    {cat.imageUrl ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-lg"
                      />
                    ) : (
                      <span className="text-lg">🧆</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[#092558] dark:text-white truncate">
                      {lang === 'hi' ? cat.nameHi || cat.name : cat.name}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
                      {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                    </div>
                  </div>
                </div>

                {isSuperAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleEnabled(cat)}
                      className="p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-[#092558] dark:text-slate-200 cursor-pointer"
                    >
                      {cat.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openEdit(cat, e)}
                      className="p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-[#092558] dark:text-slate-200 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(isConfirmingDelete ? null : cat)}
                      className="p-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] text-red-700 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {isConfirmingDelete && isSuperAdmin && (
                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-red-900 dark:text-red-200 truncate">
                    {lang === 'hi' ? `"${cat.name}" हटाएँ?` : `Delete "${cat.name}"?`}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(null)}
                      className="px-2.5 py-1 rounded-full bg-white dark:bg-[#131C2E] border border-red-200 dark:border-red-800/60 text-[11px] font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                    >
                      {lang === 'hi' ? 'नहीं' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDelete(cat)}
                      className="px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {lang === 'hi' ? 'हटाएँ' : 'Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
