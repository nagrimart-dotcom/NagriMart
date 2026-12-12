import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { LangCode } from '../contexts/AuthContext';

interface OfflineIndicatorProps {
  lang: LangCode;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang }) => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full bg-[#092558] dark:bg-[#131C2E] border border-white/20 dark:border-[#D4A44A]/60 px-4 py-2 text-xs font-semibold text-white shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FF8500] shrink-0" />
      <span>
        {lang === 'hi'
          ? 'ऑफ़लाइन मोड — सेव किया गया डेटा उपलब्ध है'
          : 'Offline mode — Cached content available'}
      </span>
    </div>
  );
};
