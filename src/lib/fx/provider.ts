import { isSupportedCurrency } from "../currencies";
import { addDays, isValidIsoDate } from "../dates";

/** The free source only has history from this day. Earlier dates cannot be priced. */
export const FX_FIRST_DATE = "2024-03-02";
export const FX_SOURCE = "fawazahmed0/exchange-api";

/** Units of each currency per 1 US dollar, for one day. */
export interface RateSnapshot { date: string; rates: Record<string, number> }

export type DateCheck = { ok: true } | { ok: false; reason: "invalid" | "too_old" | "future" };

/** Which dates may be priced. A day ahead of UTC is allowed because people in Asia are already there. */
export function checkRateDate(date: string, todayUtc: string): DateCheck {
  if (!isValidIsoDate(date)) return { ok: false, reason: "invalid" };
  if (date < FX_FIRST_DATE) return { ok: false, reason: "too_old" };
  if (date > addDays(todayUtc, 1)) return { ok: false, reason: "future" };
  return { ok: true };
}

/** Snapshot tags to try, in order. Recent days fall back to "latest" if that day is not published yet. */
export function tagsToTry(date: string, todayUtc: string): string[] {
  return date >= addDays(todayUtc, -1) ? [date, "latest"] : [date];
}

export function snapshotUrls(tag: string): string[] {
  const jsd = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${tag}/v1/currencies/usd`;
  const cf = `https://${tag}.currency-api.pages.dev/v1/currencies/usd`;
  return [`${jsd}.min.json`, `${cf}.min.json`, `${jsd}.json`, `${cf}.json`];
}

const MIN_CURRENCIES = 50; // a response with far fewer is broken, not a real rate table

/** Validates the provider's JSON and keeps only currencies we support. Returns null for anything suspicious. */
export function parseSnapshot(json: unknown): RateSnapshot | null {
  if (typeof json !== "object" || json === null) return null;
  const { date, usd } = json as { date?: unknown; usd?: unknown };
  if (!isValidIsoDate(date) || typeof usd !== "object" || usd === null) return null;
  const rates: Record<string, number> = {};
  for (const [k, v] of Object.entries(usd as Record<string, unknown>)) {
    const code = k.toUpperCase();
    if (code === "USD" || !isSupportedCurrency(code)) continue;
    if (typeof v === "number" && Number.isFinite(v) && v > 0) rates[code] = v;
  }
  if (Object.keys(rates).length < MIN_CURRENCIES) return null;
  for (const must of ["EUR", "GBP", "JPY"]) if (!(must in rates)) return null;
  return { date, rates };
}

export type FetchLike = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

/** Tries each mirror in turn. Returns null when none of them gives a usable answer. */
export async function fetchSnapshot(tag: string, fetchImpl: FetchLike = fetch as unknown as FetchLike, timeoutMs = 8000): Promise<RateSnapshot | null> {
  for (const url of snapshotUrls(tag)) {
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) continue;
      const snap = parseSnapshot(await res.json());
      if (snap) return snap;
    } catch {
      /* try the next mirror */
    }
  }
  return null;
}
