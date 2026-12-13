import { describe, it, expect } from "vitest";
import { mondayOf, reportHref, resolveReportPeriod } from "./reports";

const NOW = new Date("2026-12-12T10:00:00Z"); // a Saturday

describe("mondayOf", () => {
  it("finds the Monday of any weekday, across a year boundary", () => {
    expect(mondayOf("2026-12-12")).toBe("2026-12-07"); // Saturday
    expect(mondayOf("2026-12-07")).toBe("2026-12-07"); // Monday itself
    expect(mondayOf("2026-12-13")).toBe("2026-12-07"); // Sunday belongs to the week before
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });
});

describe("resolveReportPeriod", () => {
  it("defaults to the current month, in progress, compared with the same days last month", () => {
    const p = resolveReportPeriod(undefined, undefined, "UTC", NOW);
    expect(p).toMatchObject({ view: "month", key: "2026-12", from: "2026-12-01", to: "2026-12-31", effectiveTo: "2026-12-12", inProgress: true, prevFrom: "2026-11-01", prevTo: "2026-11-12", nextKey: null, bucket: "day", label: "December 2026" });
  });
  it("covers a finished month in full and allows moving forward", () => {
    const p = resolveReportPeriod("month", "2026-11", "UTC", NOW);
    expect(p).toMatchObject({ from: "2026-11-01", to: "2026-11-30", effectiveTo: "2026-11-30", inProgress: false, prevFrom: "2026-10-01", prevTo: "2026-10-31", nextKey: "2026-12", prevKey: "2026-10" });
  });
  it("handles weeks Monday to Sunday and normalises any date to its Monday", () => {
    const p = resolveReportPeriod("week", "2026-12-09", "UTC", NOW);
    expect(p).toMatchObject({ key: "2026-12-07", from: "2026-12-07", to: "2026-12-13", effectiveTo: "2026-12-12", inProgress: true, prevFrom: "2026-11-30", prevTo: "2026-12-05", nextKey: null });
    const done = resolveReportPeriod("week", "2026-11-30", "UTC", NOW);
    expect(done).toMatchObject({ to: "2026-12-06", inProgress: false, nextKey: "2026-12-07", prevKey: "2026-11-23" });
  });
  it("handles years with monthly buckets", () => {
    const p = resolveReportPeriod("year", undefined, "UTC", NOW);
    expect(p).toMatchObject({ key: "2026", from: "2026-01-01", to: "2026-12-31", effectiveTo: "2026-12-12", bucket: "month", prevFrom: "2025-01-01", prevTo: "2025-12-12" });
    expect(resolveReportPeriod("year", "2025", "UTC", NOW)).toMatchObject({ inProgress: false, nextKey: "2026", prevTo: "2024-12-31" });
  });
  it("never reports on the future and ignores junk", () => {
    expect(resolveReportPeriod("month", "2027-03", "UTC", NOW).key).toBe("2026-12");
    expect(resolveReportPeriod("year", "2031", "UTC", NOW).key).toBe("2026");
    expect(resolveReportPeriod("week", "2027-05-05", "UTC", NOW).key).toBe("2026-12-07");
    expect(resolveReportPeriod("month", "garbage", "UTC", NOW).key).toBe("2026-12");
    expect(resolveReportPeriod("decade", "1999", "UTC", NOW).view).toBe("month");
    expect(resolveReportPeriod("year", "1850", "UTC", NOW).key).toBe("2026");
  });
  it("follows the user's timezone for what today is", () => {
    const edge = new Date("2026-12-31T23:30:00Z");
    expect(resolveReportPeriod("month", undefined, "Asia/Tokyo", edge).key).toBe("2027-01");
    expect(resolveReportPeriod("month", undefined, "America/Los_Angeles", edge).key).toBe("2026-12");
  });
  it("compares a leap February fairly", () => {
    const p = resolveReportPeriod("month", undefined, "UTC", new Date("2028-03-10T00:00:00Z"));
    expect(p).toMatchObject({ prevFrom: "2028-02-01", prevTo: "2028-02-10" });
  });
});

describe("reportHref", () => {
  it("builds links", () => {
    expect(reportHref("month", "2026-12", "MAD")).toBe("/reports?view=month&p=2026-12&cur=MAD");
    expect(reportHref("year", null)).toBe("/reports?view=year");
  });
});
