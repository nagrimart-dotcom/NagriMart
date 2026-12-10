import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Heart, Plus, ShoppingBag } from 'lucide-react';
import type { LangCode } from '../contexts/AuthContext';
import type { LooseGroceryItem } from '../contexts/StoreConfigContext';
import {
  calculateLoosePrice,
  formatLoosePrice,
  formatLooseQuantityLabel,
  getCompatibleInputUnits,
  LooseUnit,
} from '../data/looseGroceryData';

interface LooseGroceryCardProps {
  lang: LangCode;
  item: LooseGroceryItem;
  photo?: string;
  isBrokenImage: boolean;
  isWishlisted: boolean;
  inCartPackCount: number;
  compact?: boolean;
  onImageClick: () => void;
  onImageError: () => void;
  onToggleWishlist: () => void;
  onAddToCart: (selectedQty: number, selectedUnit: LooseUnit) => void;
}

export const LooseGroceryCard = React.memo(function LooseGroceryCard({
  lang,
  item,
  photo,
  isBrokenImage,
  isWishlisted,
  inCartPackCount,
  compact = false,
  onImageClick,
  onImageError,
  onToggleWishlist,
  onAddToCart,
}: LooseGroceryCardProps) {
  const defaultPreset = useMemo(() => {
    return (
      item.presets.find((p) => p.qty === 1 && p.unit === item.unit) ||
      item.presets[Math.min(1, item.presets.length - 1)] ||
      item.presets[0] || { label: `1 ${item.unit}`, qty: 1, unit: item.unit }
    );
  }, [item.presets, item.unit]);

  const compatibleUnits = useMemo(
    () => getCompatibleInputUnits(item.unit),
    [item.unit]
  );

  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(() => {
    const idx = item.presets.findIndex(
      (p) => p.qty === defaultPreset.qty && p.unit === defaultPreset.unit
    );
    return idx >= 0 ? idx : 0;
  });
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customQtyStr, setCustomQtyStr] = useState<string>(() =>
    item.unit === 'kg' ? '750' : item.unit === 'L' ? '750' : '1'
  );
  const [customUnit, setCustomUnit] = useState<LooseUnit>(() => compatibleUnits[0]);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  // Keep customUnit aligned if Super Admin switches item base unit (e.g. kg -> pcs)
  useEffect(() => {
    if (!compatibleUnits.includes(customUnit)) {
      setCustomUnit(compatibleUnits[0]);
      setCustomQtyStr('1');
    }
  }, [compatibleUnits, customUnit]);

  // Keep selectedPresetIdx in bounds if presets change
  useEffect(() => {
    if (selectedPresetIdx >= item.presets.length) {
      setSelectedPresetIdx(0);
    }
  }, [item.presets.length, selectedPresetIdx]);

  const activePreset = item.presets[selectedPresetIdx] || defaultPreset;
  const parsedCustomQty = Number(customQtyStr);
  const activeQty = isCustomMode
    ? Number.isFinite(parsedCustomQty) && parsedCustomQty > 0
      ? parsedCustomQty
      : 0
    : activePreset.qty;
  const activeUnit = isCustomMode ? customUnit : activePreset.unit;

  const totalPrice = useMemo(
    () => calculateLoosePrice(item.price, item.unit, activeQty, activeUnit),
    [item.price, item.unit, activeQty, activeUnit]
  );

  const isAvailable = item.available && item.enabled;
  const hasDiscount =
    item.discountPrice !== undefined && item.discountPrice < item.regularPrice;

  const primaryName = lang === 'hi' ? item.nh || item.n : item.n;
  const secondaryName = lang === 'hi' ? item.n : item.nh;

  const handleAdd = () => {
    if (!isAvailable || activeQty <= 0) return;
    onAddToCart(activeQty, activeUnit);
    setJustAdded(true);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      addedTimerRef.current = null;
      setJustAdded(false);
    }, 1100);
  };

  return (
    <article
      className={`bg-white rounded-2xl border shadow-[0_6px_16px_rgba(16,45,99,0.06)] overflow-hidden flex flex-col justify-between transition-colors ${
        isAvailable
          ? 'border-[#EADFCB]'
          : 'border-red-200 bg-red-50/25 opacity-85'
      }`}
    >
      <div>
        {/* Product Image + Wishlist + Status Badge */}
        <div
          className={`relative w-full bg-[#FFF8F0] border-b border-[#EADFCB]/60 overflow-hidden ${
            compact ? 'aspect-[4/3]' : 'aspect-[16/10]'
          }`}
        >
          <button
            type="button"
            onClick={onImageClick}
            aria-label={`${item.n}${item.nh ? ` (${item.nh})` : ''}`}
            className="w-full h-full flex items-center justify-center p-2 cursor-pointer"
          >
            {photo && !isBrokenImage ? (
              <img
                src={photo}
                alt={primaryName}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className={`w-full h-full object-contain rounded-lg ${
                  isAvailable ? '' : 'grayscale opacity-60'
                }`}
              />
            ) : (
              <div className="w-full h-full rounded-xl bg-gradient-to-br from-[#FFF8F0] to-[#FFEAD0] flex flex-col items-center justify-center text-[#102D63]/50 gap-1">
                <ShoppingBag className="w-6 h-6 text-[#FF8500]" />
                <span className="text-[10px] font-bold text-[#777777]">
                  {lang === 'hi' ? 'फोटो देखें' : 'Tap for photo'}
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist();
            }}
            aria-label={
              isWishlisted
                ? lang === 'hi'
                  ? 'विशलिस्ट से हटाएँ'
                  : 'Remove from wishlist'
                : lang === 'hi'
                ? 'विशलिस्ट में जोड़ें'
                : 'Add to wishlist'
            }
            className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-white/95 shadow-sm border border-[#EADFCB]/70 flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                isWishlisted ? 'fill-rose-500 text-rose-500' : 'text-[#777777]'
              }`}
            />
          </button>

          {!isAvailable ? (
            <div className="absolute inset-x-0 bottom-0 bg-red-700/90 text-white text-[10px] font-bold text-center py-0.5 px-1">
              {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
            </div>
          ) : inCartPackCount > 0 ? (
            <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#218838] text-white text-[10px] font-extrabold shadow-sm tabular-nums">
              {inCartPackCount} {lang === 'hi' ? 'कार्ट में' : 'in cart'}
            </div>
          ) : null}
        </div>

        {/* Name (English + Hindi) & Rate Per Unit */}
        <div className={`${compact ? 'p-2.5 pb-1.5' : 'p-3.5 pb-2'} space-y-1`}>
          <div className="min-w-0">
            <h3
              className={`font-display font-bold text-[#10254A] leading-snug line-clamp-1 ${
                compact ? 'text-[13px]' : 'text-[15px]'
              }`}
            >
              {primaryName}
            </h3>
            {secondaryName && (
              <div className="text-[11px] font-semibold text-[#666666] truncate">
                {secondaryName}
              </div>
            )}
          </div>

          <div className="flex items-baseline gap-1.5 flex-wrap tabular-nums">
            <span
              className={`font-extrabold text-[#092C68] ${
                compact ? 'text-xs' : 'text-sm'
              }`}
            >
              ₹{formatLoosePrice(item.price)} / {item.unit}
            </span>
            {hasDiscount && (
              <span className="text-[11px] line-through text-[#888888]">
                ₹{formatLoosePrice(item.regularPrice)}/{item.unit}
              </span>
            )}
          </div>

          {item.stockNote && (
            <div className="text-[11px] font-medium text-[#1685E8] truncate">
              {item.stockNote}
            </div>
          )}
        </div>
      </div>

      {/* Weight / Quantity Selector + Auto Price + Add to Cart */}
      <div className={`${compact ? 'p-2.5 pt-1' : 'p-3.5 pt-1.5'} space-y-2`}>
        {/* Preset Quantity Chips + Custom Toggle */}
        <div className="flex flex-wrap gap-1">
          {item.presets.map((preset, idx) => {
            const active = !isCustomMode && selectedPresetIdx === idx;
            return (
              <button
                key={`${preset.qty}_${preset.unit}`}
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  setIsCustomMode(false);
                  setSelectedPresetIdx(idx);
                }}
                className={`px-2 py-1 rounded-lg font-bold tabular-nums transition-colors cursor-pointer disabled:opacity-50 ${
                  compact ? 'text-[10px]' : 'text-[11px]'
                } ${
                  active
                    ? 'bg-[#092C68] text-white shadow-xs'
                    : 'bg-[#FFF8F0] border border-[#EADFCB] text-[#10254A] hover:border-[#092C68]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            disabled={!isAvailable}
            onClick={() => setIsCustomMode((prev) => !prev)}
            className={`px-2 py-1 rounded-lg font-bold transition-colors cursor-pointer disabled:opacity-50 ${
              compact ? 'text-[10px]' : 'text-[11px]'
            } ${
              isCustomMode
                ? 'bg-[#FF8500] text-white shadow-xs'
                : 'bg-white border border-dashed border-[#FF8500] text-[#FF8500] hover:bg-[#FFF7E9]'
            }`}
          >
            {lang === 'hi' ? 'कस्टम' : 'Custom'}
          </button>
        </div>

        {/* Custom Quantity Input */}
        {isCustomMode && isAvailable && (
          <div className="flex items-center gap-1.5 bg-[#FFF8F0] border border-[#EADFCB] rounded-xl p-1.5">
            <input
              type="number"
              min="0.01"
              max="500"
              step="any"
              value={customQtyStr}
              onChange={(e) => setCustomQtyStr(e.target.value)}
              aria-label={lang === 'hi' ? 'मात्रा दर्ज करें' : 'Enter custom quantity'}
              placeholder="Qty"
              className="w-full min-w-0 px-2 py-1 rounded-lg bg-white border border-[#EADFCB] text-xs font-bold text-[#092C68] tabular-nums outline-none focus:border-[#092C68]"
            />
            <select
              value={customUnit}
              onChange={(e) => setCustomUnit(e.target.value as LooseUnit)}
              aria-label={lang === 'hi' ? 'इकाई चुनें' : 'Select measurement unit'}
              className="px-1.5 py-1 rounded-lg bg-white border border-[#EADFCB] text-xs font-bold text-[#092C68] outline-none shrink-0"
            >
              {compatibleUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Live Total Price Row + Add Button */}
        {!isAvailable ? (
          <div className="w-full py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold text-center">
            {lang === 'hi' ? 'उपलब्ध नहीं' : 'Unavailable'}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-[#FFF8F0] border border-[#EADFCB]/80 text-xs tabular-nums">
              <span className="text-[#666666] font-semibold truncate">
                {activeQty > 0
                  ? formatLooseQuantityLabel(activeQty, activeUnit)
                  : lang === 'hi'
                  ? 'मात्रा चुनें'
                  : 'Enter qty'}
              </span>
              <span className="font-display font-extrabold text-[#092C68] shrink-0">
                ₹{formatLoosePrice(totalPrice)}
              </span>
            </div>

            <button
              type="button"
              disabled={activeQty <= 0}
              onClick={handleAdd}
              className={`w-full h-9 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed ${
                justAdded
                  ? 'bg-[#218838] text-white'
                  : 'bg-[#102D63] hover:bg-[#173C78] active:scale-[0.98] text-white'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'जुड़ गया' : 'Added'}</span>
                </>
              ) : (
                <>
                  <span>
                    {lang === 'hi' ? 'कार्ट में जोड़ें' : 'Add'} · ₹
                    {formatLoosePrice(totalPrice)}
                  </span>
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </article>
  );
});
