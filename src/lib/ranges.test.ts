import { describe, it, expect } from "vitest";
import { bucketFor, bucketLabel, resolveRange } from "./ranges";

const NOW = new Date("2026-12-11T10:00:00Z");

describe("resolveRange", () => {
  it("defaults to the current month up to today", () => {
    const r = resolveRange({}, "UTC", NOW);
    expect(r).toMatchObject({ key: "this-month", from: "2026-12-01", to: "2026-12-11", bucket: "day", label: "December 2026" });
  });
  it("handles last month, including a short February", () => {
    expect(resolveRange({ range: "last-month" }, "UTC", NOW)).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
    expect(resolveRange({ range: "last-month" }, "UTC", new Date("2026-03-10T00:00:00Z"))).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
  });
  it("covers exactly 30 days for last-30", () => {
    expect(resolveRange({ range: "last-30" }, "UTC", NOW)).toMatchObject({ from: "2026-11-12", to: "2026-12-11", bucket: "day" });
  });
  it("uses monthly buckets for the year view", () => {
    expect(resolveRange({ range: "this-year" }, "UTC", NOW)).toMatchObject({ from: "2026-01-01", to: "2026-12-11", bucket: "month" });
  });
  it("accepts a valid custom range", () => {
    expect(resolveRange({ range: "custom", from: "2026-10-01", to: "2026-12-31" }, "UTC", NOW)).toMatchObject({ key: "custom", bucket: "week" });
  });
  it("falls back for invalid, reversed or oversized custom ranges", () => {
    for (const bad of [
      { range: "custom", from: "2026-12-31", to: "2026-12-01" },
      { range: "custom", from: "nope", to: "2026-12-01" },
      { range: "custom", from: "2000-01-01", to: "2026-12-01" },
      { range: "custom" },
      { range: "evil'; drop table" },
    ]) {
      expect(resolveRange(bad, "UTC", NOW).key, JSON.stringify(bad)).toBe("this-month");
    }
  });
  it("follows the timezone for what 'today' is", () => {
    expect(resolveRange({}, "Asia/Tokyo", new Date("2026-12-31T23:30:00Z")).to).toBe("2027-01-01");
  });
});

describe("buckets", () => {
  it("picks day, week, month by span", () => {
    expect(bucketFor("2026-12-01", "2026-12-31")).toBe("day");
    expect(bucketFor("2026-12-01", "2027-01-01")).toBe("week");
    expect(bucketFor("2026-01-01", "2026-12-31")).toBe("month");
  });
  it("labels buckets", () => {
    expect(bucketLabel("2026-12-05", "day")).toBe("5 Dec");
    expect(bucketLabel("2026-12-01", "month")).toBe("Dec 26");
  });
});
