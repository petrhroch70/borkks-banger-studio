import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { isTauriEnv } from './core/storage/TauriStorageAdapter';
import './i18n';
import './index.css';
import { App } from './App';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Register PWA offline Service Worker only in production Web builds (never inside Tauri desktop)
if (import.meta.env.PROD && !isTauriEnv() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore SW registration failure on restricted origins
    });
  });
}
