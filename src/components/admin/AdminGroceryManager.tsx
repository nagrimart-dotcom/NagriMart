import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Package,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  GroceryCatalogItem,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { CAT_HI } from '../../data/nagriData';
import { AdminPagination } from './AdminPagination';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';

interface AdminGroceryManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
}

interface GroceryFormState {
  productId?: string;
  isCustom: boolean;
  name: string;
  nameHi: string;
  description: string;
  category: string;
  unit: string;
  price: string;
  discountPrice: string;
  stockQty: string;
  stockNote: string;
  imageUrl: string;
  imageChanged: boolean;
  available: boolean;
  enabled: boolean;
}

const PAGE_SIZE = 30;

interface GroceryProductCardProps {
  item: GroceryCatalogItem;
  lang: LangCode;
  isSuperAdmin: boolean;
  isBusy: boolean;
  isEditing: boolean;
  isConfirmingDelete: boolean;
  onToggleStock: (item: GroceryCatalogItem, draftPrice?: number, draftNote?: string) => void;
  onToggleEnabled: (item: GroceryCatalogItem) => void;
  onQuickSave: (item: GroceryCatalogItem, draftPrice: number, draftNote: string) => void;
  onEdit: (item: GroceryCatalogItem, anchorEl: HTMLElement | null) => void;
  onReset: (item: GroceryCatalogItem) => void;
  onRequestDelete: (id: string | null) => void;
  onConfirmDelete: (item: GroceryCatalogItem) => void;
  onValidationError: (msg: string) => void;
}

