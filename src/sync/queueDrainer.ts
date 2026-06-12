// Drain the operation log in order. Called BOTH by the Service Worker's `sync`
// event (post ch. 6) and by the foreground fallback (online / visibilitychange)
// for browsers without Background Sync — Safari/iOS and Firefox (caniuse, 2026).

import type { LocalDataSource } from '../data/localDataSource';
import type { RemoteDataSource } from '../data/remoteDataSource';
import { NetworkError, ValidationError } from '../data/remoteDataSource';
import { resolveConflict } from '../conflict/resolvers';

const MAX_FAILURES = 5;

export interface DrainResult {
  drained: number;
  stoppedBecause: 'empty' | 'offline' | 'backoff';
}

export async function drainQueue(
  local: LocalDataSource,
  remote: RemoteDataSource,
): Promise<DrainResult> {
  const pending = await local.pendingMutations();
  let drained = 0;

  for (const mutation of pending) {
    try {
      const { issue } = await remote.push(mutation);

      // Server accepted. Reconcile local with the authoritative result (the
      // chosen conflict policy lives in conflict/resolvers.ts), then drop the
      // operation from the log.
      if (issue) {
        const localIssue = await local.issues.get(mutation.entityId);
        await local.putIssue(await resolveConflict(mutation, issue, localIssue));
      } else {
        await local.issues.delete(mutation.entityId);
      }
      await local.mutations.remove(mutation.seq);
      drained += 1;
    } catch (err) {
      if (err instanceof NetworkError) {
        // Still offline — stop. We retry on the next sync / online event.
        return { drained, stoppedBecause: 'offline' };
      }

      if (err instanceof ValidationError) {
        // Permanent server rejection. Mark canceled so it doesn't wedge the
        // queue; a real app would surface this and offer to discard or edit.
        await local.mutations.update({
          ...mutation,
          status: 'canceled',
          updatedAt: Date.now(),
        });
        continue;
      }

      // Transient error: bump failureCount and back off.
      const failureCount = mutation.failureCount + 1;
      await local.mutations.update({
        ...mutation,
        status: failureCount >= MAX_FAILURES ? 'failed' : 'pending',
        failureCount,
        updatedAt: Date.now(),
      });
      if (failureCount >= MAX_FAILURES) continue; // give up on THIS op, keep going
      return { drained, stoppedBecause: 'backoff' };
    }
  }

  return { drained, stoppedBecause: 'empty' };
}

// A small exponential-backoff helper for the foreground fallback. The
// Service Worker path doesn't need this — the user agent schedules `sync`
// retries on its own heuristics (the timing is NOT specified; Chrome's ~5m/15m
// is an implementation detail).
export function backoffDelay(attempt: number): number {
  const base = 2_000;
  const max = 5 * 60_000;
  return Math.min(max, base * 2 ** attempt);
}
