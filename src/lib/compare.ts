export interface Change { pct: number; direction: "up" | "down" | "flat" }

/** Whole-percent change from previous to current. Null when there is no baseline to compare with. */
export function percentChange(current: number, previous: number): Change | null {
  if (!Number.isSafeInteger(current) || !Number.isSafeInteger(previous) || previous <= 0) return null;
  const diff = current - previous;
  const pct = Number((BigInt(Math.abs(diff)) * BigInt(100)) / BigInt(previous));
  return { pct, direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat" };
}

/** The equally long period directly before [from, to]. */
export function previousPeriod(from: string, to: string, daysBetween: (a: string, b: string) => number, addDays: (d: string, n: number) => string) {
  const length = daysBetween(from, to) + 1;
  const prevTo = addDays(from, -1);
  return { from: addDays(prevTo, -(length - 1)), to: prevTo };
}

/** "12% more than the previous period", or a plain note when there is nothing to compare with. */
export function describeChange(c: Change | null, noun = "previous period"): string {
  if (!c) return "Nothing earlier to compare with";
  if (c.direction === "flat") return `Same as the ${noun}`;
  return `${c.pct}% ${c.direction === "up" ? "more" : "less"} than the ${noun}`;
}
