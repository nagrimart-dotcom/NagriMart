import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export const MASCOT_IMAGES = {
  excited: '/assets/mascot/excited.webp',
  happy: '/assets/mascot/happy.webp',
  hello: '/assets/mascot/hello.webp',
  sad: '/assets/mascot/sad.webp',
  sleepy: '/assets/mascot/sleepy.webp',
  surprised: '/assets/mascot/surprised.webp',
} as const;

export type MascotImageKey = keyof typeof MASCOT_IMAGES;

export function MascotLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-[#FAF6EF] dark:bg-[#0C1322] flex items-center justify-center p-6 select-none"
    >
      <div className="w-full max-w-xs flex flex-col items-center text-center">
        <div className="relative w-full max-w-[200px] sm:max-w-[240px] pt-8 sm:pt-9 px-4 pb-1 flex items-end justify-center overflow-visible pointer-events-none">
          <img
            src={MASCOT_IMAGES.excited}
            alt="Nagri Mart mascot"
            width={135}
            height={160}
            loading="eager"
            decoding="async"
            draggable={false}
            className="nm-mascot-bounce relative z-10 h-24 sm:h-32 w-auto object-contain mb-2 drop-shadow-[0_6px_12px_rgba(9,37,88,0.16)] dark:drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
          />
        </div>

        {/* Moving road strip */}
        <div
          aria-hidden="true"
          className="relative w-44 sm:w-52 h-3 rounded-full bg-[#1E293B] dark:bg-[#22304A] overflow-hidden shadow-inner pointer-events-none"
        >
          <div className="nm-road-scroll absolute inset-y-0 left-0 flex items-center gap-4 w-[200%]">
            {Array.from({ length: 12 }).map((_, idx) => (
              <span
                key={idx}
                className="block w-5 h-1 rounded-full bg-[#FFBF24] shrink-0"
              />
            ))}
          </div>
        </div>

        <p className="mt-4 font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
          Aa raha hoon!
        </p>
        <p className="mt-1 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
          Loading Nagri Mart...
        </p>
      </div>
    </div>
  );
}

interface MascotInlineStateProps {
  image: 'sad' | 'surprised' | 'sleepy';
  message: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}

export function MascotInlineState({
  image,
  message,
  subtitle,
  compact = false,
  className = '',
}: MascotInlineStateProps) {
  const sizeClass = compact ? 'h-20 sm:h-24' : 'h-24 sm:h-28';
  return (
    <div className={`flex flex-col items-center text-center ${className}`}>
      <img
        src={MASCOT_IMAGES[image]}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${sizeClass} w-auto object-contain pointer-events-none select-none drop-shadow-[0_4px_10px_rgba(9,37,88,0.12)] dark:drop-shadow-[0_6px_14px_rgba(0,0,0,0.4)]`}
      />
      <p className="mt-2 font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
        {message}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
          {subtitle}
        </p>
      )}
    </div>
  );
}

interface MascotAddToCartPopProps {
  visible: boolean;
}

export function MascotAddToCartPop({ visible }: MascotAddToCartPopProps) {
  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed left-3 sm:left-5 bottom-[calc(124px+env(safe-area-inset-bottom))] md:bottom-24 z-[35] pointer-events-none select-none"
    >
      <div className="nm-mascot-pop flex flex-col items-center">
        <img
          src={MASCOT_IMAGES.happy}
          alt=""
          width={96}
          height={118}
          loading="eager"
          decoding="async"
          draggable={false}
          className="h-20 sm:h-24 w-auto object-contain drop-shadow-[0_8px_16px_rgba(9,37,88,0.22)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.55)]"
        />
      </div>
    </div>
  );
}

export function MascotWhatsAppNotice() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-3 p-3 rounded-[18px] bg-[#EBFBF1] dark:bg-[#0F241A] border border-[#86EFAC] dark:border-[#1E6B42] flex items-center gap-3 pointer-events-none"
    >
      <img
        src={MASCOT_IMAGES.excited}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        draggable={false}
        className="h-14 w-auto object-contain shrink-0 select-none"
      />
      <div className="min-w-0 text-left">
        <p className="font-display font-extrabold text-sm text-[#14532D] dark:text-[#86EFAC] leading-snug">
          WhatsApp pe message bhej do!
        </p>
      </div>
    </div>
  );
}

interface MascotClosedNoteProps {
  compact?: boolean;
}

export function MascotClosedNote({ compact = false }: MascotClosedNoteProps) {
  return (
    <div className="flex items-center gap-2.5 shrink-0 pointer-events-none select-none">
      <img
        src={MASCOT_IMAGES.sleepy}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${compact ? 'h-12' : 'h-14 sm:h-16'} w-auto object-contain shrink-0`}
      />
      <span className="font-display font-extrabold text-xs sm:text-sm text-[#092558] dark:text-[#F5EFE6] whitespace-nowrap">
        Kal milte hain.
      </span>
    </div>
  );
}

