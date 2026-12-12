import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Monitor, Moon, Sun } from 'lucide-react';
import { ThemeMode, useTheme } from '../contexts/ThemeContext';
import type { LangCode } from '../contexts/AuthContext';

interface ThemeOption {
  value: ThemeMode;
  labelEn: string;
  labelHi: string;
  descEn: string;
  descHi: string;
  Icon: typeof Sun;
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    value: 'light',
    labelEn: 'Light',
    labelHi: 'लाइट',
    descEn: 'Warm & crisp day mode',
    descHi: 'साफ और हल्का दिन मोड',
    Icon: Sun,
  },
  {
    value: 'dark',
    labelEn: 'Dark',
    labelHi: 'डार्क',
    descEn: 'Deep navy night mode',
    descHi: 'गहरा नेवी नाइट मोड',
    Icon: Moon,
  },
  {
    value: 'system',
    labelEn: 'System Default',
    labelHi: 'सिस्टम डिफ़ॉल्ट',
    descEn: 'Matches your device',
    descHi: 'डिवाइस के अनुसार ऑटो',
    Icon: Monitor,
  },
];

interface ThemeSwitcherProps {
  lang?: LangCode;
  variant?: 'sidebar' | 'settings' | 'compact';
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  lang = 'en',
  variant = 'sidebar',
}) => {
  const { themeMode, setThemeMode } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeOption =
    THEME_OPTIONS.find((opt) => opt.value === themeMode) || THEME_OPTIONS[2];
  const ActiveIcon = activeOption.Icon;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  if (variant === 'settings') {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'hi' ? 'थीम और दिखावट' : 'Appearance & Theme'}
          </span>
          <span className="text-[11px] font-semibold text-[#092558] dark:text-[#60A5FA]">
            {lang === 'hi' ? activeOption.labelHi : activeOption.labelEn}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.Icon;
            const selected = themeMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setThemeMode(opt.value)}
                aria-pressed={selected}
                className={`flex flex-col items-center justify-center gap-1.5 px-2.5 py-3 rounded-2xl border text-center transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#092558] dark:bg-[#1B3261] text-white border-[#092558] dark:border-[#D4A44A] shadow-sm'
                    : 'bg-white dark:bg-[#131C2E] text-[#092558] dark:text-slate-200 border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558]/40 dark:hover:border-slate-500'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    selected
                      ? 'text-[#FFBF24]'
                      : 'text-[#092558] dark:text-slate-300'
                  }`}
                />
                <span className="text-[11px] font-bold leading-tight">
                  {lang === 'hi' ? opt.labelHi : opt.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={lang === 'hi' ? 'थीम बदलें' : 'Switch theme'}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-semibold transition cursor-pointer"
        >
          <ActiveIcon className="w-3.5 h-3.5 text-[#FFBF24]" />
          <span className="hidden sm:inline">
            {lang === 'hi' ? activeOption.labelHi : activeOption.labelEn}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 opacity-75 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] shadow-xl p-1.5 z-50">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.Icon;
              const selected = themeMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setThemeMode(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    selected
                      ? 'bg-[#092558] dark:bg-[#1B3261] text-white'
                      : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1C2840]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? opt.labelHi : opt.labelEn}</span>
                  </span>
                  {selected && <Check className="w-3.5 h-3.5 text-[#FFBF24]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Default: 'sidebar'
  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={lang === 'hi' ? 'थीम चुनें' : 'Theme selector'}
        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] hover:border-[#092558]/35 dark:hover:border-[#3B82F6]/50 transition cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#092558] dark:bg-[#1B3261] text-[#FFBF24] flex items-center justify-center shrink-0">
            <ActiveIcon className="w-4 h-4" />
          </span>
          <div className="text-left min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'थीम' : 'Theme'}
            </p>
            <p className="text-xs font-bold text-[#092558] dark:text-white truncate">
              {lang === 'hi' ? activeOption.labelHi : activeOption.labelEn}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="mt-1.5 rounded-2xl bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] shadow-lg p-1.5 space-y-1"
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.Icon;
            const selected = themeMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  setThemeMode(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  selected
                    ? 'bg-[#092558] dark:bg-[#1B3261] text-white'
                    : 'text-[#092558] dark:text-slate-200 hover:bg-[#FAF6EF] dark:hover:bg-[#1C2840]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      selected
                        ? 'text-[#FFBF24]'
                        : 'text-[#092558] dark:text-slate-300'
                    }`}
                  />
                  <span>{lang === 'hi' ? opt.labelHi : opt.labelEn}</span>
                </span>
                {selected && <Check className="w-3.5 h-3.5 text-[#FFBF24]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
