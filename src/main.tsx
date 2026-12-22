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

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    safeReloadOnce('stale asset chunk');
  });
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
