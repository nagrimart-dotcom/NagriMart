import type { LangCode } from '../contexts/AuthContext';

interface NagriBrandLogoProps {
  lang: LangCode;
  size?: 'header' | 'footer';
  subtitle?: string | null;
  customLogoSrc?: string;
  mobileCompact?: boolean;
  compactTaglineBelowXl?: boolean;
}

export function NagriBrandLogo({
  lang,
  size = 'header',
  subtitle,
  customLogoSrc,
  mobileCompact = false,
  compactTaglineBelowXl = false,
}: NagriBrandLogoProps) {
  const isFooter = size === 'footer';

  return (
    <div className="inline-flex items-center gap-2 sm:gap-2.5 xl:gap-3 min-w-0 max-w-full">
      {customLogoSrc ? (
        <span
          className={`${
            mobileCompact ? 'hidden md:inline-flex' : 'inline-flex'
          } items-center justify-center rounded-xl bg-white px-1.5 py-0.5 shadow-sm shrink-0`}
        >
          <img
            src={customLogoSrc}
            alt="NagriMart logo"
            referrerPolicy="no-referrer"
            className={`${
              compactTaglineBelowXl
                ? 'h-8 sm:h-9 xl:h-11'
                : 'h-9 sm:h-11 lg:h-12'
            } w-auto object-contain block`}
          />
        </span>
      ) : (
        <svg
          viewBox="0 0 64 52"
          className={`${mobileCompact ? 'hidden md:block ' : ''}${
            isFooter
              ? 'w-12 h-10'
              : compactTaglineBelowXl
              ? 'w-9 h-7 xl:w-11 xl:h-9'
              : 'w-9 h-7 sm:w-10 sm:h-9 lg:w-11 lg:h-9'
          } shrink-0`}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 16H14M1 23H13M5 30H15"
            stroke="#FF8500"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M12 10H19L23 33H49L55 15H21"
            stroke="#FF8500"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 15H55L49 32H23L21 15Z"
            fill="#FFFFFF"
            fillOpacity="0.16"
          />
          <path
            d="M27 19V28M34 19V28M41 19V28M47 19V28M23 23.5H51"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="27" cy="41" r="4" fill="#FFFFFF" />
          <circle cx="45" cy="41" r="4" fill="#FFFFFF" />
        </svg>
      )}

      <div className="min-w-0 leading-none text-left">
        <div
          className={`font-display font-extrabold tracking-tight whitespace-nowrap ${
            subtitle ? 'max-w-[160px] xl:max-w-[220px] truncate' : 'shrink-0'
          } ${
            isFooter
              ? 'text-2xl sm:text-[26px]'
              : compactTaglineBelowXl
              ? 'text-lg lg:text-xl xl:text-[23px]'
              : 'text-lg sm:text-[22px] lg:text-[24px]'
          }`}
        >
          <span className="text-white">
            {subtitle ? subtitle : lang === 'hi' ? 'नागरी' : 'Nagri'}
          </span>
          {!subtitle && (
            <span className="text-[#FF8500]">
              {lang === 'hi' ? 'मार्ट' : 'Mart'}
            </span>
          )}
        </div>
        <div
          className={`${
            compactTaglineBelowXl
              ? 'hidden xl:block '
              : mobileCompact
              ? 'hidden md:block '
              : ''
          }text-[11px] xl:text-xs font-medium text-white/90 tracking-wide mt-0.5 whitespace-nowrap`}
        >
          {lang === 'hi' ? 'खरीदें • ऑर्डर करें • आनंद लें' : 'Shop • Order • Enjoy'}
        </div>
      </div>
    </div>
  );
}
