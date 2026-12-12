import { addDays, daysBetween, endOfMonth, isValidIsoDate, monthLabel, monthStart, shiftMonth, todayIn } from "./dates";

export type RangeKey = "this-month" | "last-month" | "last-30" | "this-year" | "custom";
export type Bucket = "day" | "week" | "month";

export interface ResolvedRange {
  key: RangeKey;
  from: string;   // YYYY-MM-DD, inclusive
  to: string;     // YYYY-MM-DD, inclusive
  bucket: Bucket;
  label: string;
}

export const PRESETS: { key: Exclude<RangeKey, "custom">; label: string }[] = [
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "last-30", label: "Last 30 days" },
  { key: "this-year", label: "This year" },
];

const MAX_DAYS = 3660;

export function bucketFor(from: string, to: string): Bucket {
  const days = daysBetween(from, to) + 1;
  return days <= 31 ? "day" : days <= 92 ? "week" : "month";
}

/** Turns URL parameters into a safe date range in the user's timezone. Bad input falls back to "this month". */
export function resolveRange(
  input: { range?: string; from?: string; to?: string },
  timeZone: string,
  now: Date = new Date()
): ResolvedRange {
  const today = todayIn(timeZone, now);
  const month = today.slice(0, 7);
  const make = (key: RangeKey, from: string, to: string, label: string): ResolvedRange => ({ key, from, to, bucket: bucketFor(from, to), label });

  switch (input.range) {
    case "last-month": {
      const m = shiftMonth(month, -1);
      return make("last-month", monthStart(m), endOfMonth(m), monthLabel(m));
    }
    case "last-30":
      return make("last-30", addDays(today, -29), today, "Last 30 days");
    case "this-year":
      return make("this-year", `${today.slice(0, 4)}-01-01`, today, today.slice(0, 4));
    case "custom": {
      const { from, to } = input;
      if (isValidIsoDate(from) && isValidIsoDate(to) && from <= to && daysBetween(from, to) < MAX_DAYS) {
        return make("custom", from, to, `${from} to ${to}`);
      }
      break;
    }
  }
  return make("this-month", monthStart(month), today, monthLabel(month));
}

/** Short x-axis label for a chart bucket. */
export function bucketLabel(iso: string, bucket: Bucket): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(d);
  if (bucket === "month") return fmt({ month: "short", year: "2-digit" });
  if (bucket === "week") return `${fmt({ day: "numeric", month: "short" })}`;
  return fmt({ day: "numeric", month: "short" });
}

/** Longer label for tooltips: a day, a week starting on a date, or a month. */
export function bucketTitle(iso: string, bucket: Bucket): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(d);
  if (bucket === "month") return fmt({ month: "long", year: "numeric" });
  if (bucket === "week") return `Week of ${fmt({ day: "numeric", month: "short" })}`;
  return fmt({ weekday: "short", day: "numeric", month: "short" });
}
