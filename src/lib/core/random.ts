/**
 * Random selection with a no-repeat window (SPEC Section 11.4): a drawn item
 * is not drawn again within the configured window size.
 */
export function pickWithoutRepeat<T>(items: readonly T[], recent: readonly T[], random: () => number = Math.random): T {
  if (items.length === 0) {
    throw new Error('random: cannot pick from an empty list');
  }
  const recentSet = new Set(recent.slice(-Math.max(0, items.length - 1)));
  const pool = items.filter((item) => !recentSet.has(item));
  const source = pool.length > 0 ? pool : items;
  const index = Math.floor(random() * source.length);
  const picked = source[index];
  if (picked === undefined) {
    throw new Error('random: selection failed');
  }
  return picked;
}

/** Update a no-repeat history list, bounded to the window size. */
export function pushRecent<T>(recent: readonly T[], picked: T, windowSize: number): T[] {
  const next = [...recent, picked];
  return next.slice(-Math.max(1, windowSize));
}