const MASCOT_FIRST_TAP_LINE = 'Hello! Kaise ho?';
const MASCOT_OTHER_LINES = [
  'Aaj kya khaoge?',
  'Pizza ka mood hai kya?',
  'Paani peena mat bhoolna!',
  'Main chhota hoon, par josh bada hai!',
  'Arre, gudgudi hoti hai!',
  'Snacks ke bina movie adhoori hai!',
  'Aaj kuch meetha ho jaye?',
  'Bhookh lagi? Main hoon na!',
  'Ghar baithe mangao, aaram karo!',
  'Meri soond se high five!',
  'Itna tap? Lagta hai dosti ho gayi!',
  'Muskurate raho, achhe lagte ho!',
  'Chai ke saath biscuit mat bhoolna!',
] as const;
const MASCOT_ALL_LINES = [MASCOT_FIRST_TAP_LINE, ...MASCOT_OTHER_LINES];
const MASCOT_WELCOME_BACK_LINE = 'Hi! Phir se swagat hai 👋';
const MASCOT_VISITED_KEY = 'nm_mascot_has_visited';
const MASCOT_WELCOME_DAY_KEY = 'nm_mascot_welcome_day';
const MASCOT_BUBBLE_MS = 3000;

function getLocalDayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shuffleLines(items: readonly string[], avoidFirst?: string): string[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (avoidFirst && copy.length > 1 && copy[0] === avoidFirst) {
    const swapIdx = 1 + Math.floor(Math.random() * (copy.length - 1));
    [copy[0], copy[swapIdx]] = [copy[swapIdx], copy[0]];
  }
  return copy;
}

interface MascotFloatingButtonProps {
  hidden: boolean;
  hasCartBar: boolean;
}

