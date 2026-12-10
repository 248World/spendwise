/** Whole-number percentage of a goal reached, capped at 100. BigInt keeps large amounts exact. */
export function progressPercent(saved: number, target: number): number {
  if (!Number.isSafeInteger(saved) || !Number.isSafeInteger(target) || target <= 0 || saved <= 0) return 0;
  const pct = Number((BigInt(saved) * BigInt(100)) / BigInt(target));
  return Math.min(100, pct);
}

/** Amount still needed, never negative. */
export function remainingAmount(saved: number, target: number): number {
  return Math.max(0, target - saved);
}
