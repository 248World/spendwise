import { describe, it, expect } from "vitest";
import { toMinorUnits, formatMoney, addMinor } from "./money";

describe("money", () => {
  it("parses decimals without float errors", () => {
    expect(toMinorUnits("0.1", "MAD")).toBe(10);
    expect(toMinorUnits("19.99", "USD")).toBe(1999);
    expect(toMinorUnits("1,5", "EUR")).toBe(150);
    expect(toMinorUnits("100", "JPY")).toBe(100);
  });
  it("rejects bad input", () => {
    for (const bad of ["-5", "abc", "1.234", "", "1e3", "1.5"]) {
      if (bad === "1.5") expect(() => toMinorUnits(bad, "JPY")).toThrow();
      else expect(() => toMinorUnits(bad, "MAD")).toThrow();
    }
  });
  it("0.1 + 0.2 style sums are exact", () => {
    expect(addMinor(toMinorUnits("0.10", "USD"), toMinorUnits("0.20", "USD"))).toBe(30);
  });
  it("formats", () => {
    expect(formatMoney(123456, "MAD")).toBe("1,234.56 MAD");
    expect(formatMoney(-5, "USD")).toBe("-0.05 USD");
  });
  it("rejects unknown currency", () => {
    expect(() => toMinorUnits("1", "XXX")).toThrow();
  });
});
