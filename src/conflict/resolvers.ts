// THE decision the whole blog post is about, isolated into one swappable file.
//
// The default is OPERATION REPLAY against the server's authoritative result
// (Linear-shaped, post ch. 7/8): the server already applied our operation in
// its total order, so the issue it returns IS the reconciled truth.
//
// Change your conflict policy by changing `resolveConflict`. Three flavors below.

import type { Issue, Mutation } from '../types';

export async function resolveConflict(
  _mutation: Mutation,
  serverIssue: Issue,
  localIssue: Issue | undefined,
): Promise<Issue> {
  // Default: trust the server's post-apply state (operation replay / server-ordered).
  return operationReplay(serverIssue, localIssue);
}

/** 1. Operation replay / server-ordered. The server applied our op in its total
 *     order; accept what it returns. No data is silently dropped because the op
 *     itself (not a stale snapshot) is what got applied. */
export function operationReplay(serverIssue: Issue, _localIssue?: Issue): Issue {
  return serverIssue;
}

/** 2. Last-write-wins. Whichever `updatedAt` is newer wins. Trivial, and it
 *     SILENTLY discards the loser. Fine for presence; dangerous for documents. */
export function lastWriteWins(serverIssue: Issue, localIssue?: Issue): Issue {
  if (!localIssue) return serverIssue;
  return localIssue.updatedAt >= serverIssue.updatedAt ? localIssue : serverIssue;
}

/** 3. Server-wins. The server is always right. Predictable; throws away local
 *     intent. Good for fields the server owns (derived counts, workflow status). */
export function serverWins(serverIssue: Issue, _localIssue?: Issue): Issue {
  return serverIssue;
}
