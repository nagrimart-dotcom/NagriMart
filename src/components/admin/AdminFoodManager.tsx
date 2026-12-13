import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  LiveRestaurantFood,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { CAT_HI } from '../../data/nagriData';
import type { FoodDietaryClassification } from '../../services/foodClassifier';
import { formatRupeeAmount, getDisplayPriceMetrics } from '../../utils/displayPrice';
import {
  FoodDietBadgeOverlay,
  NON_VEG_BADGE_PNG_SRC,
  VEG_BADGE_PNG_SRC,
} from '../FoodDietBadgeOverlay';
import { AdminPagination } from './AdminPagination';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';

interface AdminFoodManagerProps {
  lang: LangCode;
  isSuperAdmin: boolean;
  initialRestaurantId?: string;
  lockedRestaurantId?: string;
  canManageFoods?: boolean;
}

interface FoodFormState {
  foodDocId?: string;
  itemId?: string;
  isCustom: boolean;
  restaurantId: string;
  name: string;
  nameHi: string;
  description: string;
  category: string;
  price: string;
  halfPrice: string;
  discountPrice: string;
  displayPrice: string;
  unit: string;
  stockQty: string;
  imageUrl: string;
  imageChanged: boolean;
  available: boolean;
  enabled: boolean;
  needsPriceReview: boolean;
  priceNote: string;
  vegChoice: 'auto_ai' | FoodDietaryClassification;
  vegSource?: 'ai' | 'super_admin';
  vegReason?: string;
}

type FoodListItem = LiveRestaurantFood & { restaurantName: string };

const PAGE_SIZE = 30;

interface FoodProductCardProps {
  item: FoodListItem;
  lang: LangCode;
  isSuperAdmin: boolean;
  canManage: boolean;
  isBusy: boolean;
  isEditing: boolean;
  isConfirmingDelete: boolean;
  onToggleStock: (item: LiveRestaurantFood) => void;
  onToggleEnabled: (item: LiveRestaurantFood) => void;
  onSetVegClassification: (
    item: LiveRestaurantFood,
    classification: FoodDietaryClassification
  ) => void;
  onEdit: (item: LiveRestaurantFood, anchorEl: HTMLElement | null) => void;
  onRequestDelete: (foodDocId: string | null) => void;
  onConfirmDelete: (item: LiveRestaurantFood) => void;
}

