import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {initPWAListeners} from './hooks/usePWAInstall.ts';
import {
  applyThemeToDocument,
  resolveThemeMode,
  THEME_STORAGE_KEY,
  ThemeMode,
} from './contexts/ThemeContext';
import './index.css';

try {
  const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
  const mode: ThemeMode =
    stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
  applyThemeToDocument(resolveThemeMode(mode));
} catch {
  // ignore
}

function isEditableSelectionTarget(target: EventTarget | null): boolean {
  if (!target) return false;
  const el =
    target instanceof Element
      ? target
      : target instanceof Node
      ? target.parentElement
      : null;
  if (!el) return false;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  return Boolean(
    el.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')
  );
}

if (typeof document !== 'undefined') {
  document.addEventListener('selectstart', (event) => {
    if (!isEditableSelectionTarget(event.target)) {
      event.preventDefault();
    }
  });
}

const RELOAD_GUARD_KEY = 'nm_sw_reload_at';
let memoryReloadDone = false;

function safeReloadOnce(reason: string): void {
  if (memoryReloadDone) return;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (last && Date.now() - last < 15_000) {
      return;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable (e.g. strict privacy settings); rely on memory flag
  }
  memoryReloadDone = true;
  console.warn(`Reloading Nagri Mart to recover (${reason}).`);
  window.location.reload();
}

async function clearServiceWorkerCachesAndReload(reason: string): Promise<void> {
  if (memoryReloadDone) return;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (last && Date.now() - last < 15_000) {
      return;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable (e.g. strict privacy settings); rely on memory flag
  }
  memoryReloadDone = true;
  console.warn(`Clearing stale app cache and reloading (${reason}).`);
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    // ignore SW cleanup errors
  }
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // ignore Cache Storage cleanup errors
  }
  window.location.reload();
}

function checkStylesheetHealth(): void {
  try {
    const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
    for (const link of links) {
      const href = link.getAttribute('href') || '';
      if (!href.includes('/assets/')) continue;
      if (link.sheet) continue;
      void fetch(link.href, { cache: 'reload', credentials: 'same-origin' })
        .then((res) => {
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          if (!res.ok || contentType.includes('text/html') || !contentType.includes('css')) {
            void clearServiceWorkerCachesAndReload('invalid stylesheet MIME type');
          } else {
            // Re-attach fresh stylesheet if HTTP cache had been poisoned
            const fresh = document.createElement('link');
            fresh.rel = 'stylesheet';
            fresh.crossOrigin = link.crossOrigin || 'anonymous';
            fresh.href = `${link.href}${link.href.includes('?') ? '&' : '?'}nm_r=${Date.now()}`;
            document.head.appendChild(fresh);
          }
        })
        .catch(() => {});
      break;
    }
  } catch {
    // ignore health check errors
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    void clearServiceWorkerCachesAndReload('stale asset chunk');
  });

  window.addEventListener(
    'error',
    (event) => {
      const target = event.target as HTMLElement | null;
      if (target && target.tagName === 'LINK') {
        const link = target as HTMLLinkElement;
        if (link.rel === 'stylesheet' && (link.getAttribute('href') || '').includes('/assets/')) {
          void clearServiceWorkerCachesAndReload('stylesheet load failure');
        }
      }
    },
    true
  );

  if (document.readyState === 'complete') {
    window.setTimeout(checkStylesheetHealth, 0);
  } else {
    window.addEventListener('load', () => window.setTimeout(checkStylesheetHealth, 0), {
      once: true,
    });
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<App />);
}

try {
  initPWAListeners();
} catch (err) {
  console.warn('PWA listener initialization skipped:', err);
}

try {
  if (import.meta.env.PROD) {
    registerSW({
      immediate: true,
      onNeedReload() {
        safeReloadOnce('service worker update');
      },
      onRegisterError(err) {
        console.warn('Service worker registration skipped:', err);
      },
    });
  } else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((registration) => {
          void registration.unregister().catch(() => {});
        });
      })
      .catch(() => {});
  }
} catch (err) {
  console.warn('Service worker setup skipped:', err);
}
