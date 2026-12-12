import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import { LooseGroceryItem, useStoreConfig } from '../../contexts/StoreConfigContext';
import {
  formatLoosePrice,
  LOOSE_UNIT_LABELS,
  LOOSE_UNITS,
  LooseUnit,
} from '../../data/looseGroceryData';
import { CAT_HI } from '../../data/nagriData';
import { AdminPagination } from './AdminPagination';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';

interface AdminLooseGroceryManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
}

interface LooseFormState {
  productId?: string;
  isCustom: boolean;
  name: string;
  nameHi: string;
  description: string;
  category: string;
  unit: LooseUnit;
  price: string;
  discountPrice: string;
  stockQty: string;
  stockNote: string;
  imageUrl: string;
  imageChanged: boolean;
  available: boolean;
  enabled: boolean;
  sortOrder: string;
}

const PAGE_SIZE = 30;

interface LooseProductCardProps {
  item: LooseGroceryItem;
  lang: LangCode;
  isSuperAdmin: boolean;
  isBusy: boolean;
  isEditing: boolean;
  isConfirmingDelete: boolean;
  onToggleStock: (item: LooseGroceryItem, draftNote?: string) => void;
  onToggleEnabled: (item: LooseGroceryItem) => void;
  onQuickSave: (
    item: LooseGroceryItem,
    price: number,
    unit: LooseUnit,
    note: string
  ) => void;
  onEdit: (item: LooseGroceryItem, anchorEl: HTMLElement | null) => void;
  onReset: (item: LooseGroceryItem) => void;
  onRequestDelete: (id: string | null) => void;
  onConfirmDelete: (item: LooseGroceryItem) => void;
  onValidationError: (msg: string) => void;
}

