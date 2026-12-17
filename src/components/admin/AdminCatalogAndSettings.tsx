import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
} from 'firebase/firestore';
import {
  CheckCircle2,
  CloudUpload,
  Edit3,
  Eye,
  EyeOff,
  PauseCircle,
  Percent,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  LiveCategoryItem,
  OrderLifecycleStatus,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { db } from '../../firebase';
import type {
  ComboSellerAllocation,
  OrderComboSummary,
} from '../../data/smartComboData';
import {
  calculateGlobalRestaurantRegularPrice,
  formatRupeeAmount,
} from '../../utils/displayPrice';
import { isCloudinaryConfigured } from '../../utils/imageUpload';
import { AdminPagination } from './AdminPagination';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';

/* =========================================================
   1. CATEGORY MANAGEMENT PANEL
   ========================================================= */
interface CategoryFormState {
  categoryId?: string;
  scope: 'grocery' | 'restaurant' | 'street_food';
  restaurantId?: string;
  sourceName: string;
  name: string;
  nameHi: string;
  imageUrl: string;
  imageChanged: boolean;
  enabled: boolean;
  sortOrder: string;
}

export function CategoriesPanel({
  lang,
  isSuperAdmin,
  lockedRestaurantId,
  canManageCategories: _canManageCategories = false,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
  lockedRestaurantId?: string;
  canManageCategories?: boolean;
}) {
  const { allCategories, allRestaurants, upsertCategory, deleteCategory } = useStoreConfig();
  const canManage = isSuperAdmin;
  const [scopeTab, setScopeTab] = useState<'grocery' | 'restaurant' | 'street_food'>(
    lockedRestaurantId ? 'restaurant' : 'grocery'
  );
  const [restFilter, setRestFilter] = useState<string>(
    lockedRestaurantId || allRestaurants[0]?.id || 'fv'
  );
  const [formState, setFormState] = useState<CategoryFormState | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LiveCategoryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (lockedRestaurantId) {
      setScopeTab('restaurant');
      setRestFilter(lockedRestaurantId);
    }
  }, [lockedRestaurantId]);

  const effectiveScope = lockedRestaurantId ? 'restaurant' : scopeTab;
  const effectiveRestFilter = lockedRestaurantId || restFilter;

  const visibleCategories = useMemo(() => {
    return allCategories.filter((c) => {
      if (c.scope !== effectiveScope) return false;
      if (effectiveScope === 'restaurant' && c.restaurantId !== effectiveRestFilter) return false;
      return true;
    });
  }, [allCategories, effectiveScope, effectiveRestFilter]);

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
      scope: effectiveScope,
      restaurantId: effectiveScope === 'restaurant' ? effectiveRestFilter : undefined,
      sourceName: '',
      name: '',
      nameHi: '',
      imageUrl: '',
      imageChanged: true,
      enabled: true,
      sortOrder: String(visibleCategories.length + 1),
    });
  };

  const openEdit = (cat: LiveCategoryItem, e?: React.MouseEvent<HTMLButtonElement>) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDelete(null);
    const cardEl = (e?.currentTarget.closest('[data-admin-card]') as HTMLElement | null) || e?.currentTarget || null;
    setAnchorEl(cardEl);
    setFormState({
      categoryId: cat.categoryId,
      scope: cat.scope,
      restaurantId: cat.restaurantId,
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
    if (!formState || !canManage) return;
    if (!formState.name.trim()) {
      setFormError(lang === 'hi' ? 'कैटेगरी नाम आवश्यक है।' : 'Category name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      await upsertCategory({
        categoryId: formState.categoryId,
        scope: lockedRestaurantId ? 'restaurant' : formState.scope,
        restaurantId: lockedRestaurantId || formState.restaurantId,
        sourceName: formState.sourceName.trim() || formState.name.trim(),
        name: formState.name,
        nameHi: formState.nameHi,
        imageUrl: formState.imageUrl,
        hasExplicitImageUrl: formState.imageChanged,
        enabled: formState.enabled,
        sortOrder: Number(formState.sortOrder) || 50,
      });
      setFeedback({
        type: 'ok',
        text: lang === 'hi'
          ? `"${formState.name}" कैटेगरी सेव हो गई ✓`
          : `Saved category "${formState.name}" ✓`,
      });
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (cat: LiveCategoryItem) => {
    if (!canManage) return;
    if (lockedRestaurantId && (cat.scope !== 'restaurant' || cat.restaurantId !== lockedRestaurantId)) {
      return;
    }
    setFeedback(null);
    try {
      await upsertCategory({
        categoryId: cat.categoryId,
        scope: cat.scope,
        restaurantId: cat.restaurantId,
        sourceName: cat.sourceName,
        name: cat.name,
        nameHi: cat.nameHi,
        enabled: !cat.enabled,
        sortOrder: cat.sortOrder,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to toggle category.',
      });
    }
  };

  const handleDelete = async (target: LiveCategoryItem) => {
    if (!canManage) return;
    if (
      lockedRestaurantId &&
      (target.scope !== 'restaurant' || target.restaurantId !== lockedRestaurantId)
    ) {
      return;
    }
    setSaving(true);
    try {
      await deleteCategory(target);
      setFeedback({
        type: 'ok',
        text: lang === 'hi'
          ? `"${target.name}" हटाई गई ✓`
          : `Removed category "${target.name}" ✓`,
      });
      setConfirmDelete(null);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {!lockedRestaurantId ? (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setScopeTab('grocery')}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer border transition-colors ${
                scopeTab === 'grocery'
                  ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border-[#0A2558] dark:border-[#D4A44A]'
                  : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
              }`}
            >
              {lang === 'hi' ? 'किराना कैटेगरी' : 'Grocery Categories'}
            </button>
            <button
              type="button"
              onClick={() => setScopeTab('restaurant')}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer border transition-colors ${
                scopeTab === 'restaurant'
                  ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border-[#0A2558] dark:border-[#D4A44A]'
                  : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
              }`}
            >
              {lang === 'hi' ? 'रेस्टोरेंट कैटेगरी' : 'Restaurant Categories'}
            </button>
            <button
              type="button"
              onClick={() => setScopeTab('street_food')}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer border transition-colors ${
                scopeTab === 'street_food'
                  ? 'bg-[#EC4899] text-white border-[#EC4899]'
                  : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#FDF2F8] dark:hover:bg-[#2A1527]'
              }`}
            >
              {lang === 'hi' ? 'स्ट्रीट फूड कैटेगरी' : 'Street Food Categories'}
            </button>

            {scopeTab === 'restaurant' && (
              <select
                value={restFilter}
                onChange={(e) => setRestFilter(e.target.value)}
                className="px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-[#092558] dark:text-white outline-none"
              >
                {allRestaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div className="text-xs font-bold text-[#092558] dark:text-white bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-full px-3.5 py-2">
            {lang === 'hi' ? 'रेस्टोरेंट फूड कैटेगरी:' : 'Food Categories:'} {visibleCategories.length}
          </div>
        )}

        {canManage && (
          <button
            type="button"
            onClick={(e) => openAdd(e)}
            className="px-4 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नई कैटेगरी जोड़ें' : 'Add Category'}</span>
          </button>
        )}
      </div>

      {feedback && (
        <p
          className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <ContextualEditPopover
        isOpen={Boolean(formState && canManage)}
        anchorEl={anchorEl}
        widthPx={560}
        onClose={closeForm}
        title={
          formState?.categoryId
            ? lang === 'hi'
              ? 'कैटेगरी संपादित करें'
              : 'Edit Category'
            : lang === 'hi'
            ? 'नई कैटेगरी बनाएँ'
            : 'Add New Category'
        }
      >
        {formState && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'कैटेगरी नाम (English) *' : 'Category Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={formState.nameHi}
                  onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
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
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
                />
              </div>
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'कैटेगरी कवर इमेज' : 'Category Image'}
              folder="categories"
              entityKey={formState.categoryId || formState.name || 'category'}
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
                className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
              />
              <span>{lang === 'hi' ? 'स्टोर पर दिखाएँ (Enabled)' : 'Enabled on Storefront'}</span>
            </label>

            {formError && (
              <p className="text-xs font-semibold px-3 py-2 rounded-xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-slate-600 dark:text-[#94A3B8] cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Category'}
              </button>
            </div>
          </form>
        )}
      </ContextualEditPopover>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
        {visibleCategories.map((cat) => {
          const isEditing = formState?.categoryId === cat.categoryId;
          const isConfirmingDelete = confirmDelete?.categoryId === cat.categoryId;
          return (
            <div
              key={cat.categoryId}
              data-admin-card="category"
              className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-3 space-y-2 transition-colors ${
                isEditing
                  ? 'border-[#092558] dark:border-[#D4A44A] ring-2 ring-[#092558]/20 dark:ring-[#D4A44A]/20 shadow-sm'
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
                        className="w-full h-full object-contain rounded-lg"
                      />
                    ) : (
                      <span className="text-lg">
                        {cat.scope === 'grocery' ? '🛒' : cat.scope === 'street_food' ? '🧆' : '🍴'}
                      </span>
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

                {canManage && (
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
                      className={`p-1.5 rounded-full border cursor-pointer ${
                        isEditing
                          ? 'bg-[#0A2558] dark:bg-[#1B3261] border-[#0A2558] dark:border-[#D4A44A] text-white'
                          : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-[#092558] dark:text-slate-200'
                      }`}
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

              {isConfirmingDelete && canManage && (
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

/* =========================================================
   2. UNIFIED PRODUCT STOCK CONTROL PANEL
   ========================================================= */
interface StockControlRowItem {
  key: string;
  kind: 'grocery' | 'loose' | 'street_food' | 'food';
  shopName: string;
  restaurantId?: string;
  itemId: string;
  name: string;
  category: string;
  available: boolean;
  stockQty?: number;
  price: number | null;
  unitSuffix?: string;
  stockNote?: string;
}

const STOCK_PAGE_SIZE = 30;

const StockControlRow = React.memo(function StockControlRow({
  row,
  isBusy,
  onSaveQty,
  onToggle,
}: {
  row: StockControlRowItem;
  isBusy: boolean;
  onSaveQty: (row: StockControlRowItem, rawQty: string) => void;
  onToggle: (row: StockControlRowItem, rawQty?: string) => void;
}) {
  const initialQty = row.stockQty !== undefined ? String(row.stockQty) : '';
  const [qtyDraft, setQtyDraft] = useState(initialQty);

  useEffect(() => {
    setQtyDraft(initialQty);
  }, [initialQty]);

  const isDirty = qtyDraft !== initialQty && qtyDraft.trim() !== '';

  return (
    <div
      className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-3 flex flex-wrap items-center justify-between gap-2 ${
        row.available
          ? 'border-[#EAE4D8] dark:border-[#22304A]'
          : 'border-red-300 dark:border-red-800/70 bg-red-50/40 dark:bg-red-900/20'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="font-display font-bold text-sm text-[#092558] dark:text-white truncate">
          {row.name}
        </div>
        <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex items-center gap-1.5">
          <span className="font-semibold text-[#FF8500]">{row.shopName}</span>
          <span>· {row.category}</span>
          {row.price !== null && (
            <span>
              · ₹{row.price}
              {row.unitSuffix || ''}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <input
          type="number"
          min={0}
          max={100000}
          value={qtyDraft}
          onChange={(e) => setQtyDraft(e.target.value)}
          placeholder="Qty"
          className="w-16 px-2.5 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white tabular-nums"
        />
        {isDirty && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSaveQty(row, qtyDraft)}
            className="px-3 py-1 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Set
          </button>
        )}
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onToggle(row, qtyDraft)}
          className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
            row.available
              ? 'bg-emerald-600 text-white'
              : 'bg-red-600 text-white'
          }`}
        >
          {row.available ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <XCircle className="w-3.5 h-3.5" />
          )}
          <span>{row.available ? 'In Stock' : 'Out'}</span>
        </button>
      </div>
    </div>
  );
});

export function StockControlPanel({
  lang,
}: {
  lang: LangCode;
}) {
  const {
    allGroceryItems,
    allLooseGroceryItems,
    allStreetFoodItems,
    allRestaurants,
    updateGroceryProduct,
    toggleLooseGroceryStock,
    toggleStreetFoodStock,
    toggleFoodStock,
  } = useStoreConfig();

  const [scopeFilter, setScopeFilter] = useState<'all' | 'grocery' | 'loose_grocery' | 'street_food' | string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'out' | 'low'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [scopeFilter, stockFilter, searchQuery]);

  const unifiedRows = useMemo(() => {
    const rows: StockControlRowItem[] = [];

    if (scopeFilter === 'all' || scopeFilter === 'loose_grocery') {
      allLooseGroceryItems.forEach((lg) => {
        rows.push({
          key: `lg_${lg.id}`,
          kind: 'loose',
          shopName: lang === 'hi' ? 'खुला किराना' : 'Loose Grocery',
          itemId: lg.id,
          name: lang === 'hi' && lg.nh ? `${lg.n} (${lg.nh})` : lg.n,
          category: lg.c,
          available: lg.available,
          stockQty: lg.stockQty,
          price: lg.price,
          unitSuffix: `/${lg.unit}`,
          stockNote: lg.stockNote,
        });
      });
    }

    if (scopeFilter === 'all' || scopeFilter === 'grocery') {
      allGroceryItems.forEach((g) => {
        rows.push({
          key: `g_${g.id}`,
          kind: 'grocery',
          shopName: 'Grocery',
          itemId: String(g.id),
          name: lang === 'hi' ? g.nh || g.n : g.n,
          category: g.c,
          available: g.available,
          stockQty: g.stockQty,
          price: g.f ?? g.regularPrice,
          stockNote: g.stockNote,
        });
      });
    }

    if (scopeFilter === 'all' || scopeFilter === 'street_food') {
      allStreetFoodItems.forEach((sf) => {
        if (sf.isMasterUnassigned) return;
        rows.push({
          key: `sf_${sf.id}`,
          kind: 'street_food',
          shopName: sf.vendorName
            ? `${lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food'} · ${lang === 'hi' && sf.vendorNameHi ? sf.vendorNameHi : sf.vendorName}`
            : lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food',
          itemId: String(sf.id),
          name: lang === 'hi' ? sf.nh || sf.n : sf.n,
          category: sf.c,
          available: sf.available,
          stockQty: sf.stockQty,
          price: sf.f ?? sf.regularPrice,
          stockNote: sf.stockNote,
        });
      });
    }

    allRestaurants.forEach((r) => {
      if (scopeFilter !== 'all' && scopeFilter !== r.id) return;
      r.allMenu.forEach((f) => {
        rows.push({
          key: `f_${f.foodDocId}`,
          kind: 'food',
          shopName: r.name,
          restaurantId: r.id,
          itemId: String(f.id),
          name: lang === 'hi' ? f.nh || f.n : f.n,
          category: f.c,
          available: f.available,
          stockQty: f.stockQty,
          price: f.f ?? f.regularPrice,
        });
      });
    });

    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (stockFilter === 'out' && row.available) return false;
      if (stockFilter === 'low' && !(row.stockQty !== undefined && row.stockQty <= 5)) return false;
      if (!q) return true;
      return `${row.name} ${row.category} ${row.shopName}`.toLowerCase().includes(q);
    });
  }, [allGroceryItems, allLooseGroceryItems, allStreetFoodItems, allRestaurants, scopeFilter, stockFilter, searchQuery, lang]);

  const totalPages = Math.max(1, Math.ceil(unifiedRows.length / STOCK_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * STOCK_PAGE_SIZE;
    return unifiedRows.slice(start, start + STOCK_PAGE_SIZE);
  }, [unifiedRows, safePage]);

  const handleToggle = useCallback(
    async (row: StockControlRowItem, rawQty?: string) => {
      setBusyKey(row.key);
      setFeedback(null);
      const parsedQty = rawQty && rawQty.trim() !== '' ? Number(rawQty) : row.stockQty;
      try {
        if (row.kind === 'loose') {
          await toggleLooseGroceryStock(
            row.itemId,
            !row.available,
            Number.isFinite(parsedQty) ? parsedQty : undefined,
            row.stockNote
          );
        } else if (row.kind === 'grocery') {
          await updateGroceryProduct(row.itemId, {
            available: !row.available,
            price: row.price ?? 0,
            stockNote: row.stockNote,
            stockQty: Number.isFinite(parsedQty) ? parsedQty : undefined,
          });
        } else if (row.kind === 'street_food') {
          await toggleStreetFoodStock(
            row.itemId,
            !row.available,
            Number.isFinite(parsedQty) ? parsedQty : undefined,
            row.stockNote
          );
        } else if (row.restaurantId) {
          await toggleFoodStock(
            row.restaurantId,
            row.itemId,
            !row.available,
            Number.isFinite(parsedQty) ? parsedQty : undefined
          );
        }
      } catch (err) {
        setFeedback(err instanceof Error ? err.message : 'Stock update failed.');
      } finally {
        setBusyKey(null);
      }
    },
    [toggleLooseGroceryStock, updateGroceryProduct, toggleStreetFoodStock, toggleFoodStock]
  );

  const handleSaveQty = useCallback(
    async (row: StockControlRowItem, rawQty: string) => {
      if (rawQty.trim() === '') return;
      const qty = Math.max(0, Math.min(100000, Math.round(Number(rawQty))));
      if (!Number.isFinite(qty)) return;
      setBusyKey(row.key);
      setFeedback(null);
      try {
        if (row.kind === 'loose') {
          await toggleLooseGroceryStock(
            row.itemId,
            qty > 0 ? row.available : false,
            qty,
            row.stockNote
          );
        } else if (row.kind === 'grocery') {
          await updateGroceryProduct(row.itemId, {
            available: qty > 0 ? row.available : false,
            price: row.price ?? 0,
            stockNote: row.stockNote,
            stockQty: qty,
          });
        } else if (row.kind === 'street_food') {
          await toggleStreetFoodStock(
            row.itemId,
            qty > 0 ? row.available : false,
            qty,
            row.stockNote
          );
        } else if (row.restaurantId) {
          await toggleFoodStock(
            row.restaurantId,
            row.itemId,
            qty > 0 ? row.available : false,
            qty
          );
        }
        setFeedback(`Updated stock quantity for "${row.name}" to ${qty} ✓`);
      } catch (err) {
        setFeedback(err instanceof Error ? err.message : 'Failed to save stock quantity.');
      } finally {
        setBusyKey(null);
      }
    },
    [toggleLooseGroceryStock, updateGroceryProduct, toggleStreetFoodStock, toggleFoodStock]
  );

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-5">
            <Search className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'प्रोडक्ट या डिश खोजें...' : 'Search any product or dish...'}
              className="w-full pl-9 pr-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
            >
              <option value="all">{lang === 'hi' ? 'सभी स्टोर आइटम' : 'All Grocery, Street Food & Restaurants'}</option>
              <option value="loose_grocery">{lang === 'hi' ? 'केवल खुला किराना' : 'Loose Grocery & Essentials'}</option>
              <option value="grocery">{lang === 'hi' ? 'केवल पैकेज्ड किराना' : 'Packaged Grocery Only'}</option>
              <option value="street_food">{lang === 'hi' ? 'केवल स्ट्रीट फूड' : 'Street Food Only'}</option>
              {allRestaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as 'all' | 'out' | 'low')}
              className="w-full px-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
            >
              <option value="all">{lang === 'hi' ? 'सभी स्टॉक' : 'All Stock'} ({unifiedRows.length})</option>
              <option value="out">{lang === 'hi' ? 'आउट ऑफ स्टॉक' : 'Out of Stock Only'}</option>
              <option value="low">{lang === 'hi' ? 'कम स्टॉक (≤ 5)' : 'Low Stock (≤ 5)'}</option>
            </select>
          </div>
        </div>
        {feedback && (
          <p className="text-xs font-semibold text-[#092558] dark:text-white bg-[#FAF6EF] dark:bg-[#182235] px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A]">
            {feedback}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-2.5">
        {paginatedRows.map((row) => (
          <StockControlRow
            key={row.key}
            row={row}
            isBusy={busyKey === row.key}
            onSaveQty={(r, qty) => void handleSaveQty(r, qty)}
            onToggle={(r, qty) => void handleToggle(r, qty)}
          />
        ))}
      </div>

      <AdminPagination
        lang={lang}
        page={safePage}
        totalItems={unifiedRows.length}
        pageSize={STOCK_PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );
}

/* =========================================================
   3. DELIVERY CHARGE SETTINGS PANEL
   ========================================================= */
export function DeliverySettingsPanel({
  lang,
  isSuperAdmin,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
}) {
  const { storeSettings, updateStoreSettings } = useStoreConfig();

  const [groceryCharge, setGroceryCharge] = useState(
    String(storeSettings.groceryDeliveryCharge)
  );
  const [restaurantCharge, setRestaurantCharge] = useState(
    String(storeSettings.restaurantDeliveryCharge)
  );
  const [freeThreshold, setFreeThreshold] = useState(
    String(storeSettings.freeDeliveryThreshold)
  );
  const [minOrder, setMinOrder] = useState(String(storeSettings.minOrderAmount));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setGroceryCharge(String(storeSettings.groceryDeliveryCharge));
    setRestaurantCharge(String(storeSettings.restaurantDeliveryCharge));
    setFreeThreshold(String(storeSettings.freeDeliveryThreshold));
    setMinOrder(String(storeSettings.minOrderAmount));
  }, [storeSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateStoreSettings({
        groceryDeliveryCharge: Math.max(0, Number(groceryCharge || 0)),
        restaurantDeliveryCharge: Math.max(0, Number(restaurantCharge || 0)),
        freeDeliveryThreshold: Math.max(0, Number(freeThreshold || 0)),
        minOrderAmount: Math.max(0, Number(minOrder || 0)),
      });
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? 'डिलीवरी चार्ज सेटिंग्स सेव हो गईं ✓ ग्राहक कार्ट और WhatsApp पर तुरंत लागू!'
            : 'Delivery charge settings saved ✓ Applied live across Cart, Checkout & WhatsApp!',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save delivery settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 max-w-3xl">
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] text-[#FF8500] flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-base text-[#092558] dark:text-white">
              {lang === 'hi' ? 'डिलीवरी चार्ज नियंत्रण' : 'Delivery Charge Control'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi'
                ? '₹0 सेट करने पर फ़्री डिलीवरी दिखेगी। किराना और रेस्टोरेंट के लिए अलग-अलग चार्ज तय करें — एक ही शुल्क दोबारा नहीं जुड़ेगा।'
                : 'Set ₹0 for Free Delivery. Separate single charges apply per category (Grocery / Restaurant) — never double-charged across multiple restaurants.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#092558] dark:text-slate-200">
                {lang === 'hi' ? 'किराना डिलीवरी चार्ज (₹)' : 'Grocery Delivery Charge (₹)'}
              </label>
              <button
                type="button"
                disabled={!isSuperAdmin}
                onClick={() => setGroceryCharge('0')}
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'फ़्री करें (₹0)' : 'Set Free (₹0)'}
              </button>
            </div>
            <input
              type="number"
              min={0}
              max={10000}
              step="1"
              disabled={!isSuperAdmin}
              value={groceryCharge}
              onChange={(e) => setGroceryCharge(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-base font-bold text-[#092558] dark:text-white tabular-nums outline-none"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#092558] dark:text-slate-200">
                {lang === 'hi' ? 'रेस्टोरेंट डिलीवरी चार्ज (₹)' : 'Restaurant Delivery Charge (₹)'}
              </label>
              <button
                type="button"
                disabled={!isSuperAdmin}
                onClick={() => setRestaurantCharge('0')}
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'फ़्री करें (₹0)' : 'Set Free (₹0)'}
              </button>
            </div>
            <input
              type="number"
              min={0}
              max={10000}
              step="1"
              disabled={!isSuperAdmin}
              value={restaurantCharge}
              onChange={(e) => setRestaurantCharge(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-base font-bold text-[#092558] dark:text-white tabular-nums outline-none"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-1.5">
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200">
              {lang === 'hi' ? 'फ़्री डिलीवरी न्यूनतम ऑर्डर (₹, 0 = बंद)' : 'Free Delivery Threshold (₹, 0 = off)'}
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              step="10"
              disabled={!isSuperAdmin}
              value={freeThreshold}
              onChange={(e) => setFreeThreshold(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none"
            />
            <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi'
                ? 'इस राशि से ऊपर सबटोटल होने पर डिलीवरी अपने आप ₹0 हो जाएगी।'
                : 'Orders with subtotal at or above this amount automatically get Free Delivery.'}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-1.5">
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200">
              {lang === 'hi' ? 'न्यूनतम ऑर्डर राशि (₹, 0 = कोई सीमा नहीं)' : 'Minimum Order Amount (₹, 0 = none)'}
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              step="10"
              disabled={!isSuperAdmin}
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none"
            />
            <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi'
                ? 'चेकआउट के लिए न्यूनतम ऑर्डर राशि।'
                : 'Minimum subtotal required before customer can place order.'}
            </p>
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {isSuperAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {saving
                ? lang === 'hi'
                  ? 'सेव हो रहा है...'
                  : 'Saving...'
                : lang === 'hi'
                ? 'डिलीवरी सेटिंग सेव करें'
                : 'Save Delivery Settings'}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

/* =========================================================
   4. ORDER MANAGEMENT PANEL
   ========================================================= */
interface AdminOrderRow {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  deliveryCharge: number;
  total: number;
  status: OrderLifecycleStatus;
  comboItems?: OrderComboSummary[];
  sellerAllocations?: ComboSellerAllocation[];
  createdAtMs: number;
  createdAtText: string;
}

const ORDERS_PAGE_SIZE = 25;

const OrderRowCard = React.memo(function OrderRowCard({
  ord,
  isBusy,
  onStatusChange,
}: {
  ord: AdminOrderRow;
  isBusy: boolean;
  onStatusChange: (orderId: string, nextStatus: OrderLifecycleStatus) => void;
}) {
  return (
    <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white">
            {ord.customerName} · ₹{ord.total}
          </div>
          <div className="text-xs text-slate-600 dark:text-[#94A3B8]">
            {ord.createdAtText || 'Recent'} · {ord.itemCount} items · Subtotal ₹{ord.subtotal} + Delivery ₹{ord.deliveryCharge}
          </div>
        </div>

        <select
          disabled={isBusy}
          value={ord.status}
          onChange={(e) =>
            onStatusChange(ord.id, e.target.value as OrderLifecycleStatus)
          }
          className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none cursor-pointer"
        >
          <option value="sent_to_whatsapp">Sent to WhatsApp</option>
          <option value="confirmed">Confirmed</option>
          <option value="preparing">Preparing</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {(ord.phone || ord.address) && (
        <div className="text-xs text-slate-600 dark:text-[#94A3B8]">
          {[ord.phone ? `Phone: ${ord.phone}` : '', ord.address ? `Address: ${ord.address}` : '']
            .filter(Boolean)
            .join(' · ')}
        </div>
      )}

      <pre className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-xl p-2.5 max-h-32 overflow-y-auto">
        {ord.itemsSummary}
      </pre>

      {ord.comboItems && ord.comboItems.length > 0 && (
        <div className="rounded-xl bg-amber-50/70 dark:bg-[#1A1916] border border-[#FFD9AE] dark:border-[#63502A] p-2.5 space-y-1.5">
          <div className="text-[11px] font-extrabold text-[#092558] dark:text-[#FFBF24] uppercase tracking-wider">
            Smart Combo & Multi-Shop Revenue Split
          </div>
          <div className="space-y-1 text-xs">
            {ord.comboItems.map((ci) => (
              <div key={ci.comboId} className="text-[#092558] dark:text-slate-100 font-semibold tabular-nums">
                {ci.quantity}× {ci.comboName} — ₹{formatRupeeAmount(ci.lineTotal)}{' '}
                <span className="text-[11px] font-normal text-slate-600 dark:text-[#94A3B8]">
                  ({ci.componentsSummary})
                </span>
              </div>
            ))}
          </div>
          {ord.sellerAllocations && ord.sellerAllocations.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {ord.sellerAllocations.map((alloc) => (
                <span
                  key={alloc.shopId}
                  className="px-2 py-0.5 rounded-md bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-bold text-[#092558] dark:text-slate-200 tabular-nums"
                >
                  {alloc.shopName}: Share ₹{formatRupeeAmount(alloc.allocatedComboRevenue)} · Comm ₹
                  {formatRupeeAmount(alloc.commissionAmount)} ({alloc.commissionRate}%) · Net ₹
                  {formatRupeeAmount(alloc.netSellerEarnings)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export function OrdersManagerPanel({ lang }: { lang: LangCode }) {
  const { updateOrderStatus } = useStoreConfig();
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderLifecycleStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    const q = query(collection(db, 'orders'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AdminOrderRow[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : 0;
          const dateText = data.createdAt?.toDate
            ? data.createdAt.toDate().toLocaleString()
            : '';
          const rawStatus = String(data.status || 'sent_to_whatsapp');
          const status: OrderLifecycleStatus =
            rawStatus === 'confirmed' ||
            rawStatus === 'preparing' ||
            rawStatus === 'delivered' ||
            rawStatus === 'cancelled'
              ? rawStatus
              : 'sent_to_whatsapp';
          return {
            id: d.id,
            customerName: String(data.customerName || 'Customer'),
            phone: String(data.phone || ''),
            address: String(data.address || ''),
            itemsSummary: String(data.itemsSummary || ''),
            itemCount: Number(data.itemCount || 0),
            subtotal: Number(data.subtotal || 0),
            deliveryCharge: Number(data.deliveryCharge || 0),
            total: Number(data.total || 0),
            status,
            ...(Array.isArray(data.comboItems)
              ? { comboItems: data.comboItems as OrderComboSummary[] }
              : {}),
            ...(Array.isArray(data.sellerAllocations)
              ? { sellerAllocations: data.sellerAllocations as ComboSellerAllocation[] }
              : {}),
            createdAtMs: ts,
            createdAtText: dateText,
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to load orders:', err);
        setErrorMsg('Could not load orders.');
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return `${o.customerName} ${o.phone} ${o.address} ${o.itemsSummary}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ORDERS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * ORDERS_PAGE_SIZE;
    return filtered.slice(start, start + ORDERS_PAGE_SIZE);
  }, [filtered, safePage]);

  const handleStatusChange = useCallback(
    async (orderId: string, nextStatus: OrderLifecycleStatus) => {
      setBusyId(orderId);
      setErrorMsg(null);
      try {
        await updateOrderStatus(orderId, nextStatus);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not update order status.');
      } finally {
        setBusyId(null);
      }
    },
    [updateOrderStatus]
  );

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="relative sm:col-span-7">
          <Search className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'hi' ? 'ग्राहक नाम, नंबर या आइटम खोजें...' : 'Search by customer, phone, or items...'}
            className="w-full pl-9 pr-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
          />
        </div>
        <div className="sm:col-span-5">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | OrderLifecycleStatus)
            }
            className="w-full px-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
          >
            <option value="all">{lang === 'hi' ? 'सभी ऑर्डर' : 'All Orders'} ({orders.length})</option>
            <option value="sent_to_whatsapp">Sent to WhatsApp</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2">
          {errorMsg}
        </p>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
          {lang === 'hi' ? 'ऑर्डर लोड हो रहे हैं...' : 'Loading orders...'}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
          {lang === 'hi' ? 'कोई ऑर्डर नहीं मिला।' : 'No matching orders found.'}
        </div>
      ) : (
        <div className="space-y-3">
          {paginatedOrders.map((ord) => (
            <OrderRowCard
              key={ord.id}
              ord={ord}
              isBusy={busyId === ord.id}
              onStatusChange={(id, status) => void handleStatusChange(id, status)}
            />
          ))}
          <AdminPagination
            lang={lang}
            page={safePage}
            totalItems={filtered.length}
            pageSize={ORDERS_PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

/* =========================================================
   5. WEBSITE SETTINGS PANEL
   ========================================================= */
export function WebsiteSettingsPanel({
  lang,
  isSuperAdmin,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
}) {
  const { storeSettings, updateStoreSettings } = useStoreConfig();
  const [closedMsgEn, setClosedMsgEn] = useState(storeSettings.closedMessageEn);
  const [closedMsgHi, setClosedMsgHi] = useState(storeSettings.closedMessageHi);
  const [whatsappNumber, setWhatsappNumber] = useState(storeSettings.whatsappNumber);
  const [announcementEn, setAnnouncementEn] = useState(storeSettings.announcementEn);
  const [announcementHi, setAnnouncementHi] = useState(storeSettings.announcementHi);
  const [cloudinaryCloudName, setCloudinaryCloudName] = useState(
    storeSettings.cloudinaryCloudName
  );
  const [cloudinaryUploadPreset, setCloudinaryUploadPreset] = useState(
    storeSettings.cloudinaryUploadPreset
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setClosedMsgEn(storeSettings.closedMessageEn);
    setClosedMsgHi(storeSettings.closedMessageHi);
    setWhatsappNumber(storeSettings.whatsappNumber);
    setAnnouncementEn(storeSettings.announcementEn);
    setAnnouncementHi(storeSettings.announcementHi);
    setCloudinaryCloudName(storeSettings.cloudinaryCloudName);
    setCloudinaryUploadPreset(storeSettings.cloudinaryUploadPreset);
  }, [storeSettings]);

  const cloudinaryReady = isCloudinaryConfigured({
    cloudName: cloudinaryCloudName,
    uploadPreset: cloudinaryUploadPreset,
  });

  const handleToggleOrdering = async () => {
    if (!isSuperAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateStoreSettings({
        orderingEnabled: !storeSettings.orderingEnabled,
      });
      setFeedback({
        type: 'ok',
        text: !storeSettings.orderingEnabled
          ? 'Store ordering is now OPEN ✓'
          : 'Store ordering is now PAUSED ✓',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to toggle store ordering.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const digits = whatsappNumber.replace(/[^0-9]/g, '');
    if (!/^[0-9]{10,15}$/.test(digits)) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया कंट्री कोड सहित मान्य WhatsApp नंबर दर्ज करें (10–15 अंक)।'
            : 'Please enter a valid WhatsApp number with country code (10–15 digits).',
      });
      return;
    }

    const cleanCloud = cloudinaryCloudName.trim();
    const cleanPreset = cloudinaryUploadPreset.trim();
    if (cleanCloud && !/^[a-zA-Z0-9_-]{2,100}$/.test(cleanCloud)) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'Cloudinary Cloud Name में केवल अक्षर, अंक, _ या - उपयोग करें।'
            : 'Cloudinary Cloud Name should only contain letters, numbers, underscores, or hyphens.',
      });
      return;
    }
    if (cleanPreset && !/^[a-zA-Z0-9_.-]{2,100}$/.test(cleanPreset)) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'Cloudinary Upload Preset नाम मान्य नहीं है।'
            : 'Cloudinary Upload Preset name contains invalid characters.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await updateStoreSettings({
        closedMessageEn: closedMsgEn,
        closedMessageHi: closedMsgHi,
        whatsappNumber: digits,
        announcementEn,
        announcementHi,
        cloudinaryCloudName: cleanCloud,
        cloudinaryUploadPreset: cleanPreset,
      });
      setFeedback({
        type: 'ok',
        text: lang === 'hi' ? 'वेबसाइट सेटिंग्स सेव हो गईं ✓' : 'Website settings saved ✓',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save website settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <div
        className={`rounded-[20px] border-2 p-5 bg-white dark:bg-[#131C2E] ${
          storeSettings.orderingEnabled
            ? 'border-emerald-300 dark:border-emerald-700/60'
            : 'border-[#FF8500]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'ग्राहक ऑर्डरिंग स्थिति' : 'Customer Ordering Status'}
            </div>
            <h3 className="font-display font-extrabold text-xl text-[#092558] dark:text-white mt-1">
              {storeSettings.orderingEnabled
                ? lang === 'hi'
                  ? 'स्टोर ऑर्डर स्वीकार कर रहा है'
                  : 'Store is OPEN for Orders'
                : lang === 'hi'
                ? 'ऑर्डरिंग अस्थायी रूप से बंद है'
                : 'Store Ordering is PAUSED'}
            </h3>
          </div>

          {isSuperAdmin && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleToggleOrdering()}
              className={`px-5 py-3 rounded-full font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 ${
                storeSettings.orderingEnabled
                  ? 'bg-[#FF8500] hover:bg-[#e57800] text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {storeSettings.orderingEnabled ? (
                <>
                  <PauseCircle className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'ऑर्डरिंग रोकें' : 'Pause Ordering'}</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'ऑर्डरिंग चालू करें' : 'Resume Ordering'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-5 space-y-4"
      >
        <div>
          <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
            {lang === 'hi' ? 'WhatsApp ऑर्डर नंबर (कंट्री कोड सहित)' : 'WhatsApp Order Number (with Country Code)'}
          </label>
          <input
            type="text"
            maxLength={20}
            disabled={!isSuperAdmin}
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="916263608042"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              Website Announcement Banner (English, Optional)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={announcementEn}
              onChange={(e) => setAnnouncementEn(e.target.value)}
              placeholder="e.g., Fresh weekend biryani & free grocery delivery above ₹299!"
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              वेबसाइट घोषणा संदेश (हिन्दी, वैकल्पिक)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={announcementHi}
              onChange={(e) => setAnnouncementHi(e.target.value)}
              placeholder="जैसे: आज ₹299 से ऊपर किराना ऑर्डर पर फ्री डिलीवरी!"
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              Paused Store Notice (English)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={closedMsgEn}
              onChange={(e) => setClosedMsgEn(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
              ऑर्डर बंद होने का संदेश (हिन्दी)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={closedMsgHi}
              onChange={(e) => setClosedMsgHi(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
            />
          </div>
        </div>

        {/* Free External Image Hosting (Cloudinary Unsigned Upload) */}
        <div className="pt-3 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#FAF6EF] dark:bg-[#182235] text-[#FF8500] flex items-center justify-center shrink-0">
                <CloudUpload className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-display font-bold text-sm text-[#092558] dark:text-white">
                  {lang === 'hi'
                    ? 'इमेज होस्टिंग (Cloudinary फ्री प्लान)'
                    : 'Image Hosting (Cloudinary Free Tier)'}
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                  {lang === 'hi'
                    ? 'Firebase Spark प्लान पर बिना Blaze अपग्रेड किए सभी प्रोडक्ट, कैटेगरी और रेस्टोरेंट इमेज अपलोड करें।'
                    : 'Upload Grocery, Loose Grocery, Restaurant, Menu, Category & Offer images on Firebase Spark without upgrading to Blaze.'}
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                cloudinaryReady
                  ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-700/50'
              }`}
            >
              {cloudinaryReady
                ? lang === 'hi'
                  ? 'तैयार ✓'
                  : 'Ready ✓'
                : lang === 'hi'
                ? 'सेटअप आवश्यक'
                : 'Setup Needed'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                Cloudinary Cloud Name
              </label>
              <input
                type="text"
                maxLength={100}
                disabled={!isSuperAdmin}
                value={cloudinaryCloudName}
                onChange={(e) => setCloudinaryCloudName(e.target.value)}
                placeholder="e.g. nagrimart_cdn"
                className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-medium text-[#092558] dark:text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                Unsigned Upload Preset
              </label>
              <input
                type="text"
                maxLength={100}
                disabled={!isSuperAdmin}
                value={cloudinaryUploadPreset}
                onChange={(e) => setCloudinaryUploadPreset(e.target.value)}
                placeholder="e.g. nagrimart_unsigned"
                className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-medium text-[#092558] dark:text-white outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-xl px-3 py-2 leading-relaxed">
            {lang === 'hi'
              ? 'फ्री सेटअप: cloudinary.com पर मुफ्त अकाउंट बनाएँ → Dashboard से Cloud Name कॉपी करें → Settings → Upload → Add upload preset में Signing Mode को "Unsigned" चुनें और यहाँ पेस्ट कर सेव करें।'
              : 'Free Setup: Create a free Cloudinary account → copy Cloud Name from Dashboard → Settings → Upload → Add upload preset (set Signing Mode to "Unsigned") → paste both values here and save.'}
          </p>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {isSuperAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {saving
                ? lang === 'hi'
                  ? 'सेव हो रहा है...'
                  : 'Saving...'
                : lang === 'hi'
                ? 'वेबसाइट सेटिंग्स सेव करें'
                : 'Save Website Settings'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

/* =========================================================
   6. GLOBAL RESTAURANT DISCOUNT PRICING (SUPER ADMIN ONLY)
   ========================================================= */
const GLOBAL_DISCOUNT_PRESETS = [5, 10, 15, 20] as const;

export function GlobalRestaurantDiscountPricingPanel({
  lang,
  isSuperAdmin,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
}) {
  const { storeSettings, updateStoreSettings } = useStoreConfig();

  const [enabled, setEnabled] = useState<boolean>(storeSettings.globalRestaurantDiscountEnabled);
  const [percentStr, setPercentStr] = useState<string>(
    String(storeSettings.globalRestaurantDiscountPercent ?? 10)
  );
  const [isCustomMode, setIsCustomMode] = useState<boolean>(
    !GLOBAL_DISCOUNT_PRESETS.includes(
      Number(storeSettings.globalRestaurantDiscountPercent) as (typeof GLOBAL_DISCOUNT_PRESETS)[number]
    )
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const syncedEnabled = Boolean(storeSettings.globalRestaurantDiscountEnabled);
    const syncedPct = Number.isFinite(storeSettings.globalRestaurantDiscountPercent)
      ? storeSettings.globalRestaurantDiscountPercent
      : 10;
    setEnabled(syncedEnabled);
    setPercentStr(String(syncedPct));
    setIsCustomMode(
      !GLOBAL_DISCOUNT_PRESETS.includes(syncedPct as (typeof GLOBAL_DISCOUNT_PRESETS)[number])
    );
  }, [
    storeSettings.globalRestaurantDiscountEnabled,
    storeSettings.globalRestaurantDiscountPercent,
  ]);

  if (!isSuperAdmin) {
    return null;
  }

  const parsedPercent = Number(percentStr);
  const isValidPercent =
    percentStr.trim() !== '' &&
    Number.isFinite(parsedPercent) &&
    parsedPercent > 0 &&
    parsedPercent <= 200;
  const effectivePreviewPercent = isValidPercent ? Math.round(parsedPercent * 100) / 100 : 0;

  const sampleOriginal = 100;
  const sampleRegular =
    effectivePreviewPercent > 0
      ? calculateGlobalRestaurantRegularPrice(sampleOriginal, true, effectivePreviewPercent) ??
        sampleOriginal
      : sampleOriginal;

  const handleSelectPreset = (pct: number) => {
    setIsCustomMode(false);
    setPercentStr(String(pct));
    setFeedback(null);
  };

  const handleSelectCustom = () => {
    setIsCustomMode(true);
    setFeedback(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    if (!isValidPercent) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया 0 से अधिक और 200 तक मान्य प्रतिशत दर्ज करें।'
            : 'Please enter a valid percentage greater than 0 and up to 200%.',
      });
      return;
    }

    const cleanPercent = Math.round(parsedPercent * 100) / 100;
    setSaving(true);
    setFeedback(null);
    try {
      await updateStoreSettings({
        globalRestaurantDiscountEnabled: enabled,
        globalRestaurantDiscountPercent: cleanPercent,
      });
      setFeedback({
        type: 'ok',
        text: enabled
          ? lang === 'hi'
            ? `ग्लोबल रेस्टोरेंट डिस्काउंट प्राइसिंग सेव हो गई: चालू (${cleanPercent}% बढ़ोतरी) ✓`
            : `Global Restaurant Discount Pricing saved: ON (${cleanPercent}% regular price markup) ✓`
          : lang === 'hi'
          ? 'ग्लोबल रेस्टोरेंट डिस्काउंट प्राइसिंग सेव हो गई: बंद (मूल कीमतें दिखेंगी) ✓'
          : 'Global Restaurant Discount Pricing saved: OFF (customers see original prices only) ✓',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save global discount settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 max-w-3xl">
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-5 space-y-5">
        {/* Header + Global ON / OFF Switch */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE4D8] dark:border-[#22304A]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#FFD9AE] dark:border-[#63502A] text-[#FF8500] flex items-center justify-center shrink-0">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-lg text-[#092558] dark:text-white leading-tight">
                Global Restaurant Discount Pricing
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1 leading-relaxed">
                {lang === 'hi'
                  ? 'सभी रेस्टोरेंट व्यंजनों पर एक साथ क्रॉस-आउट नियमित मूल्य और वास्तविक बिक्री मूल्य दिखाएं (बिल और डिलीवरी चार्ज में कोई बदलाव नहीं होगा)।'
                  : 'Automatically show a crossed-out Nagri Mart regular price above every restaurant dish while keeping all selling prices and checkout totals unchanged.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Enable Global Restaurant Discount Pricing"
            onClick={() => {
              setEnabled((prev) => !prev);
              setFeedback(null);
            }}
            className={`px-4 py-2.5 rounded-full font-display font-extrabold text-xs inline-flex items-center gap-2.5 shrink-0 cursor-pointer transition-colors border ${
              enabled
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 border-[#EAE4D8] dark:border-[#22304A]'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                enabled ? 'bg-white' : 'bg-slate-400 dark:bg-slate-500'
              }`}
            />
            <span>{enabled ? 'ON · Enabled' : 'OFF · Disabled'}</span>
          </button>
        </div>

        {/* Regular Price Increase Percentage Controls */}
        <div className="space-y-2.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
            Regular Price Increase Percentage
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {GLOBAL_DISCOUNT_PRESETS.map((pct) => {
              const active = !isCustomMode && Number(percentStr) === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handleSelectPreset(pct)}
                  className={`px-4 py-2 rounded-full text-xs font-display font-bold cursor-pointer transition-colors border tabular-nums ${
                    active
                      ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border-[#0A2558] dark:border-[#D4A44A]'
                      : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FF8500]'
                  }`}
                >
                  {pct}%
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleSelectCustom}
              className={`px-4 py-2 rounded-full text-xs font-display font-bold cursor-pointer transition-colors border ${
                isCustomMode
                  ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border-[#0A2558] dark:border-[#D4A44A]'
                  : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FF8500]'
              }`}
            >
              Custom
            </button>
          </div>

          {isCustomMode && (
            <div className="pt-1 max-w-xs">
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                Custom Percentage (%)
              </label>
              <div className="relative flex items-center">
                <input
                  type="number"
                  min={0.5}
                  max={200}
                  step="any"
                  value={percentStr}
                  onChange={(e) => {
                    setPercentStr(e.target.value);
                    setFeedback(null);
                  }}
                  placeholder="e.g. 12"
                  className="w-full px-3.5 py-2 pr-9 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#FF8500] tabular-nums"
                />
                <span className="absolute right-3 text-xs font-bold text-slate-500">%</span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
            {lang === 'hi'
              ? 'नियमित कीमत हमेशा रेस्टोरेंट के मूल बिक्री मूल्य से गणना होकर अगले ₹10 तक ऊपर राउंड होती है।'
              : 'Calculated from each restaurant dish’s original selling price and rounded UP to the next ₹10 for clean storefront display.'}
          </p>
        </div>

        {/* Live Example Price Calculation Preview Box */}
        <div className="rounded-[16px] bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#E2C896] dark:border-[#63502A] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#092558] dark:text-[#FFBF24]">
              Live Price Calculation Preview
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                enabled
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {enabled ? 'Customer Display: Discount ON' : 'Customer Display: OFF (Original Only)'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm tabular-nums">
            <div className="flex items-center justify-between bg-white dark:bg-[#131C2E] rounded-xl px-3 py-2 border border-[#EAE4D8] dark:border-[#22304A]">
              <span className="text-slate-600 dark:text-[#94A3B8]">Original Restaurant Price:</span>
              <span className="font-bold text-[#092558] dark:text-white">₹{sampleOriginal}</span>
            </div>
            <div className="flex items-center justify-between bg-white dark:bg-[#131C2E] rounded-xl px-3 py-2 border border-[#EAE4D8] dark:border-[#22304A]">
              <span className="text-slate-600 dark:text-[#94A3B8]">Selected Increase:</span>
              <span className="font-bold text-[#FF8500]">{effectivePreviewPercent}%</span>
            </div>
            <div className="flex items-center justify-between bg-white dark:bg-[#131C2E] rounded-xl px-3 py-2 border border-[#EAE4D8] dark:border-[#22304A]">
              <span className="text-slate-600 dark:text-[#94A3B8]">Nagri Mart Regular Price:</span>
              <span className="font-bold text-[#092558] dark:text-white">
                {enabled ? `₹${sampleRegular}` : `Hidden (₹${sampleOriginal} shown)`}
              </span>
            </div>
            <div className="flex items-center justify-between bg-white dark:bg-[#131C2E] rounded-xl px-3 py-2 border border-[#EAE4D8] dark:border-[#22304A]">
              <span className="text-slate-600 dark:text-[#94A3B8]">Nagri Mart Discounted Price:</span>
              <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                ₹{sampleOriginal}
              </span>
            </div>
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
            <span>
              Customer sees:{' '}
              {enabled && sampleRegular > sampleOriginal ? (
                <span className="inline-flex items-baseline gap-1.5 font-bold text-[#092558] dark:text-white">
                  <span className="text-sm font-extrabold">₹{sampleOriginal}</span>
                  <span className="line-through text-xs text-slate-400">₹{sampleRegular}</span>
                </span>
              ) : (
                <span className="font-extrabold text-[#092558] dark:text-white">
                  ₹{sampleOriginal}
                </span>
              )}
            </span>
            {effectivePreviewPercent > 0 && (
              <span>
                Sample rounding ({effectivePreviewPercent}%):{' '}
                ₹50 → ₹{calculateGlobalRestaurantRegularPrice(50, true, effectivePreviewPercent) ?? 50} ·{' '}
                ₹70 → ₹{calculateGlobalRestaurantRegularPrice(70, true, effectivePreviewPercent) ?? 70} ·{' '}
                ₹90 → ₹{calculateGlobalRestaurantRegularPrice(90, true, effectivePreviewPercent) ?? 90}
              </span>
            )}
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3.5 py-2.5 rounded-xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {saving
              ? lang === 'hi'
                ? 'सेव हो रहा है...'
                : 'Saving...'
              : lang === 'hi'
              ? 'बदलाव सेव करें'
              : 'Save Changes'}
          </button>
        </div>
      </div>
    </form>
  );
}

