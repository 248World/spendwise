import { describe, it, expect } from "vitest";
import { progressPercent, remainingAmount } from "./goals";

describe("goal progress", () => {
  it("computes whole percentages with integer maths", () => {
    expect(progressPercent(0, 50_000)).toBe(0);
    expect(progressPercent(20_000, 50_000)).toBe(40);
    expect(progressPercent(1, 3)).toBe(33);
  });
  it("caps at 100 and ignores bad input", () => {
    expect(progressPercent(80_000, 50_000)).toBe(100);
    expect(progressPercent(-5, 100)).toBe(0);
    expect(progressPercent(5, 0)).toBe(0);
  });
  it("stays exact for very large amounts", () => {
    expect(progressPercent(4_500_000_000_000_000, 9_000_000_000_000_000)).toBe(50);
  });
  it("remaining is never negative", () => {
    expect(remainingAmount(20_000, 50_000)).toBe(30_000);
    expect(remainingAmount(60_000, 50_000)).toBe(0);
  });
});
