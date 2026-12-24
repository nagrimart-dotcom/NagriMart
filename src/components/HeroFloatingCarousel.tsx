import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import type { LangCode } from '../contexts/AuthContext';
import heroFoodImgFallback from '../assets/images/hero_food_grocery_3d_1796461809036.jpg';
import { MASCOT_IMAGES } from './MascotWidgets';

export interface HeroCarouselSlide {
  id: string;
  webpSrc: string;
  fallbackSrc: string;
  altEn: string;
  altHi: string;
  fit: 'cover' | 'contain-ambient' | 'mascot-banner';
  ambientBgClass: string;
  caption?: string;
}

const HERO_CAROUSEL_SLIDES: HeroCarouselSlide[] = [
  {
    id: 'burger-and-grocery',
    webpSrc: '/assets/hero/slide-burger-grocery.webp',
    fallbackSrc: heroFoodImgFallback,
    altEn: 'Fresh burger, cold drink, and NagriMart grocery bag with vegetables',
    altHi: 'बर्गर, ड्रिंक और ताज़ी सब्ज़ियों से भरा नागरी मार्ट ग्रॉसरी बैग',
    fit: 'cover',
    ambientBgClass: 'bg-[#FFF3DC] dark:bg-[#131C2E]',
  },
  {
    id: 'local-veg-restaurants',
    webpSrc: '/assets/hero/slide-restaurants-veg.webp',
    fallbackSrc: '/assets/aistudio/1797077356294_4dcc813d.png',
    altEn: '100% pure vegetarian restaurant meals from Foody Villa and The Second Wife on Nagri Mart',
    altHi: 'फूडी विला और द सेकंड वाइफ से 100% शुद्ध शाकाहारी रेस्टोरेंट भोजन',
    fit: 'contain-ambient',
    ambientBgClass: 'bg-[#F5EFE3] dark:bg-[#182235]',
  },
  {
    id: 'fresh-grocery-bakery',
    webpSrc: '/assets/hero/slide-grocery-fresh.webp',
    fallbackSrc: '/assets/aistudio/1797077377470_72c5fdaa.png',
    altEn: 'Nagri Mart neighborhood grocery shopping with fresh bread, fruits, spices, and grains',
    altHi: 'नागरी मार्ट से ताज़ी ब्रेड, फल, मसाले और दैनिक किराना शॉपिंग',
    fit: 'contain-ambient',
    ambientBgClass: 'bg-[#F3EDE2] dark:bg-[#182235]',
  },
  {
    id: 'fresh-fruits-vegetables',
    webpSrc: '/assets/hero/slide-fruits-vegetables.webp',
    fallbackSrc: '/assets/aistudio/1797076357346_fd4d9429.png',
    altEn: 'Fresh vegetables, fruits, pulses, rice, and cooking essentials on Nagri Mart',
    altHi: 'ताज़ी सब्ज़ियाँ, फल, दालें, चावल और रसोई का ज़रूरी सामान',
    fit: 'contain-ambient',
    ambientBgClass: 'bg-[#F2ECE0] dark:bg-[#182235]',
  },
  {
    id: 'milk-dairy-essentials',
    webpSrc: '/assets/hero/slide-milk-dairy.webp',
    fallbackSrc: '/assets/nagri/cat_grocery_milk_dairy.jpg',
    altEn: 'Fresh milk, dairy products, and daily essentials available on Nagri Mart',
    altHi: 'ताज़ा दूध, डेयरी उत्पाद और रोज़मर्रा की ज़रूरी वस्तुएँ',
    fit: 'cover',
    ambientBgClass: 'bg-[#EEF1F5] dark:bg-[#131C2E]',
  },
  {
    id: 'mascot-namaste',
    webpSrc: MASCOT_IMAGES.hello,
    fallbackSrc: MASCOT_IMAGES.hello,
    altEn: 'Namaste! Kya mangaoge?',
    altHi: 'Namaste! Kya mangaoge?',
    fit: 'mascot-banner',
    ambientBgClass:
      'bg-gradient-to-br from-[#FFF3DC] via-[#FAF6EF] to-[#FFE2B2] dark:from-[#0F1B33] dark:via-[#131C2E] dark:to-[#1B2B4A]',
    caption: 'Namaste! Kya mangaoge?',
  },
];

