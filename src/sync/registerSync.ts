// Register one-off Background Sync if supported; otherwise install the
// foreground fallback. This is the "it worked in Chrome" fix (post ch. 6):
// Safari/iOS and Firefox do NOT support Background Sync (caniuse, 2026), so a
// page-driven drain on `online` / `visibilitychange` is mandatory, not optional.

export const SYNC_TAG = 'drain-mutations';

/** Try to hand the drain to the Service Worker via Background Sync. Returns
 *  true if the browser will fire `sync` for us; false if we must drain in the
 *  foreground. */
export async function requestBackgroundSync(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  // getRegistration() resolves promptly (undefined if none) — unlike `ready`,
  // which never resolves if no worker is registered.
  const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  if (!reg || !('sync' in reg)) return false;
  try {
    await (reg as ServiceWorkerRegistration & { sync: { register(tag: string): Promise<void> } })
      .sync.register(SYNC_TAG);
    return true;
  } catch {
    return false;
  }
}

/** The fallback every non-Chromium browser needs. */
export function installForegroundFallback(drain: () => void): void {
  window.addEventListener('online', () => drain());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine) drain();
  });
}