export function MascotFloatingButton({ hidden, hasCartBar }: MascotFloatingButtonProps) {
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [bubbleTick, setBubbleTick] = useState(0);
  const [bounceTick, setBounceTick] = useState(0);

  const hasDoneFirstTapRef = useRef(false);
  const deckRef = useRef<string[]>([]);
  const lastLineRef = useRef<string | undefined>(undefined);
  const bubbleTimerRef = useRef<number | null>(null);
  const checkedWelcomeRef = useRef(false);

  const clearBubbleTimer = useCallback(() => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  }, []);

  const showBubble = useCallback(
    (text: string) => {
      clearBubbleTimer();
      setBubbleText(text);
      setBubbleTick((t) => t + 1);
      bubbleTimerRef.current = window.setTimeout(() => {
        setBubbleText(null);
        bubbleTimerRef.current = null;
      }, MASCOT_BUBBLE_MS);
    },
    [clearBubbleTimer]
  );

  // Returning visitor welcome-back bubble (not on first visit, at most once per day)
  useEffect(() => {
    if (hidden || checkedWelcomeRef.current) return;
    checkedWelcomeRef.current = true;
    try {
      const hasVisited = window.localStorage.getItem(MASCOT_VISITED_KEY) === '1';
      const todayKey = getLocalDayKey();
      if (!hasVisited) {
        window.localStorage.setItem(MASCOT_VISITED_KEY, '1');
        return;
      }
      const lastWelcomeDay = window.localStorage.getItem(MASCOT_WELCOME_DAY_KEY);
      if (lastWelcomeDay !== todayKey) {
        window.localStorage.setItem(MASCOT_WELCOME_DAY_KEY, todayKey);
        showBubble(MASCOT_WELCOME_BACK_LINE);
      }
    } catch {
      // Ignore storage access errors (e.g. strict privacy modes)
    }
  }, [hidden, showBubble]);

  // Dismiss any visible bubble cleanly if hidden by a popup/cart/checkout
  useEffect(() => {
    if (hidden) {
      clearBubbleTimer();
      setBubbleText(null);
    }
  }, [hidden, clearBubbleTimer]);

  useEffect(() => {
    return () => {
      clearBubbleTimer();
    };
  }, [clearBubbleTimer]);

  const handleTap = () => {
    let nextLine: string;
    if (!hasDoneFirstTapRef.current) {
      hasDoneFirstTapRef.current = true;
      nextLine = MASCOT_FIRST_TAP_LINE;
      deckRef.current = shuffleLines(MASCOT_OTHER_LINES);
    } else {
      if (deckRef.current.length === 0) {
        deckRef.current = shuffleLines(MASCOT_ALL_LINES, lastLineRef.current);
      }
      nextLine = deckRef.current.shift() || MASCOT_FIRST_TAP_LINE;
    }
    lastLineRef.current = nextLine;
    setBounceTick((t) => t + 1);
    showBubble(nextLine);
  };

  if (hidden) return null;

  const bottomClass = hasCartBar
    ? 'bottom-[calc(122px+env(safe-area-inset-bottom))] md:bottom-[calc(84px+env(safe-area-inset-bottom))]'
    : 'bottom-[calc(74px+env(safe-area-inset-bottom))] md:bottom-5';

  return (
    <div
      className={`fixed left-3 md:left-5 ${bottomClass} z-[34] flex flex-col items-start pointer-events-none`}
    >
      {bubbleText && (
        <div
          key={bubbleTick}
          role="status"
          aria-live="polite"
          className="nm-bubble-pop relative mb-2.5 px-3.5 py-2 rounded-2xl rounded-bl-md bg-white dark:bg-[#131C2E] text-[#092558] dark:text-white border border-[#EAE4D8] dark:border-[#2C3F63] shadow-[0_8px_22px_rgba(9,37,88,0.16)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.5)] max-w-[min(248px,calc(100vw-24px))] w-max whitespace-normal break-words text-xs sm:text-[13px] font-display font-bold leading-snug pointer-events-none"
        >
          <span>{bubbleText}</span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-4 w-3 h-3 rotate-45 bg-white dark:bg-[#131C2E] border-r border-b border-[#EAE4D8] dark:border-[#2C3F63]"
          />
        </div>
      )}

      <button
        key={bounceTick}
        type="button"
        onClick={handleTap}
        aria-label="Tap Nagri Mart mascot"
        className={`${bounceTick > 0 ? 'nm-mascot-tap-bounce' : ''} pointer-events-auto relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#FAF6EF] dark:bg-[#131C2E] border-2 border-[#FF8500]/80 dark:border-[#FFBF24]/70 shadow-[0_6px_18px_rgba(9,37,88,0.2)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.55)] flex items-center justify-center p-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF8500] active:scale-95 transition-transform`}
      >
        <img
          src={MASCOT_IMAGES.hello}
          alt=""
          aria-hidden="true"
          width={48}
          height={48}
          loading="eager"
          decoding="async"
          draggable={false}
          className="w-full h-full object-contain rounded-full select-none pointer-events-none"
        />
      </button>
    </div>
  );
}