const FoodProductCard = React.memo(function FoodProductCard({
  item,
  lang,
  isSuperAdmin,
  canManage,
  isBusy,
  isEditing,
  isConfirmingDelete,
  onToggleStock,
  onToggleEnabled,
  onSetVegClassification,
  onEdit,
  onRequestDelete,
  onConfirmDelete,
}: FoodProductCardProps) {
  const displayMetrics = useMemo(
    () => (isSuperAdmin ? getDisplayPriceMetrics(item.displayPrice, item.f) : null),
    [isSuperAdmin, item.displayPrice, item.f]
  );

  return (
    <div
      data-admin-card
      className={`bg-white dark:bg-[#131C2E] border rounded-[20px] p-3.5 sm:p-4 space-y-2.5 transition-colors ${
        isEditing
          ? 'border-[#FF8500] ring-2 ring-[#FF8500]/40 shadow-md'
          : !item.enabled
          ? 'border-slate-300 dark:border-[#22304A] bg-slate-50/80 dark:bg-[#0C1322]/70 opacity-85'
          : item.available
          ? 'border-[#EAE4D8] dark:border-[#22304A]'
          : 'border-red-300 dark:border-red-700/60 bg-red-50/40 dark:bg-red-950/20'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-14 h-14 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] p-1 flex items-center justify-center shrink-0 overflow-hidden">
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
              <span className="text-xl">🍽️</span>
            )}
            <FoodDietBadgeOverlay
              classification={item.vegClassification}
              size="xs"
              className="absolute bottom-0.5 left-0.5"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-display font-bold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                {lang === 'hi' ? item.nh || item.n : item.n}
              </span>
              {item.vegClassification === 'veg' ? (
                <span
                  title={item.vegClassificationReason || 'Vegetarian'}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold"
                >
                  <img
                    src={VEG_BADGE_PNG_SRC}
                    alt="Veg"
                    className="w-3 h-3 object-contain shrink-0"
                  />
                  <span>Veg</span>
                  {item.vegClassificationSource === 'super_admin' && (
                    <Lock className="w-2.5 h-2.5 opacity-80" />
                  )}
                </span>
              ) : item.vegClassification === 'non_veg' ? (
                <span
                  title={item.vegClassificationReason || 'Non-Vegetarian'}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 text-[10px] font-bold"
                >
                  <img
                    src={NON_VEG_BADGE_PNG_SRC}
                    alt="Non-Veg"
                    className="w-3 h-3 object-contain shrink-0"
                  />
                  <span>Non-Veg</span>
                  {item.vegClassificationSource === 'super_admin' && (
                    <Lock className="w-2.5 h-2.5 opacity-80" />
                  )}
                </span>
              ) : (
                <span
                  title={item.vegClassificationReason || 'Pending Review'}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[10px] font-bold"
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>{lang === 'hi' ? 'समीक्षा बाकी' : 'Pending Review'}</span>
                </span>
              )}
              {item.needsPriceReview && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 text-[10px] font-bold">
                  <AlertTriangle className="w-3 h-3" /> Price Review
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[#FF8500]">{item.restaurantName}</span>
              <span>· {lang === 'hi' ? CAT_HI[item.c] || item.c : item.c}</span>
              {item.h ? (
                <span className="font-bold text-[#092558] dark:text-white tabular-nums">
                  · Half ₹{item.h} / Full ₹{item.f ?? item.regularPrice}
                </span>
              ) : item.discountPrice ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  · ₹{item.discountPrice}{' '}
                  <span className="line-through text-slate-400 dark:text-slate-500 font-normal">
                    ₹{item.regularPrice}
                  </span>
                </span>
              ) : (
                <span className="font-bold text-[#092558] dark:text-white tabular-nums">
                  · {item.f !== null && item.f !== undefined ? `₹${item.regularPrice}` : 'Price TBD'}
                </span>
              )}
              {displayMetrics && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold tabular-nums">
                  <span className="line-through text-slate-500 dark:text-slate-400">
                    ₹{formatRupeeAmount(displayMetrics.displayPrice)}
                  </span>
                  <span>· {displayMetrics.discountPercent}% OFF</span>
                </span>
              )}
              {item.stockQty !== undefined && (
                <span className="px-2 py-0.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-bold text-[#092558] dark:text-slate-200 tabular-nums">
                  {lang === 'hi' ? 'स्टॉक:' : 'Qty:'} {item.stockQty}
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
            className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors ${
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
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onToggleEnabled(item)}
              title={item.enabled ? 'Disable (hide)' : 'Enable (show)'}
              className={`p-2 rounded-full border text-xs cursor-pointer transition-colors ${
                item.enabled
                  ? 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#22304A]'
                  : 'border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300'
              }`}
            >
              {item.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          )}

          {canManage && (
            <button
              type="button"
              onClick={(e) => {
                const card = e.currentTarget.closest('[data-admin-card]') as HTMLElement | null;
                onEdit(item, card || e.currentTarget);
              }}
              title="Edit food item"
              className={`p-2 rounded-full border cursor-pointer transition-colors ${
                isEditing
                  ? 'border-[#FF8500] bg-[#FF8500] text-white'
                  : 'border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-[#092558] dark:text-slate-200'
              }`}
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => onRequestDelete(isConfirmingDelete ? null : item.foodDocId)}
              title="Delete food item"
              className="p-2 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-300 cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Super Admin Quick 3-State Veg / Non-Veg / Pending Review Controls */}
      {isSuperAdmin && (
        <div className="pt-2 border-t border-[#EAE4D8]/80 dark:border-[#22304A]/80 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate max-w-[240px]" title={item.vegClassificationReason || ''}>
            {item.vegClassificationSource === 'super_admin'
              ? lang === 'hi'
                ? 'सुपर एडमिन लॉक (AI नहीं बदलेगा)'
                : 'Super Admin Lock (Protected from AI)'
              : lang === 'hi'
              ? 'AI वर्गीकृत'
              : 'AI Classified'}
          </span>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSetVegClassification(item, 'veg')}
              className={`px-2 py-1 rounded-full border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors ${
                item.vegClassification === 'veg'
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white dark:bg-[#182235] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:border-emerald-500'
              }`}
            >
              <img src={VEG_BADGE_PNG_SRC} alt="" className="w-3 h-3 object-contain bg-white rounded-[2px]" />
              <span>Veg</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSetVegClassification(item, 'non_veg')}
              className={`px-2 py-1 rounded-full border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors ${
                item.vegClassification === 'non_veg'
                  ? 'bg-red-600 border-red-600 text-white'
                  : 'bg-white dark:bg-[#182235] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:border-red-500'
              }`}
            >
              <img src={NON_VEG_BADGE_PNG_SRC} alt="" className="w-3 h-3 object-contain bg-white rounded-[2px]" />
              <span>Non-Veg</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSetVegClassification(item, 'pending_review')}
              className={`px-2 py-1 rounded-full border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors ${
                item.vegClassification === 'pending_review'
                  ? 'bg-amber-500 border-amber-500 text-white'
                  : 'bg-white dark:bg-[#182235] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:border-amber-500'
              }`}
            >
              <Clock className="w-2.5 h-2.5" />
              <span>Pending</span>
            </button>
          </div>
        </div>
      )}

      {/* Inline Contextual Delete Confirmation */}
      {isSuperAdmin && isConfirmingDelete && (
        <div className="p-2.5 rounded-2xl bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-700/60 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-red-900 dark:text-red-200 truncate">
            {lang === 'hi' ? `डिश हटाएँ "${item.n}"?` : `Delete "${item.n}"?`}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onRequestDelete(null)}
              className="px-3 py-1 rounded-full bg-white dark:bg-[#131C2E] border border-red-200 dark:border-red-800/60 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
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
    </div>
  );
});

export function AdminFoodManager({
  lang,
  isSuperAdmin,
  initialRestaurantId,
  lockedRestaurantId,
  canManageFoods = false,
}: AdminFoodManagerProps) {
  const {
    allRestaurants,
    allCategories,
    upsertRestaurantFood,
    toggleFoodStock,
    deleteRestaurantFood,
    setFoodVegClassification,
    runBatchFoodVegClassificationAI,
  } = useStoreConfig();

  const canManage = isSuperAdmin || Boolean(lockedRestaurantId && canManageFoods);
  const canAddOrDelete = isSuperAdmin;
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>(
    lockedRestaurantId || initialRestaurantId || allRestaurants[0]?.id || 'ALL'
  );
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'in' | 'out' | 'disabled' | 'review' | 'veg' | 'non_veg' | 'pending_veg'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [formState, setFormState] = useState<FoodFormState | null>(null);
  const [formAnchorEl, setFormAnchorEl] = useState<HTMLElement | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [batchScanning, setBatchScanning] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (lockedRestaurantId) {
      setSelectedRestaurantId(lockedRestaurantId);
      setCategoryFilter('ALL');
    } else if (initialRestaurantId) {
      setSelectedRestaurantId(initialRestaurantId);
      setCategoryFilter('ALL');
    }
  }, [initialRestaurantId, lockedRestaurantId]);

  const allFoods = useMemo<FoodListItem[]>(() => {
    return allRestaurants.flatMap((r) =>
      r.allMenu.map((item) => ({ ...item, restaurantName: r.name }))
    );
  }, [allRestaurants]);

  const categoryOptionsForFilter = useMemo(() => {
    const names = new Set<string>();
    allFoods.forEach((f) => {
      if (selectedRestaurantId === 'ALL' || f.restaurantId === selectedRestaurantId) {
        names.add(f.rawCategory);
      }
    });
    allCategories.forEach((cat) => {
      if (
        cat.scope === 'restaurant' &&
        (selectedRestaurantId === 'ALL' || cat.restaurantId === selectedRestaurantId)
      ) {
        names.add(cat.sourceName);
      }
    });
    return Array.from(names);
  }, [allFoods, allCategories, selectedRestaurantId]);

  const categoryOptionsForForm = useMemo(() => {
    const targetRest = formState?.restaurantId || allRestaurants[0]?.id;
    const names = new Set<string>();
    allFoods.forEach((f) => {
      if (f.restaurantId === targetRest) names.add(f.rawCategory);
    });
    allCategories.forEach((cat) => {
      if (cat.scope === 'restaurant' && cat.restaurantId === targetRest) {
        names.add(cat.sourceName);
      }
    });
    return Array.from(names);
  }, [formState?.restaurantId, allFoods, allCategories, allRestaurants]);

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allFoods.filter((f) => {
      if (selectedRestaurantId !== 'ALL' && f.restaurantId !== selectedRestaurantId) return false;
      if (categoryFilter !== 'ALL' && f.rawCategory !== categoryFilter && f.c !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'in' && !f.available) return false;
      if (statusFilter === 'out' && f.available) return false;
      if (statusFilter === 'disabled' && f.enabled) return false;
      if (statusFilter === 'review' && !f.needsPriceReview) return false;
      if (statusFilter === 'veg' && f.vegClassification !== 'veg') return false;
      if (statusFilter === 'non_veg' && f.vegClassification !== 'non_veg') return false;
      if (statusFilter === 'pending_veg' && f.vegClassification !== 'pending_review') return false;
      if (!q) return true;
      return `${f.n} ${f.nh || ''} ${f.c} ${f.restaurantName} ${f.description || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allFoods, selectedRestaurantId, categoryFilter, statusFilter, searchQuery]);

  const pendingVegCount = useMemo(
    () =>
      allFoods.filter(
        (f) =>
          (selectedRestaurantId === 'ALL' || f.restaurantId === selectedRestaurantId) &&
          f.vegClassification === 'pending_review'
      ).length,
    [allFoods, selectedRestaurantId]
  );

  useEffect(() => {
    setPage(1);
  }, [selectedRestaurantId, categoryFilter, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredFoods.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedFoods = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredFoods.slice(start, start + PAGE_SIZE);
  }, [filteredFoods, safePage]);

  const openAddForm = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    if (!canAddOrDelete) return;
    const defaultRestId =
      lockedRestaurantId ||
      (selectedRestaurantId !== 'ALL'
        ? selectedRestaurantId
        : allRestaurants[0]?.id || 'fv');
    const defaultCat =
      allCategories.find(
        (c) => c.scope === 'restaurant' && c.restaurantId === defaultRestId
      )?.sourceName ||
      categoryOptionsForFilter[0] ||
      'Main Course';

    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setFormAnchorEl(e?.currentTarget || null);
    setFormState({
      isCustom: true,
      restaurantId: defaultRestId,
      name: '',
      nameHi: '',
      description: '',
      category: defaultCat,
      price: '',
      halfPrice: '',
      discountPrice: '',
      displayPrice: '',
      unit: '',
      stockQty: '',
      imageUrl: '',
      imageChanged: true,
      available: true,
      enabled: true,
      needsPriceReview: false,
      priceNote: '',
      vegChoice: 'auto_ai',
    });
  }, [canAddOrDelete, lockedRestaurantId, selectedRestaurantId, allRestaurants, allCategories, categoryOptionsForFilter]);

  const openEditForm = useCallback((item: LiveRestaurantFood, anchorEl: HTMLElement | null) => {
    setFeedback(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setFormAnchorEl(anchorEl);
    setFormState({
      foodDocId: item.foodDocId,
      itemId: String(item.id),
      isCustom: item.isCustom,
      restaurantId: item.restaurantId,
      name: item.n,
      nameHi: item.nh || '',
      description: item.description || '',
      category: item.rawCategory || item.c,
      price: String(item.regularPrice ?? item.f ?? 0),
      halfPrice: item.h ? String(item.h) : '',
      discountPrice: item.discountPrice ? String(item.discountPrice) : '',
      displayPrice:
        isSuperAdmin && (item.rawDisplayPrice ?? item.displayPrice)
          ? String(item.rawDisplayPrice ?? item.displayPrice)
          : '',
      unit: item.u || '',
      stockQty: item.stockQty !== undefined ? String(item.stockQty) : '',
      imageUrl: item.imageUrl || '',
      imageChanged: false,
      available: item.available,
      enabled: item.enabled,
      needsPriceReview: Boolean(item.needsPriceReview),
      priceNote: item.priceNote || '',
      vegChoice: item.vegClassification,
      vegSource: item.vegClassificationSource,
      vegReason: item.vegClassificationReason,
    });
  }, [isSuperAdmin]);

  const closeForm = useCallback(() => {
    setFormState(null);
    setFormAnchorEl(null);
    setFormError(null);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState || !canManage) return;
    const effectiveRestId = lockedRestaurantId || formState.restaurantId;
    if (!formState.name.trim()) {
      setFormError(lang === 'hi' ? 'डिश का नाम आवश्यक है।' : 'Food name is required.');
      return;
    }
    const parsedPrice = Number(formState.price || 0);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      setFormError(
        lang === 'hi' ? 'मान्य कीमत दर्ज करें।' : 'Enter a valid regular price (₹0 – ₹100,000).'
      );
      return;
    }
    const parsedHalf = formState.halfPrice.trim() ? Number(formState.halfPrice) : undefined;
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
          : 'Discounted price must be lower than regular price.'
      );
      return;
    }
    const effectiveSellingPrice =
      parsedDiscount !== undefined && parsedDiscount > 0 && parsedDiscount < parsedPrice
        ? parsedDiscount
        : parsedPrice;
    const parsedDisplayPrice =
      isSuperAdmin && formState.displayPrice.trim()
        ? Number(formState.displayPrice.trim())
        : undefined;
    if (isSuperAdmin && parsedDisplayPrice !== undefined) {
      if (
        !Number.isFinite(parsedDisplayPrice) ||
        parsedDisplayPrice <= 0 ||
        parsedDisplayPrice > 100000
      ) {
        setFormError(
          lang === 'hi'
            ? 'मान्य डिस्प्ले कीमत दर्ज करें (₹1 – ₹100,000)।'
            : 'Enter a valid Display Price (₹1 – ₹100,000).'
        );
        return;
      }
      if (
        parsedPrice <= 0 ||
        parsedDisplayPrice <= parsedPrice ||
        parsedDisplayPrice <= effectiveSellingPrice
      ) {
        setFormError(
          lang === 'hi'
            ? 'डिस्प्ले कीमत (मूल कीमत) सेलिंग कीमत से अधिक होनी चाहिए।'
            : 'Display Price must be higher than the existing Selling Price.'
        );
        return;
      }
    }
    const parsedQty = formState.stockQty.trim() ? Number(formState.stockQty) : undefined;

    const existingFoodLive = formState.foodDocId
      ? allFoods.find((f) => f.foodDocId === formState.foodDocId)
      : undefined;
    const superAdminPickedManual =
      isSuperAdmin &&
      formState.vegChoice !== 'auto_ai' &&
      (!formState.foodDocId ||
        formState.vegChoice !== existingFoodLive?.vegClassification ||
        formState.vegSource === 'super_admin');

    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      await upsertRestaurantFood({
        foodDocId: formState.foodDocId,
        itemId: formState.itemId,
        isCustom: formState.isCustom,
        restaurantId: effectiveRestId,
        name: formState.name,
        nameHi: formState.nameHi,
        description: formState.description,
        category: formState.category,
        price: parsedPrice,
        halfPrice: parsedHalf,
        discountPrice: parsedDiscount,
        ...(isSuperAdmin
          ? {
              displayPrice: parsedDisplayPrice,
              hasExplicitDisplayPrice: true,
            }
          : {}),
        ...(superAdminPickedManual
          ? {
              hasExplicitVegClassification: true,
              vegClassification: formState.vegChoice as FoodDietaryClassification,
              vegClassificationSource: 'super_admin' as const,
            }
          : {}),
        unit: formState.unit,
        stockQty: parsedQty,
        imageUrl: formState.imageUrl,
        hasExplicitImageUrl: formState.imageChanged,
        available: formState.available,
        enabled: formState.enabled,
        needsPriceReview: formState.needsPriceReview && parsedPrice === 0,
        priceNote: formState.priceNote,
      });
      setFeedback({
        type: 'ok',
        text: formState.foodDocId
          ? lang === 'hi'
            ? `"${formState.name}" अपडेट हो गया ✓`
            : `Updated "${formState.name}" ✓`
          : lang === 'hi'
          ? `नई डिश "${formState.name}" जुड़ गई ✓`
          : `Added "${formState.name}" ✓`,
      });
      closeForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save food item.';
      setFormError(msg);
      setFeedback({ type: 'err', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = useCallback(
    async (item: LiveRestaurantFood) => {
      setBusyId(item.foodDocId);
      setFeedback(null);
      try {
        await toggleFoodStock(item.restaurantId, item.id, !item.available, item.stockQty);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not update dish stock.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [toggleFoodStock]
  );

  const handleToggleEnabled = useCallback(
    async (item: LiveRestaurantFood) => {
      if (!isSuperAdmin) return;
      if (lockedRestaurantId && item.restaurantId !== lockedRestaurantId) return;
      setBusyId(item.foodDocId);
      setFeedback(null);
      try {
        await upsertRestaurantFood({
          foodDocId: item.foodDocId,
          itemId: String(item.id),
          isCustom: item.isCustom,
          restaurantId: item.restaurantId,
          name: item.n,
          nameHi: item.nh,
          description: item.description,
          category: item.rawCategory,
          price: item.regularPrice,
          halfPrice: item.h ?? undefined,
          discountPrice: item.discountPrice,
          unit: item.u,
          stockQty: item.stockQty,
          available: item.available,
          enabled: !item.enabled,
          needsPriceReview: item.needsPriceReview,
          priceNote: item.priceNote,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Failed to toggle visibility.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, lockedRestaurantId, upsertRestaurantFood]
  );

  const handleSetVegClassification = useCallback(
    async (item: LiveRestaurantFood, classification: FoodDietaryClassification) => {
      if (!isSuperAdmin) return;
      setBusyId(item.foodDocId);
      setFeedback(null);
      try {
        await setFoodVegClassification(item, classification);
        setFeedback({
          type: 'ok',
          text:
            classification === 'veg'
              ? `"${item.n}" marked Vegetarian (Super Admin locked) ✓`
              : classification === 'non_veg'
              ? `"${item.n}" marked Non-Vegetarian (Super Admin locked) ✓`
              : `"${item.n}" marked Pending Review (Super Admin locked) ✓`,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not update dietary label.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, setFoodVegClassification]
  );

  const handleBatchScanPendingAI = useCallback(async () => {
    if (!isSuperAdmin) return;
    const scopeItems = allFoods.filter(
      (f) => selectedRestaurantId === 'ALL' || f.restaurantId === selectedRestaurantId
    );
    const pendingItems = scopeItems.filter(
      (f) => f.vegClassification === 'pending_review' && f.vegClassificationSource !== 'super_admin'
    );
    const targets =
      pendingItems.length > 0
        ? pendingItems
        : scopeItems.filter((f) => f.vegClassificationSource !== 'super_admin');

    if (targets.length === 0) {
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? 'स्कैन के लिए कोई अनलॉक्ड डिश शेष नहीं है (सभी सुपर एडमिन द्वारा लॉक हैं)।'
            : 'All matching items are already locked by Super Admin.',
      });
      return;
    }

    setBatchScanning(true);
    setFeedback(null);
    try {
      const summary = await runBatchFoodVegClassificationAI(targets);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `AI स्कैन पूर्ण: ${summary.classified} वर्गीकृत, ${summary.pendingReview} समीक्षा के लिए लंबित${summary.skippedLocked ? `, ${summary.skippedLocked} लॉक आइटम सुरक्षित` : ''}।`
            : `AI scan finished: ${summary.classified} classified, ${summary.pendingReview} pending review${summary.skippedLocked ? `, ${summary.skippedLocked} Super Admin–locked items kept` : ''}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'AI batch classification failed.',
      });
    } finally {
      setBatchScanning(false);
    }
  }, [isSuperAdmin, allFoods, selectedRestaurantId, runBatchFoodVegClassificationAI, lang]);

  const handleConfirmDelete = useCallback(
    async (item: LiveRestaurantFood) => {
      if (!isSuperAdmin) return;
      if (lockedRestaurantId && item.restaurantId !== lockedRestaurantId) return;
      setBusyId(item.foodDocId);
      setFeedback(null);
      try {
        await deleteRestaurantFood(item.foodDocId, item.isCustom);
        setFeedback({
          type: 'ok',
          text: lang === 'hi' ? `"${item.n}" हटा दिया गया ✓` : `Deleted "${item.n}" ✓`,
        });
        setConfirmDeleteId(null);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not delete food item.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [isSuperAdmin, lockedRestaurantId, deleteRestaurantFood, lang]
  );

  return (
    <div className="space-y-4">
      {/* Restaurant Selector Pills + Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {!lockedRestaurantId ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedRestaurantId('ALL');
                setCategoryFilter('ALL');
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                selectedRestaurantId === 'ALL'
                  ? 'bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A] text-white'
                  : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
              }`}
            >
              {lang === 'hi' ? 'सभी रेस्टोरेंट' : 'All Restaurants'} ({allFoods.length})
            </button>

            {allRestaurants.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedRestaurantId(r.id);
                  setCategoryFilter('ALL');
                }}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  selectedRestaurantId === r.id
                    ? 'bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A] text-white'
                    : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
                }`}
              >
                {lang === 'hi' ? r.nameHi || r.name : r.name} ({r.allMenu.length})
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs font-bold text-[#092558] dark:text-white bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-full px-4 py-2">
            {lang === 'hi' ? 'कुल मेनू डिश:' : 'Menu Items:'} {filteredFoods.length}
          </div>
        )}

        {isSuperAdmin && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              disabled={batchScanning}
              onClick={handleBatchScanPendingAI}
              className="px-3.5 py-2.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#0A2558]/25 dark:border-[#D4A44A]/50 hover:bg-[#FAF6EF] dark:hover:bg-[#182235] text-[#092558] dark:text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FF8500]" />
              <span>
                {batchScanning
                  ? lang === 'hi'
                    ? 'AI स्कैन चल रहा है...'
                    : 'AI Scanning...'
                  : pendingVegCount > 0
                  ? lang === 'hi'
                    ? `AI स्कैन (${pendingVegCount} बाकी)`
                    : `AI Scan (${pendingVegCount} Pending)`
                  : lang === 'hi'
                  ? 'AI पुनः जाँचें'
                  : 'Re-run AI Scan'}
              </span>
            </button>

            {canAddOrDelete && (
              <button
                type="button"
                onClick={openAddForm}
                className="px-4 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'hi' ? 'नया फूड आइटम जोड़ें' : 'Add Food Item'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Contextual Add / Edit Food Popover */}
      <ContextualEditPopover
        isOpen={Boolean(formState && canManage && (Boolean(formState.foodDocId) || canAddOrDelete))}
        anchorEl={formAnchorEl}
        onClose={closeForm}
        icon={<Utensils className="w-4 h-4 text-[#FF8500] shrink-0" />}
        title={
          formState?.foodDocId
            ? lang === 'hi'
              ? `संपादित करें: ${formState.name}`
              : `Edit: ${formState.name}`
            : lang === 'hi'
            ? 'रेस्टोरेंट में नई डिश जोड़ें'
            : 'Add Food Item to Restaurant'
        }
      >
        {formState && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!lockedRestaurantId && (
                <div>
                  <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                    {lang === 'hi' ? 'रेस्टोरेंट चुनें *' : 'Restaurant *'}
                  </label>
                  <select
                    disabled={Boolean(formState.foodDocId)}
                    value={formState.restaurantId}
                    onChange={(e) => setFormState({ ...formState, restaurantId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] disabled:opacity-60"
                  >
                    {allRestaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'कैटेगरी' : 'Category'} {isSuperAdmin ? '*' : ''}
                </label>
                {isSuperAdmin ? (
                  <>
                    <input
                      type="text"
                      required
                      list="nm-rest-cats"
                      maxLength={80}
                      value={formState.category}
                      onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                      placeholder="e.g., Pizza, Chinese, Main Course"
                      className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                    />
                    <datalist id="nm-rest-cats">
                      {categoryOptionsForForm.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </>
                ) : (
                  <div className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-sm font-semibold text-[#092558] dark:text-white flex items-center justify-between gap-2">
                    <span className="truncate">{lang === 'hi' ? CAT_HI[formState.category] || formState.category : formState.category}</span>
                    <span className="text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] shrink-0">
                      {lang === 'hi' ? 'केवल सुपर एडमिन' : 'Super Admin Only'}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'डिश का नाम (English) *' : 'Food Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g., Paneer Tikka Pizza"
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                  placeholder="पनीर टिक्का पिज़्ज़ा"
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'नियमित / फुल कीमत (₹) *' : 'Regular / Full Price (₹) *'}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  step="1"
                  value={formState.price}
                  onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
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
                  step="1"
                  value={formState.discountPrice}
                  onChange={(e) => setFormState({ ...formState, discountPrice: e.target.value })}
                  placeholder="Optional offer price"
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {lang === 'hi' ? 'हाफ प्लेट कीमत (₹, वैकल्पिक)' : 'Half Price (₹, Optional)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  step="1"
                  value={formState.halfPrice}
                  onChange={(e) => setFormState({ ...formState, halfPrice: e.target.value })}
                  placeholder="Leave blank if Full only"
                  className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                />
              </div>

              {isSuperAdmin && (
                <div className="sm:col-span-2 rounded-2xl border border-[#EADFCB] dark:border-[#63502A] bg-[#F7E8CC] dark:bg-[#1A1916] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-bold text-[#092558] dark:text-white">
                      {lang === 'hi'
                        ? 'डिस्प्ले कीमत / पुरानी कीमत (₹, वैकल्पिक · केवल सुपर एडमिन)'
                        : 'Display Price / Original Price (₹, Optional · Super Admin Only)'}
                    </label>
                    {formState.displayPrice.trim() !== '' && (
                      <button
                        type="button"
                        onClick={() => setFormState({ ...formState, displayPrice: '' })}
                        className="text-[11px] font-bold text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        {lang === 'hi' ? 'डिस्प्ले कीमत हटाएँ' : 'Remove Display Price'}
                      </button>
                    )}
                  </div>

                  <input
                    type="number"
                    min={0}
                    max={100000}
                    step="any"
                    value={formState.displayPrice}
                    onChange={(e) => setFormState({ ...formState, displayPrice: e.target.value })}
                    placeholder={
                      lang === 'hi'
                        ? 'कटी हुई मूल कीमत (जैसे 60) — खाली छोड़ें यदि लागू नहीं है'
                        : 'Strikethrough original price (e.g. 60) — leave blank to disable'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-sm font-semibold text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                  />

                  {(() => {
                    const baseP = Number(formState.price || 0);
                    const discP = formState.discountPrice.trim()
                      ? Number(formState.discountPrice)
                      : undefined;
                    const activeSelling =
                      discP !== undefined && Number.isFinite(discP) && discP > 0 && discP < baseP
                        ? discP
                        : baseP;
                    const typedDisplay = formState.displayPrice.trim();
                    if (!typedDisplay) {
                      return (
                        <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                          {lang === 'hi'
                            ? 'यह आपकी मौजूदा सेलिंग कीमत को नहीं बदलता। ग्राहक को कटी हुई कीमत और बचत % दिखने के लिए सेलिंग कीमत से अधिक मान दर्ज करें।'
                            : 'Does not modify the selling price. Enter an amount higher than the selling price to display strikethrough MRP & % OFF.'}
                        </p>
                      );
                    }
                    const metrics = getDisplayPriceMetrics(Number(typedDisplay), activeSelling);
                    if (!metrics || baseP <= 0 || Number(typedDisplay) <= baseP) {
                      return (
                        <p className="text-[11px] font-bold text-red-700 dark:text-red-400">
                          {lang === 'hi'
                            ? `अमान्य मान: डिस्प्ले कीमत, सेलिंग कीमत (₹${formatRupeeAmount(activeSelling)}) से अधिक होनी चाहिए।`
                            : `Invalid: Display Price must be greater than Selling Price (₹${formatRupeeAmount(activeSelling)}).`}
                        </p>
                      );
                    }
                    return (
                      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-extrabold">
                          {metrics.discountPercent}% OFF
                        </span>
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">
                          {lang === 'hi'
                            ? `ग्राहक बचत: ₹${formatRupeeAmount(metrics.savedAmount)}`
                            : `Customer saves ₹${formatRupeeAmount(metrics.savedAmount)}`}
                        </span>
                        <span className="text-slate-600 dark:text-[#94A3B8]">
                          (
                          <span className="line-through">
                            ₹{formatRupeeAmount(metrics.displayPrice)}
                          </span>{' '}
                          → <strong className="text-[#092558] dark:text-white">₹{formatRupeeAmount(metrics.sellingPrice)}</strong>
                          )
                        </span>
                      </div>
                    );
                  })()}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                  {isSuperAdmin
                    ? lang === 'hi'
                      ? 'मात्रा / स्टॉक (वैकल्पिक)'
                      : 'Unit / Stock Qty (Optional)'
                    : lang === 'hi'
                    ? 'स्टॉक मात्रा (वैकल्पिक)'
                    : 'Stock Quantity (Optional)'}
                </label>
                {isSuperAdmin ? (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      value={formState.unit}
                      onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                      placeholder="6 pcs / Plate"
                      className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={formState.stockQty}
                      onChange={(e) => setFormState({ ...formState, stockQty: e.target.value })}
                      placeholder="Qty"
                      className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={formState.stockQty}
                      onChange={(e) => setFormState({ ...formState, stockQty: e.target.value })}
                      placeholder={lang === 'hi' ? 'स्टॉक संख्या (Qty)' : 'Stock Qty'}
                      className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
                    />
                    {formState.unit && (
                      <span className="px-2.5 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs font-semibold text-slate-600 dark:text-[#94A3B8] shrink-0">
                        {formState.unit}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण (वैकल्पिक)' : 'Dish Description (Optional)'}
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                placeholder="Ingredients, spice level, or serving details..."
                className="w-full px-3 py-2 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            {isSuperAdmin ? (
              <ImageUploadField
                lang={lang}
                label={lang === 'hi' ? 'डिश इमेज' : 'Food Item Image'}
                folder="foods"
                entityKey={`${formState.restaurantId}_${formState.itemId || formState.name || 'food'}`}
                value={formState.imageUrl}
                onChange={(url) =>
                  setFormState({ ...formState, imageUrl: url, imageChanged: true })
                }
              />
            ) : (
              <div className="rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] p-3 flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                  {formState.imageUrl ? (
                    <img
                      src={formState.imageUrl}
                      alt={formState.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-lg">🍽️</span>
                  )}
                </div>
                <div className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  <div className="font-bold text-[#092558] dark:text-white">
                    {lang === 'hi' ? 'डिश इमेज (केवल देखने के लिए)' : 'Product Image (View Only)'}
                  </div>
                  <div>
                    {lang === 'hi'
                      ? 'उत्पाद की फोटो केवल नागरी मार्ट सुपर एडमिन द्वारा बदली या अपलोड की जा सकती है।'
                      : 'Product images can only be uploaded or changed by Nagri Mart Super Admin.'}
                  </div>
                </div>
              </div>
            )}

            {/* Dietary Veg / Non-Veg / Pending Review Control */}
            <div className="rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#092558] dark:text-white">
                  {lang === 'hi'
                    ? 'शाकाहारी / मांसाहारी लेबल (Veg / Non-Veg)'
                    : 'Dietary Classification (Veg / Non-Veg)'}
                </span>
                {formState.vegSource === 'super_admin' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0A2558] text-white text-[10px] font-bold">
                    <Lock className="w-2.5 h-2.5" />
                    <span>{lang === 'hi' ? 'सुपर एडमिन लॉक' : 'Super Admin Lock'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-bold text-[#092558] dark:text-slate-300">
                    <Sparkles className="w-2.5 h-2.5 text-[#FF8500]" />
                    <span>{lang === 'hi' ? 'AI आधारित' : 'AI Auto-Classified'}</span>
                  </span>
                )}
              </div>

              {isSuperAdmin ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {!formState.foodDocId && (
                    <button
                      type="button"
                      onClick={() => setFormState({ ...formState, vegChoice: 'auto_ai' })}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        formState.vegChoice === 'auto_ai'
                          ? 'bg-[#0A2558] border-[#0A2558] text-white'
                          : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#FF8500]" />
                      <span>{lang === 'hi' ? 'AI ऑटो' : 'Auto (AI)'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFormState({ ...formState, vegChoice: 'veg' })}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      formState.vegChoice === 'veg'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                    }`}
                  >
                    <img src={VEG_BADGE_PNG_SRC} alt="" className="w-3.5 h-3.5 object-contain bg-white rounded-[2px]" />
                    <span>{lang === 'hi' ? 'शाकाहारी (Green)' : 'Vegetarian'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormState({ ...formState, vegChoice: 'non_veg' })}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      formState.vegChoice === 'non_veg'
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                    }`}
                  >
                    <img src={NON_VEG_BADGE_PNG_SRC} alt="" className="w-3.5 h-3.5 object-contain bg-white rounded-[2px]" />
                    <span>{lang === 'hi' ? 'मांसाहारी (Red)' : 'Non-Vegetarian'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormState({ ...formState, vegChoice: 'pending_review' })}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      formState.vegChoice === 'pending_review'
                        ? 'bg-amber-500 border-amber-500 text-white'
                        : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'समीक्षा बाकी' : 'Pending Review'}</span>
                  </button>
                </div>
              ) : (
                <div className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  {formState.vegChoice === 'veg'
                    ? 'Current label: Vegetarian (Green)'
                    : formState.vegChoice === 'non_veg'
                    ? 'Current label: Non-Vegetarian (Red)'
                    : 'Current label: Pending Review'}
                  {' · '}
                  {lang === 'hi'
                    ? 'यह लेबल केवल सुपर एडमिन या AI द्वारा प्रबंधित किया जाता है।'
                    : 'Manual overrides are restricted to Nagri Mart Super Admin.'}
                </div>
              )}

              {formState.vegReason && (
                <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                  {formState.vegReason}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.available}
                  onChange={(e) => setFormState({ ...formState, available: e.target.checked })}
                  className="w-4 h-4 accent-[#0A2558] dark:accent-[#D4A44A]"
                />
                <span>{lang === 'hi' ? 'उपलब्ध (In Stock)' : 'Available (In Stock)'}</span>
              </label>
              {isSuperAdmin && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.enabled}
                    onChange={(e) => setFormState({ ...formState, enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#0A2558] dark:accent-[#D4A44A]"
                  />
                  <span>{lang === 'hi' ? 'मेनू पर दिखाएँ (Enabled)' : 'Enabled on Menu'}</span>
                </label>
              )}
            </div>

            {formError && (
              <p className="text-xs font-semibold px-3 py-2 rounded-xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-200">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
              >
                {saving
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'डिश सेव करें'
                  : 'Save Food Item'}
              </button>
            </div>
          </form>
        )}
      </ContextualEditPopover>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5 sm:p-4 space-y-3 transition-colors">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-6">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'डिश का नाम खोजें...' : 'Search food dishes...'}
              className="w-full pl-9 pr-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी कैटेगरी' : 'All Categories'}</option>
              {categoryOptionsForFilter.map((c) => (
                <option key={c} value={c}>
                  {lang === 'hi' ? CAT_HI[c] || c : c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                    | 'all'
                    | 'in'
                    | 'out'
                    | 'disabled'
                    | 'review'
                    | 'veg'
                    | 'non_veg'
                    | 'pending_veg'
                )
              }
              className="w-full px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
            >
              <option value="all">{lang === 'hi' ? 'सभी स्थितियाँ' : 'All Statuses'}</option>
              <option value="veg">{lang === 'hi' ? 'शाकाहारी (Veg)' : 'Vegetarian Only'}</option>
              <option value="non_veg">{lang === 'hi' ? 'मांसाहारी (Non-Veg)' : 'Non-Vegetarian Only'}</option>
              <option value="pending_veg">
                {lang === 'hi' ? 'समीक्षा बाकी (Pending Review)' : `Pending Veg Review (${pendingVegCount})`}
              </option>
              <option value="in">{lang === 'hi' ? 'उपलब्ध' : 'Available Only'}</option>
              <option value="out">{lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock Only'}</option>
              <option value="disabled">{lang === 'hi' ? 'निष्क्रिय' : 'Disabled Only'}</option>
              <option value="review">{lang === 'hi' ? 'कीमत समीक्षा' : 'Needs Price Review'}</option>
            </select>
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold px-3.5 py-2.5 rounded-2xl border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-200'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {/* Food Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
        {paginatedFoods.length === 0 ? (
          <div className="lg:col-span-2 2xl:col-span-3 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
            {lang === 'hi' ? 'कोई डिश नहीं मिली।' : 'No food items match this filter.'}
          </div>
        ) : (
          paginatedFoods.map((item) => (
            <FoodProductCard
              key={item.foodDocId}
              item={item}
              lang={lang}
              isSuperAdmin={isSuperAdmin}
              canManage={canManage}
              isBusy={busyId === item.foodDocId}
              isEditing={formState?.foodDocId === item.foodDocId}
              isConfirmingDelete={confirmDeleteId === item.foodDocId}
              onToggleStock={handleToggleStock}
              onToggleEnabled={handleToggleEnabled}
              onSetVegClassification={handleSetVegClassification}
              onEdit={openEditForm}
              onRequestDelete={setConfirmDeleteId}
              onConfirmDelete={handleConfirmDelete}
            />
          ))
        )}
      </div>

      <AdminPagination
        lang={lang}
        page={safePage}
        totalItems={filteredFoods.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );
}
