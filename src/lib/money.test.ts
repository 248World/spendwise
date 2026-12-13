import { describe, it, expect } from "vitest";
import { toMinorUnits, formatMoney, addMinor, splitMoney, toDecimalString, formatRate, toFixedString, formatRateExact } from "./money";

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
  it("splits amounts for display", () => {
    expect(splitMoney(123456, "MAD")).toEqual({ negative: false, whole: "1,234", fraction: "56", currency: "MAD" });
    expect(splitMoney(-5, "USD")).toEqual({ negative: true, whole: "0", fraction: "05", currency: "USD" });
    expect(splitMoney(1500, "JPY")).toEqual({ negative: false, whole: "1,500", fraction: "", currency: "JPY" });
  });
  it("handles currencies with 0 and 3 decimals", () => {
    expect(toMinorUnits("1500", "JPY")).toBe(1500);
    expect(toMinorUnits("12.345", "KWD")).toBe(12_345);
    expect(() => toMinorUnits("12.3456", "KWD")).toThrow();
    expect(formatMoney(12_345, "KWD")).toBe("12.345 KWD");
    expect(formatMoney(1500, "JPY")).toBe("1,500 JPY");
  });
  it("writes plain decimal text for inputs", () => {
    expect(toDecimalString(55_556, "MAD")).toBe("555.56");
    expect(toDecimalString(55_500, "MAD")).toBe("555");
    expect(toDecimalString(55_550, "MAD")).toBe("555.5");
    expect(toDecimalString(3_000, "KWD")).toBe("3");
    expect(toDecimalString(1_500, "JPY")).toBe("1500");
    expect(toDecimalString(5, "USD")).toBe("0.05");
  });
  it("formats rates for display", () => {
    expect(formatRate(11.111111111111)).toBe("11.1111");
    expect(formatRate(0.006667)).toBe("0.006667");
  });
  it("writes fixed decimals for spreadsheets", () => {
    expect(toFixedString(55_500, "MAD")).toBe("555.00");
    expect(toFixedString(-5, "USD")).toBe("-0.05");
    expect(toFixedString(1_500, "JPY")).toBe("1500");
    expect(toFixedString(12_345, "KWD")).toBe("12.345");
  });
  it("writes rates without exponents or trailing zeros", () => {
    expect(formatRateExact(11.111111111111)).toBe("11.111111111111");
    expect(formatRateExact(0.1)).toBe("0.1");
    expect(formatRateExact(10)).toBe("10");
    expect(formatRateExact(0.0000073)).toBe("0.0000073");
  });
});
