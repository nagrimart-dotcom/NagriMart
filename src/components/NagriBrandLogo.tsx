import type { LangCode } from '../contexts/AuthContext';

interface NagriBrandLogoProps {
  lang: LangCode;
  size?: 'header' | 'footer';
  subtitle?: string | null;
}

export function NagriBrandLogo({ lang, size = 'header', subtitle }: NagriBrandLogoProps) {
  const isFooter = size === 'footer';

  return (
    <div className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0">
      {/* Speeding Shopping Cart SVG inspired by NagriMart brand mark */}
      <svg
        viewBox="0 0 64 52"
        className={`${isFooter ? 'w-11 h-9' : 'w-8 h-7 sm:w-10 sm:h-9'} shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        {/* Orange speed lines */}
        <path
          d="M3 16H14M1 23H13M5 30H15"
          stroke="#FF8500"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Orange cart handle & frame */}
        <path
          d="M12 10H19L23 33H49L55 15H21"
          stroke="#FF8500"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* White basket grid */}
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
        {/* Wheels */}
        <circle cx="27" cy="41" r="4" fill="#FFFFFF" />
        <circle cx="45" cy="41" r="4" fill="#FFFFFF" />
      </svg>

      <div className="min-w-0 leading-none text-left">
        <div
          className={`font-display font-extrabold tracking-tight truncate ${
            isFooter ? 'text-xl sm:text-2xl' : 'text-[16px] sm:text-[21px]'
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
        <div className="text-[9.5px] sm:text-[11px] font-medium text-white/85 tracking-wide mt-0.5 whitespace-nowrap">
          {lang === 'hi' ? 'खरीदें • ऑर्डर करें • आनंद लें' : 'Shop • Order • Enjoy'}
        </div>
      </div>
    </div>
  );
}
