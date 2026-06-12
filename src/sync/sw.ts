/// <reference lib="webworker" />
// Service Worker: drains the queue when Background Sync fires.
//
// IMPORTANT: a Service Worker is terminated when idle and restarted to handle
// events — which is EXACTLY why the queue lives in IndexedDB, not in worker
// memory. Nothing here can rely on in-memory state surviving between events.
export {};

declare const self: ServiceWorkerGlobalScope;

const SYNC_TAG = 'drain-mutations';

self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Background Sync's `sync` event isn't in TypeScript's DOM lib yet, so we type
// it ourselves and attach via a narrow cast.
interface SyncEvent extends ExtendableEvent {
  readonly tag: string;
  readonly lastChance: boolean;
}

(self as unknown as {
  addEventListener(type: 'sync', listener: (event: SyncEvent) => void): void;
}).addEventListener('sync', (event) => {
  if (event.tag === SYNC_TAG) {
    // waitUntil keeps the SW alive until the drain settles. If it rejects, the
    // user agent retries the `sync` event on its own heuristics; event
    // .lastChance marks the final attempt.
    event.waitUntil(drain(event.lastChance));
  }
});

async function drain(_lastChance: boolean): Promise<void> {
  // In a full build the SW imports the same db/data/queueDrainer modules the
  // page uses and drains directly. To keep the spine readable, we notify open
  // clients to run their drainer.
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of clients) client.postMessage({ type: 'drain-requested' });
}
