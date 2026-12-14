import React, { useState } from 'react';
import { Check, Layers, Package, ShoppingBag, Sparkles, Store } from 'lucide-react';
import type { LangCode } from '../contexts/AuthContext';
import type { EvaluatedSmartCombo } from '../data/smartComboData';
import { formatRupeeAmount } from '../utils/displayPrice';

interface SmartComboCardProps {
  lang: LangCode;
  evaluated: EvaluatedSmartCombo;
  cartQty: number;
  onAdd: (comboId: string) => void;
  onChangeQty: (comboId: string, delta: number) => void;
  compact?: boolean;
}

export const SmartComboCollage = React.memo(function SmartComboCollage({
  customImageUrl,
  collageImages,
  title,
  fallbackCount,
}: {
  customImageUrl?: string;
  collageImages: string[];
  title: string;
  fallbackCount: number;
}) {
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const validCustom = Boolean(customImageUrl && !brokenUrls[customImageUrl]);
  const validCollage = collageImages.filter((u) => Boolean(u && !brokenUrls[u])).slice(0, 4);

  const markBroken = (url: string) => {
    setBrokenUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  if (validCustom && customImageUrl) {
    return (
      <img
        src={customImageUrl}
        alt={title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => markBroken(customImageUrl)}
        className="w-full h-full object-cover"
      />
    );
  }

  if (validCollage.length === 0) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#FAF6EF] via-[#F7EEDB] to-[#FFE4B8] dark:from-[#0C1322] dark:to-[#182848] flex flex-col items-center justify-center gap-1.5 text-[#092558] dark:text-[#FFBF24]">
        <Layers className="w-8 h-8 text-[#FF8500]" />
        <span className="text-[11px] font-bold">
          {fallbackCount} {fallbackCount === 1 ? 'Item' : 'Items'} Bundle
        </span>
      </div>
    );
  }

  if (validCollage.length === 1) {
    return (
      <div className="w-full h-full bg-[#FAF6EF] dark:bg-[#0C1322] p-2 flex items-center justify-center">
        <img
          src={validCollage[0]}
          alt={title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => markBroken(validCollage[0])}
          className="w-full h-full object-contain rounded-lg"
        />
      </div>
    );
  }

  if (validCollage.length === 2) {
    return (
      <div className="w-full h-full grid grid-cols-2 gap-1 p-1.5 bg-[#FAF6EF] dark:bg-[#0C1322]">
        {validCollage.map((url, idx) => (
          <div
            key={`${url}-${idx}`}
            className="w-full h-full rounded-lg bg-white dark:bg-[#131C2E] border border-[#EAE4D8]/80 dark:border-[#22304A] p-1 flex items-center justify-center overflow-hidden"
          >
            <img
              src={url}
              alt={`${title} item ${idx + 1}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => markBroken(url)}
              className="w-full h-full object-contain"
            />
          </div>
        ))}
      </div>
    );
  }

  if (validCollage.length === 3) {
    return (
      <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-1 p-1.5 bg-[#FAF6EF] dark:bg-[#0C1322]">
        <div className="row-span-2 rounded-lg bg-white dark:bg-[#131C2E] border border-[#EAE4D8]/80 dark:border-[#22304A] p-1 flex items-center justify-center overflow-hidden">
          <img
            src={validCollage[0]}
            alt={`${title} item 1`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => markBroken(validCollage[0])}
            className="w-full h-full object-contain"
          />
        </div>
        {validCollage.slice(1, 3).map((url, idx) => (
          <div
            key={`${url}-${idx}`}
            className="rounded-lg bg-white dark:bg-[#131C2E] border border-[#EAE4D8]/80 dark:border-[#22304A] p-1 flex items-center justify-center overflow-hidden"
          >
            <img
              src={url}
              alt={`${title} item ${idx + 2}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => markBroken(url)}
              className="w-full h-full object-contain"
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-1 p-1.5 bg-[#FAF6EF] dark:bg-[#0C1322]">
      {validCollage.slice(0, 4).map((url, idx) => (
        <div
          key={`${url}-${idx}`}
          className="rounded-lg bg-white dark:bg-[#131C2E] border border-[#EAE4D8]/80 dark:border-[#22304A] p-1 flex items-center justify-center overflow-hidden"
        >
          <img
            src={url}
            alt={`${title} item ${idx + 1}`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => markBroken(url)}
            className="w-full h-full object-contain"
          />
        </div>
      ))}
    </div>
  );
});

export const SmartComboCard = React.memo(function SmartComboCard({
  lang,
  evaluated,
  cartQty,
  onAdd,
  onChangeQty,
  compact = false,
}: SmartComboCardProps) {
  const {
    combo,
    items,
    liveOriginalTotalPrice,
    comboPrice,
    savingsAmount,
    discountPercent,
    maxPurchasableQty,
    isLiveAvailable,
  } = evaluated;

  const title = lang === 'hi' ? combo.titleHi || combo.title : combo.title;
  const description =
    lang === 'hi'
      ? combo.descriptionHi || combo.description
      : combo.description || combo.descriptionHi;

  const uniqueShops = Array.from(
    new Set(
      items.map((it) =>
        lang === 'hi' ? it.shopNameHi || it.shopName : it.shopName
      )
    )
  );

  const reachedStockCap = maxPurchasableQty !== null && cartQty >= maxPurchasableQty;

  return (
    <article className="bg-white dark:bg-[#131C2E] rounded-[22px] border-2 border-[#FFD9AE] dark:border-[#63502A] hover:border-[#FF8500] shadow-[0_8px_22px_rgba(9,37,88,0.08)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] overflow-hidden flex flex-col justify-between transition-all">
      <div>
        {/* Media / Auto Collage */}
        <div className="p-2.5 pb-0">
          <div
            className={`relative w-full ${
              compact ? 'aspect-[16/10]' : 'aspect-[16/10]'
            } rounded-[16px] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden bg-[#FAF6EF] dark:bg-[#0C1322]`}
          >
            <SmartComboCollage
              customImageUrl={combo.imageUrl}
              collageImages={evaluated.collageImages}
              title={title}
              fallbackCount={items.length}
            />

            {/* SMART COMBO Label */}
            <div className="absolute top-2 left-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#092558] text-[#FFBF24] text-[10px] font-extrabold uppercase tracking-wider shadow-md border border-white/15">
              <Sparkles className="w-3 h-3 text-[#FF8500]" />
              <span>SMART COMBO</span>
            </div>

            {discountPercent > 0 && (
              <div className="absolute top-2 right-2 px-2 py-1 rounded-md bg-[#16A34A] text-white text-[10px] font-extrabold tabular-nums shadow-md">
                {discountPercent}% OFF
              </div>
            )}

            {uniqueShops.length > 1 && (
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-white/95 dark:bg-[#131C2E]/95 border border-[#EAE4D8] dark:border-[#22304A] text-[10px] font-bold text-[#092558] dark:text-white inline-flex items-center gap-1 shadow-sm">
                <Store className="w-3 h-3 text-[#FF8500]" />
                <span>
                  {uniqueShops.length} {lang === 'hi' ? 'स्टोर बंडल' : 'Shops Bundle'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Title & Included Products */}
        <div className="px-3.5 pt-3 pb-2 space-y-2">
          <div>
            <h3 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white leading-snug">
              {title}
            </h3>
            {description && (
              <p className="text-[11px] text-[#64748B] dark:text-slate-300 mt-0.5 line-clamp-2">
                {description}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] p-2.5 space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400 flex items-center justify-between">
              <span className="inline-flex items-center gap-1">
                <Package className="w-3 h-3 text-[#FF8500]" />
                <span>
                  {lang === 'hi'
                    ? `शामिल आइटम्स (${items.length})`
                    : `Includes ${items.length} ${items.length === 1 ? 'item' : 'items'}`}
                </span>
              </span>
              {maxPurchasableQty !== null && maxPurchasableQty <= 5 && maxPurchasableQty > 0 && (
                <span className="text-[#FF8500] tabular-nums">
                  {lang === 'hi' ? `केवल ${maxPurchasableQty} शेष` : `Only ${maxPurchasableQty} left`}
                </span>
              )}
            </div>

            <ul className="space-y-1">
              {items.map((comp, idx) => {
                const itemName = lang === 'hi' ? comp.nameHi || comp.name : comp.name;
                const shopLabel =
                  lang === 'hi' ? comp.shopNameHi || comp.shopName : comp.shopName;
                return (
                  <li
                    key={`${comp.shopId}_${comp.productId}_${idx}`}
                    className="flex items-start justify-between gap-2 text-[11px] leading-snug"
                  >
                    <span className="inline-flex items-start gap-1.5 min-w-0 text-[#092558] dark:text-slate-100 font-semibold">
                      <Check className="w-3 h-3 text-[#16A34A] shrink-0 mt-0.5" />
                      <span className="truncate">
                        {comp.qty}× {itemName}
                      </span>
                    </span>
                    <span className="text-[10px] font-bold text-[#FF8500] shrink-0">
                      {shopLabel}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Pricing + Cart Action */}
      <div className="px-3.5 pb-3.5 pt-1 space-y-2.5">
        <div className="flex items-end justify-between gap-2 tabular-nums">
          <div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-display font-extrabold text-lg sm:text-xl text-[#092558] dark:text-white">
                ₹{formatRupeeAmount(comboPrice)}
              </span>
              {liveOriginalTotalPrice > comboPrice && (
                <span className="text-xs line-through text-[#64748B] dark:text-slate-400">
                  ₹{formatRupeeAmount(liveOriginalTotalPrice)}
                </span>
              )}
            </div>
            {savingsAmount > 0 && (
              <div className="text-[11px] font-extrabold text-[#15803D] dark:text-[#22C55E]">
                {lang === 'hi'
                  ? `₹${formatRupeeAmount(savingsAmount)} की सीधी बचत`
                  : `You save ₹${formatRupeeAmount(savingsAmount)}`}
              </div>
            )}
          </div>
        </div>

        {!isLiveAvailable ? (
          <div className="w-full h-10 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold flex items-center justify-center">
            {lang === 'hi' ? 'अभी उपलब्ध नहीं' : 'Currently Unavailable'}
          </div>
        ) : cartQty > 0 ? (
          <div className="w-full h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-between px-3 shadow-sm">
            <button
              type="button"
              onClick={() => onChangeQty(combo.comboId, -1)}
              className="w-8 h-8 rounded-full hover:bg-white/15 font-extrabold text-base flex items-center justify-center cursor-pointer"
              aria-label="Decrease combo quantity"
            >
              −
            </button>
            <span className="text-xs sm:text-sm font-extrabold tabular-nums">
              {cartQty} {lang === 'hi' ? 'कार्ट में' : 'in cart'}
            </span>
            <button
              type="button"
              disabled={reachedStockCap}
              onClick={() => onChangeQty(combo.comboId, 1)}
              className="w-8 h-8 rounded-full hover:bg-white/15 font-extrabold text-base flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Increase combo quantity"
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAdd(combo.comboId)}
            className="w-full h-10 rounded-full bg-[#0A2558] hover:bg-[#071D46] dark:bg-[#1B3261] dark:hover:bg-[#24407A] border border-transparent dark:border-[#D4A44A]/40 text-white font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors"
          >
            <ShoppingBag className="w-4 h-4 text-[#FFBF24]" />
            <span>{lang === 'hi' ? 'स्मार्ट कॉम्बो जोड़ें +' : 'Add Combo +'}</span>
          </button>
        )}
      </div>
    </article>
  );
});