const AUTO_SLIDE_INTERVAL_MS = 2500;
const SLIDE_TRANSITION_MS = 520;

interface HeroFloatingCarouselProps {
  lang: LangCode;
}

export const HeroFloatingCarousel = React.memo(function HeroFloatingCarousel({
  lang,
}: HeroFloatingCarouselProps) {
  const totalSlides = HERO_CAROUSEL_SLIDES.length;

  // Extended track: [lastClone, slide0, slide1, ..., slideN-1, firstClone]
  const extendedSlides = useMemo(
    () => [
      HERO_CAROUSEL_SLIDES[totalSlides - 1],
      ...HERO_CAROUSEL_SLIDES,
      HERO_CAROUSEL_SLIDES[0],
    ],
    [totalSlides]
  );

  // Track position starts at 1 (first real slide)
  const [trackIndex, setTrackIndex] = useState(1);
  const [isAnimated, setIsAnimated] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [interactionTick, setInteractionTick] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lockedAxis: 'none' | 'x' | 'y';
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lockedAxis: 'none',
  });
  const snapRafRef = useRef<number | null>(null);
  const boundaryTimerRef = useRef<number | null>(null);

  const activeSlideIndex =
    trackIndex === 0
      ? totalSlides - 1
      : trackIndex === totalSlides + 1
      ? 0
      : trackIndex - 1;

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Pause auto-advance cleanly when tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setIsDocumentHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Clean up animation frames / boundary timers on unmount
  useEffect(() => {
    return () => {
      if (snapRafRef.current !== null) cancelAnimationFrame(snapRafRef.current);
      if (boundaryTimerRef.current !== null) window.clearTimeout(boundaryTimerRef.current);
    };
  }, []);

  // Preload current + next + previous slide WebP images for zero blank frames
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const indicesToPreload = [
      (activeSlideIndex + 1) % totalSlides,
      (activeSlideIndex + 2) % totalSlides,
      (activeSlideIndex - 1 + totalSlides) % totalSlides,
    ];
    indicesToPreload.forEach((idx) => {
      const slide = HERO_CAROUSEL_SLIDES[idx];
      const img = new Image();
      img.decoding = 'async';
      img.src = slide.webpSrc;
    });
  }, [activeSlideIndex, totalSlides]);

  const snapWithoutAnimation = useCallback((targetTrackIndex: number) => {
    if (snapRafRef.current !== null) {
      cancelAnimationFrame(snapRafRef.current);
    }
    setIsAnimated(false);
    setTrackIndex(targetTrackIndex);
    snapRafRef.current = requestAnimationFrame(() => {
      snapRafRef.current = requestAnimationFrame(() => {
        setIsAnimated(true);
        snapRafRef.current = null;
      });
    });
  }, []);

  const normalizeBoundaryIfNeeded = useCallback(() => {
    if (trackIndex === totalSlides + 1) {
      snapWithoutAnimation(1);
    } else if (trackIndex === 0) {
      snapWithoutAnimation(totalSlides);
    }
  }, [trackIndex, totalSlides, snapWithoutAnimation]);

  // Safety boundary normalization fallback (e.g. reduced motion or background timer)
  useEffect(() => {
    if (trackIndex !== 0 && trackIndex !== totalSlides + 1) return;
    if (boundaryTimerRef.current !== null) {
      window.clearTimeout(boundaryTimerRef.current);
    }
    boundaryTimerRef.current = window.setTimeout(
      () => {
        normalizeBoundaryIfNeeded();
      },
      prefersReducedMotion ? 30 : SLIDE_TRANSITION_MS + 60
    );
    return () => {
      if (boundaryTimerRef.current !== null) {
        window.clearTimeout(boundaryTimerRef.current);
        boundaryTimerRef.current = null;
      }
    };
  }, [trackIndex, totalSlides, prefersReducedMotion, normalizeBoundaryIfNeeded]);

  const goNext = useCallback(
    (manual = false) => {
      if (manual) setInteractionTick((t) => t + 1);
      setIsAnimated(true);
      setTrackIndex((prev) => {
        if (prev >= totalSlides + 1) return 2;
        return prev + 1;
      });
    },
    [totalSlides]
  );

  const goPrev = useCallback(
    (manual = false) => {
      if (manual) setInteractionTick((t) => t + 1);
      setIsAnimated(true);
      setTrackIndex((prev) => {
        if (prev <= 0) return totalSlides - 1;
        return prev - 1;
      });
    },
    [totalSlides]
  );

  const goToSlide = useCallback(
    (index: number) => {
      setInteractionTick((t) => t + 1);
      setIsAnimated(true);
      setTrackIndex(index + 1);
    },
    []
  );

  // Automatic 2.5s horizontal sliding timer (resets cleanly on manual interaction)
  useEffect(() => {
    if (isHovered || isDragging || isDocumentHidden) return;
    const timer = window.setInterval(() => {
      goNext(false);
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isHovered, isDragging, isDocumentHidden, interactionTick, goNext]);

  // Touch & pointer swipe handlers (horizontal drag, pan-y scroll preserved)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: 'none',
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerStateRef.current;
    if (!p.active || p.pointerId !== e.pointerId) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;

    if (p.lockedAxis === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        p.lockedAxis = 'y';
        p.active = false;
        return;
      }
      p.lockedAxis = 'x';
      setIsDragging(true);
      setIsAnimated(false);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    }

    if (p.lockedAxis === 'x') {
      setDragOffsetPx(dx);
    }
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerStateRef.current;
    if (!p.active || p.pointerId !== e.pointerId) return;

    const wasHorizontal = p.lockedAxis === 'x';
    const dx = e.clientX - p.startX;
    p.active = false;
    p.pointerId = null;
    p.lockedAxis = 'none';

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (!wasHorizontal) {
      setIsDragging(false);
      setDragOffsetPx(0);
      return;
    }

    const width = viewportRef.current?.clientWidth || 320;
    const threshold = Math.min(48, width * 0.16);
    setIsDragging(false);
    setDragOffsetPx(0);
    setIsAnimated(true);

    if (dx <= -threshold) {
      goNext(true);
    } else if (dx >= threshold) {
      goPrev(true);
    } else {
      setInteractionTick((t) => t + 1);
    }
  };

  const handleImageError = (slideId: string) => {
    setFailedKeys((prev) => (prev[slideId] ? prev : { ...prev, [slideId]: true }));
  };

  const transitionCss =
    !isAnimated || isDragging || prefersReducedMotion
      ? 'none'
      : `transform ${SLIDE_TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;

  const trackTransform = `translate3d(calc(-${trackIndex * 100}% + ${dragOffsetPx}px), 0, 0)`;

  return (
    <div
      ref={viewportRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={
        lang === 'hi'
          ? 'नागरी मार्ट विशेष ऑफ़र और श्रेणियाँ'
          : 'Nagri Mart featured categories and promotions'
      }
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishSwipe}
      onPointerCancel={finishSwipe}
      style={{ touchAction: 'pan-y' }}
      className="group relative w-full aspect-[4/3] lg:max-h-[290px] overflow-hidden select-none bg-[#FFF3DC] dark:bg-[#131C2E]"
    >
      {/* Continuous Horizontal Slide Track */}
      <div
        data-testid="hero-carousel-track"
        data-active-slide={activeSlideIndex}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === 'transform') {
            normalizeBoundaryIfNeeded();
          }
        }}
        style={{
          transform: trackTransform,
          transition: transitionCss,
          willChange: 'transform',
        }}
        className="flex w-full h-full"
      >
        {extendedSlides.map((slide, slotIndex) => {
          const isFailed = Boolean(failedKeys[slide.id]);
          const isRealFirst = slotIndex === 1;
          const altText = lang === 'hi' ? slide.altHi : slide.altEn;

          return (
            <div
              key={`${slide.id}-${slotIndex}`}
              aria-hidden={slotIndex !== trackIndex}
              className={`relative w-full h-full shrink-0 overflow-hidden ${slide.ambientBgClass}`}
            >
              {isFailed ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#FFF3DC] to-[#FFE2B2] dark:from-[#131C2E] dark:to-[#1B2B4A] text-[#092558] dark:text-white px-4 text-center">
                  <ShoppingBag className="w-9 h-9 text-[#FF8500]" />
                  <span className="font-display font-bold text-sm">{altText}</span>
                </div>
              ) : slide.fit === 'mascot-banner' ? (
                <div className="w-full h-full flex items-center justify-center gap-3 sm:gap-5 px-4 sm:px-6 pb-6 pt-3">
                  <img
                    src={slide.webpSrc}
                    alt={altText}
                    loading="eager"
                    fetchPriority="low"
                    decoding="async"
                    draggable={false}
                    onError={() => handleImageError(slide.id)}
                    className="h-[78%] max-h-[210px] w-auto object-contain shrink-0 pointer-events-none select-none drop-shadow-[0_6px_14px_rgba(9,37,88,0.16)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
                  />
                  <div className="min-w-0 text-left">
                    <p className="font-display font-extrabold text-lg sm:text-2xl text-[#092558] dark:text-white leading-tight">
                      {slide.caption || altText}
                    </p>
                  </div>
                </div>
              ) : slide.fit === 'contain-ambient' ? (
                <>
                  {/* Edge-matched blurred ambient fill so 16:9 banners fit cleanly with zero text cropping */}
                  <img
                    src={slide.webpSrc}
                    alt=""
                    aria-hidden="true"
                    loading="eager"
                    fetchPriority="low"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-45 pointer-events-none select-none"
                  />
                  <picture className="relative z-[1] block w-full h-full">
                    <source srcSet={slide.webpSrc} type="image/webp" />
                    <img
                      src={slide.fallbackSrc}
                      alt={altText}
                      loading="eager"
                      fetchPriority={isRealFirst ? 'high' : 'low'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => handleImageError(slide.id)}
                      className="w-full h-full object-contain block pointer-events-none select-none"
                    />
                  </picture>
                </>
              ) : (
                <picture className="block w-full h-full">
                  <source srcSet={slide.webpSrc} type="image/webp" />
                  <img
                    src={slide.fallbackSrc}
                    alt={altText}
                    loading="eager"
                    fetchPriority={isRealFirst ? 'high' : 'low'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => handleImageError(slide.id)}
                    className="w-full h-full object-cover block pointer-events-none select-none"
                  />
                </picture>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle Desktop Prev / Next Controls (appear on hover/focus without shifting layout) */}
      <button
        type="button"
        onClick={() => goPrev(true)}
        aria-label={lang === 'hi' ? 'पिछली छवि' : 'Previous promotion'}
        className="hidden sm:flex items-center justify-center absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-[#092558]/55 hover:bg-[#092558]/80 text-white backdrop-blur-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => goNext(true)}
        aria-label={lang === 'hi' ? 'अगली छवि' : 'Next promotion'}
        className="hidden sm:flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-[#092558]/55 hover:bg-[#092558]/80 text-white backdrop-blur-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Subtle Pagination Dots Inside Frame */}
      <div
        role="tablist"
        aria-label={lang === 'hi' ? 'प्रमोशन स्लाइड्स' : 'Promotional slides'}
        className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#092558]/45 backdrop-blur-xs shadow-xs"
      >
        {HERO_CAROUSEL_SLIDES.map((slide, idx) => {
          const isActive = idx === activeSlideIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={
                lang === 'hi'
                  ? `स्लाइड ${idx + 1} / ${totalSlides}`
                  : `Go to slide ${idx + 1} of ${totalSlides}`
              }
              onClick={() => goToSlide(idx)}
              className="p-1 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-full"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-4 bg-[#FF8500]'
                    : 'w-1.5 bg-white/75 hover:bg-white'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
});
