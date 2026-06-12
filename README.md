# Offline-First Issue Tracker — the spine

A **minimal, runnable client-side architecture** for offline-first in the browser. It's the companion to the post *"Your PWA Isn't Offline-First. It's Online-Optional."* — the layered architecture from Act II, made real.

This is a **teaching spine, not a product**. It's vanilla TypeScript + raw IndexedDB (no Dexie, no framework) so the mechanics are visible. Every file maps to a section of the post.

## Run it

```bash
npm install
npm run dev      # vite dev server
npm run typecheck
```

Then open the local URL. To watch the offline path:

1. Click **Toggle simulated network** to "offline" (or use DevTools → Network → Offline).
2. Cycle a few issue statuses. They update instantly — those are **optimistic writes**, and each one appends an operation to the queue (watch "queue: N pending").
3. Toggle back to "online." The queue **drains in order** and reconciles against the mock server.

## How the pieces map to the post

| Path | Post chapter | What it shows |
|------|--------------|---------------|
| [`src/db/idb.ts`](src/db/idb.ts) | 2 — IndexedDB | Promise wrappers + the transaction-lifetime gotcha (don't `await` non-IDB work mid-transaction) |
| [`src/db/schema.ts`](src/db/schema.ts) | 2 — IndexedDB | `onupgradeneeded` migration; `versionchange`/`blocked` handling so a stale tab can't hang the upgrade |
| [`src/storage/eviction.ts`](src/storage/eviction.ts) | 4 — Architecture | `estimate()` / `persist()` + TTL-with-a-floor eviction on top of the browser's own LRU |
| [`src/data/issuesStore.ts`](src/data/issuesStore.ts) | 4 — Architecture | Object-store access layer (the "DAO") |
| [`src/data/mutationsQueue.ts`](src/data/mutationsQueue.ts) | 5 — Write path | The operation log: append-only, ordered by autoIncrement `seq` |
| [`src/data/localDataSource.ts`](src/data/localDataSource.ts) | 4 — Architecture | The **Single Source of Truth** |
| [`src/data/remoteDataSource.ts`](src/data/remoteDataSource.ts) | 6/8 — Sync | Mock backend with a server-ordered `syncId` (Linear-shaped) |
| [`src/store/reactiveStore.ts`](src/store/reactiveStore.ts) | 4 — Architecture | The State Holder the UI subscribes to |
| [`src/data/repository.ts`](src/data/repository.ts) | 4/5 — Architecture/Write | SSOT gatekeeper + the optimistic write path |
| [`src/sync/sw.ts`](src/sync/sw.ts) | 6 — Background Sync | Service Worker draining on the `sync` event |
| [`src/sync/registerSync.ts`](src/sync/registerSync.ts) | 6 — Background Sync | Background Sync **+ the foreground fallback** for Safari/iOS/Firefox |
| [`src/sync/queueDrainer.ts`](src/sync/queueDrainer.ts) | 5/6/7 — Drain/Conflict | Retry/backoff, the rollback branch, and the conflict-resolution hook |
| [`src/conflict/resolvers.ts`](src/conflict/resolvers.ts) | 7 — Conflict | **The decision the post is about.** Operation-replay default; LWW + server-wins stubbed beside it |
| [`src/data/fractionalIndex.ts`](src/data/fractionalIndex.ts) | 8 — Case studies | Fractional indexing for ordering (the Figma trick) |

## The one thing to take away

Swap `resolveConflict` in [`src/conflict/resolvers.ts`](src/conflict/resolvers.ts) and you've changed your app's entire reconciliation behavior in one place. Storage, the queue, the sync trigger — all of that is plumbing you can copy. **The conflict policy is the actual design decision.** That's the whole post.

## Caveats

- The "server" is an in-memory mock (`RemoteDataSource`) so the repo runs with no backend.
- The Service Worker drain posts a message to open clients rather than importing the data layer into the worker, to keep the spine readable. A production build would drain directly inside the worker.
- `fractionalIndex.between` is a tiny demo; use a vetted library in production.

## License

MIT — copy freely.
