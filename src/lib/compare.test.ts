import { describe, it, expect } from "vitest";
import { percentChange, previousPeriod } from "./compare";
import { addDays, daysBetween } from "./dates";

describe("percentChange", () => {
  it("computes whole-percent changes with integer maths", () => {
    expect(percentChange(120, 100)).toEqual({ pct: 20, direction: "up" });
    expect(percentChange(80, 100)).toEqual({ pct: 20, direction: "down" });
    expect(percentChange(100, 100)).toEqual({ pct: 0, direction: "flat" });
    expect(percentChange(1, 3)).toEqual({ pct: 66, direction: "down" });
  });
  it("returns null without a usable baseline", () => {
    expect(percentChange(50, 0)).toBeNull();
    expect(percentChange(50, -10)).toBeNull();
  });
});

describe("previousPeriod", () => {
  it("is the same length, directly before", () => {
    expect(previousPeriod("2026-12-01", "2026-12-11", daysBetween, addDays)).toEqual({ from: "2026-11-20", to: "2026-11-30" });
    expect(previousPeriod("2026-11-01", "2026-11-30", daysBetween, addDays)).toEqual({ from: "2026-10-02", to: "2026-10-31" });
  });
});
