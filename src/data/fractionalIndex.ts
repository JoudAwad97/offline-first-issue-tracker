// Fractional indexing for ordering (post ch. 8 / the Figma trick).
//
// An item's position is a string that sorts lexicographically. To move an item
// between two neighbors, you compute a key strictly between their two keys —
// so a reorder is a single-field write that never renumbers siblings, and two
// offline reorders rarely collide.
//
// This is a deliberately tiny midpoint implementation over a base-26 alphabet,
// enough to demonstrate the idea. Production code should use a vetted library
// (e.g. `fractional-indexing`) which handles edge cases and jitter.

const A = 'a'.charCodeAt(0); // 97
const Z = 'z'.charCodeAt(0); // 122

/** A key strictly between `before` and `after` (either may be empty/undefined
 *  to mean "the start" / "the end"). */
export function between(before: string | undefined, after: string | undefined): string {
  const lo = before ?? '';
  const hi = after ?? '';

  let result = '';
  let i = 0;
  while (true) {
    const loCode = i < lo.length ? lo.charCodeAt(i) : A - 1;
    const hiCode = i < hi.length ? hi.charCodeAt(i) : Z + 1;

    if (loCode + 1 < hiCode) {
      const mid = Math.floor((loCode + hiCode) / 2);
      return result + String.fromCharCode(mid);
    }
    // No gap at this digit — copy the low digit and descend a level.
    result += String.fromCharCode(Math.max(loCode, A));
    i += 1;
  }
}