export function AppuHowToOrderScene() {
  return (
    <div className="relative w-full sm:w-[300px] md:w-[340px] lg:w-[360px] shrink-0 pt-5 pb-0 px-3 sm:px-4 flex flex-col items-center justify-end bg-gradient-to-b from-[#E5F2FF] via-[#EDF6FF] to-[#DFF0FF] dark:from-[#122038] dark:via-[#162744] dark:to-[#1B2E52] overflow-visible">
      {/* Subtle light city skyline silhouette (keeps original city-and-road vibe) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 110"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-[26px] w-full h-[110px] pointer-events-none select-none"
      >
        <g className="fill-[#CFE6FC] dark:fill-[#22395E]">
          <rect x="16" y="42" width="34" height="68" rx="4" />
          <rect x="56" y="24" width="30" height="86" rx="4" />
          <rect x="92" y="52" width="28" height="58" rx="3" />
          <rect x="236" y="34" width="32" height="76" rx="4" />
          <rect x="274" y="16" width="34" height="94" rx="4" />
          <rect x="314" y="48" width="30" height="62" rx="4" />
        </g>
        <g className="fill-[#B9DAFA] dark:fill-[#2C4775]">
          <rect x="34" y="60" width="26" height="50" rx="3" />
          <rect x="118" y="36" width="24" height="74" rx="3" />
          <rect x="210" y="48" width="28" height="62" rx="3" />
          <rect x="294" y="56" width="26" height="54" rx="3" />
        </g>
        {/* Subtle building windows */}
        <g className="fill-white/70 dark:fill-white/10">
          <rect x="64" y="36" width="5" height="6" rx="1" />
          <rect x="74" y="36" width="5" height="6" rx="1" />
          <rect x="64" y="48" width="5" height="6" rx="1" />
          <rect x="74" y="48" width="5" height="6" rx="1" />
          <rect x="283" y="28" width="5" height="6" rx="1" />
          <rect x="294" y="28" width="5" height="6" rx="1" />
          <rect x="283" y="40" width="5" height="6" rx="1" />
          <rect x="294" y="40" width="5" height="6" rx="1" />
        </g>
      </svg>

      {/* Road surface */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[26px] bg-gradient-to-b from-[#CBD5E1] to-[#94A3B8] dark:from-[#334155] dark:to-[#1E293B] pointer-events-none flex items-center justify-center gap-6 overflow-hidden"
      >
        <span className="w-8 h-1 rounded-full bg-white/85 dark:bg-white/45 shrink-0" />
        <span className="w-8 h-1 rounded-full bg-white/85 dark:bg-white/45 shrink-0" />
        <span className="w-8 h-1 rounded-full bg-white/85 dark:bg-white/45 shrink-0" />
        <span className="w-8 h-1 rounded-full bg-white/85 dark:bg-white/45 shrink-0" />
      </div>

      {/* Speech bubble above/beside Appu */}
      <div className="relative z-20 mb-2 max-w-[230px] sm:max-w-[248px] px-3 py-1.5 rounded-2xl bg-white dark:bg-[#0F1B33] text-[#092558] dark:text-white border border-[#BFE0FF] dark:border-[#324C7A] shadow-[0_6px_16px_rgba(9,37,88,0.12)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.45)] text-center text-[11px] sm:text-xs font-display font-bold leading-snug">
        <span>Main Appu hoon, order karna sikhata hoon!</span>
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-white dark:bg-[#0F1B33] border-r border-b border-[#BFE0FF] dark:border-[#324C7A]"
        />
      </div>

      {/* Large centered Appu standing on the road with gentle bounce and zero cropping */}
      <div className="relative z-10 w-full flex items-end justify-center pt-2 pb-[10px] overflow-visible pointer-events-none">
        <img
          src={MASCOT_IMAGES.hello}
          alt="Appu elephant mascot waving on the road"
          width={180}
          height={180}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="nm-appu-gentle-bounce h-28 sm:h-36 md:h-40 w-auto object-contain select-none drop-shadow-[0_6px_14px_rgba(9,37,88,0.18)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.5)]"
        />
      </div>

      {/* Soft edge fade matching original banner layout */}
      <div
        aria-hidden="true"
        className="hidden sm:block absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#EBF5FF] dark:from-[#182A48] to-transparent pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="sm:hidden absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-[#EBF5FF] dark:from-[#16233B] to-transparent pointer-events-none"
      />
    </div>
  );
}

interface AppuOrderStep {
  image: 'hello' | 'happy' | 'surprised' | 'excited';
  text: string;
}

const APPU_HOW_TO_ORDER_STEPS: readonly AppuOrderStep[] = [
  {
    image: 'hello',
    text: 'Saamaan search karo ya category se chuno.',
  },
  {
    image: 'happy',
    text: 'Add dabao, item cart mein aa jayega.',
  },
  {
    image: 'surprised',
    text: 'Cart kholo aur sab check karo.',
  },
  {
    image: 'excited',
    text: 'Order on WhatsApp dabao.',
  },
  {
    image: 'happy',
    text: 'WhatsApp mein message send karna mat bhoolna!',
  },
];

interface AppuHowToOrderModalProps {
  onClose: () => void;
}

export function AppuHowToOrderModal({ onClose }: AppuHowToOrderModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const total = APPU_HOW_TO_ORDER_STEPS.length;
  const step = APPU_HOW_TO_ORDER_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === total - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How to order with Appu"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 pb-[calc(78px+env(safe-area-inset-bottom))] md:pb-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="nm-fade-up w-full max-w-sm bg-[#FAF6EF] dark:bg-[#131C2E] rounded-[24px] border border-[#EAE4D8] dark:border-[#22304A] shadow-2xl overflow-y-auto max-h-[calc(100dvh-100px-env(safe-area-inset-bottom))] md:max-h-[88dvh]">
        {/* Header with progress + Skip + Close */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-display font-extrabold text-[#FF8500] tabular-nums">
              Step {stepIdx + 1} / {total}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isLast && (
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-1 rounded-full text-xs font-display font-bold text-[#64748B] dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white hover:bg-[#EAE4D8]/60 dark:hover:bg-[#1E2B45] transition-colors cursor-pointer"
              >
                Skip
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 rounded-full bg-[#0A2558]/10 dark:bg-white/10 text-[#092558] dark:text-white flex items-center justify-center hover:bg-[#0A2558]/20 dark:hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step card body */}
        <div
          key={stepIdx}
          className="nm-fade-up px-5 pt-3 pb-4 flex flex-col items-center text-center bg-gradient-to-b from-[#EBF5FF]/80 via-[#FAF6EF] to-[#FAF6EF] dark:from-[#162744]/80 dark:via-[#131C2E] dark:to-[#131C2E]"
        >
          <div className="w-full py-2 flex items-center justify-center overflow-visible pointer-events-none">
            <img
              src={MASCOT_IMAGES[step.image]}
              alt="Appu mascot"
              width={160}
              height={160}
              loading="eager"
              decoding="async"
              draggable={false}
              className="nm-appu-gentle-bounce h-32 sm:h-40 w-auto object-contain select-none drop-shadow-[0_8px_18px_rgba(9,37,88,0.16)] dark:drop-shadow-[0_8px_20px_rgba(0,0,0,0.48)]"
            />
          </div>

          <p className="mt-3 font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white leading-snug max-w-[280px]">
            {step.text}
          </p>

          {/* Progress dots */}
          <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden="true">
            {APPU_HOW_TO_ORDER_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'w-5 bg-[#FF8500]'
                    : idx < stepIdx
                    ? 'w-1.5 bg-[#092558]/40 dark:bg-[#FFBF24]/60'
                    : 'w-1.5 bg-[#CBD5E1] dark:bg-[#334155]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Navigation buttons */}
        <div className="px-4 pb-4 pt-2 flex items-center gap-2.5">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="flex-1 py-2.5 px-3 rounded-full border border-[#CBD5E1] dark:border-[#2C3F63] text-[#092558] dark:text-white font-display font-bold text-sm hover:bg-[#F3ECE0] dark:hover:bg-[#1B2A46] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="flex-[1.5] py-2.5 px-4 rounded-full bg-[#FF8500] hover:bg-[#E67700] text-white font-display font-bold text-sm shadow-sm transition-colors cursor-pointer"
            >
              Samajh gaya
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(total - 1, i + 1))}
              className="flex-[1.5] py-2.5 px-4 rounded-full bg-[#0A2558] dark:bg-[#1B3261] dark:border dark:border-[#D4A44A]/50 hover:bg-[#133575] text-white font-display font-bold text-sm shadow-sm transition-colors cursor-pointer"
            >
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
