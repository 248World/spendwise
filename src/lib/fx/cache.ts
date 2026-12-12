import { checkRateDate, fetchSnapshot, FX_SOURCE, tagsToTry, type RateSnapshot } from "./provider";

export interface RateStore {
  hasDate(date: string): Promise<boolean>;
  save(snapshot: RateSnapshot, source: string): Promise<void>;
}

export interface EnsureDeps {
  store: RateStore;
  fetch?: (tag: string) => Promise<RateSnapshot | null>;
  now?: () => Date;
  /** How long to leave a date alone after the provider failed for it. */
  retryAfterMs?: number;
}

export type EnsureResult =
  | { ok: true; fetched: boolean }
  | { ok: false; reason: "invalid" | "too_old" | "future" | "provider_unavailable" };

/**
 * Makes sure the rates for a day are stored. Never throws: when the provider is down the caller still
 * asks the database, which may have a recent day to fall back on, or says "rate_unavailable".
 */
export function createRateEnsurer({ store, fetch: fetchTag = (t) => fetchSnapshot(t), now = () => new Date(), retryAfterMs = 10 * 60_000 }: EnsureDeps) {
  const failedAt = new Map<string, number>();
  return async function ensureRates(date: string): Promise<EnsureResult> {
    const todayUtc = now().toISOString().slice(0, 10);
    const check = checkRateDate(date, todayUtc);
    if (!check.ok) return { ok: false, reason: check.reason };

    if (await store.hasDate(date)) return { ok: true, fetched: false };

    const last = failedAt.get(date);
    if (last !== undefined && now().getTime() - last < retryAfterMs) return { ok: false, reason: "provider_unavailable" };

    for (const tag of tagsToTry(date, todayUtc)) {
      const snap = await fetchTag(tag);
      if (!snap) continue;
      await store.save(snap, FX_SOURCE);
      failedAt.delete(date);
      return { ok: true, fetched: true };
    }
    failedAt.set(date, now().getTime());
    return { ok: false, reason: "provider_unavailable" };
  };
}
