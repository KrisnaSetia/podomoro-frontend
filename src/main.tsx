import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

async function cleanupLegacyPosWorker(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((reg) => {
          const urls = [
            reg.active?.scriptURL,
            reg.waiting?.scriptURL,
            reg.installing?.scriptURL,
          ];
          return urls.some((u) => Boolean(u && u.endsWith('/pos-worker.js')));
        })
        .map((reg) => reg.unregister())
    );
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('purnakas-shell-'))
          .map((key) => caches.delete(key))
      );
    }
  } catch {
    // Abaikan jika browser membatasi akses Service Worker / Cache API
  }
}

if (import.meta.env.PROD) {
  void cleanupLegacyPosWorker();
}
