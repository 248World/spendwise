import { describe, it, expect } from "vitest";
import { checkRateDate, fetchSnapshot, parseSnapshot, snapshotUrls, tagsToTry, type FetchLike } from "./provider";
import { CURRENCIES } from "../currencies";

const lower = (rates: Record<string, number>) => Object.fromEntries(Object.entries(rates).map(([k, v]) => [k.toLowerCase(), v]));
const good = () => {
  const usd: Record<string, number> = {};
  CURRENCIES.slice(0, 80).forEach((c, i) => { usd[c.code] = 1 + i / 10; });
  Object.assign(usd, { EUR: 0.92, GBP: 0.79, JPY: 150, MAD: 10 });
  return { date: "2026-12-12", usd: { ...lower(usd), btc: 0.00001, xau: 0.0004, usd: 1 } };
};

describe("parseSnapshot", () => {
  it("keeps supported currencies, uppercases codes, drops crypto, metals and USD itself", () => {
    const s = parseSnapshot(good())!;
    expect(s.date).toBe("2026-12-12");
    expect(s.rates.MAD).toBe(10);
    expect(s.rates).not.toHaveProperty("BTC");
    expect(s.rates).not.toHaveProperty("XAU");
    expect(s.rates).not.toHaveProperty("USD");
  });
  it("rejects broken, tiny or implausible responses", () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot({})).toBeNull();
    expect(parseSnapshot({ date: "nope", usd: good().usd })).toBeNull();
    expect(parseSnapshot({ date: "2026-12-12", usd: { eur: 0.9 } })).toBeNull();            // far too few
    const noEur = good(); delete (noEur.usd as Record<string, number>).eur;
    expect(parseSnapshot(noEur)).toBeNull();                                                   // missing a core currency
  });
  it("skips non-positive, non-numeric and non-finite rates", () => {
    const g = good(); Object.assign(g.usd, { mad: -1, aed: "3.67", afn: Infinity, all: 0 });
    const s = parseSnapshot(g)!;
    for (const k of ["MAD", "AED", "AFN", "ALL"]) expect(s.rates, k).not.toHaveProperty(k);
  });
});

describe("dates", () => {
  it("only prices days the source has, up to tomorrow in UTC", () => {
    expect(checkRateDate("2026-12-12", "2026-12-12")).toEqual({ ok: true });
    expect(checkRateDate("2026-12-13", "2026-12-12")).toEqual({ ok: true });
    expect(checkRateDate("2026-12-14", "2026-12-12")).toEqual({ ok: false, reason: "future" });
    expect(checkRateDate("2024-03-01", "2026-12-12")).toEqual({ ok: false, reason: "too_old" });
    expect(checkRateDate("2024-03-02", "2026-12-12")).toEqual({ ok: true });
    expect(checkRateDate("2026-02-30", "2026-12-12")).toEqual({ ok: false, reason: "invalid" });
  });
  it("falls back to the latest snapshot only for recent days", () => {
    expect(tagsToTry("2026-12-12", "2026-12-12")).toEqual(["2026-12-12", "latest"]);
    expect(tagsToTry("2026-12-11", "2026-12-12")).toEqual(["2026-12-11", "latest"]);
    expect(tagsToTry("2026-06-01", "2026-12-12")).toEqual(["2026-06-01"]);
  });
  it("builds mirror urls with the date pinned", () => {
    const urls = snapshotUrls("2026-12-12");
    expect(urls).toHaveLength(4);
    expect(urls[0]).toBe("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@2026-12-12/v1/currencies/usd.min.json");
    expect(urls[1]).toBe("https://2026-12-12.currency-api.pages.dev/v1/currencies/usd.min.json");
  });
});

describe("fetchSnapshot", () => {
  const ok = (body: unknown): ReturnType<FetchLike> => Promise.resolve({ ok: true, json: async () => body });
  it("returns the first usable answer", async () => {
    const calls: string[] = [];
    const f: FetchLike = (url) => { calls.push(url); return ok(good()); };
    expect((await fetchSnapshot("2026-12-12", f))?.rates.MAD).toBe(10);
    expect(calls).toHaveLength(1);
  });
  it("falls over to the next mirror on errors, bad status or junk", async () => {
    const seq: Array<() => ReturnType<FetchLike>> = [
      () => Promise.reject(new Error("network")),
      () => Promise.resolve({ ok: false, json: async () => ({}) }),
      () => ok({ date: "2026-12-12", usd: {} }),
      () => ok(good()),
    ];
    let i = 0;
    const f: FetchLike = () => seq[i++]();
    expect((await fetchSnapshot("2026-12-12", f))?.date).toBe("2026-12-12");
    expect(i).toBe(4);
  });
  it("gives up with null when every mirror fails", async () => {
    expect(await fetchSnapshot("2026-12-12", () => Promise.reject(new Error("down")))).toBeNull();
  });
});
