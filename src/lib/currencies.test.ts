import { describe, it, expect } from "vitest";
import { COMMON_CURRENCIES, CURRENCIES, currencyDecimals, currencyName, isSupportedCurrency } from "./currencies";

describe("currency catalogue", () => {
  it("has well-formed, unique, sorted codes", () => {
    const codes = CURRENCIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^[A-Z]{3}$/);
    expect([...codes].sort()).toEqual(codes);
    expect(codes.length).toBeGreaterThan(150);
  });
  it("uses the right decimal places", () => {
    for (const c of ["JPY", "KRW", "VND", "CLP", "ISK", "UGX", "XOF", "XAF", "RWF", "PYG"]) expect(currencyDecimals(c), c).toBe(0);
    for (const c of ["KWD", "BHD", "OMR", "JOD", "TND", "LYD", "IQD"]) expect(currencyDecimals(c), c).toBe(3);
    for (const c of ["MAD", "USD", "EUR", "GBP", "INR", "BRL", "ZAR"]) expect(currencyDecimals(c), c).toBe(2);
  });
  it("leaves out withdrawn currencies and includes their successors", () => {
    for (const gone of ["BGN", "ANG", "HRK", "SLL", "ZWL", "CUC"]) expect(isSupportedCurrency(gone), gone).toBe(false);
    for (const now of ["EUR", "XCG", "ZWG", "SLE"]) expect(isSupportedCurrency(now), now).toBe(true);
  });
  it("rejects junk", () => {
    for (const bad of ["mad", "MA", "", "XXX", null, undefined, 5]) expect(isSupportedCurrency(bad)).toBe(false);
    expect(() => currencyDecimals("XXX")).toThrow();
  });
  it("lists only real codes as common, and names them", () => {
    for (const c of COMMON_CURRENCIES) expect(isSupportedCurrency(c)).toBe(true);
    expect(currencyName("MAD")).toBe("Moroccan dirham");
    expect(currencyName("ZZZ")).toBe("ZZZ");
  });
});
