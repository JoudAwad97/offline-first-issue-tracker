// A mock backend that mimics a server-ordered transaction log (Linear-shaped,
// post ch. 8): every accepted mutation increments a global syncId, and clients
// can ask for everything since a given syncId.
//
// This stands in for "the network." Flip `online` to simulate a tunnel.

import type { Issue, Mutation } from '../types';

export class NetworkError extends Error {}
export class ValidationError extends Error {}

export interface SyncResponse {
  syncId: number;
  issues: Issue[];
}

export interface PushResult {
  syncId: number;
  issue: Issue | null; // null for deletes
}

export class RemoteDataSource {
  private serverIssues = new Map<string, Issue>();
  private syncId = 0;

  /** Simulate connectivity. Real code would rely on actual network failures. */
  online = true;

  /** Deltas since the client's last syncId. (The spine returns the full set;
   *  a real server returns only what changed after `clientSyncId`.) */
  async pullSince(_clientSyncId: number): Promise<SyncResponse> {
    this.assertOnline();
    return { syncId: this.syncId, issues: [...this.serverIssues.values()] };
  }

  /** Apply ONE client operation against the authoritative state. Increments the
   *  server's total order. Throws ValidationError to exercise the rollback path. */
  async push(mutation: Mutation): Promise<PushResult> {
    this.assertOnline();

    // Pretend validation: reject an over-long title (demonstrates rollback).
    const title = mutation.payload['title'];
    if (mutation.op !== 'delete' && typeof title === 'string' && title.length > 200) {
      throw new ValidationError('Title too long');
    }

    this.syncId += 1;

    if (mutation.op === 'delete') {
      this.serverIssues.delete(mutation.entityId);
      return { syncId: this.syncId, issue: null };
    }

    const existing = this.serverIssues.get(mutation.entityId);
    const issue: Issue = {
      ...(existing ?? ({} as Issue)),
      ...(mutation.payload as Partial<Issue>),
      id: mutation.entityId,
      rev: String(this.syncId),
    };
    this.serverIssues.set(mutation.entityId, issue);
    return { syncId: this.syncId, issue };
  }

  private assertOnline(): void {
    // navigator.onLine is a coarse hint; treat the explicit flag as the source
    // of truth for the demo.
    if (!this.online || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      throw new NetworkError('offline');
    }
  }
}
