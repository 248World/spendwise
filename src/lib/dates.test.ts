import { describe, it, expect } from "vitest";
import { currentMonth, isValidMonth, monthLabel, monthStart, shiftMonth } from "./dates";

describe("dates", () => {
  it("validates months", () => {
    expect(isValidMonth("2026-12")).toBe(true);
    for (const bad of ["2026-13", "2026-00", "26-12", "2026-1", "", null, undefined, "2026-12-01"]) {
      expect(isValidMonth(bad), String(bad)).toBe(false);
    }
  });
  it("shifts across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-05", 0)).toBe("2026-05");
    expect(shiftMonth("2026-11", 14)).toBe("2028-01");
  });
  it("respects the user's timezone at the month boundary", () => {
    const instant = new Date("2026-12-31T23:30:00Z");
    expect(currentMonth("Asia/Tokyo", instant)).toBe("2027-01"); // UTC+9, no daylight saving
    expect(currentMonth("America/Los_Angeles", instant)).toBe("2026-12");
    expect(currentMonth("UTC", instant)).toBe("2026-12");
  });
  it("falls back to UTC for an unknown timezone", () => {
    expect(currentMonth("Not/AZone", new Date("2026-06-15T12:00:00Z"))).toBe("2026-06");
  });
  it("builds a start date and a label", () => {
    expect(monthStart("2026-12")).toBe("2026-12-01");
    expect(monthLabel("2026-12")).toBe("December 2026");
  });
});
