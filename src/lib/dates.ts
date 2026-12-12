/** Month helpers. A "month" is the string YYYY-MM. */
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidMonth(value: unknown): value is string {
  return typeof value === "string" && MONTH_RE.test(value);
}

/** The current month in the given IANA timezone (falls back to UTC if the zone is unknown). */
export function currentMonth(timeZone: string, now: Date = new Date()): string {
  const read = (tz: string) => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit" }).formatToParts(now);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    return `${y}-${m}`;
  };
  try {
    return read(timeZone);
  } catch {
    return read("UTC");
  }
}

export function monthStart(month: string): string {
  return `${month}-01`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string, locale = "en"): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date written YYYY-MM-DD. */
export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Today's date (YYYY-MM-DD) in the given timezone; falls back to UTC for unknown zones. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const read = (tz: string) => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value;
    return `${get("year")}-${get("month")}-${get("day")}`;
  };
  try {
    return read(timeZone);
  } catch {
    return read("UTC");
  }
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Last day of a YYYY-MM month as YYYY-MM-DD. */
export function endOfMonth(month: string): string {
  return addDays(monthStart(shiftMonth(month, 1)), -1);
}

const fmtUtc = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** "1 Dec to 11 Dec 2026", adding the year to both ends only when they differ. */
export function rangeText(from: string, to: string): string {
  if (from === to) return fmtUtc(to, { day: "numeric", month: "short", year: "numeric" });
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const a = fmtUtc(from, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  return `${a} to ${fmtUtc(to, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** Statement-style heading for a day: Today, Yesterday, or "Wed 9 Dec". */
export function dayHeading(iso: string, today: string): string {
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  const weekday = fmtUtc(iso, { weekday: "short" });
  const rest = fmtUtc(iso, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  return `${weekday} ${rest}`; // built from parts so the comma Intl adds before a year never appears
}

/** "12 Dec 2026, 14:05" in the given timezone (UTC if the zone is unknown). */
export function formatDateTime(iso: string, timeZone: string): string {
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
  try { return fmt(timeZone); } catch { return fmt("UTC"); }
}