const GroceryProductCard = React.memo(function GroceryProductCard({
  item,
  lang,
  isSuperAdmin,
  isBusy,
  isEditing,
  isConfirmingDelete,
  onToggleStock,
  onToggleEnabled,
  onQuickSave,
  onEdit,
  onReset,
  onRequestDelete,
  onConfirmDelete,
  onValidationError,
}: GroceryProductCardProps) {
  const idKey = String(item.id);
  const [priceDraft, setPriceDraft] = useState(() => String(item.regularPrice ?? item.f ?? 0));
  const [noteDraft, setNoteDraft] = useState(() => item.stockNote ?? '');

  useEffect(() => {
    setPriceDraft(String(item.regularPrice ?? item.f ?? 0));
  }, [item.regularPrice, item.f]);

  useEffect(() => {
    setNoteDraft(item.stockNote ?? '');
  }, [item.stockNote]);

  const handleQuickSaveClick = () => {
    const parsedPrice = Number(priceDraft);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      onValidationError(
        lang === 'hi' ? 'मान्य कीमत दर्ज करें।' : 'Enter a valid price between ₹0 and ₹100,000.'
      );
      return;
    }
    onQuickSave(item, parsedPrice, noteDraft);
  };

  const handleToggleStockClick = () => {
    const parsed = Number(priceDraft);
    onToggleStock(
      item,
      Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined,
      noteDraft
    );
  };

  return (
    <div
      data-admin-card
      className={`border rounded-[20px] p-3.5 sm:p-4 transition-colors ${
        isEditing
          ? 'bg-white dark:bg-[#131C2E] border-[#FF8500] ring-2 ring-[#FF8500]/40 shadow-md'
          : !item.enabled
          ? 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 opacity-85'
          : item.available
          ? 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A]'
          : 'border-red-300 dark:border-red-800/70 bg-red-50/40 dark:bg-red-950/20'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] p-1 flex items-center justify-center shrink-0 overflow-hidden">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.n}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className={`w-full h-full object-contain ${
                  item.available ? '' : 'grayscale opacity-60'
                }`}
              />
            ) : (
              <span className="text-xl">🛒</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white truncate">
              {lang === 'hi' ? item.nh || item.n : item.n}
            </div>
            <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex flex-wrap items-center gap-1.5 mt-0.5">
              <span>{lang === 'hi' ? CAT_HI[item.c] || item.c : item.c}</span>
              {item.u && <span>· {item.u}</span>}
              {item.discountPrice ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  · ₹{item.discountPrice}{' '}
                  <span className="line-through text-slate-400 dark:text-slate-500 font-normal">
                    ₹{item.regularPrice}
                  </span>
                </span>
              ) : (
                <span className="font-bold text-[#092558] dark:text-white tabular-nums">
                  · ₹{item.regularPrice}
                </span>
              )}
              {item.stockQty !== undefined && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 font-semibold tabular-nums">
                  Qty: {item.stockQty}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleToggleStockClick}
            className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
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
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onToggleEnabled(item)}
                title={item.enabled ? 'Disable (hide)' : 'Enable (show)'}
                className={`p-1.5 rounded-full border text-xs cursor-pointer ${
                  item.enabled
                    ? 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#22304A]'
                    : 'border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300'
                }`}
              >
                {item.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  const card = e.currentTarget.closest('[data-admin-card]') as HTMLElement | null;
                  onEdit(item, card || e.currentTarget);
                }}
                title="Edit product"
                className={`p-1.5 rounded-full border cursor-pointer ${
                  isEditing
                    ? 'border-[#FF8500] bg-[#FF8500] text-white'
                    : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200'
                }`}
              >
                <Edit3 className="w-4 h-4" />
              </button>
              {item.hasOverride && !item.isCustom && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onReset(item)}
                  title="Reset to default"
                  className="p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-slate-600 dark:text-[#94A3B8] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onRequestDelete(isConfirmingDelete ? null : idKey)}
                title="Delete product"
                className="p-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Contextual Delete Confirmation */}
      {isSuperAdmin && isConfirmingDelete && (
        <div className="mt-2.5 p-2.5 rounded-2xl bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-700/60 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-red-900 dark:text-red-200 truncate">
            {lang === 'hi' ? `हटाएँ "${item.n}"?` : `Delete "${item.n}"?`}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onRequestDelete(null)}
              className="px-3 py-1 rounded-full bg-white dark:bg-[#182235] border border-red-200 dark:border-red-700/50 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
            >
              {lang === 'hi' ? 'नहीं' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onConfirmDelete(item)}
              className="px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {lang === 'hi' ? 'हटाएँ' : 'Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Inline Quick Price/Note Edit for Super Admin */}
      {isSuperAdmin && (
        <div className="mt-3 pt-2.5 border-t border-[#EAE4D8] dark:border-[#22304A] flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <span className="text-xs font-bold text-[#092558] dark:text-slate-200">₹</span>
            <input
              type="number"
              min={0}
              max={100000}
              step="1"
              value={priceDraft}
              onChange={(e) => setPriceDraft(e.target.value)}
              aria-label={`Price for ${item.n}`}
              className="w-20 px-2.5 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            />
          </div>
          <input
            type="text"
            maxLength={120}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder={lang === 'hi' ? 'स्टॉक नोट...' : 'Stock note...'}
            className="flex-1 min-w-[130px] px-3 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={handleQuickSaveClick}
            className="px-3.5 py-1 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {lang === 'hi' ? 'सेव' : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
});

export function AdminGroceryManager({ lang, isSuperAdmin }: AdminGroceryManagerProps) {
  const {
    allGroceryItems,
    groceryCategories,
    groceryOverrides,
    updateGroceryProduct,
    upsertGroceryProduct,
    deleteGroceryProduct,
    resetGroceryProduct,
  } = useStoreConfig();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'out' | 'disabled' | 'edited'>('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [formState, setFormState] = useState<GroceryFormState | null>(null);
  const [formAnchorEl, setFormAnchorEl] = useState<HTMLElement | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryOptions = useMemo(() => {
    const names = new Set<string>();
    groceryCategories.forEach((c) => names.add(c.sourceName));
    allGroceryItems.forEach((item) => names.add(item.rawCategory));
    return Array.from(names);
  }, [groceryCategories, allGroceryItems]);

  const stats = useMemo(() => {
    const total = allGroceryItems.length;
    const outOfStock = allGroceryItems.filter((x) => !x.available).length;
    const disabled = allGroceryItems.filter((x) => !x.enabled).length;
    const edited = Object.keys(groceryOverrides).length;
    return {
      total,
      inStock: total - outOfStock,
      outOfStock,
      disabled,
      edited,
    };
  }, [allGroceryItems, groceryOverrides]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGroceryItems.filter((item) => {
      if (categoryFilter !== 'ALL' && item.rawCategory !== categoryFilter && item.c !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'in' && !item.available) return false;
      if (stockFilter === 'out' && item.available) return false;
      if (stockFilter === 'disabled' && item.enabled) return false;
      if (stockFilter === 'edited' && !item.hasOverride) return false;
      if (!q) return true;
      return `${item.n} ${item.nh || ''} ${item.c} ${item.description || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allGroceryItems, searchQuery, categoryFilter, stockFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, categoryFilter, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  const openAddForm = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setFormAnchorEl(e?.currentTarget || null);
    setFormState({
      isCustom: true,
      name: '',
      nameHi: '',
      description: '',
      category: categoryOptions[0] || 'Beverages',
      unit: '',
      price: '',
      discountPrice: '',
      stockQty: '',
      stockNote: '',
      imageUrl: '',
      imageChanged: true,
      available: true,
      enabled: true,
    });
  }, [categoryOptions]);

  const openEditForm = useCallback((item: GroceryCatalogItem, anchorEl: HTMLElement | null) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setFormAnchorEl(anchorEl);
    setFormState({
      productId: String(item.id),
      isCustom: item.isCustom,
      name: item.n,
      nameHi: item.nh || '',
      description: item.description || '',
      category: item.rawCategory || item.c,
      unit: item.u || '',
      price: String(item.regularPrice ?? item.f ?? 0),
      discountPrice: item.discountPrice ? String(item.discountPrice) : '',
      stockQty: item.stockQty !== undefined ? String(item.stockQty) : '',
      stockNote: item.stockNote || '',
      imageUrl: item.imageUrl || '',
      imageChanged: false,
      available: item.available,
      enabled: item.enabled,
    });
  }, []);

  const closeForm = useCallback(() => {
    setFormState(null);
    setFormAnchorEl(null);
    setFormError(null);
  }, []);

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !isSuperAdmin) return;
    const parsedPrice = Number(formState.price);
    if (!formState.name.trim()) {
      setFormError(lang === 'hi' ? 'प्रोडक्ट का नाम आवश्यक है।' : 'Product name is required.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      setFormError(
        lang === 'hi' ? 'मान्य नियमित कीमत दर्ज करें।' : 'Enter a valid regular price (₹0 – ₹100,000).'
      );
      return;
    }
    const parsedDiscount = formState.discountPrice.trim() ? Number(formState.discountPrice) : undefined;
    if (
      parsedDiscount !== undefined &&
      (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount >= parsedPrice)
    ) {
      setFormError(
        lang === 'hi'
          ? 'डिस्काउंट कीमत नियमित कीमत से कम होनी चाहिए।'
          : 'Discounted price must be less than regular price.'
      );
      return;
    }

    const parsedQty = formState.stockQty.trim() ? Number(formState.stockQty) : undefined;
    setSavingForm(true);
    setFormError(null);
    setFeedback(null);
    try {
      await upsertGroceryProduct({
        productId: formState.productId,
        isCustom: formState.isCustom,
        name: formState.name,
        nameHi: formState.nameHi,
        description: formState.description,
        category: formState.category,
        unit: formState.unit,
        price: parsedPrice,
        discountPrice: parsedDiscount,
        stockQty: parsedQty,
        stockNote: formState.stockNote,
        imageUrl: formState.imageUrl,
        hasExplicitImageUrl: formState.imageChanged,
        available: formState.available,
        enabled: formState.enabled,
      });
      setFeedback({
        type: 'ok',
        text: formState.productId
          ? lang === 'hi'
            ? `"${formState.name}" अपडेट हो गया ✓`
            : `Updated "${formState.name}" ✓`
          : lang === 'hi'
          ? `नया प्रोडक्ट "${formState.name}" जुड़ गया ✓`
          : `Added "${formState.name}" ✓`,
      });
      closeForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save grocery product.';
      setFormError(msg);
      setFeedback({ type: 'err', text: msg });
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleStock = useCallback(
    async (item: GroceryCatalogItem, draftPrice?: number, draftNote?: string) => {
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await updateGroceryProduct(idKey, {
          available: !item.available,
          price: draftPrice !== undefined ? draftPrice : item.regularPrice,
          stockNote: draftNote !== undefined ? draftNote : item.stockNote ?? '',
          stockQty: item.stockQty,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not update stock status.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [updateGroceryProduct]
  );

  const handleToggleEnabled = useCallback(
    async (item: GroceryCatalogItem) => {
      if (!isSuperAdmin) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await upsertGroceryProduct({
          productId: idKey,
          isCustom: item.isCustom,
          name: item.n,
          nameHi: item.nh,
          description: item.description,
          category: item.rawCategory,
          unit: item.u,
          price: item.regularPrice,
          discountPrice: item.discountPrice,
          stockQty: item.stockQty,
          stockNote: item.stockNote,
          available: item.available,
          enabled: !item.enabled,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not toggle product visibility.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, upsertGroceryProduct]
  );

  const handleQuickSavePrice = useCallback(
    async (item: GroceryCatalogItem, parsedPrice: number, note: string) => {
      if (!isSuperAdmin) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await updateGroceryProduct(idKey, {
          available: item.available,
          price: parsedPrice,
          stockNote: note,
          stockQty: item.stockQty,
        });
        setFeedback({
          type: 'ok',
          text: lang === 'hi' ? `"${item.nh || item.n}" सेव हो गया ✓` : `Saved "${item.n}" ✓`,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Failed to update price.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, updateGroceryProduct, lang]
  );

  const handleConfirmDelete = useCallback(
    async (item: GroceryCatalogItem) => {
      if (!isSuperAdmin) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await deleteGroceryProduct(idKey, item.isCustom);
        setFeedback({
          type: 'ok',
          text: lang === 'hi' ? `"${item.n}" हटा दिया गया ✓` : `Deleted "${item.n}" ✓`,
        });
        setConfirmDeleteId(null);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not delete product.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, deleteGroceryProduct, lang]
  );

  const handleReset = useCallback(
    async (item: GroceryCatalogItem) => {
      if (!isSuperAdmin || item.isCustom) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      try {
        await resetGroceryProduct(idKey);
        setFeedback({
          type: 'ok',
          text: lang === 'hi' ? `"${item.n}" डिफ़ॉल्ट पर रीसेट ✓` : `Reset "${item.n}" to default ✓`,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Reset failed.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, resetGroceryProduct, lang]
  );

  const handleValidationError = useCallback((msg: string) => {
    setFeedback({ type: 'err', text: msg });
  }, []);

  return (
    <div className="space-y-4">
      {/* Stats + Add Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'कुल किराना' : 'Total Grocery'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums">
              {stats.total}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131C2E] border border-emerald-200 dark:border-emerald-700/50 rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {lang === 'hi' ? 'उपलब्ध' : 'Available'}
            </div>
            <div className="font-display font-extrabold text-xl text-emerald-700 dark:text-emerald-300 tabular-nums">
              {stats.inStock}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131C2E] border border-red-200 dark:border-red-700/50 rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-red-700 dark:text-red-400">
              {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
            </div>
            <div className="font-display font-extrabold text-xl text-red-700 dark:text-red-300 tabular-nums">
              {stats.outOfStock}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131C2E] border border-[#BFE0FF] dark:border-blue-700/50 rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-[#1685E8] dark:text-sky-400">
              {lang === 'hi' ? 'निष्क्रिय' : 'Disabled'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#1685E8] dark:text-sky-300 tabular-nums">
              {stats.disabled}
            </div>
          </div>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={openAddForm}
            className="px-5 py-3 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया प्रोडक्ट जोड़ें' : 'Add Grocery Product'}</span>
          </button>
        )}
      </div>

      {/* Contextual Add / Edit Grocery Popover */}
      <ContextualEditPopover
        isOpen={Boolean(formState && isSuperAdmin)}
        anchorEl={formAnchorEl}
        onClose={closeForm}
        icon={<Package className="w-4 h-4 text-[#FF8500] shrink-0" />}
        title={
          formState?.productId
            ? lang === 'hi'
              ? `संपादित करें: ${formState.name}`
              : `Edit: ${formState.name}`
            : lang === 'hi'
            ? 'नया किराना प्रोडक्ट जोड़ें'
            : 'Add New Grocery Product'
        }
      >
        {formState && (
          <form onSubmit={handleSaveForm} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'प्रोडक्ट का नाम (English) *' : 'Product Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g., Aashirvaad Atta 5 kg"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                  placeholder="आशीर्वाद आटा 5 किग्रा"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'कैटेगरी *' : 'Category *'}
                </label>
                <input
                  type="text"
                  list="nm-grocery-cats"
                  required
                  maxLength={80}
                  value={formState.category}
                  onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
                <datalist id="nm-grocery-cats">
                  {categoryOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'पैक / यूनिट (जैसे 500 g)' : 'Unit / Pack Size (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={formState.unit}
                  onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                  placeholder="e.g., 500 ml, 1 kg"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'नियमित कीमत (₹) *' : 'Regular Price (₹) *'}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  step="0.5"
                  value={formState.price}
                  onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'डिस्काउंट कीमत (₹, वैकल्पिक)' : 'Discounted Price (₹, Optional)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  step="0.5"
                  value={formState.discountPrice}
                  onChange={(e) => setFormState({ ...formState, discountPrice: e.target.value })}
                  placeholder={lang === 'hi' ? 'छूट हो तो भरें' : 'Leave empty if no discount'}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'स्टॉक मात्रा (वैकल्पिक)' : 'Stock Quantity (Optional)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  step="1"
                  value={formState.stockQty}
                  onChange={(e) => setFormState({ ...formState, stockQty: e.target.value })}
                  placeholder="e.g., 25"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'स्टॉक नोट' : 'Short Stock Note (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formState.stockNote}
                  onChange={(e) => setFormState({ ...formState, stockNote: e.target.value })}
                  placeholder="e.g., Fresh batch"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण (वैकल्पिक)' : 'Description (Optional)'}
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                placeholder={lang === 'hi' ? 'प्रोडक्ट के बारे में संक्षिप्त जानकारी...' : 'Short product description...'}
                className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'प्रोडक्ट इमेज' : 'Product Image'}
              folder="grocery"
              entityKey={formState.productId || formState.name || 'grocery'}
              value={formState.imageUrl}
              onChange={(url) =>
                setFormState({ ...formState, imageUrl: url, imageChanged: true })
              }
            />

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.available}
                  onChange={(e) => setFormState({ ...formState, available: e.target.checked })}
                  className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{lang === 'hi' ? 'स्टॉक में उपलब्ध (Available)' : 'Available in Stock'}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.enabled}
                  onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                  className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{lang === 'hi' ? 'ग्राहकों को दिखाएँ (Enabled)' : 'Visible on Storefront (Enabled)'}</span>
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
                disabled={savingForm}
                className="px-5 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingForm
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'प्रोडक्ट सेव करें'
                  : 'Save Product'}
              </button>
            </div>
          </form>
        )}
      </ContextualEditPopover>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-6">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'किराना प्रोडक्ट खोजें...' : 'Search grocery products...'}
              className="w-full pl-10 pr-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            >
              <option value="ALL">
                {lang === 'hi' ? 'सभी कैटेगरी' : 'All Categories'}
              </option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {lang === 'hi' ? CAT_HI[cat] || cat : cat}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(e.target.value as 'all' | 'in' | 'out' | 'disabled' | 'edited')
              }
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            >
              <option value="all">{lang === 'hi' ? 'सभी आइटम' : 'All Statuses'}</option>
              <option value="in">{lang === 'hi' ? 'उपलब्ध' : 'Available Only'}</option>
              <option value="out">{lang === 'hi' ? 'आउट ऑफ स्टॉक' : 'Out of Stock Only'}</option>
              <option value="disabled">{lang === 'hi' ? 'निष्क्रिय' : 'Disabled Only'}</option>
              <option value="edited">{lang === 'hi' ? 'बदले हुए' : 'Modified / Custom'}</option>
            </select>
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3.5 py-2 rounded-2xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
        {paginatedProducts.length === 0 ? (
          <div className="lg:col-span-2 2xl:col-span-3 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
            {lang === 'hi' ? 'कोई किराना प्रोडक्ट नहीं मिला।' : 'No grocery products match your filter.'}
          </div>
        ) : (
          paginatedProducts.map((item) => {
            const idKey = String(item.id);
            return (
              <GroceryProductCard
                key={idKey}
                item={item}
                lang={lang}
                isSuperAdmin={isSuperAdmin}
                isBusy={busyId === idKey}
                isEditing={formState?.productId === idKey}
                isConfirmingDelete={confirmDeleteId === idKey}
                onToggleStock={handleToggleStock}
                onToggleEnabled={handleToggleEnabled}
                onQuickSave={handleQuickSavePrice}
                onEdit={openEditForm}
                onReset={handleReset}
                onRequestDelete={setConfirmDeleteId}
                onConfirmDelete={handleConfirmDelete}
                onValidationError={handleValidationError}
              />
            );
          })
        )}
      </div>

      <AdminPagination
        lang={lang}
        page={safePage}
        totalItems={filteredProducts.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );
}
