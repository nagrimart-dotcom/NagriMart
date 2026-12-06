import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  GroceryCatalogItem,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { CAT_HI } from '../../data/nagriData';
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
  const [editingPrices, setEditingPrices] = useState<Record<string, string>>({});
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [formState, setFormState] = useState<GroceryFormState | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<GroceryCatalogItem | null>(null);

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

  const openAddForm = () => {
    setFeedback(null);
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
  };

  const openEditForm = (item: GroceryCatalogItem) => {
    setFeedback(null);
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
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !isSuperAdmin) return;
    const parsedPrice = Number(formState.price);
    if (!formState.name.trim()) {
      setFeedback({ type: 'err', text: lang === 'hi' ? 'प्रोडक्ट का नाम आवश्यक है।' : 'Product name is required.' });
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      setFeedback({ type: 'err', text: lang === 'hi' ? 'मान्य नियमित कीमत दर्ज करें।' : 'Enter a valid regular price (₹0 – ₹100,000).' });
      return;
    }
    const parsedDiscount = formState.discountPrice.trim() ? Number(formState.discountPrice) : undefined;
    if (
      parsedDiscount !== undefined &&
      (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount >= parsedPrice)
    ) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'डिस्काउंट कीमत नियमित कीमत से कम होनी चाहिए।'
            : 'Discounted price must be less than regular price.',
      });
      return;
    }

    const parsedQty = formState.stockQty.trim() ? Number(formState.stockQty) : undefined;
    setSavingForm(true);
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
      setFormState(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save grocery product.',
      });
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleStock = async (item: GroceryCatalogItem) => {
    const idKey = String(item.id);
    setBusyId(idKey);
    setFeedback(null);
    try {
      const parsedPrice = Number(editingPrices[idKey] ?? item.regularPrice ?? item.f ?? 0);
      await updateGroceryProduct(idKey, {
        available: !item.available,
        price: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : item.regularPrice,
        stockNote: editingNotes[idKey] ?? item.stockNote ?? '',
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
  };

  const handleToggleEnabled = async (item: GroceryCatalogItem) => {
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
  };

  const handleQuickSavePrice = async (item: GroceryCatalogItem) => {
    if (!isSuperAdmin) return;
    const idKey = String(item.id);
    const parsedPrice = Number(editingPrices[idKey] ?? item.regularPrice ?? 0);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      setFeedback({
        type: 'err',
        text: lang === 'hi' ? 'मान्य कीमत दर्ज करें।' : 'Enter a valid price between ₹0 and ₹100,000.',
      });
      return;
    }
    setBusyId(idKey);
    setFeedback(null);
    try {
      await updateGroceryProduct(idKey, {
        available: item.available,
        price: parsedPrice,
        stockNote: editingNotes[idKey] ?? item.stockNote ?? '',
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
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem || !isSuperAdmin) return;
    const idKey = String(confirmDeleteItem.id);
    setBusyId(idKey);
    setFeedback(null);
    try {
      await deleteGroceryProduct(idKey, confirmDeleteItem.isCustom);
      setFeedback({
        type: 'ok',
        text: lang === 'hi'
          ? `"${confirmDeleteItem.n}" हटा दिया गया ✓`
          : `Deleted "${confirmDeleteItem.n}" ✓`,
      });
      setConfirmDeleteItem(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete product.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReset = async (item: GroceryCatalogItem) => {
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
  };

  return (
    <div className="space-y-4">
      {/* Stats + Add Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
          <div className="bg-white border border-[#EADFCB] rounded-2xl p-3">
            <div className="text-[11px] font-semibold text-[#666666]">
              {lang === 'hi' ? 'कुल किराना' : 'Total Grocery'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#092C68] tabular-nums">
              {stats.total}
            </div>
          </div>
          <div className="bg-white border border-emerald-200 rounded-2xl p-3">
            <div className="text-[11px] font-semibold text-emerald-700">
              {lang === 'hi' ? 'उपलब्ध' : 'Available'}
            </div>
            <div className="font-display font-extrabold text-xl text-emerald-700 tabular-nums">
              {stats.inStock}
            </div>
          </div>
          <div className="bg-white border border-red-200 rounded-2xl p-3">
            <div className="text-[11px] font-semibold text-red-700">
              {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
            </div>
            <div className="font-display font-extrabold text-xl text-red-700 tabular-nums">
              {stats.outOfStock}
            </div>
          </div>
          <div className="bg-white border border-[#BFE0FF] rounded-2xl p-3">
            <div className="text-[11px] font-semibold text-[#1685E8]">
              {lang === 'hi' ? 'निष्क्रिय' : 'Disabled'}
            </div>
            <div className="font-display font-extrabold text-xl text-[#1685E8] tabular-nums">
              {stats.disabled}
            </div>
          </div>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={openAddForm}
            className="px-4 py-3 rounded-2xl bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया प्रोडक्ट जोड़ें' : 'Add Grocery Product'}</span>
          </button>
        )}
      </div>

      {/* Add / Edit Grocery Modal-Card */}
      {formState && isSuperAdmin && (
        <form
          onSubmit={handleSaveForm}
          className="bg-white border-2 border-[#092C68] rounded-2xl p-4 sm:p-5 space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display font-extrabold text-base text-[#092C68]">
              {formState.productId
                ? lang === 'hi'
                  ? 'किराना प्रोडक्ट संपादित करें'
                  : 'Edit Grocery Product'
                : lang === 'hi'
                ? 'नया किराना प्रोडक्ट जोड़ें'
                : 'Add New Grocery Product'}
            </h3>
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
                {lang === 'hi' ? 'प्रोडक्ट का नाम (English) *' : 'Product Name (English) *'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="e.g., Aashirvaad Atta 5 kg"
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
                placeholder="आशीर्वाद आटा 5 किग्रा"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'कैटेगरी *' : 'Category *'}
              </label>
              <input
                type="text"
                list="nm-grocery-cats"
                required
                maxLength={80}
                value={formState.category}
                onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
              <datalist id="nm-grocery-cats">
                {categoryOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'पैक / यूनिट (जैसे 500 g)' : 'Unit / Pack Size (Optional)'}
              </label>
              <input
                type="text"
                maxLength={40}
                value={formState.unit}
                onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                placeholder="e.g., 500 ml, 1 kg"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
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
                step="0.5"
                value={formState.discountPrice}
                onChange={(e) => setFormState({ ...formState, discountPrice: e.target.value })}
                placeholder={lang === 'hi' ? 'छूट हो तो भरें' : 'Leave empty if no discount'}
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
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
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092C68] mb-1">
                {lang === 'hi' ? 'स्टॉक नोट' : 'Short Stock Note (Optional)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={formState.stockNote}
                onChange={(e) => setFormState({ ...formState, stockNote: e.target.value })}
                placeholder="e.g., Fresh batch"
                className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#092C68] mb-1">
              {lang === 'hi' ? 'विवरण (वैकल्पिक)' : 'Description (Optional)'}
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder={lang === 'hi' ? 'प्रोडक्ट के बारे में संक्षिप्त जानकारी...' : 'Short product description...'}
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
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
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
              <input
                type="checkbox"
                checked={formState.available}
                onChange={(e) => setFormState({ ...formState, available: e.target.checked })}
                className="w-4 h-4 accent-[#092C68]"
              />
              <span>{lang === 'hi' ? 'स्टॉक में उपलब्ध (Available)' : 'Available in Stock'}</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092C68] cursor-pointer">
              <input
                type="checkbox"
                checked={formState.enabled}
                onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                className="w-4 h-4 accent-[#092C68]"
              />
              <span>{lang === 'hi' ? 'ग्राहकों को दिखाएँ (Enabled)' : 'Visible on Storefront (Enabled)'}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="px-4 py-2 rounded-xl border border-[#EADFCB] bg-white text-xs font-bold text-[#666666] cursor-pointer"
            >
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={savingForm}
              className="px-5 py-2 rounded-xl bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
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

      {/* Search & Filters */}
      <div className="bg-white border border-[#EADFCB] rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-6">
            <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'किराना प्रोडक्ट खोजें...' : 'Search grocery products...'}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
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
              className="w-full px-3 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm text-[#092C68] outline-none focus:border-[#092C68]"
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

      {/* Delete Confirmation Bar */}
      {confirmDeleteItem && (
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-red-900">
            <span className="font-bold">
              {lang === 'hi' ? 'हटाने की पुष्टि करें: ' : 'Confirm Delete: '}
            </span>
            <span>"{confirmDeleteItem.n}"</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDeleteItem(null)}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-bold text-[#092C68] cursor-pointer"
            >
              {lang === 'hi' ? 'नहीं' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={busyId === String(confirmDeleteItem.id)}
              onClick={() => void handleConfirmDelete()}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {lang === 'hi' ? 'हाँ, हटाएँ' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {filteredProducts.length === 0 ? (
          <div className="lg:col-span-2 bg-white border border-[#EADFCB] rounded-2xl p-8 text-center text-sm text-[#666666]">
            {lang === 'hi' ? 'कोई किराना प्रोडक्ट नहीं मिला।' : 'No grocery products match your filter.'}
          </div>
        ) : (
          filteredProducts.map((item) => {
            const idKey = String(item.id);
            const isBusy = busyId === idKey;
            const priceInput = editingPrices[idKey] ?? String(item.regularPrice ?? item.f ?? 0);
            const noteInput = editingNotes[idKey] ?? item.stockNote ?? '';

            return (
              <div
                key={idKey}
                className={`bg-white border rounded-2xl p-3 sm:p-4 transition-colors ${
                  !item.enabled
                    ? 'border-slate-300 bg-slate-50/70 opacity-85'
                    : item.available
                    ? 'border-[#EADFCB]'
                    : 'border-red-300 bg-red-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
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
                        <span className="text-xl">🛒</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm sm:text-base text-[#092C68] truncate">
                        {lang === 'hi' ? item.nh || item.n : item.n}
                      </div>
                      <div className="text-xs text-[#666666] flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{lang === 'hi' ? CAT_HI[item.c] || item.c : item.c}</span>
                        {item.u && <span>· {item.u}</span>}
                        {item.discountPrice ? (
                          <span className="font-bold text-emerald-700 tabular-nums">
                            · ₹{item.discountPrice}{' '}
                            <span className="line-through text-[#888] font-normal">
                              ₹{item.regularPrice}
                            </span>
                          </span>
                        ) : (
                          <span className="font-bold text-[#092C68] tabular-nums">
                            · ₹{item.regularPrice}
                          </span>
                        )}
                        {item.stockQty !== undefined && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FFF7E9] text-[#092C68] font-semibold">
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
                      <>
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
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          title="Edit product"
                          className="p-1.5 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-[#092C68] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {item.hasOverride && !item.isCustom && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleReset(item)}
                            title="Reset to default"
                            className="p-1.5 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-[#666666] cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteItem(item)}
                          title="Delete product"
                          className="p-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Quick Price/Note Edit for Super Admin */}
                {isSuperAdmin && (
                  <div className="mt-3 pt-2.5 border-t border-[#EADFCB]/70 flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-[#092C68]">₹</span>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        step="1"
                        value={priceInput}
                        onChange={(e) =>
                          setEditingPrices((prev) => ({ ...prev, [idKey]: e.target.value }))
                        }
                        className="w-20 px-2 py-1 rounded-lg border border-[#EADFCB] bg-[#FFF7E9] text-xs font-bold text-[#092C68] tabular-nums outline-none focus:border-[#092C68]"
                      />
                    </div>
                    <input
                      type="text"
                      maxLength={120}
                      value={noteInput}
                      onChange={(e) =>
                        setEditingNotes((prev) => ({ ...prev, [idKey]: e.target.value }))
                      }
                      placeholder={lang === 'hi' ? 'स्टॉक नोट...' : 'Stock note...'}
                      className="flex-1 min-w-[130px] px-2.5 py-1 rounded-lg border border-[#EADFCB] bg-[#FFF7E9] text-xs text-[#092C68] outline-none focus:border-[#092C68]"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickSavePrice(item)}
                      className="px-3 py-1 rounded-lg bg-[#092C68] hover:bg-[#072152] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {lang === 'hi' ? 'सेव' : 'Save'}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
