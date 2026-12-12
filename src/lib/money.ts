/**
 * Money helpers. Amounts are integers in minor units (cents). No floats anywhere.
 */
const EXPONENTS: Record<string, number> = {
  MAD: 2, USD: 2, EUR: 2, GBP: 2, CAD: 2, AED: 2, SAR: 2,
  JPY: 0, KWD: 3,
};

export function currencyExponent(currency: string): number {
  const e = EXPONENTS[currency.toUpperCase()];
  if (e === undefined) throw new Error(`Unsupported currency: ${currency}`);
  return e;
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
