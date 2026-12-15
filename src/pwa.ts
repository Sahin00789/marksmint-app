const SERVICE_WORKER_URL = '/sw.js';

/** Registers the installable app shell in production builds only. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  // If this page was already controlled by an older service worker, reload once
  // when the new worker takes over so the fresh index.html/chunk map is used.
  const wasControlled = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (wasControlled && !reloaded) {
      reloaded = true;
      window.location.reload();
    }
  });

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(SERVICE_WORKER_URL, { updateViaCache: 'none' })
      .catch((error: unknown) => {
        console.warn('MarksMint service worker registration failed', error);
      });
  });
}