const LooseProductCard = React.memo(function LooseProductCard({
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
}: LooseProductCardProps) {
  const [priceDraft, setPriceDraft] = useState(() => String(item.regularPrice));
  const [unitDraft, setUnitDraft] = useState<LooseUnit>(() => item.unit);
  const [noteDraft, setNoteDraft] = useState(() => item.stockNote ?? '');

  useEffect(() => {
    setPriceDraft(String(item.regularPrice));
  }, [item.regularPrice]);

  useEffect(() => {
    setUnitDraft(item.unit);
  }, [item.unit]);

  useEffect(() => {
    setNoteDraft(item.stockNote ?? '');
  }, [item.stockNote]);

  const canStaffToggle = isSuperAdmin || item.hasOverride;

  const handleQuickSaveClick = () => {
    const parsedPrice = Number(priceDraft);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      onValidationError(
        lang === 'hi'
          ? 'मान्य कीमत दर्ज करें (₹0 – ₹100,000)।'
          : 'Enter a valid price between ₹0 and ₹100,000.'
      );
      return;
    }
    onQuickSave(item, parsedPrice, unitDraft, noteDraft);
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
          <div className="w-14 h-14 rounded-2xl bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] p-1 flex items-center justify-center shrink-0 overflow-hidden">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.n}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className={`w-full h-full object-contain rounded-xl ${
                  item.available ? '' : 'grayscale opacity-60'
                }`}
              />
            ) : (
              <span className="text-xl">🌾</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white truncate">
              {item.n}
              {item.nh ? ` (${item.nh})` : ''}
            </div>
            <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex flex-wrap items-center gap-1.5 mt-0.5">
              <span>{lang === 'hi' ? CAT_HI[item.c] || item.c : item.c}</span>
              {item.discountPrice ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  · ₹{formatLoosePrice(item.discountPrice)} / {item.unit}{' '}
                  <span className="line-through text-slate-400 dark:text-slate-500 font-normal">
                    ₹{formatLoosePrice(item.regularPrice)}
                  </span>
                </span>
              ) : (
                <span className="font-bold text-[#092558] dark:text-white tabular-nums">
                  · ₹{formatLoosePrice(item.regularPrice)} / {item.unit}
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
            disabled={isBusy || !canStaffToggle}
            title={
              !canStaffToggle
                ? lang === 'hi'
                  ? 'पहले सुपर एडमिन द्वारा सेव होना आवश्यक है'
                  : 'Super Admin must save this item once before staff can toggle stock'
                : undefined
            }
            onClick={() => onToggleStock(item, noteDraft)}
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
                {item.enabled ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  const card = e.currentTarget.closest('[data-admin-card]') as HTMLElement | null;
                  onEdit(item, card || e.currentTarget);
                }}
                title="Edit loose product"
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
                  title="Reset to default rate"
                  className="p-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-slate-600 dark:text-[#94A3B8] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onRequestDelete(isConfirmingDelete ? null : item.id)}
                title="Delete loose product"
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

      {/* Inline Quick Price + Unit + Stock Note Editor — STRICTLY Super Admin Only */}
      {isSuperAdmin && (
        <div className="mt-3 pt-2.5 border-t border-[#EAE4D8] dark:border-[#22304A] flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <span className="text-xs font-bold text-[#092558] dark:text-slate-200">₹</span>
            <input
              type="number"
              min={0}
              max={100000}
              step="0.5"
              value={priceDraft}
              onChange={(e) => setPriceDraft(e.target.value)}
              aria-label={`Price per ${unitDraft} for ${item.n}`}
              className="w-20 px-2.5 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            />
            <span className="text-xs font-bold text-slate-500 dark:text-[#94A3B8]">/</span>
            <select
              value={unitDraft}
              onChange={(e) => setUnitDraft(e.target.value as LooseUnit)}
              aria-label={`Unit for ${item.n}`}
              className="px-2.5 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            >
              {LOOSE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            maxLength={120}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder={lang === 'hi' ? 'स्टॉक नोट...' : 'Stock note...'}
            className="flex-1 min-w-[120px] px-3 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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

export function AdminLooseGroceryManager({
  lang,
  isSuperAdmin,
}: AdminLooseGroceryManagerProps) {
  const {
    allLooseGroceryItems,
    looseGroceryOverrides,
    upsertLooseGroceryProduct,
    toggleLooseGroceryStock,
    deleteLooseGroceryProduct,
    resetLooseGroceryProduct,
  } = useStoreConfig();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'out' | 'disabled' | 'edited'>('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [formState, setFormState] = useState<LooseFormState | null>(null);
  const [formAnchorEl, setFormAnchorEl] = useState<HTMLElement | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryOptions = useMemo(() => {
    const names = new Set<string>(['Vegetables', 'Daily Essentials']);
    allLooseGroceryItems.forEach((item) => names.add(item.c));
    return Array.from(names);
  }, [allLooseGroceryItems]);

  const stats = useMemo(() => {
    const total = allLooseGroceryItems.length;
    const outOfStock = allLooseGroceryItems.filter((x) => !x.available).length;
    const disabled = allLooseGroceryItems.filter((x) => !x.enabled).length;
    const edited = Object.keys(looseGroceryOverrides).length;
    return {
      total,
      inStock: total - outOfStock,
      outOfStock,
      disabled,
      edited,
    };
  }, [allLooseGroceryItems, looseGroceryOverrides]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLooseGroceryItems.filter((item) => {
      if (categoryFilter !== 'ALL' && item.c !== categoryFilter) return false;
      if (stockFilter === 'in' && !item.available) return false;
      if (stockFilter === 'out' && item.available) return false;
      if (stockFilter === 'disabled' && item.enabled) return false;
      if (stockFilter === 'edited' && !item.hasOverride) return false;
      if (!q) return true;
      return `${item.n} ${item.nh || ''} ${item.c} ${item.unit} ${item.description || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allLooseGroceryItems, searchQuery, categoryFilter, stockFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, categoryFilter, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const openAddForm = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    if (!isSuperAdmin) return;
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setFormAnchorEl(e?.currentTarget || null);
    setFormState({
      isCustom: true,
      name: '',
      nameHi: '',
      description: '',
      category: categoryFilter !== 'ALL' ? categoryFilter : 'Vegetables',
      unit: 'kg',
      price: '',
      discountPrice: '',
      stockQty: '',
      stockNote: '',
      imageUrl: '',
      imageChanged: true,
      available: true,
      enabled: true,
      sortOrder: String(allLooseGroceryItems.length + 1),
    });
  }, [isSuperAdmin, categoryFilter, allLooseGroceryItems.length]);

  const openEditForm = useCallback((item: LooseGroceryItem, anchorEl: HTMLElement | null) => {
    if (!isSuperAdmin) return;
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setFormAnchorEl(anchorEl);
    setFormState({
      productId: item.id,
      isCustom: item.isCustom,
      name: item.n,
      nameHi: item.nh || '',
      description: item.description || '',
      category: item.c,
      unit: item.unit,
      price: String(item.regularPrice),
      discountPrice: item.discountPrice ? String(item.discountPrice) : '',
      stockQty: item.stockQty !== undefined ? String(item.stockQty) : '',
      stockNote: item.stockNote || '',
      imageUrl: item.imageUrl || '',
      imageChanged: false,
      available: item.available,
      enabled: item.enabled,
      sortOrder: String(item.sortOrder ?? 50),
    });
  }, [isSuperAdmin]);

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
        lang === 'hi'
          ? 'मान्य प्रति यूनिट कीमत दर्ज करें (₹0 – ₹100,000)।'
          : 'Enter a valid price per unit (₹0 – ₹100,000).'
      );
      return;
    }
    const parsedDiscount = formState.discountPrice.trim()
      ? Number(formState.discountPrice)
      : undefined;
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
    const parsedSort = formState.sortOrder.trim() ? Number(formState.sortOrder) : undefined;
    setSavingForm(true);
    setFormError(null);
    setFeedback(null);
    try {
      await upsertLooseGroceryProduct({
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
        sortOrder: parsedSort,
      });
      setFeedback({
        type: 'ok',
        text: formState.productId
          ? lang === 'hi'
            ? `"${formState.name}" अपडेट हो गया ✓`
            : `Updated "${formState.name}" (₹${formatLoosePrice(parsedPrice)} / ${formState.unit}) ✓`
          : lang === 'hi'
          ? `नया खुला प्रोडक्ट "${formState.name}" जुड़ गया ✓`
          : `Added "${formState.name}" (₹${formatLoosePrice(parsedPrice)} / ${formState.unit}) ✓`,
      });
      closeForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save loose grocery product.';
      setFormError(msg);
      setFeedback({ type: 'err', text: msg });
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleStock = useCallback(
    async (item: LooseGroceryItem, draftNote?: string) => {
      setBusyId(item.id);
      setFeedback(null);
      try {
        await toggleLooseGroceryStock(
          item.id,
          !item.available,
          item.stockQty,
          draftNote !== undefined ? draftNote : item.stockNote ?? ''
        );
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not update stock status.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [toggleLooseGroceryStock]
  );

  const handleToggleEnabled = useCallback(
    async (item: LooseGroceryItem) => {
      if (!isSuperAdmin) return;
      setBusyId(item.id);
      setFeedback(null);
      try {
        await upsertLooseGroceryProduct({
          productId: item.id,
          isCustom: item.isCustom,
          name: item.n,
          nameHi: item.nh,
          description: item.description,
          category: item.c,
          unit: item.unit,
          price: item.regularPrice,
          discountPrice: item.discountPrice,
          stockQty: item.stockQty,
          stockNote: item.stockNote,
          available: item.available,
          enabled: !item.enabled,
          sortOrder: item.sortOrder,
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
    [isSuperAdmin, upsertLooseGroceryProduct]
  );

  const handleQuickSavePrice = useCallback(
    async (
      item: LooseGroceryItem,
      parsedPrice: number,
      selectedUnit: LooseUnit,
      note: string
    ) => {
      if (!isSuperAdmin) return;
      setBusyId(item.id);
      setFeedback(null);
      try {
        await upsertLooseGroceryProduct({
          productId: item.id,
          isCustom: item.isCustom,
          name: item.n,
          nameHi: item.nh,
          description: item.description,
          category: item.c,
          unit: selectedUnit,
          price: parsedPrice,
          discountPrice:
            item.discountPrice && item.discountPrice < parsedPrice ? item.discountPrice : undefined,
          stockQty: item.stockQty,
          stockNote: note,
          available: item.available,
          enabled: item.enabled,
          sortOrder: item.sortOrder,
        });
        setFeedback({
          type: 'ok',
          text:
            lang === 'hi'
              ? `"${item.nh || item.n}" कीमत ₹${formatLoosePrice(parsedPrice)}/${selectedUnit} सेव ✓`
              : `Saved "${item.n}" at ₹${formatLoosePrice(parsedPrice)} / ${selectedUnit} ✓`,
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
    [isSuperAdmin, upsertLooseGroceryProduct, lang]
  );

  const handleConfirmDelete = useCallback(
    async (item: LooseGroceryItem) => {
      if (!isSuperAdmin) return;
      setBusyId(item.id);
      setFeedback(null);
      try {
        await deleteLooseGroceryProduct(item.id, item.isCustom);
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
    [isSuperAdmin, deleteLooseGroceryProduct, lang]
  );

  const handleReset = useCallback(
    async (item: LooseGroceryItem) => {
      if (!isSuperAdmin || item.isCustom) return;
      setBusyId(item.id);
      try {
        await resetLooseGroceryProduct(item.id);
        setFeedback({
          type: 'ok',
          text:
            lang === 'hi'
              ? `"${item.n}" डिफ़ॉल्ट पर रीसेट ✓`
              : `Reset "${item.n}" to default rate ✓`,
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
    [isSuperAdmin, resetLooseGroceryProduct, lang]
  );

  const handleValidationError = useCallback((msg: string) => {
    setFeedback({ type: 'err', text: msg });
  }, []);

  return (
    <div className="space-y-4">
      {!isSuperAdmin && (
        <div className="bg-[#F7E8CC] dark:bg-[#1A1916] border border-[#EADFCB] dark:border-[#63502A] rounded-[20px] p-3.5 flex items-start gap-2.5 text-xs text-[#092558] dark:text-amber-100">
          <Lock className="w-4 h-4 text-[#FF8500] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">
              {lang === 'hi'
                ? 'कीमत और यूनिट केवल सुपर एडमिन बदल सकते हैं: '
                : 'Super Admin-Only Price Control: '}
            </span>
            <span>
              {lang === 'hi'
                ? 'स्टाफ केवल मौजूदा आइटम की स्टॉक उपलब्धता (Available / Out) बदल सकते हैं।'
                : 'Staff members can toggle stock availability on saved records only. Adding items or modifying unit prices requires Super Admin access.'}
            </span>
          </div>
        </div>
      )}

      {/* Stats + Add Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8]">
              {lang === 'hi' ? 'कुल खुला किराना' : 'Total Loose Items'}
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
              {lang === 'hi' ? 'संपादित / कस्टम' : 'Live Overrides'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#1685E8] dark:text-sky-300 tabular-nums">
              {stats.edited}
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
            <span>{lang === 'hi' ? 'नया खुला आइटम जोड़ें' : 'Add Loose Product'}</span>
          </button>
        )}
      </div>

      {/* Contextual Add / Edit Loose Product Popover (Super Admin Only) */}
      <ContextualEditPopover
        isOpen={Boolean(formState && isSuperAdmin)}
        anchorEl={formAnchorEl}
        onClose={closeForm}
        icon={<Scale className="w-4 h-4 text-[#FF8500] shrink-0" />}
        title={
          formState?.productId
            ? lang === 'hi'
              ? `संपादित करें: ${formState.name}`
              : `Edit: ${formState.name}`
            : lang === 'hi'
            ? 'नया खुला किराना प्रोडक्ट जोड़ें'
            : 'Add New Loose Grocery Product'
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
                  placeholder="e.g., Potato"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'हिन्दी नाम (वैकल्पिक)' : 'Hindi Name (Recommended)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formState.nameHi}
                  onChange={(e) => setFormState({ ...formState, nameHi: e.target.value })}
                  placeholder="आलू"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'कैटेगरी *' : 'Category *'}
                </label>
                <input
                  type="text"
                  list="nm-loose-cats"
                  required
                  maxLength={80}
                  value={formState.category}
                  onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
                <datalist id="nm-loose-cats">
                  {categoryOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'माप की इकाई (Measurement Unit) *' : 'Measurement Unit *'}
                </label>
                <select
                  value={formState.unit}
                  onChange={(e) =>
                    setFormState({ ...formState, unit: e.target.value as LooseUnit })
                  }
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                >
                  {LOOSE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {lang === 'hi' ? LOOSE_UNIT_LABELS[u].hi : LOOSE_UNIT_LABELS[u].en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi'
                    ? `प्रति ${formState.unit} कीमत (₹) *`
                    : `Price per ${formState.unit} (₹) *`}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  step="0.5"
                  value={formState.price}
                  onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                  placeholder="30"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi'
                    ? `डिस्काउंट कीमत प्रति ${formState.unit} (₹, वैकल्पिक)`
                    : `Discounted Price per ${formState.unit} (₹, Optional)`}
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
                  placeholder="e.g., 50"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'स्टॉक नोट (वैकल्पिक)' : 'Short Stock Note (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formState.stockNote}
                  onChange={(e) => setFormState({ ...formState, stockNote: e.target.value })}
                  placeholder="e.g., Farm fresh today"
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
                placeholder={
                  lang === 'hi'
                    ? 'प्रोडक्ट की गुणवत्ता या विवरण...'
                    : 'Short quality or origin note...'
                }
                className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'प्रोडक्ट इमेज' : 'Product Image'}
              folder="looseGrocery"
              entityKey={formState.productId || formState.name || 'loose'}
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
                  ? 'सेव करें'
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
              placeholder={
                lang === 'hi'
                  ? 'आलू, प्याज, चावल, दाल खोजें...'
                  : 'Search potato, onion, rice, dal...'
              }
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
                setStockFilter(
                  e.target.value as 'all' | 'in' | 'out' | 'disabled' | 'edited'
                )
              }
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            >
              <option value="all">{lang === 'hi' ? 'सभी आइटम' : 'All Statuses'}</option>
              <option value="in">{lang === 'hi' ? 'उपलब्ध' : 'Available Only'}</option>
              <option value="out">{lang === 'hi' ? 'आउट ऑफ स्टॉक' : 'Out of Stock Only'}</option>
              <option value="disabled">{lang === 'hi' ? 'निष्क्रिय' : 'Disabled Only'}</option>
              <option value="edited">{lang === 'hi' ? 'संपादित / कस्टम' : 'Live Overrides'}</option>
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

      {/* Loose Products List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
        {paginatedItems.length === 0 ? (
          <div className="lg:col-span-2 2xl:col-span-3 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
            {lang === 'hi'
              ? 'कोई खुला किराना प्रोडक्ट नहीं मिला।'
              : 'No loose grocery items match your filter.'}
          </div>
        ) : (
          paginatedItems.map((item) => (
            <LooseProductCard
              key={item.id}
              item={item}
              lang={lang}
              isSuperAdmin={isSuperAdmin}
              isBusy={busyId === item.id}
              isEditing={formState?.productId === item.id}
              isConfirmingDelete={confirmDeleteId === item.id}
              onToggleStock={handleToggleStock}
              onToggleEnabled={handleToggleEnabled}
              onQuickSave={handleQuickSavePrice}
              onEdit={openEditForm}
              onReset={handleReset}
              onRequestDelete={setConfirmDeleteId}
              onConfirmDelete={handleConfirmDelete}
              onValidationError={handleValidationError}
            />
          ))
        )}
      </div>

      <AdminPagination
        lang={lang}
        page={safePage}
        totalItems={filteredItems.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );
}
