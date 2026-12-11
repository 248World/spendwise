import { describe, it, expect } from "vitest";
import { budgetSchema, budgetUpdateSchema } from "./budgets";

const cat = "3f2b8c1e-9d4a-4b6e-8f10-2a5c7d9e1b34";

describe("budget validators", () => {
  const ok = { categoryId: cat, limitAmount: "2000", currency: "MAD", month: "2026-12" };
  it("accepts a valid budget", () => expect(budgetSchema.safeParse(ok).success).toBe(true));
  it("rejects bad input", () => {
    expect(budgetSchema.safeParse({ ...ok, limitAmount: "-1" }).success).toBe(false);
    expect(budgetSchema.safeParse({ ...ok, month: "2026-13" }).success).toBe(false);
    expect(budgetSchema.safeParse({ ...ok, categoryId: "x" }).success).toBe(false);
    expect(budgetSchema.safeParse({ ...ok, currency: "mad" }).success).toBe(false);
  });
  it("validates updates", () => {
    expect(budgetUpdateSchema.safeParse({ budgetId: cat, limitAmount: "50.5" }).success).toBe(true);
    expect(budgetUpdateSchema.safeParse({ budgetId: "no", limitAmount: "50" }).success).toBe(false);
  });
});
