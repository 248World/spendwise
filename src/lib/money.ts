/**
 * Money helpers. Amounts are integers in minor units (cents). No floats anywhere.
 */
import { currencyDecimals } from "./currencies";

export function currencyExponent(currency: string): number {
  return currencyDecimals(currency);
}

/** Parse a user-typed decimal string ("12.50") into minor units (1250). */
export function toMinorUnits(input: string, currency: string): number {
  const exp = currencyExponent(currency);
  const s = input.trim().replace(",", ".");
  const re = new RegExp(`^\\d+(\\.\\d{1,${Math.max(exp, 1)}})?$`);
  if (!re.test(s) || (exp === 0 && s.includes("."))) {
    throw new Error("Invalid amount");
  }
  const [whole, frac = ""] = s.split(".");
  const padded = frac.padEnd(exp, "0");
  const value = Number(whole + padded);
  if (!Number.isSafeInteger(value)) throw new Error("Amount too large");
  return value;
}

/** Format minor units for display only. */
export function formatMoney(minor: number, currency: string, locale = "en-US"): string {
  const exp = currencyExponent(currency);
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const base = 10 ** exp;
  const whole = Math.floor(abs / base);
  const frac = exp === 0 ? "" : String(abs % base).padStart(exp, "0");
  const wholeStr = new Intl.NumberFormat(locale).format(whole);
  const dec = exp === 0 ? "" : "." + frac;
  return `${sign}${wholeStr}${dec} ${currency.toUpperCase()}`;
}

/** Integer-safe addition/subtraction guards. */
export function addMinor(a: number, b: number): number {
  const r = a + b;
  if (!Number.isSafeInteger(r)) throw new Error("Overflow");
  return r;
}

/** Pieces of a formatted amount, for typographic display. Integer maths only. */
export function splitMoney(minor: number, currency: string, locale = "en-US") {
  const exp = currencyExponent(currency);
  const abs = Math.abs(minor);
  const base = 10 ** exp;
  return {
    negative: minor < 0,
    whole: new Intl.NumberFormat(locale).format(Math.floor(abs / base)),
    fraction: exp === 0 ? "" : String(abs % base).padStart(exp, "0"),
    currency: currency.toUpperCase(),
  };
}

/** Plain decimal text for an input box, using integer maths: 55556 MAD -> "555.56", 3000 KWD -> "3". */
export function toDecimalString(minor: number, currency: string): string {
  const exp = currencyExponent(currency);
  const abs = Math.abs(minor);
  if (exp === 0) return `${minor < 0 ? "-" : ""}${abs}`;
  const base = 10 ** exp;
  const frac = String(abs % base).padStart(exp, "0").replace(/0+$/, "");
  return `${minor < 0 ? "-" : ""}${Math.floor(abs / base)}${frac ? "." + frac : ""}`;
}

/** An exchange rate for display only (never used in calculations): 4 to 6 significant digits. */
export function formatRate(rate: number): string {
  return new Intl.NumberFormat("en", { maximumSignificantDigits: 6 }).format(rate);
}

/** Fixed decimals for spreadsheets, integer maths only: 55500 MAD -> "555.00", 1500 JPY -> "1500", -5 USD -> "-0.05". */
export function toFixedString(minor: number, currency: string): string {
  const exp = currencyExponent(currency);
  const abs = Math.abs(minor);
  const base = 10 ** exp;
  const frac = exp === 0 ? "" : "." + String(abs % base).padStart(exp, "0");
  return `${minor < 0 ? "-" : ""}${Math.floor(abs / base)}${frac}`;
}

/** An exchange rate as plain text for exports: up to 12 decimals, no exponent, trailing zeros removed. */
export function formatRateExact(rate: number): string {
  return rate.toFixed(12).replace(/0+$/, "").replace(/\.$/, "");
}
