import { describe, it, expect } from "vitest";
import { isValidTimeZone, timezoneGroups } from "./timezones";

describe("isValidTimeZone", () => {
  it("accepts real zones", () => {
    for (const z of ["UTC", "Africa/Casablanca", "America/Argentina/Buenos_Aires", "Asia/Tokyo"]) expect(isValidTimeZone(z), z).toBe(true);
  });
  it("rejects junk", () => {
    for (const z of ["", "Mars/Olympus", "not a zone", "x".repeat(80), null, undefined, 5]) expect(isValidTimeZone(z), String(z)).toBe(false);
  });
});

describe("timezoneGroups", () => {
  const groups = timezoneGroups();
  const flat = groups.flatMap((g) => g.zones.map((z) => z.value));
  it("starts with UTC and keeps regions alphabetical", () => {
    expect(groups[0].region).toBe("UTC");
    const rest = groups.slice(1).map((g) => g.region);
    expect([...rest].sort()).toEqual(rest);
  });
  it("has the zones people look for, with readable labels", () => {
    expect(flat).toContain("Africa/Casablanca");
    expect(flat).toContain("Europe/Paris");
    const africa = groups.find((g) => g.region === "Africa")!;
    expect(africa.zones.find((z) => z.value === "Africa/Casablanca")?.label).toBe("Casablanca");
    expect(flat.filter((v) => v === "UTC")).toHaveLength(1);
  });
  it("never lists a zone twice and always keeps the current one", () => {
    expect(new Set(flat).size).toBe(flat.length);
    expect(timezoneGroups("Asia/Tokyo").flatMap((g) => g.zones.map((z) => z.value))).toContain("Asia/Tokyo");
    expect(timezoneGroups("Mars/Olympus").flatMap((g) => g.zones.map((z) => z.value))).not.toContain("Mars/Olympus");
  });
});
