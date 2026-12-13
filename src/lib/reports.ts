import { addDays, daysBetween, endOfMonth, isValidIsoDate, isValidMonth, monthLabel, monthStart, rangeText, shiftMonth, todayIn } from "./dates";

export type ReportView = "week" | "month" | "year";
export const VIEWS: { value: ReportView; label: string }[] = [
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "year", label: "Annual" },
];

export interface ReportPeriod {
  view: ReportView;
  key: string;            // week: Monday's date, month: YYYY-MM, year: YYYY
  label: string;
  from: string;           // first day of the period
  to: string;             // last day of the period
  effectiveTo: string;    // last day with data so far (today while the period is still running)
  inProgress: boolean;
  prevKey: string;
  nextKey: string | null; // null when the next period has not started
  prevFrom: string;       // comparison window; shortened while in progress so like is compared with like
  prevTo: string;
  bucket: "day" | "month";
}

/** The Monday on or before a date. */
export function mondayOf(iso: string): string {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(iso, -((day + 6) % 7));
}

const validYear = (k: string) => /^\d{4}$/.test(k) && +k >= 2000 && +k <= 2100;

function bounds(view: ReportView, key: string) {
  if (view === "week") {
    const to = addDays(key, 6);
    return { from: key, to, prevKey: addDays(key, -7), nextKey: addDays(key, 7), label: rangeText(key, to) };
  }
  if (view === "month") {
    return { from: monthStart(key), to: endOfMonth(key), prevKey: shiftMonth(key, -1), nextKey: shiftMonth(key, 1), label: monthLabel(key) };
  }
  const y = Number(key);
  return { from: `${key}-01-01`, to: `${key}-12-31`, prevKey: String(y - 1), nextKey: String(y + 1), label: key };
}

const startOf = (view: ReportView, key: string) => bounds(view, key).from;

/** Turns untrusted URL values into a report period in the user's timezone. Anything odd falls back to the current period. */
export function resolveReportPeriod(viewIn: string | undefined, keyIn: string | undefined, timeZone: string, now: Date = new Date()): ReportPeriod {
  const today = todayIn(timeZone, now);
  const view: ReportView = viewIn === "week" || viewIn === "month" || viewIn === "year" ? viewIn : "month";
  const currentKey = view === "week" ? mondayOf(today) : view === "month" ? today.slice(0, 7) : today.slice(0, 4);

  const ok = keyIn !== undefined && (view === "week" ? isValidIsoDate(keyIn) : view === "month" ? isValidMonth(keyIn) : validYear(keyIn));
  let key = ok ? (view === "week" ? mondayOf(keyIn!) : keyIn!) : currentKey;
  if (startOf(view, key) > today) key = currentKey; // never report on the future

  const b = bounds(view, key);
  const inProgress = b.to > today;
  const effectiveTo = inProgress ? today : b.to;
  const prev = bounds(view, b.prevKey);
  let prevTo = prev.to;
  if (inProgress) {
    const capped = addDays(prev.from, daysBetween(b.from, effectiveTo));
    if (capped < prevTo) prevTo = capped;
  }
  return {
    view, key, label: b.label, from: b.from, to: b.to, effectiveTo, inProgress,
    prevKey: b.prevKey,
    nextKey: startOf(view, b.nextKey) <= today ? b.nextKey : null,
    prevFrom: prev.from, prevTo,
    bucket: view === "year" ? "month" : "day",
  };
}

export function reportHref(view: ReportView, key: string | null, currency?: string): string {
  const q = new URLSearchParams({ view });
  if (key) q.set("p", key);
  if (currency) q.set("cur", currency);
  return `/reports?${q.toString()}`;
}
