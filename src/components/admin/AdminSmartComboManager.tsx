import React, { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  IndianRupee,
  Layers,
  Minus,
  Package,
  Percent,
  Plus,
  Search,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import { useMarketing } from '../../contexts/MarketingContext';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { GROCERY_PHOTOS } from '../../data/nagriData';
import {
  calculateComboSellerAllocations,
  ComboSellerAllocation,
  computeComboSavingsMetrics,
  EvaluatedSmartCombo,
  evaluateSmartCombo,
  OrderComboSummary,
  roundCurrency,
  SmartComboComponent,
  SmartComboRecord,
  SmartComboSourceType,
} from '../../data/smartComboData';
import { db } from '../../firebase';
import { formatRupeeAmount } from '../../utils/displayPrice';
import { SmartComboCard, SmartComboCollage } from '../SmartComboCard';
import { ContextualEditPopover } from './ContextualEditPopover';
import { ImageUploadField } from './ImageUploadField';

interface AdminSmartComboManagerProps {
  lang: LangCode;
}

interface SelectableCatalogProduct {
  compositeKey: string;
  sourceType: SmartComboSourceType;
  shopId: string;
  shopName: string;
  shopNameHi?: string;
  productId: string;
  foodDocId?: string;
  name: string;
  nameHi?: string;
  imageUrl?: string;
  unitPrice: number;
  unitLabel?: string;
  stockQty?: number;
  isLiveSelectable: boolean;
  statusNote: string;
}

interface ComboOrderAnalyticsRow {
  id: string;
  status: string;
  comboItems: OrderComboSummary[];
  sellerAllocations: ComboSellerAllocation[];
}

export function AdminSmartComboManager({ lang }: AdminSmartComboManagerProps) {
  const {
    allGroceryItems,
    allLooseGroceryItems,
    allRestaurants,
    storeSettings,
    updateStoreSettings,
  } = useStoreConfig();
  const {
    evaluatedAllCombos,
    saveSmartComboAdmin,
    toggleSmartComboPublishAdmin,
    toggleSmartComboActiveAdmin,
    deleteSmartComboAdmin,
  } = useMarketing();

  // Platform commission rate quick editor
  const [platformRateInput, setPlatformRateInput] = useState(
    String(storeSettings.platformCommissionRate ?? 10)
  );
  const [savingRate, setSavingRate] = useState(false);

  useEffect(() => {
    setPlatformRateInput(String(storeSettings.platformCommissionRate ?? 10));
  }, [storeSettings.platformCommissionRate]);

  // Orders analytics snapshot for Smart Combo revenue, units sold, and seller commission split
  const [comboOrders, setComboOrders] = useState<ComboOrderAnalyticsRow[]>([]);
  useEffect(() => {
    const q = query(collection(db, 'orders'), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: ComboOrderAnalyticsRow[] = [];
        snap.docs.forEach((d) => {
          const data = d.data();
          const cItems = Array.isArray(data.comboItems)
            ? (data.comboItems as OrderComboSummary[])
            : [];
          if (cItems.length === 0) return;
          const allocs = Array.isArray(data.sellerAllocations)
            ? (data.sellerAllocations as ComboSellerAllocation[])
            : [];
          rows.push({
            id: d.id,
            status: String(data.status || 'sent_to_whatsapp'),
            comboItems: cItems,
            sellerAllocations: allocs,
          });
        });
        setComboOrders(rows);
      },
      (err) => {
        console.warn('Could not load combo orders analytics:', err);
      }
    );
    return () => unsub();
  }, []);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [editingComboId, setEditingComboId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionHi, setDescriptionHi] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedItems, setSelectedItems] = useState<SmartComboComponent[]>([]);
  const [comboPriceInput, setComboPriceInput] = useState('');
  const [commissionOverrideInput, setCommissionOverrideInput] = useState('');
  const [sortOrderInput, setSortOrderInput] = useState('10');
  const [isPublished, setIsPublished] = useState(true);
  const [isActive, setIsActive] = useState(true);

  const [sourceFilter, setSourceFilter] = useState<'all' | SmartComboSourceType>('all');
  const [productSearch, setProductSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const restaurantCommissionMap = useMemo(() => {
    const map: Record<string, number | undefined> = {};
    allRestaurants.forEach((r) => {
      if (typeof r.commissionRate === 'number' && Number.isFinite(r.commissionRate)) {
        map[r.id] = r.commissionRate;
      }
    });
    return map;
  }, [allRestaurants]);

  // Unified selectable products across restaurants, packaged grocery, and loose grocery
  const catalogProducts = useMemo<SelectableCatalogProduct[]>(() => {
    const out: SelectableCatalogProduct[] = [];

    allRestaurants.forEach((r) => {
      if (r.deleted) return;
      r.allMenu.forEach((dish) => {
        const unitPrice =
          dish.discountPrice !== undefined && dish.discountPrice < dish.regularPrice
            ? dish.discountPrice
            : Number(dish.f ?? dish.regularPrice ?? 0);
        if (unitPrice <= 0) return;
        const ok = Boolean(r.enabled && r.isOpen && dish.enabled && dish.available);
        const statusNote = !r.enabled
          ? 'Restaurant disabled'
          : !r.isOpen
          ? 'Restaurant closed'
          : !dish.enabled
          ? 'Dish disabled'
          : !dish.available
          ? 'Out of stock'
          : dish.stockQty !== undefined
          ? `Stock: ${dish.stockQty}`
          : 'In stock';

        out.push({
          compositeKey: `restaurant|${r.id}|${String(dish.id)}`,
          sourceType: 'restaurant',
          shopId: r.id,
          shopName: r.name,
          shopNameHi: r.nameHi,
          productId: String(dish.id),
          foodDocId: dish.foodDocId,
          name: dish.n,
          nameHi: dish.nh,
          imageUrl: dish.imageUrl || r.photos[String(dish.id)],
          unitPrice,
          unitLabel: dish.u || undefined,
          stockQty: dish.stockQty,
          isLiveSelectable: ok,
          statusNote,
        });
      });
    });

    allGroceryItems.forEach((g) => {
      if (g.deleted) return;
      const unitPrice =
        g.discountPrice !== undefined && g.discountPrice < g.regularPrice
          ? g.discountPrice
          : Number(g.f ?? g.regularPrice ?? 0);
      if (unitPrice <= 0) return;
      const ok = Boolean(g.enabled && g.available);
      const statusNote = !g.enabled
        ? 'Disabled'
        : !g.available
        ? 'Out of stock'
        : g.stockQty !== undefined
        ? `Stock: ${g.stockQty}`
        : 'In stock';

      out.push({
        compositeKey: `grocery|grocery|${String(g.id)}`,
        sourceType: 'grocery',
        shopId: 'grocery',
        shopName: 'Nagri Grocery',
        shopNameHi: 'नागरी किराना',
        productId: String(g.id),
        name: g.n,
        nameHi: g.nh,
        imageUrl: g.imageUrl || GROCERY_PHOTOS[String(g.id)],
        unitPrice,
        unitLabel: g.u || undefined,
        stockQty: g.stockQty,
        isLiveSelectable: ok,
        statusNote,
      });
    });

    allLooseGroceryItems.forEach((lg) => {
      if (lg.deleted) return;
      const unitPrice =
        lg.discountPrice !== undefined && lg.discountPrice < lg.regularPrice
          ? lg.discountPrice
          : Number(lg.price ?? 0);
      if (unitPrice <= 0) return;
      const ok = Boolean(lg.enabled && lg.available);
      const statusNote = !lg.enabled
        ? 'Disabled'
        : !lg.available
        ? 'Out of stock'
        : lg.stockQty !== undefined
        ? `Stock: ${lg.stockQty}`
        : 'In stock';

      out.push({
        compositeKey: `loose_grocery|loose_grocery|${String(lg.id)}`,
        sourceType: 'loose_grocery',
        shopId: 'loose_grocery',
        shopName: 'Loose Grocery & Daily',
        shopNameHi: 'खुला किराना',
        productId: String(lg.id),
        name: lg.n,
        nameHi: lg.nh,
        imageUrl: lg.imageUrl,
        unitPrice,
        unitLabel: lg.unit ? `per ${lg.unit}` : undefined,
        stockQty: lg.stockQty,
        isLiveSelectable: ok,
        statusNote,
      });
    });

    return out;
  }, [allRestaurants, allGroceryItems, allLooseGroceryItems]);

  const filteredCatalog = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return catalogProducts
      .filter((p) => {
        if (sourceFilter !== 'all' && p.sourceType !== sourceFilter) return false;
        if (!q) return true;
        return `${p.name} ${p.nameHi || ''} ${p.shopName} ${p.shopNameHi || ''}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 60);
  }, [catalogProducts, sourceFilter, productSearch]);

  // Analytics summary across non-cancelled Smart Combo orders
  const analytics = useMemo(() => {
    const perCombo = new Map<
      string,
      { orderCount: number; unitsSold: number; revenue: number }
    >();
    const perSeller = new Map<
      string,
      {
        shopId: string;
        shopName: string;
        grossOriginal: number;
        allocatedRevenue: number;
        commissionAmount: number;
        netEarnings: number;
      }
    >();

    let validOrderCount = 0;
    let totalUnitsSold = 0;
    let totalRevenue = 0;
    let totalCommission = 0;
    let totalSellerPayout = 0;

    for (const ord of comboOrders) {
      if (ord.status === 'cancelled') continue;
      validOrderCount += 1;

      for (const item of ord.comboItems) {
        const qty = Math.max(1, Number(item.quantity || 1));
        const rev = roundCurrency(Number(item.lineTotal || item.comboUnitPrice * qty || 0));
        totalUnitsSold += qty;
        totalRevenue = roundCurrency(totalRevenue + rev);

        const prev = perCombo.get(item.comboId);
        if (prev) {
          prev.orderCount += 1;
          prev.unitsSold += qty;
          prev.revenue = roundCurrency(prev.revenue + rev);
        } else {
          perCombo.set(item.comboId, { orderCount: 1, unitsSold: qty, revenue: rev });
        }
      }

      for (const alloc of ord.sellerAllocations) {
        totalCommission = roundCurrency(totalCommission + Number(alloc.commissionAmount || 0));
        totalSellerPayout = roundCurrency(totalSellerPayout + Number(alloc.netSellerEarnings || 0));
        const prev = perSeller.get(alloc.shopId);
        if (prev) {
          prev.grossOriginal = roundCurrency(prev.grossOriginal + alloc.grossOriginalAmount);
          prev.allocatedRevenue = roundCurrency(
            prev.allocatedRevenue + alloc.allocatedComboRevenue
          );
          prev.commissionAmount = roundCurrency(prev.commissionAmount + alloc.commissionAmount);
          prev.netEarnings = roundCurrency(prev.netEarnings + alloc.netSellerEarnings);
        } else {
          perSeller.set(alloc.shopId, {
            shopId: alloc.shopId,
            shopName: alloc.shopName,
            grossOriginal: alloc.grossOriginalAmount,
            allocatedRevenue: alloc.allocatedComboRevenue,
            commissionAmount: alloc.commissionAmount,
            netEarnings: alloc.netSellerEarnings,
          });
        }
      }
    }

    return {
      publishedCount: evaluatedAllCombos.filter((c) => c.combo.isPublished).length,
      liveCount: evaluatedAllCombos.filter((c) => c.isLiveAvailable).length,
      validOrderCount,
      totalUnitsSold,
      totalRevenue,
      totalCommission,
      totalSellerPayout,
      perCombo,
      sellerRows: Array.from(perSeller.values()).sort(
        (a, b) => b.allocatedRevenue - a.allocatedRevenue
      ),
    };
  }, [comboOrders, evaluatedAllCombos]);

  // Live pricing, savings, seller allocation, and preview card for currently edited combo
  const draftOriginalTotal = useMemo(
    () =>
      roundCurrency(
        selectedItems.reduce((sum, it) => sum + Number(it.unitPrice || 0) * Math.max(1, it.qty), 0)
      ),
    [selectedItems]
  );

  const parsedComboPrice = Number(comboPriceInput || 0);
  const parsedCommissionOverride =
    commissionOverrideInput.trim() !== '' && Number.isFinite(Number(commissionOverrideInput))
      ? Math.max(0, Math.min(100, Number(commissionOverrideInput)))
      : undefined;

  const draftSavings = useMemo(
    () => computeComboSavingsMetrics(draftOriginalTotal, parsedComboPrice),
    [draftOriginalTotal, parsedComboPrice]
  );

  const draftSellerAllocations = useMemo(() => {
    if (selectedItems.length === 0 || parsedComboPrice <= 0) return [];
    return calculateComboSellerAllocations(
      selectedItems,
      parsedComboPrice,
      1,
      storeSettings.platformCommissionRate ?? 10,
      restaurantCommissionMap,
      parsedCommissionOverride
    );
  }, [
    selectedItems,
    parsedComboPrice,
    storeSettings.platformCommissionRate,
    restaurantCommissionMap,
    parsedCommissionOverride,
  ]);

  const draftEvaluatedPreview = useMemo<EvaluatedSmartCombo | null>(() => {
    if (selectedItems.length === 0) return null;
    const draftRecord: SmartComboRecord = {
      comboId: editingComboId || 'draft_preview',
      title: title.trim() || (lang === 'hi' ? 'स्मार्ट कॉम्बो प्रीव्यू' : 'Smart Combo Preview'),
      titleHi: titleHi.trim() || undefined,
      description: description.trim() || undefined,
      descriptionHi: descriptionHi.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      items: selectedItems,
      originalTotalPrice: draftOriginalTotal,
      comboPrice: parsedComboPrice > 0 ? parsedComboPrice : draftOriginalTotal,
      savingsAmount: draftSavings.savingsAmount,
      discountPercent: draftSavings.discountPercent,
      commissionRateOverride: parsedCommissionOverride,
      isPublished: true,
      isActive: true,
    };
    return evaluateSmartCombo(
      draftRecord,
      allGroceryItems,
      allLooseGroceryItems,
      allRestaurants
    );
  }, [
    editingComboId,
    title,
    titleHi,
    description,
    descriptionHi,
    imageUrl,
    selectedItems,
    draftOriginalTotal,
    parsedComboPrice,
    draftSavings,
    parsedCommissionOverride,
    allGroceryItems,
    allLooseGroceryItems,
    allRestaurants,
    lang,
  ]);

  const resetForm = () => {
    setEditingComboId(null);
    setTitle('');
    setTitleHi('');
    setDescription('');
    setDescriptionHi('');
    setImageUrl('');
    setSelectedItems([]);
    setComboPriceInput('');
    setCommissionOverrideInput('');
    setSortOrderInput(String((evaluatedAllCombos.length + 1) * 10));
    setIsPublished(true);
    setIsActive(true);
    setProductSearch('');
    setSourceFilter('all');
    setFormError(null);
  };

  const closeForm = () => {
    resetForm();
    setShowForm(false);
    setAnchorEl(null);
  };

  const openEditCombo = (ev: EvaluatedSmartCombo, e: React.MouseEvent<HTMLButtonElement>) => {
    const c = ev.combo;
    const cardEl =
      (e.currentTarget.closest('[data-admin-card]') as HTMLElement | null) || e.currentTarget;
    setAnchorEl(cardEl);
    setEditingComboId(c.comboId);
    setTitle(c.title);
    setTitleHi(c.titleHi || '');
    setDescription(c.description || '');
    setDescriptionHi(c.descriptionHi || '');
    setImageUrl(c.imageUrl || '');
    setSelectedItems(c.items.map((x) => ({ ...x })));
    setComboPriceInput(String(c.comboPrice));
    setCommissionOverrideInput(
      c.commissionRateOverride !== undefined ? String(c.commissionRateOverride) : ''
    );
    setSortOrderInput(String(c.sortOrder ?? 10));
    setIsPublished(c.isPublished);
    setIsActive(c.isActive);
    setFormError(null);
    setShowForm(true);
  };

  const handleAddProductToCombo = (prod: SelectableCatalogProduct) => {
    setFormError(null);
    setSelectedItems((prev) => {
      const idx = prev.findIndex(
        (x) =>
          x.sourceType === prod.sourceType &&
          x.shopId === prod.shopId &&
          String(x.productId) === String(prod.productId)
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(50, next[idx].qty + 1) };
        return next;
      }
      if (prev.length >= 20) {
        setFormError(
          lang === 'hi'
            ? 'एक स्मार्ट कॉम्बो में अधिकतम 20 आइटम जोड़े जा सकते हैं।'
            : 'Maximum 20 products can be included in one Smart Combo.'
        );
        return prev;
      }
      if (prod.sourceType === 'restaurant') {
        const currentRests = new Set(
          prev.filter((x) => x.sourceType === 'restaurant').map((x) => x.shopId)
        );
        if (!currentRests.has(prod.shopId) && currentRests.size >= 4) {
          setFormError(
            lang === 'hi'
              ? 'एक कॉम्बो में अधिकतम 4 रेस्टोरेंट शामिल किए जा सकते हैं।'
              : 'A Smart Combo can combine items from at most 4 restaurants.'
          );
          return prev;
        }
      }
      return [
        ...prev,
        {
          sourceType: prod.sourceType,
          shopId: prod.shopId,
          shopName: prod.shopName,
          shopNameHi: prod.shopNameHi,
          productId: prod.productId,
          foodDocId: prod.foodDocId,
          name: prod.name,
          nameHi: prod.nameHi,
          imageUrl: prod.imageUrl,
          unitPrice: prod.unitPrice,
          qty: 1,
          unitLabel: prod.unitLabel,
        },
      ];
    });
  };

  const handleChangeDraftItemQty = (index: number, delta: number) => {
    setSelectedItems((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const nextQty = target.qty + delta;
      if (nextQty <= 0) {
        return prev.filter((_, idx) => idx !== index);
      }
      const next = [...prev];
      next[index] = { ...target, qty: Math.min(50, nextQty) };
      return next;
    });
  };

  const handleSavePlatformCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = Number(platformRateInput);
    if (!Number.isFinite(clean) || clean < 0 || clean > 100) {
      setFeedback({
        type: 'err',
        text:
          lang === 'hi'
            ? 'मान्य कमीशन दर दर्ज करें (0% – 100%)।'
            : 'Enter a valid platform commission rate between 0% and 100%.',
      });
      return;
    }
    setSavingRate(true);
    setFeedback(null);
    try {
      await updateStoreSettings({ platformCommissionRate: Math.round(clean * 100) / 100 });
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `डिफ़ॉल्ट कमीशन दर ${clean}% अपडेट हो गई ✓`
            : `Default Smart Combo commission rate updated to ${clean}% ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update commission rate.',
      });
    } finally {
      setSavingRate(false);
    }
  };

  const handleSaveCombo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError(lang === 'hi' ? 'कॉम्बो नाम आवश्यक है।' : 'Combo title is required.');
      return;
    }
    if (selectedItems.length === 0) {
      setFormError(
        lang === 'hi'
          ? 'कम से कम 1 उत्पाद या डिश चुनें।'
          : 'Please select at least 1 product or dish.'
      );
      return;
    }
    if (!Number.isFinite(parsedComboPrice) || parsedComboPrice <= 0) {
      setFormError(
        lang === 'hi' ? 'मान्य कॉम्बो कीमत दर्ज करें।' : 'Enter a valid Combo Price (> ₹0).'
      );
      return;
    }
    if (parsedComboPrice >= draftOriginalTotal) {
      setFormError(
        lang === 'hi'
          ? `कॉम्बो कीमत (₹${formatRupeeAmount(parsedComboPrice)}), मूल कुल कीमत (₹${formatRupeeAmount(
              draftOriginalTotal
            )}) से कम होनी चाहिए।`
          : `Combo Price (₹${formatRupeeAmount(
              parsedComboPrice
            )}) must be lower than the Original Total Price (₹${formatRupeeAmount(
              draftOriginalTotal
            )}).`
      );
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      await saveSmartComboAdmin({
        comboId: editingComboId || undefined,
        title: title.trim(),
        titleHi: titleHi.trim(),
        description: description.trim(),
        descriptionHi: descriptionHi.trim(),
        imageUrl: imageUrl.trim(),
        items: selectedItems,
        comboPrice: parsedComboPrice,
        commissionRateOverride: parsedCommissionOverride,
        isPublished,
        isActive,
        sortOrder: Number(sortOrderInput) || 10,
      });
      setFeedback({
        type: 'ok',
        text: editingComboId
          ? lang === 'hi'
            ? `"${title.trim()}" स्मार्ट कॉम्बो अपडेट हो गया ✓`
            : `Updated Smart Combo "${title.trim()}" ✓`
          : lang === 'hi'
          ? `नया स्मार्ट कॉम्बो "${title.trim()}" सेव हो गया ✓`
          : `Created Smart Combo "${title.trim()}" ✓`,
      });
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save Smart Combo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#FF8500]" />
            <span>
              {lang === 'hi'
                ? 'स्मार्ट कॉम्बो प्रबंधन (केवल सुपर एडमिन)'
                : 'Smart Combo Management (Super Admin)'}
            </span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
            {lang === 'hi'
              ? 'एक ही या अलग-अलग किराना/रेस्टोरेंट स्टोर से उत्पादों को मिलाकर बंडल बनाएँ। व्यक्तिगत उत्पाद की कीमतें कभी नहीं बदलतीं।'
              : 'Bundle products from one or multiple grocery & restaurant shops into value combos with auto photo collage, live stock protection, and proportional seller revenue split.'}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            if (showForm && !editingComboId) {
              closeForm();
            } else {
              resetForm();
              setAnchorEl(e.currentTarget);
              setShowForm(true);
            }
          }}
          className="px-5 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'hi' ? 'नया स्मार्ट कॉम्बो बनाएँ' : 'Create Smart Combo'}</span>
        </button>
      </div>

      {/* KPI Metrics & Default Commission Config */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[18px] p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
            {lang === 'hi' ? 'प्रकाशित कॉम्बो' : 'Published Combos'}
          </div>
          <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums mt-0.5">
            {analytics.publishedCount} / {evaluatedAllCombos.length}
          </div>
          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
            {analytics.liveCount} {lang === 'hi' ? 'लाइव उपलब्ध' : 'live now'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[18px] p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
            {lang === 'hi' ? 'कॉम्बो ऑर्डर' : 'Combo Orders'}
          </div>
          <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums mt-0.5">
            {analytics.validOrderCount}
          </div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] mt-0.5 tabular-nums">
            {analytics.totalUnitsSold} {lang === 'hi' ? 'यूनिट बिके' : 'units sold'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[18px] p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
            {lang === 'hi' ? 'कॉम्बो राजस्व' : 'Combo Revenue'}
          </div>
          <div className="font-display font-extrabold text-xl text-[#092558] dark:text-white tabular-nums mt-0.5">
            ₹{formatRupeeAmount(analytics.totalRevenue)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
            {lang === 'hi' ? 'सक्रिय ऑर्डर से' : 'Non-cancelled'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-emerald-200 dark:border-emerald-800/60 rounded-[18px] p-3.5">
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            {lang === 'hi' ? 'प्लेटफ़ॉर्म कमीशन' : 'Platform Commission'}
          </div>
          <div className="font-display font-extrabold text-xl text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
            ₹{formatRupeeAmount(analytics.totalCommission)}
          </div>
          <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
            {lang === 'hi' ? 'अर्जित शुल्क' : 'Earned fee'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[18px] p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
            {lang === 'hi' ? 'कुल विक्रेता भुगतान' : 'Net Seller Payouts'}
          </div>
          <div className="font-display font-extrabold text-xl text-[#FF8500] tabular-nums mt-0.5">
            ₹{formatRupeeAmount(analytics.totalSellerPayout)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
            {analytics.sellerRows.length} {lang === 'hi' ? 'स्टोर भागीदार' : 'sellers'}
          </div>
        </div>

        <form
          onSubmit={handleSavePlatformCommission}
          className="bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] rounded-[18px] p-3.5 flex flex-col justify-between gap-1.5"
        >
          <label className="text-[11px] font-bold text-[#092558] dark:text-white flex items-center gap-1">
            <Percent className="w-3 h-3 text-[#FF8500]" />
            <span>{lang === 'hi' ? 'डिफ़ॉल्ट कमीशन %' : 'Default Commission %'}</span>
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={platformRateInput}
              onChange={(e) => setPlatformRateInput(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs font-extrabold text-[#092558] dark:text-white tabular-nums outline-none"
            />
            <button
              type="submit"
              disabled={savingRate}
              className="px-3 py-1.5 rounded-xl bg-[#0A2558] hover:bg-[#071D46] text-white text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
            >
              {savingRate ? '...' : lang === 'hi' ? 'सेव' : 'Save'}
            </button>
          </div>
        </form>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* CREATE / EDIT SMART COMBO POPOVER */}
      <ContextualEditPopover
        isOpen={showForm}
        anchorEl={anchorEl}
        widthPx={780}
        onClose={closeForm}
        title={
          editingComboId
            ? lang === 'hi'
              ? 'स्मार्ट कॉम्बो संपादित करें'
              : 'Edit Smart Combo'
            : lang === 'hi'
            ? 'नया स्मार्ट कॉम्बो बनाएँ'
            : 'Create Smart Combo'
        }
      >
        <form onSubmit={handleSaveCombo} className="space-y-4">
          {/* Titles & Descriptions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कॉम्बो नाम (English)*' : 'Combo Title (English)*'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Family Weekend Feast Combo"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कॉम्बो नाम (हिन्दी)' : 'Combo Title (Hindi)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                placeholder="फैमिली वीकेंड स्पेशल कॉम्बो"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण (English)' : 'Description (English)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Curated multi-shop meal & refreshment bundle"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'विवरण (हिन्दी)' : 'Description (Hindi)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={descriptionHi}
                onChange={(e) => setDescriptionHi(e.target.value)}
                placeholder="एक ही बंडल में शानदार बचत"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>
          </div>

          {/* Optional Custom Image */}
          <div className="space-y-1">
            <ImageUploadField
              lang={lang}
              label={
                lang === 'hi'
                  ? 'कस्टम कॉम्बो इमेज (वैकल्पिक — खाली छोड़ने पर ऑटो कोलाज बनेगा)'
                  : 'Custom Combo Image (Optional — auto-generates product collage if left blank)'
              }
              folder="smart_combos"
              entityKey={editingComboId || 'new_combo'}
              value={imageUrl}
              onChange={setImageUrl}
            />
          </div>

          {/* Multi-Shop Product Selector */}
          <div className="p-3.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#092558] dark:text-white flex items-center gap-1.5">
                <Store className="w-4 h-4 text-[#FF8500]" />
                <span>
                  {lang === 'hi'
                    ? 'किराना व रेस्टोरेंट उत्पाद चुनें (अधिकतम 20 आइटम, 4 रेस्टोरेंट)'
                    : 'Select Products Across Grocery & Restaurants (max 20 items, 4 restaurants)'}
                </span>
              </div>

              <div className="relative sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={lang === 'hi' ? 'प्रोडक्ट या दुकान खोजें...' : 'Search item or shop...'}
                  className="w-full pl-8 pr-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-xs text-[#092558] dark:text-white outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', en: 'All Sources', hi: 'सभी' },
                  { id: 'restaurant', en: 'Restaurants', hi: 'रेस्टोरेंट' },
                  { id: 'grocery', en: 'Packaged Grocery', hi: 'पैकेज्ड किराना' },
                  { id: 'loose_grocery', en: 'Loose Grocery', hi: 'खुला किराना' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    sourceFilter === tab.id
                      ? 'bg-[#0A2558] text-white'
                      : 'bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-[#092558] dark:text-slate-200'
                  }`}
                >
                  {lang === 'hi' ? tab.hi : tab.en}
                </button>
              ))}
            </div>

            <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
              {filteredCatalog.map((prod) => {
                const already = selectedItems.find(
                  (x) =>
                    x.sourceType === prod.sourceType &&
                    x.shopId === prod.shopId &&
                    String(x.productId) === String(prod.productId)
                );
                return (
                  <div
                    key={prod.compositeKey}
                    className={`flex items-center justify-between gap-2 p-2 rounded-xl border text-xs ${
                      already
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/60'
                        : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center shrink-0 overflow-hidden">
                        {prod.imageUrl ? (
                          <img
                            src={prod.imageUrl}
                            alt={prod.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Package className="w-4 h-4 text-[#FF8500]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[#092558] dark:text-white truncate">
                          {lang === 'hi' ? prod.nameHi || prod.name : prod.name}
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-[#94A3B8] flex items-center gap-1.5 flex-wrap tabular-nums">
                          <span className="font-semibold text-[#FF8500] truncate max-w-[110px]">
                            {lang === 'hi' ? prod.shopNameHi || prod.shopName : prod.shopName}
                          </span>
                          <span>· ₹{formatRupeeAmount(prod.unitPrice)}</span>
                          <span
                            className={
                              prod.isLiveSelectable
                                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'text-red-600 dark:text-red-400 font-semibold'
                            }
                          >
                            · {prod.statusNote}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddProductToCombo(prod)}
                      className="px-2.5 py-1 rounded-full bg-[#0A2558] hover:bg-[#071D46] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      {already ? `+1 (${already.qty})` : lang === 'hi' ? 'जोड़ें' : '+ Add'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Selected Items List with Required Quantities */}
            {selectedItems.length > 0 && (
              <div className="pt-2 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-2">
                <div className="text-xs font-extrabold text-[#092558] dark:text-white flex items-center justify-between">
                  <span>
                    {lang === 'hi'
                      ? `कॉम्बो में शामिल उत्पाद (${selectedItems.length})`
                      : `Selected Combo Products (${selectedItems.length})`}
                  </span>
                  <span className="tabular-nums text-[#FF8500]">
                    {lang === 'hi' ? 'मूल योग:' : 'Original Sum:'} ₹
                    {formatRupeeAmount(draftOriginalTotal)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {selectedItems.map((comp, idx) => (
                    <div
                      key={`${comp.sourceType}_${comp.shopId}_${comp.productId}_${idx}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-[#092558] dark:text-white truncate">
                          {lang === 'hi' ? comp.nameHi || comp.name : comp.name}
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-[#94A3B8] tabular-nums">
                          {lang === 'hi' ? comp.shopNameHi || comp.shopName : comp.shopName} · ₹
                          {formatRupeeAmount(comp.unitPrice)} × {comp.qty} = ₹
                          {formatRupeeAmount(comp.unitPrice * comp.qty)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleChangeDraftItemQty(idx, -1)}
                          className="w-6 h-6 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] flex items-center justify-center text-[#092558] dark:text-white cursor-pointer"
                          aria-label="Decrease component quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-extrabold tabular-nums text-[#092558] dark:text-white">
                          {comp.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleChangeDraftItemQty(idx, 1)}
                          className="w-6 h-6 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] flex items-center justify-center text-[#092558] dark:text-white cursor-pointer"
                          aria-label="Increase component quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeDraftItemQty(idx, -comp.qty)}
                          className="p-1.5 rounded-full text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 cursor-pointer"
                          aria-label="Remove product from combo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pricing, Savings & Commission Override */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'मूल कुल कीमत (₹)' : 'Original Total (₹)'}
              </label>
              <div className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-slate-100 dark:bg-[#182235] text-sm font-extrabold text-[#092558] dark:text-white tabular-nums">
                ₹{formatRupeeAmount(draftOriginalTotal)}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कॉम्बो कीमत (₹)*' : 'Combo Price (₹)*'}
              </label>
              <input
                type="number"
                required
                min={1}
                max={100000}
                step="any"
                value={comboPriceInput}
                onChange={(e) => setComboPriceInput(e.target.value)}
                placeholder="199"
                className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-extrabold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'कमीशन % (वैकल्पिक)' : 'Commission Override %'}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={commissionOverrideInput}
                onChange={(e) => setCommissionOverrideInput(e.target.value)}
                placeholder={`Default ${storeSettings.platformCommissionRate ?? 10}%`}
                className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-xs font-bold text-[#092558] dark:text-white tabular-nums outline-none"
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
                value={sortOrderInput}
                onChange={(e) => setSortOrderInput(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none"
              />
            </div>
          </div>

          {/* Savings & Multi-Shop Revenue Split Preview */}
          {selectedItems.length > 0 && parsedComboPrice > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-3 space-y-2">
                <div className="text-xs font-extrabold text-emerald-900 dark:text-emerald-300 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'hi' ? 'ग्राहक बचत व राजस्व विभाजन' : 'Savings & Seller Split Preview'}
                    </span>
                  </span>
                  {draftSavings.savingsAmount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold tabular-nums">
                      Save ₹{formatRupeeAmount(draftSavings.savingsAmount)} ({draftSavings.discountPercent}% OFF)
                    </span>
                  )}
                </div>

                {draftSellerAllocations.length > 0 && (
                  <div className="space-y-1.5">
                    {draftSellerAllocations.map((alloc) => (
                      <div
                        key={alloc.shopId}
                        className="flex items-center justify-between gap-2 text-[11px] bg-white dark:bg-[#131C2E] rounded-xl px-2.5 py-1.5 border border-emerald-200/70 dark:border-emerald-800/40 tabular-nums"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#092558] dark:text-white truncate">
                            {alloc.shopName}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                            Orig ₹{formatRupeeAmount(alloc.grossOriginalAmount)} · Comm {alloc.commissionRate}% (₹
                            {formatRupeeAmount(alloc.commissionAmount)})
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-extrabold text-[#092558] dark:text-white">
                            Share ₹{formatRupeeAmount(alloc.allocatedComboRevenue)}
                          </div>
                          <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                            Net ₹{formatRupeeAmount(alloc.netSellerEarnings)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {draftEvaluatedPreview && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                    {lang === 'hi' ? 'लाइव कार्ड प्रीव्यू' : 'Live Customer Card Preview'}
                  </div>
                  <div className="max-w-[320px]">
                    <SmartComboCard
                      lang={lang}
                      evaluated={draftEvaluatedPreview}
                      cartQty={0}
                      onAdd={() => {}}
                      onChangeQty={() => {}}
                      compact
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {formError && (
            <p className="text-xs font-semibold px-3 py-2 rounded-2xl border bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50 text-red-800 dark:text-red-300">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAE4D8] dark:border-[#22304A]">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{lang === 'hi' ? 'स्टोर पर प्रकाशित करें (Publish)' : 'Publish to Storefront'}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#092558] dark:accent-[#D4A44A]"
                />
                <span>{lang === 'hi' ? 'सक्रिय है (Active)' : 'Active'}</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-slate-600 dark:text-[#94A3B8] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#233E75] dark:border dark:border-[#D4A44A]/70 text-white font-display font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? lang === 'hi'
                    ? 'सेव हो रहा है...'
                    : 'Saving...'
                  : editingComboId
                  ? lang === 'hi'
                    ? 'कॉम्बो अपडेट करें'
                    : 'Update Smart Combo'
                  : lang === 'hi'
                  ? 'कॉम्बो सेव करें'
                  : 'Save Smart Combo'}
              </button>
            </div>
          </div>
        </form>
      </ContextualEditPopover>

      {/* SMART COMBOS LIST */}
      {evaluatedAllCombos.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-[#FF8500] mx-auto" />
          <div className="font-display font-bold text-sm text-[#092558] dark:text-white">
            {lang === 'hi'
              ? 'अभी कोई स्मार्ट कॉम्बो नहीं बनाया गया है।'
              : 'No Smart Combos created yet.'}
          </div>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] max-w-md mx-auto">
            {lang === 'hi'
              ? 'ऊपर "नया स्मार्ट कॉम्बो बनाएँ" बटन दबाएँ और किराना व रेस्टोरेंट उत्पादों को मिलाकर आकर्षक बंडल ऑफ़र तैयार करें।'
              : 'Click "Create Smart Combo" above to bundle items from one or multiple shops and publish value deals.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {evaluatedAllCombos.map((ev) => {
            const c = ev.combo;
            const stats = analytics.perCombo.get(c.comboId);
            const isEditing = showForm && editingComboId === c.comboId;
            const isCardBusy = busyCardId === c.comboId;
            return (
              <div
                key={c.comboId}
                data-admin-card="smart_combo"
                className={`border rounded-[20px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isEditing
                    ? 'border-[#092558] dark:border-[#D4A44A] ring-2 ring-[#092558]/20 bg-[#FAF6EF] dark:bg-[#182235]'
                    : ev.isLiveAvailable
                    ? 'bg-white dark:bg-[#131C2E] border-emerald-300 dark:border-emerald-700/60'
                    : 'bg-white dark:bg-[#131C2E] border-[#EAE4D8] dark:border-[#22304A]'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="w-24 h-20 rounded-2xl border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden shrink-0">
                    <SmartComboCollage
                      customImageUrl={c.imageUrl}
                      collageImages={ev.collageImages}
                      title={c.title}
                      fallbackCount={ev.items.length}
                    />
                  </div>

                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#092558] text-[#FFBF24] text-[10px] font-extrabold uppercase tracking-wider">
                        SMART COMBO
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                          c.isPublished
                            ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700/60 text-blue-800 dark:text-blue-300'
                            : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {c.isPublished ? 'Published' : 'Draft'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                          c.isActive
                            ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300'
                            : 'bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Paused'}
                      </span>
                      {ev.isLiveAvailable ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold">
                          Live on Storefront
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Auto-Hidden
                        </span>
                      )}
                      {ev.discountPercent > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold tabular-nums">
                          {ev.discountPercent}% OFF · Save ₹{formatRupeeAmount(ev.savingsAmount)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
                        {lang === 'hi' ? c.titleHi || c.title : c.title}
                      </span>
                      <span className="font-display font-extrabold text-sm text-[#FF8500] tabular-nums">
                        ₹{formatRupeeAmount(ev.comboPrice)}
                      </span>
                      <span className="text-xs line-through text-slate-400 tabular-nums">
                        ₹{formatRupeeAmount(ev.liveOriginalTotalPrice)}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] flex flex-wrap gap-x-2.5 gap-y-0.5">
                      {ev.items.map((it, idx) => (
                        <span key={`${it.shopId}_${it.productId}_${idx}`}>
                          • {it.qty}× {lang === 'hi' ? it.nameHi || it.name : it.name} (
                          {lang === 'hi' ? it.shopNameHi || it.shopName : it.shopName})
                        </span>
                      ))}
                    </div>

                    {ev.unavailableReasons.length > 0 && (
                      <div className="text-[11px] font-semibold text-red-700 dark:text-red-400">
                        {ev.unavailableReasons.join(' · ')}
                      </div>
                    )}

                    <div className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] flex flex-wrap gap-3 tabular-nums">
                      <span>
                        {stats ? `${stats.orderCount} orders · ${stats.unitsSold} sold` : '0 orders yet'}
                      </span>
                      {stats && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                          Revenue: ₹{formatRupeeAmount(stats.revenue)}
                        </span>
                      )}
                      {ev.maxPurchasableQty !== null && (
                        <span>Max stock cap: {ev.maxPurchasableQty} combos</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={isCardBusy}
                    onClick={async () => {
                      setBusyCardId(c.comboId);
                      try {
                        await toggleSmartComboPublishAdmin(c.comboId, !c.isPublished);
                      } finally {
                        setBusyCardId(null);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                      c.isPublished
                        ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700/60 text-blue-800 dark:text-blue-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {c.isPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{c.isPublished ? 'Published' : 'Draft'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isCardBusy}
                    onClick={async () => {
                      setBusyCardId(c.comboId);
                      try {
                        await toggleSmartComboActiveAdmin(c.comboId, !c.isActive);
                      } finally {
                        setBusyCardId(null);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                      c.isActive
                        ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200'
                        : 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {c.isActive ? 'Pause' : 'Activate'}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => openEditCombo(ev, e)}
                    className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] hover:bg-[#FAF6EF] dark:hover:bg-[#22304A] text-xs font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'बदलें' : 'Edit'}</span>
                  </button>

                  {confirmDeleteId === c.comboId ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isCardBusy}
                        onClick={async () => {
                          setBusyCardId(c.comboId);
                          try {
                            await deleteSmartComboAdmin(c.comboId);
                            setConfirmDeleteId(null);
                          } catch {
                            setFeedback({
                              type: 'err',
                              text: 'Failed to delete Smart Combo.',
                            });
                          } finally {
                            setBusyCardId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-full bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'हटाएँ' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                      >
                        {lang === 'hi' ? 'नहीं' : 'No'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(c.comboId)}
                      className="p-2 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#182235] hover:bg-red-50 dark:hover:bg-red-900/30 text-red-700 dark:text-red-400 cursor-pointer"
                      aria-label="Delete Smart Combo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Seller-Wise Smart Combo Earnings & Commission Breakdown Table */}
      {analytics.sellerRows.length > 0 && (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
            <BarChart3 className="w-4 h-4 text-[#FF8500]" />
            <span>
              {lang === 'hi'
                ? 'विक्रेता-वार स्मार्ट कॉम्बो आय व कमीशन विवरण'
                : 'Seller-Wise Smart Combo Earnings & Commission Breakdown'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#EAE4D8] dark:border-[#22304A] text-slate-500 dark:text-[#94A3B8]">
                  <th className="py-2 pr-3 font-bold">
                    {lang === 'hi' ? 'दुकान / रेस्टोरेंट' : 'Shop / Restaurant'}
                  </th>
                  <th className="py-2 px-3 font-bold text-right">
                    {lang === 'hi' ? 'मूल मूल्य' : 'Gross Original'}
                  </th>
                  <th className="py-2 px-3 font-bold text-right">
                    {lang === 'hi' ? 'कॉम्बो हिस्सा' : 'Allocated Share'}
                  </th>
                  <th className="py-2 px-3 font-bold text-right">
                    {lang === 'hi' ? 'कमीशन' : 'Platform Commission'}
                  </th>
                  <th className="py-2 pl-3 font-bold text-right">
                    {lang === 'hi' ? 'शुद्ध विक्रेता आय' : 'Net Seller Payout'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {analytics.sellerRows.map((row) => (
                  <tr
                    key={row.shopId}
                    className="border-b border-[#EAE4D8]/60 dark:border-[#22304A]/60 text-[#092558] dark:text-slate-100"
                  >
                    <td className="py-2 pr-3 font-bold">{row.shopName}</td>
                    <td className="py-2 px-3 text-right">₹{formatRupeeAmount(row.grossOriginal)}</td>
                    <td className="py-2 px-3 text-right font-bold">
                      ₹{formatRupeeAmount(row.allocatedRevenue)}
                    </td>
                    <td className="py-2 px-3 text-right text-amber-700 dark:text-amber-400">
                      ₹{formatRupeeAmount(row.commissionAmount)}
                    </td>
                    <td className="py-2 pl-3 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                      ₹{formatRupeeAmount(row.netEarnings)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
