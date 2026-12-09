import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {initPWAListeners} from './hooks/usePWAInstall.ts';
import './index.css';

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

initPWAListeners();
registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<App />);
