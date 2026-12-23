import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  FolderOpen,
  Layers,
  Link2,
  PackageCheck,
  Plus,
  Search,
  Store,
  Trash2,
  Unlink,
  Upload,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  LiveStreetFoodVendor,
  StreetFoodBatchImportResult,
  StreetFoodCatalogItem,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { CAT_HI } from '../../data/nagriData';
import {
  parseMenuFileToTable,
  PIZZA_CORNER_CSV_ASSET_PATH,
  revalidateMenuRows,
  slugifyVendorId,
  StreetFoodImportValidationResult,
  ValidatedMenuRow,
  validateStreetFoodMenuTable,
} from '../../utils/streetFoodMenuImport';
import { AdminPagination } from './AdminPagination';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';
import {
  StreetFoodAssignMasterModal,
  StreetFoodCategoriesAdminPanel,
  StreetFoodMasterCataloguePanel,
} from './StreetFoodMasterAndAssignPanels';
import { StreetFoodTimingsPanel } from './StreetFoodTimingsPanel';

interface AdminStreetFoodManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
}

type StreetFoodAdminSubTab = 'vendors' | 'master' | 'categories' | 'timings';

interface StreetFoodFormState {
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
  imageChanged: boolean;
  vendorId: string;
  vendorName: string;
  vendorNameHi: string;
  available: boolean;
  enabled: boolean;
}

const DEFAULT_STREET_FOOD_CATEGORIES = [
  'Pani Puri',
  'Chaat',
  'Fried Snacks',
  'Steamed Snacks',
  'Pizza',
  'Sandwich',
  'Burger',
  'Momos',
  'Rolls & Snacks',
  'Sweet Treats',
  'Charges',
];

const PAGE_SIZE = 30;

interface VendorFormState {
  vendorId?: string;
  name: string;
  nameHi: string;
  description: string;
  address: string;
  available: boolean;
  enabled: boolean;
}

interface ExtendedImportSummary extends StreetFoodBatchImportResult {
  invalidSkippedCount: number;
  fileDuplicateSkippedCount: number;
  totalRowsInFile: number;
}

interface StreetFoodCardProps {
  item: StreetFoodCatalogItem;
  lang: LangCode;
  isSuperAdmin: boolean;
  isBusy: boolean;
  isEditing: boolean;
  isConfirmingDelete: boolean;
  onToggleStock: (item: StreetFoodCatalogItem) => void;
  onToggleEnabled: (item: StreetFoodCatalogItem) => void;
  onQuickSave: (item: StreetFoodCatalogItem, draftPrice: number, draftNote: string) => void;
  onEdit: (item: StreetFoodCatalogItem, anchorEl: HTMLElement | null) => void;
  onRequestDelete: (id: string | null) => void;
  onConfirmDelete: (item: StreetFoodCatalogItem) => void;
  onUnassignMaster: (item: StreetFoodCatalogItem) => void;
  onValidationError: (msg: string) => void;
}

