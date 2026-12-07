import React, { useEffect, useMemo, useState } from 'react';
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
  AreaDeliveryRule,
  LiveCategoryItem,
  OrderLifecycleStatus,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { db } from '../../firebase';
import { isCloudinaryConfigured } from '../../utils/imageUpload';
import { ImageUploadField } from './ImageUploadField';

/* =========================================================
   1. CATEGORY MANAGEMENT PANEL
   ========================================================= */
interface CategoryFormState {
  categoryId?: string;
  scope: 'grocery' | 'restaurant';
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
  canManageCategories = false,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
  lockedRestaurantId?: string;
  canManageCategories?: boolean;
}) {
  const { allCategories, allRestaurants, upsertCategory, deleteCategory } = useStoreConfig();
  const canManage = isSuperAdmin || Boolean(lockedRestaurantId && canManageCategories);
  const [scopeTab, setScopeTab] = useState<'grocery' | 'restaurant'>(
    lockedRestaurantId ? 'restaurant' : 'grocery'
  );
  const [restFilter, setRestFilter] = useState<string>(
    lockedRestaurantId || allRestaurants[0]?.id || 'fv'
  );
  const [formState, setFormState] = useState<CategoryFormState | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LiveCategoryItem | null>(null);
  const [saving, setSaving] = useState(false);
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

  const openAdd = () => {
    setFeedback(null);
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

  const openEdit = (cat: LiveCategoryItem) => {
    setFeedback(null);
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
      setFeedback({ type: 'err', text: lang === 'hi' ? 'कैटेगरी नाम आवश्यक है।' : 'Category name is required.' });
      return;
    }
    setSaving(true);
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
      setFormState(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save category.',
      });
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

  const handleDelete = async () => {
    if (!confirmDelete || !canManage) return;
    if (
      lockedRestaurantId &&
      (confirmDelete.scope !== 'restaurant' || confirmDelete.restaurantId !== lockedRestaurantId)
    ) {
      return;
    }
    setSaving(true);
    try {
      await deleteCategory(confirmDelete);
      setFeedback({
        type: 'ok',
        text: lang === 'hi'
          ? `"${confirmDelete.name}" हटाई गई ✓`
          : `Removed category "${confirmDelete.name}" ✓`,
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
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                scopeTab === 'grocery'
                  ? 'bg-[#092C68] text-white'
                  : 'bg-white border border-[#EADFCB] text-[#092C68]'
              }`}
            >
              {lang === 'hi' ? 'किराना कैटेगरी' : 'Grocery Categories'}
            </button>
            <button
              type="button"
              onClick={() => setScopeTab('restaurant')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                scopeTab === 'restaurant'
                  ? 'bg-[#092C68] text-white'
                  : 'bg-white border border-[#EADFCB] text-[#092C68]'
              }`}
            >
              {lang === 'hi' ? 'रेस्टोरेंट कैटेगरी' : 'Restaurant Categories'}
            </button>

            {scopeTab === 'restaurant' && (
              <select
                value={restFilter}
                onChange={(e) => setRestFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#EADFCB] bg-white text-xs font-bold text-[#092C68] outline-none"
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
          <div className="text-xs font-bold text-[#092C68] bg-white border border-[#EADFCB] rounded-xl px-3.5 py-2">
            {lang === 'hi' ? 'रेस्टोरेंट फूड कैटेगरी:' : 'Food Categories:'} {visibleCategories.length}
          </div>
        )}

        {canManage && (
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2.5 rounded-2xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer"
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
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {formState && canManage && (
        <form
          onSubmit={handleSave}
          className="bg-white border-2 border-[#092C68] rounded-2xl p-4 sm:p-5 space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display font-extrabold text-base text-[#092C68]">
              {formState.categoryId
                ? lang === 'hi'
                  ? 'कैटेगरी संपादित करें'
                  : 'Edit Category'
                : lang === 'hi'
                ? 'नई कैटेगरी बनाएँ'
                : 'Add New Category'}
            </h4>
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="p-1.5 rounded-lg text-[#666666] hover:bg-[#FFF7E9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'कैटेगरी नाम (English) *' : 'Category Name (English) *'}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Optional)'}
              </label>
              <input
                type="text"
                maxLength={80}
                value={formState.nameHi}
                onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'क्रम संख्या' : 'Sort Order'}
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={formState.sortOrder}
                onChange={(e) => setFormState({ ...formState, sortOrder: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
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

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
            <input
              type="checkbox"
              checked={formState.enabled}
              onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
              className="w-4 h-4 accent-[#092C68]"
            />
            <span>{lang === 'hi' ? 'स्टोर पर दिखाएँ (Enabled)' : 'Enabled on Storefront'}</span>
          </label>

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
              className="px-5 py-2 rounded-xl bg-[#092C68] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Category'}
            </button>
          </div>
        </form>
      )}

      {confirmDelete && (
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-red-900">
            <span className="font-bold">Confirm Delete Category: </span>
            <span>"{confirmDelete.name}"</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-bold text-[#092C68] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDelete()}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              Yes, Delete
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visibleCategories.map((cat) => (
          <div
            key={cat.categoryId}
            className={`bg-white border rounded-2xl p-3 flex items-center justify-between gap-3 ${
              cat.enabled ? 'border-[#EADFCB]' : 'border-slate-300 opacity-75'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] flex items-center justify-center p-1 overflow-hidden shrink-0">
                {cat.imageUrl ? (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-lg"
                  />
                ) : (
                  <span className="text-lg">{cat.scope === 'grocery' ? '🛒' : '🍴'}</span>
                )}
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-[#092C68] truncate">
                  {lang === 'hi' ? cat.nameHi || cat.name : cat.name}
                </div>
                <div className="text-xs text-[#666666] tabular-nums">
                  {cat.itemCount} {lang === 'hi' ? 'आइटम' : 'items'}
                </div>
              </div>
            </div>

            {canManage && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleToggleEnabled(cat)}
                  className="p-1.5 rounded-xl border border-[#EADFCB] bg-white text-[#092C68] cursor-pointer"
                >
                  {cat.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(cat)}
                  className="p-1.5 rounded-xl border border-[#EADFCB] bg-white text-[#092C68] cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(cat)}
                  className="p-1.5 rounded-xl border border-red-200 bg-white text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================================================
   2. UNIFIED PRODUCT STOCK CONTROL PANEL
   ========================================================= */
export function StockControlPanel({
  lang,
}: {
  lang: LangCode;
}) {
  const {
    allGroceryItems,
    allLooseGroceryItems,
    allRestaurants,
    updateGroceryProduct,
    toggleLooseGroceryStock,
    toggleFoodStock,
  } = useStoreConfig();

  const [scopeFilter, setScopeFilter] = useState<'all' | 'grocery' | 'loose_grocery' | string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'out' | 'low'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [qtyInputs, setQtyInputs] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const unifiedRows = useMemo(() => {
    const rows: Array<{
      key: string;
      kind: 'grocery' | 'loose' | 'food';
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
    }> = [];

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
  }, [allGroceryItems, allLooseGroceryItems, allRestaurants, scopeFilter, stockFilter, searchQuery, lang]);

  const handleToggle = async (row: (typeof unifiedRows)[number]) => {
    setBusyKey(row.key);
    setFeedback(null);
    const parsedQty = qtyInputs[row.key]?.trim()
      ? Number(qtyInputs[row.key])
      : row.stockQty;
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
  };

  const handleSaveQty = async (row: (typeof unifiedRows)[number]) => {
    const raw = qtyInputs[row.key];
    if (raw === undefined || raw.trim() === '') return;
    const qty = Math.max(0, Math.min(100000, Math.round(Number(raw))));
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
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-5">
            <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'प्रोडक्ट या डिश खोजें...' : 'Search any product or dish...'}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            >
              <option value="all">{lang === 'hi' ? 'सभी स्टोर आइटम' : 'All Grocery & Restaurants'}</option>
              <option value="loose_grocery">{lang === 'hi' ? 'केवल खुला किराना' : 'Loose Grocery & Essentials'}</option>
              <option value="grocery">{lang === 'hi' ? 'केवल पैकेज्ड किराना' : 'Packaged Grocery Only'}</option>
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
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            >
              <option value="all">{lang === 'hi' ? 'सभी स्टॉक' : 'All Stock'} ({unifiedRows.length})</option>
              <option value="out">{lang === 'hi' ? 'आउट ऑफ स्टॉक' : 'Out of Stock Only'}</option>
              <option value="low">{lang === 'hi' ? 'कम स्टॉक (≤ 5)' : 'Low Stock (≤ 5)'}</option>
            </select>
          </div>
        </div>
        {feedback && (
          <p className="text-xs font-semibold text-[#092C68] bg-[#FFF7E9] px-3 py-2 rounded-xl border border-[#EADFCB]">
            {feedback}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {unifiedRows.slice(0, 120).map((row) => {
          const isBusy = busyKey === row.key;
          const qtyVal = qtyInputs[row.key] ?? (row.stockQty !== undefined ? String(row.stockQty) : '');
          return (
            <div
              key={row.key}
              className={`bg-white border rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 ${
                row.available ? 'border-[#EADFCB]' : 'border-red-300 bg-red-50/40'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-sm text-[#092C68] truncate">
                  {row.name}
                </div>
                <div className="text-xs text-[#666666] flex items-center gap-1.5">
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
                  value={qtyVal}
                  onChange={(e) =>
                    setQtyInputs((prev) => ({ ...prev, [row.key]: e.target.value }))
                  }
                  placeholder="Qty"
                  className="w-16 px-2 py-1 rounded-lg border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68] tabular-nums"
                />
                {qtyInputs[row.key] !== undefined && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleSaveQty(row)}
                    className="px-2.5 py-1 rounded-lg bg-[#092C68] text-white text-xs font-bold cursor-pointer"
                  >
                    Set
                  </button>
                )}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleToggle(row)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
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
        })}
      </div>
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
  const [areaRules, setAreaRules] = useState<AreaDeliveryRule[]>(
    storeSettings.areaDeliveryCharges
  );
  const [newAreaName, setNewAreaName] = useState('');
  const [newAreaCharge, setNewAreaCharge] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setGroceryCharge(String(storeSettings.groceryDeliveryCharge));
    setRestaurantCharge(String(storeSettings.restaurantDeliveryCharge));
    setFreeThreshold(String(storeSettings.freeDeliveryThreshold));
    setMinOrder(String(storeSettings.minOrderAmount));
    setAreaRules(storeSettings.areaDeliveryCharges);
  }, [storeSettings]);

  const handleAddAreaRule = () => {
    const cleanArea = newAreaName.trim();
    const charge = Number(newAreaCharge);
    if (!cleanArea || !Number.isFinite(charge) || charge < 0 || charge > 10000) return;
    if (areaRules.length >= 25) return;
    setAreaRules((prev) => [
      ...prev.filter((r) => r.area.toLowerCase() !== cleanArea.toLowerCase()),
      { area: cleanArea, charge: Math.round(charge * 100) / 100 },
    ]);
    setNewAreaName('');
    setNewAreaCharge('');
  };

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
        areaDeliveryCharges: areaRules,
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
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF7E9] text-[#FF8500] flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-base text-[#092C68]">
              {lang === 'hi' ? 'डिलीवरी चार्ज नियंत्रण' : 'Delivery Charge Control'}
            </h3>
            <p className="text-xs text-[#666666]">
              {lang === 'hi'
                ? '₹0 सेट करने पर फ़्री डिलीवरी दिखेगी। किराना और रेस्टोरेंट के लिए अलग-अलग चार्ज तय करें — एक ही शुल्क दोबारा नहीं जुड़ेगा।'
                : 'Set ₹0 for Free Delivery. Separate single charges apply per category (Grocery / Restaurant) — never double-charged across multiple restaurants.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#092C68]">
                {lang === 'hi' ? 'किराना डिलीवरी चार्ज (₹)' : 'Grocery Delivery Charge (₹)'}
              </label>
              <button
                type="button"
                disabled={!isSuperAdmin}
                onClick={() => setGroceryCharge('0')}
                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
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
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-white text-base font-bold text-[#092C68] tabular-nums outline-none"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#092C68]">
                {lang === 'hi' ? 'रेस्टोरेंट डिलीवरी चार्ज (₹)' : 'Restaurant Delivery Charge (₹)'}
              </label>
              <button
                type="button"
                disabled={!isSuperAdmin}
                onClick={() => setRestaurantCharge('0')}
                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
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
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-white text-base font-bold text-[#092C68] tabular-nums outline-none"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] space-y-1.5">
            <label className="block text-xs font-bold text-[#092C68]">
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
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-white text-sm font-bold text-[#092C68] tabular-nums outline-none"
            />
            <p className="text-[11px] text-[#666666]">
              {lang === 'hi'
                ? 'इस राशि से ऊपर सबटोटल होने पर डिलीवरी अपने आप ₹0 हो जाएगी।'
                : 'Orders with subtotal at or above this amount automatically get Free Delivery.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] space-y-1.5">
            <label className="block text-xs font-bold text-[#092C68]">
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
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-white text-sm font-bold text-[#092C68] tabular-nums outline-none"
            />
            <p className="text-[11px] text-[#666666]">
              {lang === 'hi'
                ? 'चेकआउट के लिए न्यूनतम ऑर्डर राशि।'
                : 'Minimum subtotal required before customer can place order.'}
            </p>
          </div>
        </div>

        {/* Optional Area/Location Overrides */}
        <div className="pt-3 border-t border-[#EADFCB] space-y-3">
          <div>
            <h4 className="font-display font-bold text-sm text-[#092C68]">
              {lang === 'hi'
                ? 'क्षेत्र / मोहल्ला आधारित डिलीवरी चार्ज (वैकल्पिक)'
                : 'Area / Location-Based Delivery Charges (Optional)'}
            </h4>
            <p className="text-xs text-[#666666]">
              {lang === 'hi'
                ? 'यदि ग्राहक का मोहल्ला यहाँ दर्ज क्षेत्र से मेल खाता है तो वही एक बार चार्ज लागू होगा।'
                : 'When a customer locality matches an area below, that single delivery fee overrides the default fee.'}
            </p>
          </div>

          {isSuperAdmin && (
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={80}
                value={newAreaName}
                onChange={(e) => setNewAreaName(e.target.value)}
                placeholder={lang === 'hi' ? 'क्षेत्र नाम (जैसे Main Market)' : 'Area name (e.g., Main Market)'}
                className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
              />
              <input
                type="number"
                min={0}
                max={10000}
                value={newAreaCharge}
                onChange={(e) => setNewAreaCharge(e.target.value)}
                placeholder="₹ Charge"
                className="w-28 px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
              />
              <button
                type="button"
                onClick={handleAddAreaRule}
                className="px-4 py-2 rounded-xl bg-[#092C68] text-white text-xs font-bold cursor-pointer"
              >
                {lang === 'hi' ? 'जोड़ें' : 'Add Area'}
              </button>
            </div>
          )}

          {areaRules.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {areaRules.map((rule) => (
                <div
                  key={rule.area}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] text-xs font-bold text-[#092C68]"
                >
                  <span>
                    {rule.area}: ₹{rule.charge}
                  </span>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setAreaRules((prev) => prev.filter((r) => r.area !== rule.area))
                      }
                      className="text-red-600 hover:text-red-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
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

        {isSuperAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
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
  createdAtMs: number;
  createdAtText: string;
}

export function OrdersManagerPanel({ lang }: { lang: LangCode }) {
  const { updateOrderStatus } = useStoreConfig();
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderLifecycleStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const handleStatusChange = async (orderId: string, nextStatus: OrderLifecycleStatus) => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update order status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="relative sm:col-span-7">
          <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'hi' ? 'ग्राहक नाम, नंबर या आइटम खोजें...' : 'Search by customer, phone, or items...'}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
          />
        </div>
        <div className="sm:col-span-5">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | OrderLifecycleStatus)
            }
            className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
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
        <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {errorMsg}
        </p>
      )}

      {loading ? (
        <div className="bg-white border border-[#EADFCB] rounded-2xl p-8 text-center text-sm text-[#666666]">
          {lang === 'hi' ? 'ऑर्डर लोड हो रहे हैं...' : 'Loading orders...'}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#EADFCB] rounded-2xl p-8 text-center text-sm text-[#666666]">
          {lang === 'hi' ? 'कोई ऑर्डर नहीं मिला।' : 'No matching orders found.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ord) => (
            <div
              key={ord.id}
              className="bg-white border border-[#EADFCB] rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-display font-bold text-sm sm:text-base text-[#092C68]">
                    {ord.customerName} · ₹{ord.total}
                  </div>
                  <div className="text-xs text-[#666666]">
                    {ord.createdAtText || 'Recent'} · {ord.itemCount} items · Subtotal ₹{ord.subtotal} + Delivery ₹{ord.deliveryCharge}
                  </div>
                </div>

                <select
                  disabled={busyId === ord.id}
                  value={ord.status}
                  onChange={(e) =>
                    void handleStatusChange(ord.id, e.target.value as OrderLifecycleStatus)
                  }
                  className="px-3 py-1.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68] outline-none cursor-pointer"
                >
                  <option value="sent_to_whatsapp">Sent to WhatsApp</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="preparing">Preparing</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {(ord.phone || ord.address) && (
                <div className="text-xs text-[#555555]">
                  {[ord.phone, ord.address].filter(Boolean).join(' · ')}
                </div>
              )}

              <pre className="text-xs text-[#2a1d12] whitespace-pre-wrap font-sans bg-[#FFF7E9] border border-[#EADFCB] rounded-xl p-2.5 max-h-32 overflow-y-auto">
                {ord.itemsSummary}
              </pre>
            </div>
          ))}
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
        className={`rounded-2xl border-2 p-5 bg-white ${
          storeSettings.orderingEnabled ? 'border-emerald-300' : 'border-[#FF8500]'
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
              className={`px-5 py-3 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 ${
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
        className="bg-white border border-[#EADFCB] rounded-2xl p-5 space-y-4"
      >
        <div>
          <label className="block text-xs font-bold text-[#092C68] mb-1">
            {lang === 'hi' ? 'WhatsApp ऑर्डर नंबर (कंट्री कोड सहित)' : 'WhatsApp Order Number (with Country Code)'}
          </label>
          <input
            type="text"
            maxLength={20}
            disabled={!isSuperAdmin}
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="916263608042"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              Website Announcement Banner (English, Optional)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={announcementEn}
              onChange={(e) => setAnnouncementEn(e.target.value)}
              placeholder="e.g., Fresh weekend biryani & free grocery delivery above ₹299!"
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              वेबसाइट घोषणा संदेश (हिन्दी, वैकल्पिक)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={announcementHi}
              onChange={(e) => setAnnouncementHi(e.target.value)}
              placeholder="जैसे: आज ₹299 से ऊपर किराना ऑर्डर पर फ्री डिलीवरी!"
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              Paused Store Notice (English)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={closedMsgEn}
              onChange={(e) => setClosedMsgEn(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              ऑर्डर बंद होने का संदेश (हिन्दी)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              disabled={!isSuperAdmin}
              value={closedMsgHi}
              onChange={(e) => setClosedMsgHi(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none"
            />
          </div>
        </div>

        {/* Free External Image Hosting (Cloudinary Unsigned Upload) */}
        <div className="pt-3 border-t border-[#EADFCB] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#FFF7E9] text-[#FF8500] flex items-center justify-center shrink-0">
                <CloudUpload className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-display font-bold text-sm text-[#092C68]">
                  {lang === 'hi'
                    ? 'इमेज होस्टिंग (Cloudinary फ्री प्लान)'
                    : 'Image Hosting (Cloudinary Free Tier)'}
                </h4>
                <p className="text-[11px] text-[#666666]">
                  {lang === 'hi'
                    ? 'Firebase Spark प्लान पर बिना Blaze अपग्रेड किए सभी प्रोडक्ट, कैटेगरी और रेस्टोरेंट इमेज अपलोड करें।'
                    : 'Upload Grocery, Loose Grocery, Restaurant, Menu, Category & Offer images on Firebase Spark without upgrading to Blaze.'}
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                cloudinaryReady
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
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
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                Cloudinary Cloud Name
              </label>
              <input
                type="text"
                maxLength={100}
                disabled={!isSuperAdmin}
                value={cloudinaryCloudName}
                onChange={(e) => setCloudinaryCloudName(e.target.value)}
                placeholder="e.g. nagrimart_cdn"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-medium text-[#092C68] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                Unsigned Upload Preset
              </label>
              <input
                type="text"
                maxLength={100}
                disabled={!isSuperAdmin}
                value={cloudinaryUploadPreset}
                onChange={(e) => setCloudinaryUploadPreset(e.target.value)}
                placeholder="e.g. nagrimart_unsigned"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-medium text-[#092C68] outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#555555] bg-[#FFF7E9] border border-[#EADFCB] rounded-xl px-3 py-2 leading-relaxed">
            {lang === 'hi'
              ? 'फ्री सेटअप: cloudinary.com पर मुफ्त अकाउंट बनाएँ → Dashboard से Cloud Name कॉपी करें → Settings → Upload → Add upload preset में Signing Mode को "Unsigned" चुनें और यहाँ पेस्ट कर सेव करें।'
              : 'Free Setup: Create a free Cloudinary account → copy Cloud Name from Dashboard → Settings → Upload → Add upload preset (set Signing Mode to "Unsigned") → paste both values here and save.'}
          </p>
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

        {isSuperAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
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
