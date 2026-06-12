// The Repository: SSOT gatekeeper + optimistic write path (post ch. 4 & 5).
//
// It exposes ONE reactive stream (`issues`) fed exclusively from the local
// source, and it implements the optimistic write:
//   1. apply to local immediately
//   2. emit to the UI
//   3. append a replayable operation to the queue
//   4. best-effort drain (the queue is the durable truth, so this can fail)

import type { LocalDataSource } from './localDataSource';
import type { RemoteDataSource } from './remoteDataSource';
import { Observable } from '../store/reactiveStore';
import { drainQueue } from '../sync/queueDrainer';
import type { Issue } from '../types';

export class IssuesRepository {
  /** The stream the UI subscribes to. ALWAYS fed from local (the SSOT). */
  readonly issues = new Observable<Issue[]>([]);
  private clientSyncId = 0;

  constructor(
    private local: LocalDataSource,
    private remote: RemoteDataSource,
  ) {}

  /** Read path: hydrate the stream from local. Never blocks on the network. */
  async hydrate(): Promise<void> {
    this.issues.set(await this.local.getIssues());
  }

  /** Optimistic update. Works identically online and offline — the only
   *  difference is whether step 4 succeeds now or later. */
  async updateIssue(id: string, patch: Partial<Issue>): Promise<void> {
    const current = await this.local.issues.get(id);
    if (!current) return;

    const next: Issue = { ...current, ...patch, updatedAt: Date.now() };
    await this.local.putIssue(next); // 1. local first
    await this.hydrate(); // 2. emit — UI updates instantly

    await this.local.enqueueMutation({
      // 3. enqueue the OPERATION (the patch), not the whole row
      entity: 'issue',
      entityId: id,
      op: 'update',
      payload: patch,
      status: 'pending',
      createdAt: next.updatedAt,
      updatedAt: next.updatedAt,
      failureCount: 0,
    });

    await this.flush(); // 4. best-effort
  }

  /** Pull from the server, write to local FIRST (local is observable → UI
   *  refreshes), then advance our syncId. */
  async pull(): Promise<void> {
    const res = await this.remote.pullSince(this.clientSyncId);
    await this.local.applySnapshot(res.issues);
    this.clientSyncId = res.syncId;
    await this.hydrate();
  }

  /** Drain the queue and re-emit. Safe to call repeatedly. */
  async flush(): Promise<void> {
    await drainQueue(this.local, this.remote);
    await this.hydrate();
  }
}
