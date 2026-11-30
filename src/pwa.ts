const SERVICE_WORKER_URL = '/sw.js';

/** Registers the installable app shell in production builds only. */
export function registerServiceWorker(): void {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register(SERVICE_WORKER_URL).catch((error: unknown) => {
        console.warn('MarksMint service worker registration failed', error);
      });
    });
  }
}
