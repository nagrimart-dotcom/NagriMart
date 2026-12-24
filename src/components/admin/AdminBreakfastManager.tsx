import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Save,
  Search,
  Store,
  Sunrise,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  BreakfastCatalogItem,
  LiveBreakfastVendor,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import {
  DEFAULT_BREAKFAST_CLOSE_TIME,
  DEFAULT_BREAKFAST_CLOSED_MSG_EN,
  DEFAULT_BREAKFAST_CLOSED_MSG_HI,
  DEFAULT_BREAKFAST_OPEN_TIME,
  formatHHMM12h,
  ManualOverrideMode,
  WEEKDAY_KEYS,
  WEEKDAY_LABELS_EN,
  WeekdayKey,
  WeeklyVendorSchedule,
} from '../../utils/businessHours';
import { ImageUploadField } from './ImageUploadField';

type BreakfastSubTab = 'products' | 'vendors' | 'timings';

interface AdminBreakfastManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
}

const BREAKFAST_CATEGORIES = [
  'South Indian',
  'Light Bites',
  'Gujarati Snacks',
  'Breakfast',
  'Tea and Coffee',
  'Beverages',
];

function parse24To12Parts(hhmm: string): { hour12: number; minute: string; period: 'AM' | 'PM' } {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((hhmm || '').trim());
  const h24 = match ? parseInt(match[1], 10) : 6;
  const minute = match ? match[2] : '00';
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

function build24From12Parts(hour12: number, minute: string, period: 'AM' | 'PM'): string {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${minute}`;
}

const MINUTE_OPTIONS = ['00', '15', '30', '45'];

function BreakfastTimePicker({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (nextHHMM: string) => void;
  disabled?: boolean;
}) {
  const parts = parse24To12Parts(value);
  const minuteOptions = MINUTE_OPTIONS.includes(parts.minute)
    ? MINUTE_OPTIONS
    : [...MINUTE_OPTIONS, parts.minute].sort();

  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <select
          disabled={disabled}
          value={parts.hour12}
          onChange={(e) =>
            onChange(build24From12Parts(Number(e.target.value), parts.minute, parts.period))
          }
          className="px-2 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white"
        >
          {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}
            </option>
          ))}
        </select>
        <span className="text-xs font-bold text-slate-400">:</span>
        <select
          disabled={disabled}
          value={parts.minute}
          onChange={(e) =>
            onChange(build24From12Parts(parts.hour12, e.target.value, parts.period))
          }
          className="px-2 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white"
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          disabled={disabled}
          value={parts.period}
          onChange={(e) =>
            onChange(
              build24From12Parts(
                parts.hour12,
                parts.minute,
                e.target.value === 'PM' ? 'PM' : 'AM'
              )
            )
          }
          className="px-2 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white"
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
}

interface ProductFormState {
  productId?: string;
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
  isVeg: boolean;
  vendorId: string;
  available: boolean;
  enabled: boolean;
  sortOrder: string;
}

interface VendorFormState {
  vendorId?: string;
  name: string;
  nameHi: string;
  description: string;
  address: string;
  logoUrl: string;
  available: boolean;
  enabled: boolean;
  sortOrder: string;
}

function emptyWeeklyFromDaily(openTime: string, closeTime: string): WeeklyVendorSchedule {
  const schedule = {} as WeeklyVendorSchedule;
  for (const day of WEEKDAY_KEYS) {
    schedule[day] = { enabled: true, openTime, closeTime };
  }
  return schedule;
}

export function AdminBreakfastManager({ lang, isSuperAdmin }: AdminBreakfastManagerProps) {
  const {
    allBreakfastItems,
    allBreakfastVendors,
    breakfastScheduleStatus,
    storeSettings,
    upsertBreakfastProduct,
    toggleBreakfastStock,
    deleteBreakfastProduct,
    upsertBreakfastVendor,
    saveBreakfastVendorSchedule,
    setBreakfastVendorManualOverride,
    deleteBreakfastVendor,
    updateStoreSettings,
  } = useStoreConfig();

  const [subTab, setSubTab] = useState<BreakfastSubTab>('products');
  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'out' | 'hidden'>('all');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [confirmDeleteVendorId, setConfirmDeleteVendorId] = useState<string | null>(null);

  // Quick inline price edit
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  // Product editor modal/drawer state
  const [productForm, setProductForm] = useState<ProductFormState | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  // Vendor editor state
  const [vendorForm, setVendorForm] = useState<VendorFormState | null>(null);
  const [savingVendor, setSavingVendor] = useState(false);

  // Section timing draft
  const [sectionEnabled, setSectionEnabled] = useState(storeSettings.breakfastSectionEnabled);
  const [sectionOpenTime, setSectionOpenTime] = useState(
    storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME
  );
  const [sectionCloseTime, setSectionCloseTime] = useState(
    storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME
  );
  const [sectionOverride, setSectionOverride] = useState<ManualOverrideMode>(
    storeSettings.breakfastManualOverride || 'auto'
  );
  const [closedMsgEn, setClosedMsgEn] = useState(
    storeSettings.breakfastClosedMessageEn || DEFAULT_BREAKFAST_CLOSED_MSG_EN
  );
  const [closedMsgHi, setClosedMsgHi] = useState(
    storeSettings.breakfastClosedMessageHi || DEFAULT_BREAKFAST_CLOSED_MSG_HI
  );
  const [savingSection, setSavingSection] = useState(false);

  // Vendor schedule drafts
  const [vendorScheduleDrafts, setVendorScheduleDrafts] = useState<
    Record<
      string,
      {
        openTime: string;
        closeTime: string;
        scheduleEnabled: boolean;
        manualOverride: ManualOverrideMode;
        weeklyEnabled: boolean;
        weeklySchedule: WeeklyVendorSchedule;
      }
    >
  >({});

  useEffect(() => {
    setSectionEnabled(storeSettings.breakfastSectionEnabled);
    setSectionOpenTime(storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME);
    setSectionCloseTime(storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME);
    setSectionOverride(storeSettings.breakfastManualOverride || 'auto');
    setClosedMsgEn(storeSettings.breakfastClosedMessageEn || DEFAULT_BREAKFAST_CLOSED_MSG_EN);
    setClosedMsgHi(storeSettings.breakfastClosedMessageHi || DEFAULT_BREAKFAST_CLOSED_MSG_HI);
  }, [
    storeSettings.breakfastSectionEnabled,
    storeSettings.breakfastOpenTime,
    storeSettings.breakfastCloseTime,
    storeSettings.breakfastManualOverride,
    storeSettings.breakfastClosedMessageEn,
    storeSettings.breakfastClosedMessageHi,
  ]);

  useEffect(() => {
    setVendorScheduleDrafts((prev) => {
      const next = { ...prev };
      for (const v of allBreakfastVendors) {
        if (!next[v.vendorId]) {
          next[v.vendorId] = {
            openTime: v.openTime || storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME,
            closeTime: v.closeTime || storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME,
            scheduleEnabled: v.scheduleEnabled,
            manualOverride: v.manualOverride,
            weeklyEnabled: Boolean(v.weeklySchedule),
            weeklySchedule:
              v.weeklySchedule ||
              emptyWeeklyFromDaily(
                v.openTime || DEFAULT_BREAKFAST_OPEN_TIME,
                v.closeTime || DEFAULT_BREAKFAST_CLOSE_TIME
              ),
          };
        }
      }
      return next;
    });
  }, [allBreakfastVendors, storeSettings.breakfastOpenTime, storeSettings.breakfastCloseTime]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allBreakfastItems.filter((item) => {
      if (vendorFilter !== 'all' && item.vendorId !== vendorFilter) return false;
      if (stockFilter === 'in' && (!item.available || !item.enabled)) return false;
      if (stockFilter === 'out' && item.available) return false;
      if (stockFilter === 'hidden' && item.enabled) return false;
      if (!q) return true;
      return (
        item.n.toLowerCase().includes(q) ||
        (item.nh || '').toLowerCase().includes(q) ||
        item.c.toLowerCase().includes(q) ||
        (item.vendorName || '').toLowerCase().includes(q)
      );
    });
  }, [allBreakfastItems, search, vendorFilter, stockFilter]);

  const openNewProduct = () => {
    setProductForm({
      name: '',
      nameHi: '',
      description: '',
      category: 'South Indian',
      unit: '1 Plate',
      price: '',
      discountPrice: '',
      stockQty: '',
      stockNote: '',
      imageUrl: '',
      isVeg: true,
      vendorId: allBreakfastVendors[0]?.vendorId || '',
      available: true,
      enabled: true,
      sortOrder: String((allBreakfastItems.length + 1) * 10),
    });
  };

  const openEditProduct = (item: BreakfastCatalogItem) => {
    setProductForm({
      productId: item.id,
      name: item.n,
      nameHi: item.nh || '',
      description: item.description || '',
      category: item.c || 'Breakfast',
      unit: item.u || '1 Plate',
      price: String(item.regularPrice ?? item.f ?? 0),
      discountPrice: item.discountPrice ? String(item.discountPrice) : '',
      stockQty: item.stockQty !== undefined ? String(item.stockQty) : '',
      stockNote: item.stockNote || '',
      imageUrl: item.imageUrl || '',
      isVeg: item.isVeg !== false,
      vendorId: item.vendorId || allBreakfastVendors[0]?.vendorId || '',
      available: item.available,
      enabled: item.enabled,
      sortOrder: String(item.sortOrder ?? 100),
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm) return;
    const price = Number(productForm.price);
    if (!productForm.name.trim()) {
      showToast('err', lang === 'hi' ? 'आइटम का नाम दर्ज करें।' : 'Item name is required.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      showToast('err', lang === 'hi' ? 'सही कीमत दर्ज करें।' : 'Enter a valid price.');
      return;
    }
    setSavingProduct(true);
    try {
      const discountNum = productForm.discountPrice.trim()
        ? Number(productForm.discountPrice)
        : undefined;
      const stockNum = productForm.stockQty.trim() ? Number(productForm.stockQty) : undefined;
      await upsertBreakfastProduct({
        productId: productForm.productId,
        name: productForm.name.trim(),
        nameHi: productForm.nameHi.trim(),
        description: productForm.description.trim(),
        category: productForm.category.trim() || 'Breakfast',
        unit: productForm.unit.trim() || '1 Plate',
        price,
        discountPrice: discountNum && Number.isFinite(discountNum) ? discountNum : undefined,
        stockQty: stockNum !== undefined && Number.isFinite(stockNum) ? stockNum : undefined,
        stockNote: productForm.stockNote.trim(),
        imageUrl: productForm.imageUrl.trim(),
        hasExplicitImageUrl: true,
        isVeg: productForm.isVeg,
        vendorId: productForm.vendorId,
        available: productForm.available,
        enabled: productForm.enabled,
        sortOrder: Number(productForm.sortOrder) || 100,
      });
      setProductForm(null);
      showToast('ok', lang === 'hi' ? 'नाश्ता आइटम सेव हो गया।' : 'Breakfast item saved.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save item.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickPriceSave = async (item: BreakfastCatalogItem) => {
    const raw = priceDrafts[item.id];
    const nextPrice = Number(raw);
    if (!Number.isFinite(nextPrice) || nextPrice < 0) {
      showToast('err', lang === 'hi' ? 'सही कीमत दर्ज करें।' : 'Invalid price.');
      return;
    }
    setBusyId(`price_${item.id}`);
    try {
      await upsertBreakfastProduct({
        productId: item.id,
        name: item.n,
        nameHi: item.nh,
        description: item.description,
        category: item.c,
        unit: item.u,
        price: nextPrice,
        discountPrice: item.discountPrice,
        stockQty: item.stockQty,
        stockNote: item.stockNote,
        isVeg: item.isVeg,
        vendorId: item.vendorId,
        vendorName: item.vendorName,
        vendorNameHi: item.vendorNameHi,
        available: item.available,
        enabled: item.enabled,
        sortOrder: item.sortOrder,
      });
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      showToast('ok', lang === 'hi' ? 'कीमत अपडेट हुई।' : 'Price updated.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update price.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAvailable = async (item: BreakfastCatalogItem) => {
    setBusyId(`avail_${item.id}`);
    try {
      await toggleBreakfastStock(item.id, !item.available, item.stockQty, item.stockNote);
      showToast(
        'ok',
        !item.available
          ? lang === 'hi'
            ? 'उपलब्ध किया गया।'
            : 'Marked In Stock.'
          : lang === 'hi'
          ? 'आउट ऑफ स्टॉक किया गया।'
          : 'Marked Out of Stock.'
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update stock.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEnabled = async (item: BreakfastCatalogItem) => {
    setBusyId(`en_${item.id}`);
    try {
      await upsertBreakfastProduct({
        productId: item.id,
        name: item.n,
        nameHi: item.nh,
        description: item.description,
        category: item.c,
        unit: item.u,
        price: item.regularPrice ?? item.f ?? 0,
        discountPrice: item.discountPrice,
        stockQty: item.stockQty,
        stockNote: item.stockNote,
        isVeg: item.isVeg,
        vendorId: item.vendorId,
        vendorName: item.vendorName,
        vendorNameHi: item.vendorNameHi,
        available: item.available,
        enabled: !item.enabled,
        sortOrder: item.sortOrder,
      });
      showToast(
        'ok',
        !item.enabled
          ? lang === 'hi'
            ? 'आइटम चालू किया गया।'
            : 'Item enabled on site.'
          : lang === 'hi'
          ? 'आइटम छुपाया गया।'
          : 'Item hidden from site.'
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update visibility.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setBusyId(`del_${productId}`);
    try {
      await deleteBreakfastProduct(productId);
      setConfirmDeleteProdId(null);
      showToast('ok', lang === 'hi' ? 'आइटम हटा दिया गया।' : 'Breakfast item removed.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to delete item.');
    } finally {
      setBusyId(null);
    }
  };

  const openNewVendor = () => {
    setVendorForm({
      name: '',
      nameHi: '',
      description: '',
      address: 'Nagri, Dhamtari',
      logoUrl: '',
      available: true,
      enabled: true,
      sortOrder: String((allBreakfastVendors.length + 1) * 10),
    });
  };

  const openEditVendor = (v: LiveBreakfastVendor) => {
    setVendorForm({
      vendorId: v.vendorId,
      name: v.name,
      nameHi: v.nameHi || '',
      description: v.description || '',
      address: v.address || '',
      logoUrl: v.logoUrl || '',
      available: v.available,
      enabled: v.enabled,
      sortOrder: String(v.sortOrder ?? 10),
    });
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorForm || !vendorForm.name.trim()) {
      showToast('err', lang === 'hi' ? 'वेंडर का नाम दर्ज करें।' : 'Vendor name is required.');
      return;
    }
    setSavingVendor(true);
    try {
      await upsertBreakfastVendor({
        vendorId: vendorForm.vendorId,
        name: vendorForm.name.trim(),
        nameHi: vendorForm.nameHi.trim(),
        description: vendorForm.description.trim(),
        address: vendorForm.address.trim(),
        logoUrl: vendorForm.logoUrl.trim(),
        hasExplicitLogoUrl: true,
        available: vendorForm.available,
        enabled: vendorForm.enabled,
        sortOrder: Number(vendorForm.sortOrder) || 10,
      });
      setVendorForm(null);
      showToast('ok', lang === 'hi' ? 'ब्रेकफास्ट वेंडर सेव हुआ।' : 'Breakfast vendor saved.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save vendor.');
    } finally {
      setSavingVendor(false);
    }
  };

  const handleDeleteVendor = async (vendorId: string) => {
    setBusyId(`delv_${vendorId}`);
    try {
      await deleteBreakfastVendor(vendorId);
      setConfirmDeleteVendorId(null);
      showToast('ok', lang === 'hi' ? 'वेंडर हटा दिया गया।' : 'Breakfast vendor removed.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to delete vendor.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSectionTimings = async () => {
    if (sectionOpenTime === sectionCloseTime) {
      showToast(
        'err',
        lang === 'hi'
          ? 'खुलने और बंद होने का समय अलग होना चाहिए।'
          : 'Opening and closing times must be different.'
      );
      return;
    }
    setSavingSection(true);
    try {
      await updateStoreSettings({
        breakfastSectionEnabled: sectionEnabled,
        breakfastOpenTime: sectionOpenTime,
        breakfastCloseTime: sectionCloseTime,
        breakfastManualOverride: sectionOverride,
        breakfastClosedMessageEn: closedMsgEn.trim() || DEFAULT_BREAKFAST_CLOSED_MSG_EN,
        breakfastClosedMessageHi: closedMsgHi.trim() || DEFAULT_BREAKFAST_CLOSED_MSG_HI,
      });
      showToast(
        'ok',
        lang === 'hi'
          ? 'सुबह के नाश्ते की सेटिंग्स सेव हो गईं।'
          : 'Morning Breakfast settings saved live.'
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSection(false);
    }
  };

  const handleSaveVendorTiming = async (vendorId: string) => {
    const draft = vendorScheduleDrafts[vendorId];
    if (!draft) return;
    if (draft.openTime === draft.closeTime) {
      showToast(
        'err',
        lang === 'hi'
          ? 'खुलने और बंद होने का समय अलग होना चाहिए।'
          : 'Opening and closing times must be different.'
      );
      return;
    }
    setBusyId(`vt_${vendorId}`);
    try {
      await saveBreakfastVendorSchedule({
        vendorId,
        openTime: draft.openTime,
        closeTime: draft.closeTime,
        scheduleEnabled: draft.scheduleEnabled,
        manualOverride: draft.manualOverride,
        weeklySchedule: draft.weeklyEnabled ? draft.weeklySchedule : undefined,
      });
      showToast('ok', lang === 'hi' ? 'वेंडर समय सेव हुआ।' : 'Vendor schedule saved.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save vendor schedule.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickVendorOverride = async (vendorId: string, mode: ManualOverrideMode) => {
    setBusyId(`vo_${vendorId}`);
    try {
      await setBreakfastVendorManualOverride(vendorId, mode);
      setVendorScheduleDrafts((prev) => ({
        ...prev,
        [vendorId]: {
          ...(prev[vendorId] || {
            openTime: storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME,
            closeTime: storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME,
            scheduleEnabled: true,
            weeklyEnabled: false,
            weeklySchedule: emptyWeeklyFromDaily(
              DEFAULT_BREAKFAST_OPEN_TIME,
              DEFAULT_BREAKFAST_CLOSE_TIME
            ),
          }),
          manualOverride: mode,
        },
      }));
      showToast('ok', lang === 'hi' ? 'वेंडर स्टेटस अपडेट हुआ।' : 'Vendor status updated.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const availableCount = allBreakfastItems.filter((i) => i.enabled && i.available).length;
  const outOfStockCount = allBreakfastItems.filter((i) => i.enabled && !i.available).length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#FDE047] dark:border-[#FACC15]/60 bg-gradient-to-r from-amber-50 via-yellow-50/70 to-white dark:from-[#182235] dark:via-[#1C2438] dark:to-[#0C1322] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FACC15] text-[#092558] flex items-center justify-center shrink-0 shadow-sm">
            <Sunrise className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-[#092558] dark:text-white leading-tight">
              {lang === 'hi'
                ? 'मॉर्निंग ब्रेकफास्ट – नगरी नाश्ता सेंटर'
                : 'Morning Breakfast – Nagri Nashta Center'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {formatHHMM12h(storeSettings.breakfastOpenTime || DEFAULT_BREAKFAST_OPEN_TIME)} –{' '}
              {formatHHMM12h(storeSettings.breakfastCloseTime || DEFAULT_BREAKFAST_CLOSE_TIME)} IST
              {' · '}
              {availableCount} {lang === 'hi' ? 'उपलब्ध' : 'available'}
              {outOfStockCount > 0
                ? ` · ${outOfStockCount} ${lang === 'hi' ? 'आउट ऑफ स्टॉक' : 'out of stock'}`
                : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold ${
              storeSettings.breakfastSectionEnabled && breakfastScheduleStatus.isOpen
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
            }`}
          >
            {!storeSettings.breakfastSectionEnabled
              ? lang === 'hi'
                ? 'सेक्शन बंद'
                : 'Section Disabled'
              : breakfastScheduleStatus.isOpen
              ? lang === 'hi'
                ? 'अभी खुला है'
                : 'Open Now'
              : lang === 'hi'
              ? 'बंद (समय के बाहर)'
              : 'Closed'}
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-700/60'
              : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-700/60'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#EAE4D8] dark:border-[#22304A] pb-3">
        {[
          {
            id: 'products' as BreakfastSubTab,
            icon: UtensilsCrossed,
            label: lang === 'hi' ? `मेनू (${allBreakfastItems.length})` : `Products & Menu (${allBreakfastItems.length})`,
          },
          {
            id: 'vendors' as BreakfastSubTab,
            icon: Store,
            label: lang === 'hi' ? `वेंडर्स (${allBreakfastVendors.length})` : `Vendors (${allBreakfastVendors.length})`,
          },
          {
            id: 'timings' as BreakfastSubTab,
            icon: Clock,
            label: lang === 'hi' ? 'सेक्शन व समय' : 'Section & Timings',
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#FACC15] text-[#092558] shadow-sm'
                  : 'bg-[#FAF6EF] dark:bg-[#182235] text-slate-700 dark:text-slate-200 border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#FACC15]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PRODUCTS */}
      {subTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'hi' ? 'नाश्ता आइटम खोजें...' : 'Search breakfast items...'}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white"
                />
              </div>
              <select
                value={vendorFilter}
                onChange={(e) => setVendorFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs font-semibold text-[#092558] dark:text-white"
              >
                <option value="all">{lang === 'hi' ? 'सभी वेंडर्स' : 'All Vendors'}</option>
                {allBreakfastVendors.map((v) => (
                  <option key={v.vendorId} value={v.vendorId}>
                    {v.name}
                  </option>
                ))}
              </select>
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs font-semibold text-[#092558] dark:text-white"
              >
                <option value="all">{lang === 'hi' ? 'सभी स्थिति' : 'All Status'}</option>
                <option value="in">{lang === 'hi' ? 'उपलब्ध' : 'In Stock'}</option>
                <option value="out">{lang === 'hi' ? 'आउट ऑफ स्टॉक' : 'Out of Stock'}</option>
                <option value="hidden">{lang === 'hi' ? 'छुपे हुए' : 'Hidden'}</option>
              </select>
            </div>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={openNewProduct}
                className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#092558] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'hi' ? 'नया आइटम जोड़ें' : 'Add Breakfast Item'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {filteredProducts.map((item) => {
              const priceDraft = priceDrafts[item.id];
              const isPriceDirty = priceDraft !== undefined && priceDraft !== String(item.regularPrice ?? item.f ?? 0);
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3.5 flex gap-3 transition-colors ${
                    !item.enabled
                      ? 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] opacity-75'
                      : !item.available
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-[#182235]'
                      : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0F172A]'
                  }`}
                >
                  <div className="w-20 h-20 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shrink-0 relative">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.n}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Sunrise className="w-6 h-6" />
                      </div>
                    )}
                    <span
                      title={item.isVeg ? 'Veg' : 'Non-Veg'}
                      className={`w-4 h-4 rounded-sm bg-white border flex items-center justify-center absolute top-1 left-1 ${
                        item.isVeg ? 'border-emerald-600' : 'border-rose-600'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                      />
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#092558] dark:text-white truncate">
                          {item.n}
                          {item.nh ? (
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1.5">
                              {item.nh}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.vendorName || 'Nagri Nashta Center'} · {item.c} · {item.u}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                          !item.enabled
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                            : item.available
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                        }`}
                      >
                        {!item.enabled
                          ? lang === 'hi'
                            ? 'छुपा हुआ'
                            : 'Hidden'
                          : item.available
                          ? lang === 'hi'
                            ? 'उपलब्ध'
                            : 'In Stock'
                          : lang === 'hi'
                          ? 'आउट ऑफ स्टॉक'
                          : 'Out of Stock'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isSuperAdmin ? (
                        <div className="inline-flex items-center gap-1">
                          <span className="text-xs font-bold text-slate-500">₹</span>
                          <input
                            type="number"
                            min={0}
                            value={priceDraft ?? String(item.regularPrice ?? item.f ?? 0)}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            className="w-20 px-2 py-1 rounded-lg border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-white"
                          />
                          {isPriceDirty && (
                            <button
                              type="button"
                              disabled={busyId === `price_${item.id}`}
                              onClick={() => handleQuickPriceSave(item)}
                              className="px-2 py-1 rounded-lg bg-[#FACC15] text-[#092558] text-[10px] font-extrabold cursor-pointer"
                            >
                              {lang === 'hi' ? 'सेव' : 'Save'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-extrabold text-[#092558] dark:text-white">
                          ₹{item.f ?? item.regularPrice}
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={busyId === `avail_${item.id}`}
                        onClick={() => handleToggleAvailable(item)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                          item.available
                            ? 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300'
                            : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {item.available
                          ? lang === 'hi'
                            ? 'आउट ऑफ स्टॉक करें'
                            : 'Mark Out of Stock'
                          : lang === 'hi'
                          ? 'उपलब्ध करें'
                          : 'Mark In Stock'}
                      </button>

                      {isSuperAdmin && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === `en_${item.id}`}
                            onClick={() => handleToggleEnabled(item)}
                            className="p-1.5 rounded-lg border border-[#EAE4D8] dark:border-[#22304A] text-slate-600 dark:text-slate-300 hover:border-[#FACC15] cursor-pointer"
                            title={item.enabled ? 'Hide item' : 'Show item'}
                          >
                            {item.enabled ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditProduct(item)}
                            className="p-1.5 rounded-lg border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-white hover:border-[#FACC15] cursor-pointer"
                            title="Edit item"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteProdId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyId === `del_${item.id}`}
                                onClick={() => handleDeleteProduct(item.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-extrabold cursor-pointer"
                              >
                                {lang === 'hi' ? 'हटाएँ' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(null)}
                                className="p-1 rounded-lg text-slate-500 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProdId(item.id)}
                              className="p-1.5 rounded-lg border border-[#EAE4D8] dark:border-[#22304A] text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              title="Delete item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {filteredProducts.length === 0 && (
            <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'कोई नाश्ता आइटम नहीं मिला।' : 'No breakfast items match your filter.'}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VENDORS */}
      {subTab === 'vendors' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {lang === 'hi'
                ? 'नाश्ता वेंडर जोड़ें या संपादित करें (जैसे नगरी नाश्ता सेंटर)।'
                : 'Add or edit Morning Breakfast vendors (e.g., Nagri Nashta Center).'}
            </p>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={openNewVendor}
                className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#092558] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'hi' ? 'वेंडर जोड़ें' : 'Add Vendor'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allBreakfastVendors.map((v) => (
              <div
                key={v.vendorId}
                className="rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0F172A] p-4 flex gap-3 items-start"
              >
                <div className="w-16 h-16 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shrink-0">
                  {v.logoUrl ? (
                    <img src={v.logoUrl} alt={v.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#EAB308]">
                      <Store className="w-6 h-6" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#092558] dark:text-white truncate">
                        {v.name}
                      </p>
                      {v.nameHi && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {v.nameHi}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        !v.enabled
                          ? 'bg-slate-200 text-slate-700'
                          : v.available
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      {!v.enabled ? 'Disabled' : v.available ? 'Open' : 'Closed'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatHHMM12h(v.openTime)} – {formatHHMM12h(v.closeTime)} · {v.itemCount}{' '}
                    {lang === 'hi' ? 'आइटम' : 'items'}
                  </p>
                  {isSuperAdmin && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditVendor(v)}
                        className="px-2.5 py-1 rounded-lg border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-[#092558] dark:text-white hover:border-[#FACC15] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{lang === 'hi' ? 'बदलें' : 'Edit'}</span>
                      </button>
                      {confirmDeleteVendorId === v.vendorId ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === `delv_${v.vendorId}`}
                            onClick={() => handleDeleteVendor(v.vendorId)}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {lang === 'hi' ? 'पुष्टि करें' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteVendorId(null)}
                            className="p-1 text-slate-500 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVendorId(v.vendorId)}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{lang === 'hi' ? 'हटाएँ' : 'Remove'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SECTION & TIMINGS */}
      {subTab === 'timings' && (
        <div className="space-y-5">
          {/* Global Morning Breakfast Section Settings */}
          <div className="rounded-2xl border border-[#FDE047] dark:border-[#FACC15]/50 bg-white dark:bg-[#0F172A] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-[#092558] dark:text-white">
                  {lang === 'hi'
                    ? 'मॉर्निंग ब्रेकफास्ट सेक्शन नियंत्रण'
                    : 'Morning Breakfast Section Controls'}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'hi'
                    ? 'सभी समय IST (भारतीय समय) में लागू होंगे।'
                    : 'All timings run live in IST (Asia/Kolkata). Stored in Firestore — never hardcoded.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={sectionEnabled}
                  onChange={(e) => setSectionEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#EAB308]"
                />
                <span className="text-xs font-extrabold text-[#092558] dark:text-white">
                  {sectionEnabled
                    ? lang === 'hi'
                      ? 'सेक्शन चालू है'
                      : 'Section Enabled'
                    : lang === 'hi'
                    ? 'सेक्शन बंद है'
                    : 'Section Disabled'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <BreakfastTimePicker
                label={lang === 'hi' ? 'खुलने का समय (IST)' : 'Opening Time (IST)'}
                value={sectionOpenTime}
                onChange={setSectionOpenTime}
                disabled={!isSuperAdmin}
              />
              <BreakfastTimePicker
                label={lang === 'hi' ? 'बंद होने का समय (IST)' : 'Closing Time (IST)'}
                value={sectionCloseTime}
                onChange={setSectionCloseTime}
                disabled={!isSuperAdmin}
              />
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'hi' ? 'ऑपरेटिंग मोड' : 'Operating Mode'}
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['auto', 'open', 'closed'] as ManualOverrideMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={!isSuperAdmin}
                      onClick={() => setSectionOverride(mode)}
                      className={`py-2 rounded-xl text-[11px] font-extrabold capitalize cursor-pointer border ${
                        sectionOverride === mode
                          ? mode === 'open'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : mode === 'closed'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-[#FACC15] text-[#092558] border-[#EAB308]'
                          : 'bg-[#FAF6EF] dark:bg-[#182235] border-[#EAE4D8] dark:border-[#22304A] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'hi' ? 'बंद संदेश (English)' : 'Closed Message (English)'}
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={closedMsgEn}
                  onChange={(e) => setClosedMsgEn(e.target.value)}
                  maxLength={240}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs text-[#092558] dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'hi' ? 'बंद संदेश (हिंदी)' : 'Closed Message (Hindi)'}
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={closedMsgHi}
                  onChange={(e) => setClosedMsgHi(e.target.value)}
                  maxLength={240}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs text-[#092558] dark:text-white"
                />
              </div>
            </div>

            {isSuperAdmin && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingSection}
                  onClick={handleSaveSectionTimings}
                  className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#092558] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {savingSection
                      ? lang === 'hi'
                        ? 'सेव हो रहा है...'
                        : 'Saving...'
                      : lang === 'hi'
                      ? 'सेक्शन सेटिंग्स सेव करें'
                      : 'Save Section Timings'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Per-Vendor Schedules */}
          <div className="space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'वेंडर-वार समय' : 'Vendor-Specific Schedules'}
            </h4>
            {allBreakfastVendors.map((v) => {
              const draft = vendorScheduleDrafts[v.vendorId];
              if (!draft) return null;
              return (
                <div
                  key={v.vendorId}
                  className="rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0F172A] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[#092558] dark:text-white">
                        {v.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {v.scheduleStatus.scheduleLabelEn} · {formatHHMM12h(v.openTime)} –{' '}
                        {formatHHMM12h(v.closeTime)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {(['auto', 'open', 'closed'] as ManualOverrideMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          disabled={!isSuperAdmin || busyId === `vo_${v.vendorId}`}
                          onClick={() => handleQuickVendorOverride(v.vendorId, mode)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold capitalize cursor-pointer border ${
                            v.manualOverride === mode
                              ? mode === 'open'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : mode === 'closed'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-[#FACC15] text-[#092558] border-[#EAB308]'
                              : 'border-[#EAE4D8] dark:border-[#22304A] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end gap-4">
                    <BreakfastTimePicker
                      label={lang === 'hi' ? 'खुलना' : 'Opens'}
                      value={draft.openTime}
                      disabled={!isSuperAdmin}
                      onChange={(val) =>
                        setVendorScheduleDrafts((prev) => ({
                          ...prev,
                          [v.vendorId]: { ...prev[v.vendorId], openTime: val },
                        }))
                      }
                    />
                    <BreakfastTimePicker
                      label={lang === 'hi' ? 'बंद होना' : 'Closes'}
                      value={draft.closeTime}
                      disabled={!isSuperAdmin}
                      onChange={(val) =>
                        setVendorScheduleDrafts((prev) => ({
                          ...prev,
                          [v.vendorId]: { ...prev[v.vendorId], closeTime: val },
                        }))
                      }
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#092558] dark:text-slate-200 pb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!isSuperAdmin}
                        checked={draft.weeklyEnabled}
                        onChange={(e) =>
                          setVendorScheduleDrafts((prev) => ({
                            ...prev,
                            [v.vendorId]: {
                              ...prev[v.vendorId],
                              weeklyEnabled: e.target.checked,
                            },
                          }))
                        }
                        className="accent-[#EAB308]"
                      />
                      <span>{lang === 'hi' ? 'साप्ताहिक नियम' : 'Weekly days'}</span>
                    </label>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        disabled={busyId === `vt_${v.vendorId}`}
                        onClick={() => handleSaveVendorTiming(v.vendorId)}
                        className="px-3.5 py-2 rounded-xl bg-[#0A2558] hover:bg-[#081d47] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'समय सेव करें' : 'Save Schedule'}</span>
                      </button>
                    )}
                  </div>

                  {draft.weeklyEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
                      {WEEKDAY_KEYS.map((day: WeekdayKey) => {
                        const entry = draft.weeklySchedule[day] || {
                          enabled: true,
                          openTime: draft.openTime,
                          closeTime: draft.closeTime,
                        };
                        return (
                          <div
                            key={day}
                            className="p-2 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-1.5"
                          >
                            <label className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#092558] dark:text-white cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={!isSuperAdmin}
                                checked={entry.enabled}
                                onChange={(e) =>
                                  setVendorScheduleDrafts((prev) => ({
                                    ...prev,
                                    [v.vendorId]: {
                                      ...prev[v.vendorId],
                                      weeklySchedule: {
                                        ...prev[v.vendorId].weeklySchedule,
                                        [day]: { ...entry, enabled: e.target.checked },
                                      },
                                    },
                                  }))
                                }
                                className="accent-[#EAB308]"
                              />
                              <span>{WEEKDAY_LABELS_EN[day]}</span>
                            </label>
                            {entry.enabled && (
                              <div className="flex items-center gap-1 text-[10px]">
                                <input
                                  type="time"
                                  disabled={!isSuperAdmin}
                                  value={entry.openTime}
                                  onChange={(e) =>
                                    setVendorScheduleDrafts((prev) => ({
                                      ...prev,
                                      [v.vendorId]: {
                                        ...prev[v.vendorId],
                                        weeklySchedule: {
                                          ...prev[v.vendorId].weeklySchedule,
                                          [day]: { ...entry, openTime: e.target.value },
                                        },
                                      },
                                    }))
                                  }
                                  className="px-1 py-0.5 rounded border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-[#092558] dark:text-white w-full"
                                />
                                <span>-</span>
                                <input
                                  type="time"
                                  disabled={!isSuperAdmin}
                                  value={entry.closeTime}
                                  onChange={(e) =>
                                    setVendorScheduleDrafts((prev) => ({
                                      ...prev,
                                      [v.vendorId]: {
                                        ...prev[v.vendorId],
                                        weeklySchedule: {
                                          ...prev[v.vendorId].weeklySchedule,
                                          [day]: { ...entry, closeTime: e.target.value },
                                        },
                                      },
                                    }))
                                  }
                                  className="px-1 py-0.5 rounded border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-[#092558] dark:text-white w-full"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PRODUCT EDITOR MODAL */}
      {productForm && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0F172A] border border-[#FDE047] dark:border-[#FACC15]/60 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#092558] dark:text-white">
                {productForm.productId
                  ? lang === 'hi'
                    ? 'नाश्ता आइटम बदलें'
                    : 'Edit Breakfast Item'
                  : lang === 'hi'
                  ? 'नया नाश्ता आइटम जोड़ें'
                  : 'Add Breakfast Item'}
              </h4>
              <button
                type="button"
                onClick={() => setProductForm(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'प्रोडक्ट इमेज' : 'Product Image'}
              folder="breakfast"
              entityKey={productForm.productId || 'new_breakfast_item'}
              value={productForm.imageUrl}
              onChange={(url) => setProductForm((p) => (p ? { ...p, imageUrl: url } : p))}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Item Name (e.g., Idli)"
                value={productForm.name}
                onChange={(e) => setProductForm((p) => (p ? { ...p, name: e.target.value } : p))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
              <input
                type="text"
                placeholder="Hindi Name (e.g., इडली)"
                value={productForm.nameHi}
                onChange={(e) => setProductForm((p) => (p ? { ...p, nameHi: e.target.value } : p))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
              <select
                value={productForm.vendorId}
                onChange={(e) => setProductForm((p) => (p ? { ...p, vendorId: e.target.value } : p))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              >
                {allBreakfastVendors.map((v) => (
                  <option key={v.vendorId} value={v.vendorId}>
                    {v.name}
                  </option>
                ))}
              </select>
              <select
                value={productForm.category}
                onChange={(e) => setProductForm((p) => (p ? { ...p, category: e.target.value } : p))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              >
                {BREAKFAST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                placeholder="Price (₹)"
                value={productForm.price}
                onChange={(e) => setProductForm((p) => (p ? { ...p, price: e.target.value } : p))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Discount Price (optional)"
                value={productForm.discountPrice}
                onChange={(e) =>
                  setProductForm((p) => (p ? { ...p, discountPrice: e.target.value } : p))
                }
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
              <input
                type="text"
                placeholder="Serving Unit (e.g., 1 Plate (2 pcs))"
                value={productForm.unit}
                onChange={(e) => setProductForm((p) => (p ? { ...p, unit: e.target.value } : p))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
              <input
                type="number"
                min={0}
                placeholder="Stock Qty (optional)"
                value={productForm.stockQty}
                onChange={(e) => setProductForm((p) => (p ? { ...p, stockQty: e.target.value } : p))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
            </div>

            <textarea
              rows={2}
              placeholder="Short description..."
              value={productForm.description}
              onChange={(e) =>
                setProductForm((p) => (p ? { ...p, description: e.target.value } : p))
              }
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs text-[#092558] dark:text-white"
            />

            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#092558] dark:text-slate-200">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.isVeg}
                  onChange={(e) =>
                    setProductForm((p) => (p ? { ...p, isVeg: e.target.checked } : p))
                  }
                  className="accent-emerald-600"
                />
                <span>{lang === 'hi' ? 'वेज (Veg)' : 'Pure Veg'}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.available}
                  onChange={(e) =>
                    setProductForm((p) => (p ? { ...p, available: e.target.checked } : p))
                  }
                  className="accent-[#EAB308]"
                />
                <span>{lang === 'hi' ? 'स्टॉक में उपलब्ध' : 'In Stock'}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.enabled}
                  onChange={(e) =>
                    setProductForm((p) => (p ? { ...p, enabled: e.target.checked } : p))
                  }
                  className="accent-[#0A2558]"
                />
                <span>{lang === 'hi' ? 'वेबसाइट पर दिखाएँ' : 'Visible on Site'}</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductForm(null)}
                className="px-4 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#092558] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {savingProduct
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'आइटम सेव करें'
                  : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VENDOR EDITOR MODAL */}
      {vendorForm && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveVendor}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0F172A] border border-[#FDE047] dark:border-[#FACC15]/60 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#092558] dark:text-white">
                {vendorForm.vendorId
                  ? lang === 'hi'
                    ? 'वेंडर बदलें'
                    : 'Edit Breakfast Vendor'
                  : lang === 'hi'
                  ? 'नया नाश्ता वेंडर जोड़ें'
                  : 'Add Breakfast Vendor'}
              </h4>
              <button
                type="button"
                onClick={() => setVendorForm(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'वेंडर लोगो / फोटो' : 'Vendor Logo / Photo'}
              folder="breakfast"
              entityKey={vendorForm.vendorId || 'new_breakfast_vendor'}
              value={vendorForm.logoUrl}
              onChange={(url) => setVendorForm((v) => (v ? { ...v, logoUrl: url } : v))}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Vendor Name (e.g., Nagri Nashta Center)"
                value={vendorForm.name}
                onChange={(e) => setVendorForm((v) => (v ? { ...v, name: e.target.value } : v))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
              <input
                type="text"
                placeholder="Hindi Name (e.g., नगरी नाश्ता सेंटर)"
                value={vendorForm.nameHi}
                onChange={(e) => setVendorForm((v) => (v ? { ...v, nameHi: e.target.value } : v))}
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-[#092558] dark:text-white"
              />
            </div>

            <input
              type="text"
              placeholder="Location / Address"
              value={vendorForm.address}
              onChange={(e) => setVendorForm((v) => (v ? { ...v, address: e.target.value } : v))}
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs text-[#092558] dark:text-white"
            />
            <textarea
              rows={2}
              placeholder="Short description..."
              value={vendorForm.description}
              onChange={(e) =>
                setVendorForm((v) => (v ? { ...v, description: e.target.value } : v))
              }
              className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs text-[#092558] dark:text-white"
            />

            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#092558] dark:text-slate-200">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vendorForm.available}
                  onChange={(e) =>
                    setVendorForm((v) => (v ? { ...v, available: e.target.checked } : v))
                  }
                  className="accent-emerald-600"
                />
                <span>{lang === 'hi' ? 'अभी खुला है' : 'Open for Orders'}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vendorForm.enabled}
                  onChange={(e) =>
                    setVendorForm((v) => (v ? { ...v, enabled: e.target.checked } : v))
                  }
                  className="accent-[#0A2558]"
                />
                <span>{lang === 'hi' ? 'वेबसाइट पर दिखाएँ' : 'Visible on Site'}</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVendorForm(null)}
                className="px-4 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingVendor}
                className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#092558] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {savingVendor
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'वेंडर सेव करें'
                  : 'Save Vendor'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
