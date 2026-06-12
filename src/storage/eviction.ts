// Browser-accurate storage budgeting (post ch. 4).
//
// Key point: the BROWSER already runs an LRU eviction across your whole origin
// under disk pressure, and it SKIPS origins that called persist(). Your app
// policy (TTL + a guaranteed offline floor) sits ON TOP of that — you don't
// hardcode a megabyte cap, you read the real numbers from estimate().

export interface Budget {
  usage: number;
  quota: number;
}

/** What the browser will actually give this origin, right now. */
export async function reportBudget(): Promise<Budget | null> {
  if (!navigator.storage?.estimate) return null;
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  return { usage, quota };
}

/** Ask the browser NOT to evict us under pressure. Best-effort: resolves true
 *  only if granted. Do this when losing the mutation queue would be data loss. */
export async function requestDurable(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

export interface EvictionPolicy {
  /** Drop cached issues older than this... */
  ttlMs: number;
  /** ...but always keep at least this many for offline use. */
  minFloor: number;
}

/** App-level eviction over the issues cache: TTL with a guaranteed floor.
 *  Returns the rows that are SAFE to drop (old AND beyond the floor). */
export function selectEvictable<T extends { updatedAt: number }>(
  rows: T[],
  policy: EvictionPolicy,
  now: number,
): T[] {
  const isFresh = (r: T) => now - r.updatedAt < policy.ttlMs;
  const newestFirst = [...rows].sort((a, b) => b.updatedAt - a.updatedAt);
  const floor = new Set(newestFirst.slice(0, policy.minFloor));
  return newestFirst.filter((r) => !floor.has(r) && !isFresh(r));
}
