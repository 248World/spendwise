export type BudgetLevel = "ok" | "warning" | "over";

export interface BudgetState {
  pct: number;        // whole percent of the limit used (can exceed 100)
  level: BudgetLevel; // ok < 80%, warning 80% to 100%, over > 100%
  remaining: number;  // limit - spent (negative when over)
}

export const WARNING_PERCENT = 80;

export function budgetState(spent: number, limit: number): BudgetState {
  if (!Number.isSafeInteger(spent) || !Number.isSafeInteger(limit) || limit <= 0) {
    return { pct: 0, level: "ok", remaining: Number.isSafeInteger(limit) ? limit - (Number.isSafeInteger(spent) ? spent : 0) : 0 };
  }
  const pct = spent <= 0 ? 0 : Number((BigInt(spent) * BigInt(100)) / BigInt(limit));
  const level: BudgetLevel = spent > limit ? "over" : pct >= WARNING_PERCENT ? "warning" : "ok";
  return { pct, level, remaining: limit - spent };
}
