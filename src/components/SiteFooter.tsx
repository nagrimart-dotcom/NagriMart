import { MessageCircle, RefreshCw } from 'lucide-react';
import type { LangCode } from '../contexts/AuthContext';
import { useStoreConfig } from '../contexts/StoreConfigContext';
import { NagriBrandLogo } from './NagriBrandLogo';

interface SiteFooterProps {
  lang: LangCode;
  onGoHome: () => void;
  onGoRestaurants: () => void;
  onGoGrocery: () => void;
  onGoStreetFood?: () => void;
  onOpenHowToOrder: () => void;
}

function formatWaDisplay(digits: string): string {
  const clean = digits.replace(/[^0-9]/g, '');
  if (clean.length === 12 && clean.startsWith('91')) {
    return `+91 ${clean.slice(2, 7)} ${clean.slice(7)}`;
  }
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return clean ? `+${clean}` : '+91 62636 08042';
}

export function SiteFooter({
  lang,
  onGoHome,
  onGoRestaurants,
  onGoGrocery,
  onGoStreetFood,
  onOpenHowToOrder,
}: SiteFooterProps) {
  const { storeSettings } = useStoreConfig();
  const waHref = `https://wa.me/${storeSettings.whatsappNumber}`;
  const waDisplay = formatWaDisplay(storeSettings.whatsappNumber);

  return (
    <footer className="mt-12 relative overflow-hidden">
      {/* Curved Orange & Navy Transition Wave matching reference */}
      <div className="w-full overflow-hidden leading-none bg-[#FAF6EF] dark:bg-[#0C1322]">
        <svg
          viewBox="0 0 1440 96"
          preserveAspectRatio="none"
          className="w-full h-12 sm:h-16 block"
          aria-hidden="true"
        >
          <path
            d="M0,26 C320,88 780,6 1440,56 L1440,96 L0,96 Z"
            fill="#FF8500"
          />
          <path
            d="M0,46 C360,96 860,18 1440,68 L1440,96 L0,96 Z"
            className="fill-[#092558] dark:fill-[#091120]"
          />
        </svg>
      </div>

      <div className="bg-[#092558] dark:bg-[#091120] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Brand Summary */}
          <div className="md:col-span-5 space-y-3">
            <button
              type="button"
              onClick={onGoHome}
              className="cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-white rounded-lg"
            >
              <NagriBrandLogo lang={lang} size="footer" />
            </button>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-md">
              {lang === 'hi'
                ? 'नागरी मार्ट आपका स्थानीय ऑनलाइन ऑर्डरिंग प्लेटफॉर्म है — रेस्टोरेंट का स्वादिष्ट खाना और रोज़मर्रा का किराना सीधे WhatsApp पर मँगवाएँ।'
                : 'NagriMart connects you with local restaurants and daily grocery essentials for quick, reliable doorstep delivery via WhatsApp.'}
            </p>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-3 space-y-2.5">
            <h3 className="font-display font-bold text-base text-[#FF8500]">
              {lang === 'hi' ? 'त्वरित लिंक' : 'Explore'}
            </h3>
            <ul className="space-y-2.5 text-sm sm:text-base text-white/90">
              <li>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer"
                >
                  {lang === 'hi' ? 'होम' : 'Home'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoRestaurants}
                  className="hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer"
                >
                  {lang === 'hi' ? 'रेस्टोरेंट' : 'Restaurants'}
                </button>
              </li>
              {onGoStreetFood && (
                <li>
                  <button
                    type="button"
                    onClick={onGoStreetFood}
                    className="hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    {lang === 'hi' ? 'स्ट्रीट फूड' : 'Street Food'}
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={onGoGrocery}
                  className="hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer"
                >
                  {lang === 'hi' ? 'किराना' : 'Grocery'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenHowToOrder}
                  className="hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer"
                >
                  {lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order'}
                </button>
              </li>
            </ul>
          </div>

          {/* Contact & WhatsApp Link */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="font-display font-bold text-base text-[#FF8500]">
              {lang === 'hi' ? 'संपर्क और WhatsApp ऑर्डर' : 'Contact & Ordering'}
            </h3>
            <p className="text-sm sm:text-base text-white/85">
              {lang === 'hi'
                ? 'किसी भी सहायता या सीधे ऑर्डर के लिए WhatsApp पर संपर्क करें:'
                : 'Need help or want to place a direct order? Message us on WhatsApp:'}
            </p>
            <div className="text-base font-bold text-white tabular-nums">
              {waDisplay}
            </div>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-sm sm:text-base transition-colors shadow-sm"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{lang === 'hi' ? 'WhatsApp पर चैट करें' : 'Chat on WhatsApp'}</span>
            </a>
          </div>
        </div>

        <div className="border-t border-white/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 pb-3">
            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 flex items-center justify-center gap-2 text-center text-xs sm:text-[13px] text-white/90 leading-snug">
              <RefreshCw className="w-3.5 h-3.5 text-[#FF8500] shrink-0" />
              <span>
                {lang === 'hi'
                  ? 'यदि वेबसाइट ठीक से काम नहीं कर रही है, तो कृपया पेज को रिफ्रेश करें और दोबारा कोशिश करें।'
                  : 'If the website is not working properly, please refresh the page and try again.'}
              </span>
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pb-4 pt-1 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-white/80">
            <span>
              © {new Date().getFullYear()} NagriMart · {lang === 'hi' ? 'सर्वाधिकार सुरक्षित' : 'All rights reserved.'}
            </span>
            <span>
              {lang === 'hi' ? 'नगरी · स्थानीय रेस्टोरेंट और किराना डिलीवरी' : 'Nagri · Local Food & Daily Grocery Delivery'}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
