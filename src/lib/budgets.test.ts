import { describe, it, expect } from "vitest";
import { budgetState } from "./budgets";

describe("budgetState", () => {
  it("is ok below 80%", () => {
    expect(budgetState(0, 10_000)).toEqual({ pct: 0, level: "ok", remaining: 10_000 });
    expect(budgetState(7_999, 10_000).level).toBe("ok");
  });
  it("warns from 80% up to and including the limit", () => {
    expect(budgetState(8_000, 10_000).level).toBe("warning");
    expect(budgetState(10_000, 10_000)).toEqual({ pct: 100, level: "warning", remaining: 0 });
  });
  it("is over once spending passes the limit", () => {
    expect(budgetState(10_001, 10_000)).toEqual({ pct: 100, level: "over", remaining: -1 });
    expect(budgetState(25_000, 10_000)).toEqual({ pct: 250, level: "over", remaining: -15_000 });
  });
  it("handles bad input safely", () => {
    expect(budgetState(100, 0).level).toBe("ok");
    expect(budgetState(-50, 1_000).pct).toBe(0);
  });
});
