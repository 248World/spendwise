import { describe, it, expect } from "vitest";
import { addDays, currentMonth, daysBetween, endOfMonth, isValidIsoDate, isValidMonth, monthLabel, monthStart, shiftMonth, todayIn, rangeText, dayHeading } from "./dates";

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

  it("validates real calendar dates", () => {
    expect(isValidIsoDate("2026-12-11")).toBe(true);
    for (const bad of ["2026-02-30", "2026-13-01", "2026-1-1", "", null, "2026-12"]) expect(isValidIsoDate(bad), String(bad)).toBe(false);
  });
  it("does day arithmetic across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); // leap year
    expect(daysBetween("2026-12-01", "2026-12-31")).toBe(30);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
  it("finds the last day of a month", () => {
    expect(endOfMonth("2026-02")).toBe("2026-02-28");
    expect(endOfMonth("2028-02")).toBe("2028-02-29");
    expect(endOfMonth("2026-12")).toBe("2026-12-31");
  });
  it("reads today in a timezone", () => {
    expect(todayIn("Asia/Tokyo", new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(todayIn("America/Los_Angeles", new Date("2026-12-31T23:30:00Z"))).toBe("2026-12-31");
  });
  it("writes ranges and day headings for people", () => {
    expect(rangeText("2026-12-01", "2026-12-11")).toBe("1 Dec to 11 Dec 2026");
    expect(rangeText("2025-12-30", "2026-01-11")).toBe("30 Dec 2025 to 11 Jan 2026");
    expect(rangeText("2026-12-11", "2026-12-11")).toBe("11 Dec 2026");
    expect(dayHeading("2026-12-11", "2026-12-11")).toBe("Today");
    expect(dayHeading("2026-12-10", "2026-12-11")).toBe("Yesterday");
    expect(dayHeading("2026-12-09", "2026-12-11")).toBe("Wed 9 Dec");
    expect(dayHeading("2025-12-09", "2026-12-11")).toBe("Tue 9 Dec 2025");
  });
});