const StreetFoodProductCard = React.memo(function StreetFoodProductCard({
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
  onRequestDelete,
  onConfirmDelete,
  onUnassignMaster,
  onValidationError,
}: StreetFoodCardProps) {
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

  const vendorLabel = item.vendorName
    ? lang === 'hi' && item.vendorNameHi
      ? item.vendorNameHi
      : item.vendorName
    : '';

  return (
    <div
      data-admin-card
      className={`border rounded-[20px] p-3.5 sm:p-4 transition-colors ${
        isEditing
          ? 'bg-white dark:bg-[#131C2E] border-[#EC4899] ring-2 ring-[#EC4899]/35 shadow-md'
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
              <span className="text-xl">🧆</span>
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
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              {vendorLabel && (
                <div className="text-[11px] font-semibold text-[#DB2777] dark:text-[#F472B6] inline-flex items-center gap-1 truncate max-w-full">
                  <Store className="w-3 h-3 shrink-0" />
                  <span className="truncate">{vendorLabel}</span>
                </div>
              )}
              {item.masterProductId && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                  <Link2 className="w-2.5 h-2.5" />
                  <span>{lang === 'hi' ? 'मास्टर लिंक्ड' : 'Master Linked'}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onToggleStock(item)}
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
                title="Edit snack item"
                className={`p-1.5 rounded-full border cursor-pointer ${
                  isEditing
                    ? 'border-[#EC4899] bg-[#EC4899] text-white'
                    : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200'
                }`}
              >
                <Edit3 className="w-4 h-4" />
              </button>
              {item.masterProductId ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onUnassignMaster(item)}
                  title={
                    lang === 'hi'
                      ? 'सिर्फ इस विक्रेता से हटाएँ (मास्टर कैटलॉग सुरक्षित रहेगा)'
                      : 'Unassign from this vendor (keeps Master Product intact)'
                  }
                  className="px-2 py-1 rounded-full border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 text-amber-900 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Unlink className="w-3 h-3" />
                  <span>{lang === 'hi' ? 'हटाएँ' : 'Unassign'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRequestDelete(isConfirmingDelete ? null : idKey)}
                  title="Delete snack item"
                  className="p-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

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
              className="w-20 px-2.5 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#EC4899]"
            />
          </div>
          <input
            type="text"
            maxLength={120}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder={lang === 'hi' ? 'स्टॉक नोट...' : 'Stock note...'}
            className="flex-1 min-w-[130px] px-3 py-1 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#EC4899]"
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

export function AdminStreetFoodManager({ lang, isSuperAdmin }: AdminStreetFoodManagerProps) {
  const {
    allStreetFoodMasterProducts,
    allStreetFoodItems,
    allStreetFoodVendors,
    allCategories,
    upsertStreetFoodProduct,
    toggleStreetFoodStock,
    deleteStreetFoodProduct,
    unassignStreetFoodVendorProduct,
    upsertStreetFoodVendor,
    deleteStreetFoodVendor,
    setStreetFoodVendorManualOverride,
    importStreetFoodMenuBatch,
  } = useStoreConfig();

  const [subTab, setSubTab] = useState<StreetFoodAdminSubTab>('vendors');
  const [focusTimingVendorId, setFocusTimingVendorId] = useState<string | undefined>(undefined);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [vendorFilter, setVendorFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'out' | 'disabled'>('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [formState, setFormState] = useState<StreetFoodFormState | null>(null);
  const [formAnchorEl, setFormAnchorEl] = useState<HTMLElement | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showVendorSection, setShowVendorSection] = useState(false);

  // Vendor quick editor state
  const [vendorForm, setVendorForm] = useState<VendorFormState | null>(null);
  const [savingVendor, setSavingVendor] = useState(false);
  const [vendorBusyId, setVendorBusyId] = useState<string | null>(null);
  const [vendorFormError, setVendorFormError] = useState<string | null>(null);
  const [confirmDeleteVendorId, setConfirmDeleteVendorId] = useState<string | null>(null);

  // Excel / CSV Importer state
  const [showImporter, setShowImporter] = useState(false);
  const [importVendorMode, setImportVendorMode] = useState<'existing' | 'new'>(() =>
    allStreetFoodVendors.length > 0 ? 'existing' : 'new'
  );
  const [importExistingVendorId, setImportExistingVendorId] = useState<string>(() =>
    allStreetFoodVendors[0]?.vendorId || 'pizza_corner'
  );
  const [importNewVendorName, setImportNewVendorName] = useState('');
  const [importNewVendorNameHi, setImportNewVendorNameHi] = useState('');
  const [importNewVendorDesc, setImportNewVendorDesc] = useState('');
  const [importValidation, setImportValidation] =
    useState<StreetFoodImportValidationResult | null>(null);
  const [importParseError, setImportParseError] = useState<string | null>(null);
  const [importingMenu, setImportingMenu] = useState(false);
  const [importSummary, setImportSummary] = useState<ExtendedImportSummary | null>(null);

  // Vendor-assigned & custom Street Food products (excluding unassigned central master items)
  const vendorStreetFoodItems = useMemo(
    () => allStreetFoodItems.filter((item) => !item.isMasterUnassigned),
    [allStreetFoodItems]
  );

  const streetFoodCategoryCount = useMemo(
    () => allCategories.filter((c) => c.scope === 'street_food').length,
    [allCategories]
  );

  const targetImportVendorId = useMemo(() => {
    if (importVendorMode === 'existing' && importExistingVendorId) {
      return importExistingVendorId;
    }
    return importNewVendorName.trim() ? slugifyVendorId(importNewVendorName) : '';
  }, [importVendorMode, importExistingVendorId, importNewVendorName]);

  const targetImportVendorObj = useMemo<LiveStreetFoodVendor | undefined>(() => {
    return allStreetFoodVendors.find((v) => v.vendorId === targetImportVendorId);
  }, [allStreetFoodVendors, targetImportVendorId]);

  const targetImportVendorItems = useMemo(() => {
    if (!targetImportVendorId) return [];
    return vendorStreetFoodItems.filter((item) => (item.vendorId || '') === targetImportVendorId);
  }, [vendorStreetFoodItems, targetImportVendorId]);

  // Revalidate loaded preview rows whenever target vendor or live items change
  useEffect(() => {
    setImportValidation((prev) => {
      if (!prev || prev.missingColumnsError || prev.rows.length === 0) return prev;
      const next = revalidateMenuRows(prev.rows, targetImportVendorItems, targetImportVendorId);
      return {
        ...prev,
        ...next,
      };
    });
  }, [targetImportVendorItems, targetImportVendorId]);

  const categoryOptions = useMemo(() => {
    const names = new Set<string>(DEFAULT_STREET_FOOD_CATEGORIES);
    vendorStreetFoodItems.forEach((item) => {
      if (vendorFilter !== 'ALL') {
        const vid = item.vendorId || '';
        if (vendorFilter === 'UNASSIGNED' && vid) return;
        if (vendorFilter !== 'UNASSIGNED' && vid !== vendorFilter) return;
      }
      if (item.rawCategory) names.add(item.rawCategory);
      else if (item.c) names.add(item.c);
    });
    return Array.from(names);
  }, [vendorStreetFoodItems, vendorFilter]);

  const stats = useMemo(() => {
    const scoped =
      vendorFilter === 'ALL'
        ? vendorStreetFoodItems
        : vendorFilter === 'UNASSIGNED'
          ? vendorStreetFoodItems.filter((x) => !x.vendorId)
          : vendorStreetFoodItems.filter((x) => x.vendorId === vendorFilter);
    const total = scoped.length;
    const outOfStock = scoped.filter((x) => !x.available).length;
    const disabled = scoped.filter((x) => !x.enabled).length;
    const available = scoped.filter((x) => x.available && x.enabled).length;
    return { total, available, outOfStock, disabled };
  }, [vendorStreetFoodItems, vendorFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vendorStreetFoodItems.filter((item) => {
      if (vendorFilter === 'UNASSIGNED' && item.vendorId) {
        return false;
      }
      if (vendorFilter !== 'ALL' && vendorFilter !== 'UNASSIGNED' && item.vendorId !== vendorFilter) {
        return false;
      }
      if (categoryFilter !== 'ALL' && item.rawCategory !== categoryFilter && item.c !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'in' && !item.available) return false;
      if (stockFilter === 'out' && item.available) return false;
      if (stockFilter === 'disabled' && item.enabled) return false;
      if (!q) return true;
      return `${item.n} ${item.nh || ''} ${item.c} ${item.vendorName || ''} ${item.description || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [vendorStreetFoodItems, searchQuery, vendorFilter, categoryFilter, stockFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, vendorFilter, categoryFilter, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  const openAddForm = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      setFeedback(null);
      setFormError(null);
      setConfirmDeleteId(null);
      const selectedVendor =
        vendorFilter !== 'ALL' && vendorFilter !== 'UNASSIGNED'
          ? allStreetFoodVendors.find((v) => v.vendorId === vendorFilter)
          : undefined;
      setShowVendorSection(Boolean(selectedVendor));
      setFormAnchorEl(e?.currentTarget || null);
      setFormState({
        name: '',
        nameHi: '',
        description: '',
        category: selectedVendor?.categories[0] || 'Momos',
        unit: '',
        price: '',
        discountPrice: '',
        stockQty: '',
        stockNote: '',
        imageUrl: '',
        imageChanged: true,
        vendorId: selectedVendor?.vendorId || '',
        vendorName: selectedVendor?.name || '',
        vendorNameHi: selectedVendor?.nameHi || '',
        available: true,
        enabled: true,
      });
    },
    [vendorFilter, allStreetFoodVendors]
  );

  const openEditForm = useCallback((item: StreetFoodCatalogItem, anchorEl: HTMLElement | null) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setShowVendorSection(Boolean(item.vendorName || item.vendorNameHi || item.vendorId));
    setFormAnchorEl(anchorEl);
    setFormState({
      productId: String(item.id),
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
      vendorId: item.vendorId || '',
      vendorName: item.vendorName || '',
      vendorNameHi: item.vendorNameHi || '',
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
      setFormError(lang === 'hi' ? 'प्रोडक्ट का नाम आवश्यक है।' : 'Item name is required.');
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
      await upsertStreetFoodProduct({
        productId: formState.productId,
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
        vendorId: formState.vendorId || undefined,
        vendorName: formState.vendorName || undefined,
        vendorNameHi: formState.vendorNameHi || undefined,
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
          ? `नया स्ट्रीट फूड आइटम "${formState.name}" जुड़ गया ✓`
          : `Added "${formState.name}" ✓`,
      });
      closeForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save street food item.';
      setFormError(msg);
      setFeedback({ type: 'err', text: msg });
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleStock = useCallback(
    async (item: StreetFoodCatalogItem) => {
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await toggleStreetFoodStock(idKey, !item.available, item.stockQty, item.stockNote);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not update stock status.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [toggleStreetFoodStock]
  );

  const handleToggleEnabled = useCallback(
    async (item: StreetFoodCatalogItem) => {
      if (!isSuperAdmin) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await upsertStreetFoodProduct({
          productId: idKey,
          name: item.n,
          nameHi: item.nh,
          description: item.description,
          category: item.rawCategory || item.c,
          unit: item.u,
          price: item.regularPrice,
          discountPrice: item.discountPrice,
          stockQty: item.stockQty,
          stockNote: item.stockNote,
          vendorId: item.vendorId,
          vendorName: item.vendorName,
          vendorNameHi: item.vendorNameHi,
          available: item.available,
          enabled: !item.enabled,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not toggle visibility.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, upsertStreetFoodProduct]
  );

  const handleQuickSavePrice = useCallback(
    async (item: StreetFoodCatalogItem, parsedPrice: number, note: string) => {
      if (!isSuperAdmin) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await upsertStreetFoodProduct({
          productId: idKey,
          name: item.n,
          nameHi: item.nh,
          description: item.description,
          category: item.rawCategory || item.c,
          unit: item.u,
          price: parsedPrice,
          discountPrice:
            item.discountPrice && item.discountPrice < parsedPrice ? item.discountPrice : undefined,
          stockQty: item.stockQty,
          stockNote: note,
          vendorId: item.vendorId,
          vendorName: item.vendorName,
          vendorNameHi: item.vendorNameHi,
          available: item.available,
          enabled: item.enabled,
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
    [isSuperAdmin, upsertStreetFoodProduct, lang]
  );

  const handleConfirmDelete = useCallback(
    async (item: StreetFoodCatalogItem) => {
      if (!isSuperAdmin) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await deleteStreetFoodProduct(idKey);
        setFeedback({
          type: 'ok',
          text: lang === 'hi' ? `"${item.n}" हटा दिया गया ✓` : `Deleted "${item.n}" ✓`,
        });
        setConfirmDeleteId(null);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not delete item.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, deleteStreetFoodProduct, lang]
  );

  const handleUnassignMaster = useCallback(
    async (item: StreetFoodCatalogItem) => {
      if (!isSuperAdmin) return;
      const idKey = String(item.id);
      setBusyId(idKey);
      setFeedback(null);
      try {
        await unassignStreetFoodVendorProduct(idKey);
        setFeedback({
          type: 'ok',
          text:
            lang === 'hi'
              ? `"${item.n}" सिर्फ इस विक्रेता से हटा दिया गया (मास्टर कैटलॉग सुरक्षित है) ✓`
              : `Unassigned "${item.n}" from ${item.vendorName || 'vendor'} (Master product preserved) ✓`,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not unassign product from vendor.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, unassignStreetFoodVendorProduct, lang]
  );

  const handleValidationError = useCallback((msg: string) => {
    setFeedback({ type: 'err', text: msg });
  }, []);

  const formatVendorActionError = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : fallback;
    try {
      const parsed = JSON.parse(raw) as { code?: string; error?: string };
      if (parsed.code === 'permission-denied') {
        return lang === 'hi'
          ? 'अनुमति त्रुटि (permission-denied): कृपया Super Admin अकाउंट से साइन इन करके फिर प्रयास करें।'
          : 'Permission denied. Please ensure you are signed in as Super Admin and refresh to retry.';
      }
      if (parsed.error) return parsed.error;
    } catch {
      // Plain error message
    }
    return raw;
  };

  const handleToggleVendorOpen = async (vendor: LiveStreetFoodVendor) => {
    if (!isSuperAdmin) return;
    setVendorBusyId(vendor.vendorId);
    setFeedback(null);
    try {
      const nextMode = vendor.scheduleStatus.isOpen ? 'closed' : 'open';
      await setStreetFoodVendorManualOverride(vendor.vendorId, nextMode);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatVendorActionError(err, 'Failed to update vendor status.'),
      });
    } finally {
      setVendorBusyId(null);
    }
  };

  const handleSaveVendorForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorForm || !isSuperAdmin) return;
    if (!vendorForm.name.trim()) {
      setVendorFormError(lang === 'hi' ? 'विक्रेता का नाम आवश्यक है।' : 'Vendor name is required.');
      return;
    }
    setSavingVendor(true);
    setVendorFormError(null);
    setFeedback(null);
    try {
      const savedId = await upsertStreetFoodVendor({
        vendorId: vendorForm.vendorId,
        name: vendorForm.name.trim(),
        nameHi: vendorForm.nameHi.trim(),
        description: vendorForm.description.trim(),
        address: vendorForm.address.trim(),
        available: vendorForm.available,
        enabled: vendorForm.enabled,
      });
      setVendorFilter(savedId);
      setImportExistingVendorId(savedId);
      setVendorForm(null);
      setConfirmDeleteVendorId(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `स्ट्रीट फूड स्टॉल "${vendorForm.name.trim()}" सेव हो गया ✓`
            : `Saved Street Food vendor "${vendorForm.name.trim()}" ✓`,
      });
    } catch (err) {
      const msg = formatVendorActionError(err, 'Failed to save vendor.');
      setVendorFormError(msg);
      setFeedback({ type: 'err', text: msg });
    } finally {
      setSavingVendor(false);
    }
  };

  const handleDeleteVendor = async (vendorId: string, vendorName: string) => {
    if (!isSuperAdmin) return;
    setVendorBusyId(vendorId);
    setVendorFormError(null);
    setFeedback(null);
    try {
      await deleteStreetFoodVendor(vendorId);
      if (vendorFilter === vendorId) setVendorFilter('ALL');
      setVendorForm(null);
      setConfirmDeleteVendorId(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `स्ट्रीट फूड स्टॉल "${vendorName}" हटाया गया ✓`
            : `Removed Street Food vendor "${vendorName}" ✓`,
      });
    } catch (err) {
      const msg = formatVendorActionError(err, 'Failed to delete vendor.');
      setVendorFormError(msg);
      setFeedback({ type: 'err', text: msg });
    } finally {
      setVendorBusyId(null);
    }
  };

  const handleMenuFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportParseError(null);
    setImportSummary(null);
    try {
      const table = await parseMenuFileToTable(file);
      const result = validateStreetFoodMenuTable(
        table,
        file.name,
        targetImportVendorItems,
        targetImportVendorId
      );
      setImportValidation(result);
    } catch (err) {
      setImportValidation(null);
      setImportParseError(
        err instanceof Error ? err.message : 'Could not read the uploaded Excel/CSV file.'
      );
    }
  };

  const handleLoadPizzaCornerSample = async () => {
    setImportParseError(null);
    setImportSummary(null);
    setImportVendorMode('existing');
    setImportExistingVendorId('pizza_corner');
    try {
      const res = await fetch(PIZZA_CORNER_CSV_ASSET_PATH);
      if (!res.ok) throw new Error('Could not load Pizza Corner CSV file.');
      const csvText = await res.text();
      const { parseDelimitedText } = await import('../../utils/streetFoodMenuImport');
      const table = parseDelimitedText(csvText);
      const pizzaItems = vendorStreetFoodItems.filter((x) => x.vendorId === 'pizza_corner');
      const result = validateStreetFoodMenuTable(
        table,
        'pizza_corner_menu.csv',
        pizzaItems,
        'pizza_corner'
      );
      setImportValidation(result);
    } catch (err) {
      setImportParseError(
        err instanceof Error ? err.message : 'Could not load Pizza Corner CSV.'
      );
    }
  };

  const handleDownloadSampleCsv = () => {
    const sampleCsv = [
      'category,item_name,price_inr',
      'Momos,Veg Steam Momos,50',
      'Momos,Paneer Fried Momos,80',
      'Rolls,Veg Spring Roll,60',
    ].join('\n');
    const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'street_food_menu_template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUpdatePreviewRow = (
    rowNumber: number,
    patch: Partial<Pick<ValidatedMenuRow, 'category' | 'name' | 'priceRaw' | 'price'>>
  ) => {
    setImportValidation((prev) => {
      if (!prev) return prev;
      const updatedInputs = prev.rows.map((row) => {
        if (row.rowNumber !== rowNumber) return row;
        const nextPriceRaw = patch.priceRaw !== undefined ? patch.priceRaw : row.priceRaw;
        let nextPrice = row.price;
        if (patch.priceRaw !== undefined) {
          const cleaned = nextPriceRaw.trim().replace(/₹|rs\.?|inr|,/gi, '').trim();
          const num = cleaned && /^-?\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : null;
          nextPrice = num !== null && Number.isFinite(num) ? Math.round(num * 100) / 100 : null;
        }
        return {
          ...row,
          category: patch.category !== undefined ? patch.category : row.category,
          name: patch.name !== undefined ? patch.name : row.name,
          priceRaw: nextPriceRaw,
          price: nextPrice,
        };
      });
      const revalidated = revalidateMenuRows(
        updatedInputs,
        targetImportVendorItems,
        targetImportVendorId
      );
      return {
        ...prev,
        ...revalidated,
      };
    });
  };

  const handleConfirmBatchImport = async () => {
    if (!isSuperAdmin || !importValidation || importValidation.missingColumnsError) return;
    const vendorName =
      importVendorMode === 'existing'
        ? targetImportVendorObj?.name || ''
        : importNewVendorName.trim();
    if (!vendorName) {
      setImportParseError(
        lang === 'hi'
          ? 'कृपया पहले स्ट्रीट फूड विक्रेता चुनें या नाम दर्ज करें।'
          : 'Please select an existing vendor or enter a new vendor name.'
      );
      return;
    }
    if (importValidation.validRows.length === 0) {
      setImportParseError(
        lang === 'hi'
          ? 'इम्पोर्ट करने के लिए कोई नया मान्य आइटम नहीं है।'
          : 'There are no new valid items to import.'
      );
      return;
    }

    setImportingMenu(true);
    setImportParseError(null);
    setFeedback(null);
    try {
      const result = await importStreetFoodMenuBatch({
        vendorId: importVendorMode === 'existing' ? targetImportVendorObj?.vendorId : undefined,
        vendorName,
        vendorNameHi:
          importVendorMode === 'existing'
            ? targetImportVendorObj?.nameHi
            : importNewVendorNameHi.trim() || undefined,
        vendorDescription:
          importVendorMode === 'existing'
            ? targetImportVendorObj?.description
            : importNewVendorDesc.trim() || undefined,
        items: importValidation.validRows.map((row) => ({
          name: row.name,
          nameHi: row.nameHi || undefined,
          description: row.description || undefined,
          category: row.category,
          unit: row.unit || undefined,
          price: row.price ?? 0,
          discountPrice: row.discountPrice ?? undefined,
          stockQty: row.stockQty,
          imageUrl: row.imageUrl || undefined,
          available: row.available,
        })),
      });

      const fileDuplicateCount = importValidation.duplicateRows.filter(
        (r) => r.status === 'duplicate_file'
      ).length;
      const existingDuplicateCount = importValidation.duplicateRows.filter(
        (r) => r.status === 'duplicate_existing'
      ).length;

      setImportSummary({
        ...result,
        skippedDuplicateCount:
          result.skippedDuplicateCount + fileDuplicateCount + existingDuplicateCount,
        invalidSkippedCount: importValidation.invalidRows.length,
        fileDuplicateSkippedCount: fileDuplicateCount,
        totalRowsInFile: importValidation.totalRows,
      });
      setVendorFilter(result.vendorId);
      setImportExistingVendorId(result.vendorId);
      setImportVendorMode('existing');
      setImportNewVendorName('');
      setImportNewVendorNameHi('');
      setImportNewVendorDesc('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${result.vendorName} में ${result.importedCount} आइटम सफलतापूर्वक इम्पोर्ट हुए ✓`
            : `Imported ${result.importedCount} items into "${result.vendorName}" ✓`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to import menu items.';
      setImportParseError(msg);
      setFeedback({ type: 'err', text: msg });
    } finally {
      setImportingMenu(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-Navigation Strip: Vendors & Menus | Master Catalogue | Categories | Timings */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-2.5">
        <button
          type="button"
          onClick={() => setSubTab('vendors')}
          className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'vendors'
              ? 'bg-[#EC4899] text-white shadow-sm'
              : 'bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-slate-200 hover:border-[#EC4899] border border-[#EAE4D8] dark:border-[#22304A]'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>
            {lang === 'hi' ? 'विक्रेता और मेन्यू' : 'Vendors & Menus'} ({allStreetFoodVendors.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('master')}
          className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'master'
              ? 'bg-[#EC4899] text-white shadow-sm'
              : 'bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-slate-200 hover:border-[#EC4899] border border-[#EAE4D8] dark:border-[#22304A]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>
            {lang === 'hi' ? 'मास्टर प्रोडक्ट कैटलॉग' : 'Master Catalogue'} (
            {allStreetFoodMasterProducts.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('categories')}
          className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'categories'
              ? 'bg-[#EC4899] text-white shadow-sm'
              : 'bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-slate-200 hover:border-[#EC4899] border border-[#EAE4D8] dark:border-[#22304A]'
          }`}
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>
            {lang === 'hi' ? 'कैटेगरी' : 'Categories'} ({streetFoodCategoryCount})
          </span>
        </button>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setSubTab('timings')}
            className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'timings'
                ? 'bg-[#EC4899] text-white shadow-sm'
                : 'bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-slate-200 hover:border-[#EC4899] border border-[#EAE4D8] dark:border-[#22304A]'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'विक्रेता समय (Timings)' : 'Vendor Timings'}</span>
          </button>
        )}
      </div>

      {subTab === 'master' ? (
        <StreetFoodMasterCataloguePanel lang={lang} isSuperAdmin={isSuperAdmin} />
      ) : subTab === 'categories' ? (
        <StreetFoodCategoriesAdminPanel lang={lang} isSuperAdmin={isSuperAdmin} />
      ) : subTab === 'timings' ? (
        <StreetFoodTimingsPanel
          lang={lang}
          isSuperAdmin={isSuperAdmin}
          focusVendorId={focusTimingVendorId}
        />
      ) : (
        <>
          <StreetFoodAssignMasterModal
            isOpen={showAssignModal}
            lang={lang}
            initialVendorId={
              vendorFilter !== 'ALL' && vendorFilter !== 'UNASSIGNED'
                ? vendorFilter
                : allStreetFoodVendors[0]?.vendorId || ''
            }
            vendors={allStreetFoodVendors}
            masterProducts={allStreetFoodMasterProducts}
            allStreetFoodItems={vendorStreetFoodItems}
            onClose={() => setShowAssignModal(false)}
            onAssignSuccess={(assignedVendorId, count) => {
              const vObj = allStreetFoodVendors.find((x) => x.vendorId === assignedVendorId);
              setVendorFilter(assignedVendorId);
              setCategoryFilter('ALL');
              setFeedback({
                type: 'ok',
                text:
                  lang === 'hi'
                    ? `${vObj?.name || assignedVendorId} को ${count} मास्टर प्रोडक्ट सफलतापूर्वक जोड़े गए ✓`
                    : `Assigned ${count} master product${count === 1 ? '' : 's'} to ${
                        vObj?.name || assignedVendorId
                      } ✓`,
              });
            }}
          />

          {/* Stats + Add / Assign / Import Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
              <div className="bg-white dark:bg-[#131C2E] border border-[#F472B6]/60 dark:border-[#DB2777]/50 rounded-[20px] p-3.5">
                <div className="text-[11px] font-semibold text-[#DB2777] dark:text-[#F472B6]">
                  {lang === 'hi' ? 'कुल स्ट्रीट फूड' : 'Vendor Menu Items'}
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
                  {stats.available}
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
              <div className="bg-white dark:bg-[#131C2E] border border-amber-200 dark:border-amber-700/50 rounded-[20px] p-3.5">
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {lang === 'hi' ? 'निष्क्रिय' : 'Disabled'}
                </div>
                <div className="font-display font-extrabold text-xl text-amber-700 dark:text-amber-300 tabular-nums">
                  {stats.disabled}
                </div>
              </div>
            </div>

            {isSuperAdmin && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(true)}
                  className="px-4 py-3 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                >
                  <PackageCheck className="w-4 h-4 text-[#F472B6]" />
                  <span>
                    {lang === 'hi'
                      ? 'मास्टर कैटलॉग से जोड़ें'
                      : 'Add from Master Catalogue'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowImporter((v) => !v);
                    setImportParseError(null);
                  }}
                  className={`px-4 py-3 rounded-full font-display font-bold text-sm inline-flex items-center justify-center gap-2 border cursor-pointer transition-colors ${
                    showImporter
                      ? 'bg-[#092558] text-white border-[#092558] dark:bg-[#1B3261] dark:border-[#D4A44A]'
                      : 'bg-white dark:bg-[#131C2E] text-[#092558] dark:text-white border-[#F472B6] dark:border-[#DB2777]/60 hover:bg-[#FDF2F8] dark:hover:bg-[#2A1527]'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#EC4899]" />
                  <span>{lang === 'hi' ? 'Excel / CSV इम्पोर्ट' : 'Import Excel / CSV'}</span>
                </button>
                <button
                  type="button"
                  onClick={openAddForm}
                  className="px-5 py-3 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'नया स्ट्रीट फूड जोड़ें' : 'Add Custom Item'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Vendors Strip */}
          <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#EC4899]" />
                <span className="font-display font-bold text-sm text-[#092558] dark:text-white">
                  {lang === 'hi' ? 'स्ट्रीट फूड विक्रेता (स्टॉल)' : 'Street Food Vendors & Shops'}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#FDF2F8] dark:bg-[#2A1527] text-[#DB2777] dark:text-[#F472B6]">
                  {allStreetFoodVendors.length}
                </span>
              </div>
              {isSuperAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSubTab('timings')}
                    className="px-3 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:border-[#EC4899]"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-[#EC4899]" />
                    <span>{lang === 'hi' ? 'समय सेटिंग्स' : 'Manage Timings'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVendorForm({
                        name: '',
                        nameHi: '',
                        description: '',
                        address: '',
                        available: true,
                        enabled: true,
                      })
                    }
                    className="px-3.5 py-1.5 rounded-full bg-[#FDF2F8] dark:bg-[#2A1527] border border-[#F9A8D4] dark:border-[#9D174D] text-[#DB2777] dark:text-[#F472B6] text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#FCE7F3]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'नया स्टॉल जोड़ें' : 'Add Vendor'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setVendorFilter('ALL');
                  setCategoryFilter('ALL');
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  vendorFilter === 'ALL'
                    ? 'bg-[#EC4899] border-[#EC4899] text-white'
                    : 'bg-[#FAF6EF] dark:bg-[#0C1322] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:border-[#EC4899]'
                }`}
              >
                {lang === 'hi' ? 'सभी विक्रेता' : 'All Vendors'} ({vendorStreetFoodItems.length})
              </button>

              {allStreetFoodVendors.map((v) => {
                const selected = vendorFilter === v.vendorId;
                const isOpenNow = v.scheduleStatus.isOpen;
                return (
                  <div
                    key={v.vendorId}
                    title={lang === 'hi' ? v.scheduleStatus.scheduleLabelHi : v.scheduleStatus.scheduleLabelEn}
                    className={`inline-flex items-center gap-1 rounded-full border pl-3 pr-1.5 py-1 transition-colors ${
                      selected
                        ? 'bg-[#FDF2F8] dark:bg-[#2A1527] border-[#EC4899] text-[#BE185D] dark:text-[#F9A8D4]'
                        : 'bg-[#FAF6EF] dark:bg-[#0C1322] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setVendorFilter(v.vendorId);
                        setCategoryFilter('ALL');
                      }}
                      className="text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{lang === 'hi' && v.nameHi ? v.nameHi : v.name}</span>
                      <span className="text-[11px] opacity-75 tabular-nums">({v.itemCount})</span>
                    </button>
                    {isSuperAdmin && (
                      <>
                        <button
                          type="button"
                          disabled={vendorBusyId === v.vendorId}
                          onClick={() => handleToggleVendorOpen(v)}
                          title={
                            isOpenNow
                              ? `Open (${v.scheduleStatus.scheduleLabelEn}) — Click to Force Close`
                              : `Closed (${v.scheduleStatus.scheduleLabelEn}) — Click to Force Open`
                          }
                          className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                            isOpenNow
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                          }`}
                        >
                          {isOpenNow ? 'Open' : 'Closed'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFocusTimingVendorId(v.vendorId);
                            setSubTab('timings');
                          }}
                          title="Configure operating hours"
                          className="p-1 rounded-full hover:bg-white dark:hover:bg-[#182235] text-slate-500 dark:text-slate-300 cursor-pointer"
                        >
                          <CalendarClock className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVendorForm({
                              vendorId: v.vendorId,
                              name: v.name,
                              nameHi: v.nameHi || '',
                              description: v.description || '',
                              address: v.address || '',
                              available: v.available,
                              enabled: v.enabled,
                            })
                          }
                          title="Edit vendor details"
                          className="p-1 rounded-full hover:bg-white dark:hover:bg-[#182235] text-slate-500 dark:text-slate-300 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

        {/* Inline Add / Edit Vendor Panel */}
        {isSuperAdmin && vendorForm && (
          <form
            onSubmit={handleSaveVendorForm}
            className="mt-2 p-3.5 rounded-2xl border border-[#F472B6] dark:border-[#DB2777]/60 bg-[#FDF2F8]/50 dark:bg-[#0C1322] space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="font-display font-bold text-xs text-[#092558] dark:text-white">
                {vendorForm.vendorId
                  ? lang === 'hi'
                    ? `स्टॉल संपादित करें: ${vendorForm.name}`
                    : `Edit Vendor: ${vendorForm.name}`
                  : lang === 'hi'
                    ? 'नया स्ट्रीट फूड विक्रेता बनाएँ'
                    : 'Create New Street Food Vendor'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setVendorForm(null);
                  setVendorFormError(null);
                  setConfirmDeleteVendorId(null);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 cursor-pointer"
              >
                {lang === 'hi' ? 'बंद करें' : 'Close'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                maxLength={100}
                value={vendorForm.name}
                onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                placeholder="Vendor Name (e.g., Momos Corner) *"
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
              />
              <input
                type="text"
                maxLength={100}
                value={vendorForm.nameHi}
                onChange={(e) => setVendorForm({ ...vendorForm, nameHi: e.target.value })}
                placeholder="Hindi Name (Optional)"
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
              />
              <input
                type="text"
                maxLength={200}
                value={vendorForm.address}
                onChange={(e) => setVendorForm({ ...vendorForm, address: e.target.value })}
                placeholder="Address / Area (Optional)"
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
              />
              <input
                type="text"
                maxLength={300}
                value={vendorForm.description}
                onChange={(e) => setVendorForm({ ...vendorForm, description: e.target.value })}
                placeholder="Short description (Optional)"
                className="px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
              />
            </div>
            {vendorFormError && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3 py-2 text-xs font-semibold text-red-800 dark:text-red-300">
                {vendorFormError}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vendorForm.available}
                    onChange={(e) => setVendorForm({ ...vendorForm, available: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#EC4899]"
                  />
                  <span>Open for Orders</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vendorForm.enabled}
                    onChange={(e) => setVendorForm({ ...vendorForm, enabled: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#EC4899]"
                  />
                  <span>Visible in Street Food</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {vendorForm.vendorId &&
                  (confirmDeleteVendorId === vendorForm.vendorId ? (
                    <>
                      <button
                        type="button"
                        disabled={vendorBusyId === vendorForm.vendorId}
                        onClick={() => void handleDeleteVendor(vendorForm.vendorId!, vendorForm.name)}
                        className="px-3.5 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {vendorBusyId === vendorForm.vendorId
                          ? lang === 'hi'
                            ? 'हटाया जा रहा है...'
                            : 'Removing...'
                          : lang === 'hi'
                            ? 'हटाना पक्का करें'
                            : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteVendorId(null)}
                        className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                      >
                        {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={savingVendor || vendorBusyId === vendorForm.vendorId}
                      onClick={() => setConfirmDeleteVendorId(vendorForm.vendorId!)}
                      className="px-3.5 py-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#131C2E] text-red-700 dark:text-red-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'हटाएँ' : 'Delete Vendor'}</span>
                    </button>
                  ))}
                <button
                  type="submit"
                  disabled={savingVendor}
                  className="px-4 py-1.5 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingVendor ? 'Saving...' : 'Save Vendor'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Excel / CSV Menu Importer Drawer */}
      {isSuperAdmin && showImporter && (
        <div className="bg-white dark:bg-[#131C2E] border-2 border-[#F472B6] dark:border-[#DB2777]/70 rounded-[24px] p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-[#092558] dark:text-white flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#EC4899]" />
                <span>
                  {lang === 'hi'
                    ? 'Excel / CSV मेन्यू इम्पोर्टर (मल्टी-विक्रेता)'
                    : 'Street Food Excel / CSV Menu Importer'}
                </span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                Upload a <strong>.csv</strong> or <strong>.xlsx</strong> menu (columns:{' '}
                <code>category</code>, <code>item_name</code>, <code>price_inr</code>) for Pizza
                Corner or any new Street Food vendor. Duplicates are skipped and existing product
                images are preserved.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-[#EC4899]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Sample CSV</span>
              </button>
              <button
                type="button"
                onClick={handleLoadPizzaCornerSample}
                className="px-3 py-1.5 rounded-full border border-[#F472B6] dark:border-[#9D174D] bg-[#FDF2F8] dark:bg-[#2A1527] text-xs font-bold text-[#BE185D] dark:text-[#F9A8D4] cursor-pointer hover:bg-[#FCE7F3]"
              >
                Load Pizza Corner CSV
              </button>
            </div>
          </div>

          {/* Step 1: Select or Create Vendor */}
          <div className="rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF]/70 dark:bg-[#0C1322]/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#092558] dark:text-white mr-1">
                1. Target Street Food Vendor:
              </span>
              <button
                type="button"
                onClick={() => setImportVendorMode('existing')}
                className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer border ${
                  importVendorMode === 'existing'
                    ? 'bg-[#EC4899] border-[#EC4899] text-white'
                    : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                }`}
              >
                Existing Vendor
              </button>
              <button
                type="button"
                onClick={() => setImportVendorMode('new')}
                className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer border ${
                  importVendorMode === 'new'
                    ? 'bg-[#EC4899] border-[#EC4899] text-white'
                    : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                }`}
              >
                + Create New Vendor
              </button>
            </div>

            {importVendorMode === 'existing' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={importExistingVendorId}
                  onChange={(e) => setImportExistingVendorId(e.target.value)}
                  className="px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-sm font-semibold text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                >
                  {allStreetFoodVendors.map((v) => (
                    <option key={v.vendorId} value={v.vendorId}>
                      {v.name} ({v.itemCount} items)
                    </option>
                  ))}
                </select>
                <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex items-center">
                  Existing items in this vendor will be checked for duplicate prevention.
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  maxLength={100}
                  value={importNewVendorName}
                  onChange={(e) => setImportNewVendorName(e.target.value)}
                  placeholder="New Vendor Name (e.g., Momos Corner) *"
                  className="px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
                <input
                  type="text"
                  maxLength={100}
                  value={importNewVendorNameHi}
                  onChange={(e) => setImportNewVendorNameHi(e.target.value)}
                  placeholder="Hindi Name (Optional)"
                  className="px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
                <input
                  type="text"
                  maxLength={300}
                  value={importNewVendorDesc}
                  onChange={(e) => setImportNewVendorDesc(e.target.value)}
                  placeholder="Short description (Optional)"
                  className="px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
              </div>
            )}
          </div>

          {/* Step 2: File Picker */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[#F472B6] dark:border-[#DB2777]/60 bg-[#FDF2F8]/40 dark:bg-[#0C1322]/50 p-3.5">
            <div className="text-xs text-[#092558] dark:text-slate-200">
              <strong>2. Upload Excel / CSV File:</strong> Supports <code>.csv</code>,{' '}
              <code>.xlsx</code>, and <code>.tsv</code>.
            </div>
            <label className="px-4 py-2 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose Menu File</span>
              <input
                type="file"
                accept=".csv,.xlsx,.tsv,.txt"
                onChange={handleMenuFileSelected}
                className="sr-only"
              />
            </label>
          </div>

          {importParseError && (
            <div className="p-3 rounded-2xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/30 text-xs font-semibold text-red-800 dark:text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{importParseError}</span>
            </div>
          )}

          {/* Step 3: Validation Preview Table */}
          {importValidation && (
            <div className="space-y-3">
              {importValidation.missingColumnsError ? (
                <div className="p-3 rounded-2xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/30 text-xs font-semibold text-red-800 dark:text-red-200">
                  {importValidation.missingColumnsError}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-[#182235] text-[#092558] dark:text-slate-200">
                        File: {importValidation.fileName} ({importValidation.totalRows} rows)
                      </span>
                      <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300">
                        Ready to Import: {importValidation.validRows.length}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
                        Duplicates Skipped: {importValidation.duplicateRows.length}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full ${
                          importValidation.invalidRows.length > 0
                            ? 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300'
                            : 'bg-slate-100 dark:bg-[#182235] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Needs Review / Invalid: {importValidation.invalidRows.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={importingMenu || importValidation.validRows.length === 0}
                      onClick={handleConfirmBatchImport}
                      className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {importingMenu
                        ? 'Importing...'
                        : `Import ${importValidation.validRows.length} Valid Items`}
                    </button>
                  </div>

                  {importValidation.invalidRows.length > 0 && (
                    <div className="p-2.5 rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 text-xs text-amber-900 dark:text-amber-200">
                      Some rows have missing or invalid information. Review and fill missing fields
                      directly below, or import only the valid rows (invalid rows will be skipped).
                    </div>
                  )}

                  <div className="max-h-72 overflow-auto rounded-2xl border border-[#EAE4D8] dark:border-[#22304A]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF6EF] dark:bg-[#0C1322] text-[#092558] dark:text-slate-200 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 font-bold">Row</th>
                          <th className="px-3 py-2 font-bold">Category</th>
                          <th className="px-3 py-2 font-bold">Item Name</th>
                          <th className="px-3 py-2 font-bold">Price (₹)</th>
                          <th className="px-3 py-2 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE4D8] dark:divide-[#22304A]">
                        {importValidation.rows.map((row) => {
                          const isInvalid = row.status === 'invalid';
                          const isDup =
                            row.status === 'duplicate_file' || row.status === 'duplicate_existing';
                          return (
                            <tr
                              key={row.rowNumber}
                              className={
                                isInvalid
                                  ? 'bg-red-50/60 dark:bg-red-950/20'
                                  : isDup
                                    ? 'bg-amber-50/50 dark:bg-amber-950/10'
                                    : ''
                              }
                            >
                              <td className="px-3 py-2 font-semibold tabular-nums text-slate-500">
                                #{row.rowNumber}
                              </td>
                              <td className="px-3 py-2">
                                {isInvalid ? (
                                  <input
                                    type="text"
                                    value={row.category}
                                    onChange={(e) =>
                                      handleUpdatePreviewRow(row.rowNumber, {
                                        category: e.target.value,
                                      })
                                    }
                                    placeholder="Required category"
                                    className="w-28 px-2 py-1 rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-[#131C2E] text-xs"
                                  />
                                ) : (
                                  <span className="font-medium text-[#092558] dark:text-slate-200">
                                    {row.category}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                {isInvalid ? (
                                  <input
                                    type="text"
                                    value={row.name}
                                    onChange={(e) =>
                                      handleUpdatePreviewRow(row.rowNumber, {
                                        name: e.target.value,
                                      })
                                    }
                                    placeholder="Required item name"
                                    className="w-40 px-2 py-1 rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-[#131C2E] text-xs"
                                  />
                                ) : (
                                  <span className="font-semibold text-[#092558] dark:text-white">
                                    {row.name}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 tabular-nums">
                                {isInvalid ? (
                                  <input
                                    type="text"
                                    value={row.priceRaw}
                                    onChange={(e) =>
                                      handleUpdatePreviewRow(row.rowNumber, {
                                        priceRaw: e.target.value,
                                      })
                                    }
                                    placeholder="Price"
                                    className="w-20 px-2 py-1 rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-[#131C2E] text-xs"
                                  />
                                ) : (
                                  <span className="font-bold text-[#092558] dark:text-white">
                                    ₹{row.price}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                {row.status === 'valid' ? (
                                  <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                                    Valid
                                  </span>
                                ) : (
                                  <span
                                    className={`font-semibold ${
                                      isInvalid
                                        ? 'text-red-700 dark:text-red-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    {row.errors.join(', ')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Step 4: Import Summary */}
          {importSummary && (
            <div className="p-3.5 rounded-2xl border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-900/25 space-y-1 text-xs text-emerald-900 dark:text-emerald-200">
              <div className="font-display font-bold text-sm">
                Import Summary — {importSummary.vendorName}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Imported: <strong>{importSummary.importedCount}</strong>
                </span>
                <span>
                  Reused restaurant images: <strong>{importSummary.matchedExistingImageCount}</strong>
                </span>
                <span>
                  Duplicates skipped: <strong>{importSummary.skippedDuplicateCount}</strong>
                </span>
                <span>
                  Invalid rows skipped: <strong>{importSummary.invalidSkippedCount}</strong>
                </span>
                <span>
                  Total file rows: <strong>{importSummary.totalRowsInFile}</strong>
                </span>
              </div>
              {importSummary.skippedDuplicateNames.length > 0 && (
                <div className="text-[11px] opacity-85">
                  Skipped duplicate items: {importSummary.skippedDuplicateNames.slice(0, 8).join(', ')}
                  {importSummary.skippedDuplicateNames.length > 8
                    ? ` +${importSummary.skippedDuplicateNames.length - 8} more`
                    : ''}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Contextual Add / Edit Street Food Popover */}
      <ContextualEditPopover
        isOpen={Boolean(formState && isSuperAdmin)}
        anchorEl={formAnchorEl}
        onClose={closeForm}
        icon={<Flame className="w-4 h-4 text-[#EC4899] shrink-0" />}
        title={
          formState?.productId
            ? lang === 'hi'
              ? `संपादित करें: ${formState.name}`
              : `Edit: ${formState.name}`
            : lang === 'hi'
            ? 'नया स्ट्रीट फूड आइटम जोड़ें'
            : 'Add New Street Food Item'
        }
      >
        {formState && (
          <form onSubmit={handleSaveForm} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'आइटम का नाम (English) *' : 'Item Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g., Veg Steam Momos (8 pcs)"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#EC4899]"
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
                  placeholder="वेज स्टीम मोमोज"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#EC4899]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'कैटेगरी *' : 'Category *'}
                </label>
                <input
                  type="text"
                  list="nm-street-food-cats"
                  required
                  maxLength={80}
                  value={formState.category}
                  onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                />
                <datalist id="nm-street-food-cats">
                  {categoryOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {DEFAULT_STREET_FOOD_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFormState({ ...formState, category: cat })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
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
                  {lang === 'hi' ? 'पैक / प्लेट साइज (वैकल्पिक)' : 'Serving / Plate Size (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={formState.unit}
                  onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                  placeholder="e.g., 1 Plate, 6 Pcs, 2 Pcs"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#EC4899]"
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
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#EC4899]"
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
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums outline-none focus:border-[#EC4899]"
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
                  placeholder="e.g., 30"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums outline-none focus:border-[#EC4899]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'स्टॉक नोट' : 'Short Stock Note (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formState.stockNote}
                  onChange={(e) => setFormState({ ...formState, stockNote: e.target.value })}
                  placeholder="e.g., Evening fresh batch (4 PM - 9 PM)"
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#EC4899]"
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
                placeholder={lang === 'hi' ? 'स्नैक के बारे में संक्षिप्त जानकारी...' : 'Short description of ingredients or chutney...'}
                className="w-full px-3.5 py-2 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#EC4899]"
              />
            </div>

            <ImageUploadField
              lang={lang}
              label={lang === 'hi' ? 'डिश इमेज' : 'Snack Photo'}
              folder="street_food"
              entityKey={formState.productId || formState.name || 'street_food'}
              value={formState.imageUrl}
              onChange={(url) =>
                setFormState({ ...formState, imageUrl: url, imageChanged: true })
              }
            />

            {/* Optional Vendor / Stall Attribution (Multi-Vendor Ready) */}
            <div className="rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF]/70 dark:bg-[#0C1322]/70 p-3">
              <button
                type="button"
                onClick={() => setShowVendorSection((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-[#EC4899]" />
                  <span>
                    {lang === 'hi'
                      ? 'स्टॉल / विक्रेता जानकारी (वैकल्पिक)'
                      : 'Vendor / Stall Attribution (Optional)'}
                  </span>
                </span>
                {showVendorSection ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>

              {showVendorSection && (
                <div className="space-y-2.5 mt-3 pt-2.5 border-t border-[#EAE4D8] dark:border-[#22304A]">
                  {allStreetFoodVendors.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                        {lang === 'hi' ? 'मौजूदा विक्रेता चुनें' : 'Select Existing Vendor'}
                      </label>
                      <select
                        value={formState.vendorId}
                        onChange={(e) => {
                          const picked = allStreetFoodVendors.find(
                            (v) => v.vendorId === e.target.value
                          );
                          if (picked) {
                            setFormState({
                              ...formState,
                              vendorId: picked.vendorId,
                              vendorName: picked.name,
                              vendorNameHi: picked.nameHi || '',
                            });
                          } else {
                            setFormState({
                              ...formState,
                              vendorId: '',
                              vendorName: '',
                              vendorNameHi: '',
                            });
                          }
                        }}
                        className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                      >
                        <option value="">
                          {lang === 'hi' ? 'कोई नहीं / नया लिखें' : 'None / Enter Custom'}
                        </option>
                        {allStreetFoodVendors.map((v) => (
                          <option key={v.vendorId} value={v.vendorId}>
                            {v.name} ({v.vendorId})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                        {lang === 'hi' ? 'स्टॉल का नाम' : 'Stall / Vendor Name'}
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={formState.vendorName}
                        onChange={(e) => setFormState({ ...formState, vendorName: e.target.value })}
                        placeholder="e.g., Pizza Corner"
                        className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                        {lang === 'hi' ? 'स्टॉल हिन्दी नाम' : 'Vendor Name (Hindi)'}
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={formState.vendorNameHi}
                        onChange={(e) => setFormState({ ...formState, vendorNameHi: e.target.value })}
                        placeholder="पिज़्ज़ा कॉर्नर"
                        className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#092558] dark:text-slate-200 mb-1">
                        {lang === 'hi' ? 'विक्रेता ID (भविष्य के लिए)' : 'Vendor ID'}
                      </label>
                      <input
                        type="text"
                        maxLength={64}
                        value={formState.vendorId}
                        onChange={(e) => setFormState({ ...formState, vendorId: e.target.value })}
                        placeholder="e.g., pizza_corner"
                        className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.available}
                  onChange={(e) => setFormState({ ...formState, available: e.target.checked })}
                  className="w-4 h-4 accent-[#EC4899]"
                />
                <span>{lang === 'hi' ? 'स्टॉक में उपलब्ध (Available)' : 'Available in Stock'}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.enabled}
                  onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                  className="w-4 h-4 accent-[#EC4899]"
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
                className="px-5 py-2 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingForm
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'सेव करें'
                  : 'Save Item'}
              </button>
            </div>
          </form>
        )}
      </ContextualEditPopover>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-4">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'स्ट्रीट फूड आइटम खोजें...' : 'Search street food items...'}
              className="w-full pl-10 pr-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#EC4899]"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={vendorFilter}
              onChange={(e) => {
                setVendorFilter(e.target.value);
                setCategoryFilter('ALL');
              }}
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी विक्रेता' : 'All Vendors'}</option>
              {allStreetFoodVendors.map((v) => (
                <option key={v.vendorId} value={v.vendorId}>
                  {lang === 'hi' && v.nameHi ? v.nameHi : v.name}
                </option>
              ))}
              <option value="UNASSIGNED">
                {lang === 'hi' ? 'सामान्य / बिना स्टॉल' : 'General / Unassigned'}
              </option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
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
          <div className="sm:col-span-2">
            <select
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(e.target.value as 'all' | 'in' | 'out' | 'disabled')
              }
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#EC4899]"
            >
              <option value="all">{lang === 'hi' ? 'सभी' : 'All Statuses'}</option>
              <option value="in">{lang === 'hi' ? 'उपलब्ध' : 'Available Only'}</option>
              <option value="out">{lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}</option>
              <option value="disabled">{lang === 'hi' ? 'निष्क्रिय' : 'Disabled'}</option>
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
          <div className="lg:col-span-2 2xl:col-span-3 bg-white dark:bg-[#131C2E] border border-dashed border-[#F472B6] dark:border-[#DB2777]/60 rounded-[20px] p-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF2F8] dark:bg-[#2A1527] text-[#EC4899] flex items-center justify-center mx-auto">
              <Flame className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-[#092558] dark:text-white">
              {vendorStreetFoodItems.length === 0
                ? lang === 'hi'
                  ? 'अभी कोई विक्रेता स्ट्रीट फूड आइटम नहीं जोड़ा गया है।'
                  : 'No vendor street food items assigned yet.'
                : lang === 'hi'
                ? 'कोई स्ट्रीट फूड आइटम नहीं मिला।'
                : 'No street food items match your filter.'}
            </p>
            {isSuperAdmin && (
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {lang === 'hi'
                  ? 'नए आइटम जोड़ने के लिए "मास्टर कैटलॉग से जोड़ें" या "नया स्ट्रीट फूड जोड़ें" पर क्लिक करें।'
                  : 'Click "Add from Master Catalogue" or "Add Custom Item" above to assign products to this vendor.'}
              </p>
            )}
          </div>
        ) : (
          paginatedProducts.map((item) => {
            const idKey = String(item.id);
            return (
              <StreetFoodProductCard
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
                onRequestDelete={setConfirmDeleteId}
                onConfirmDelete={handleConfirmDelete}
                onUnassignMaster={handleUnassignMaster}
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
        </>
      )}
    </div>
  );
}
