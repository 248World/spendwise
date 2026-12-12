import { describe, it, expect } from "vitest";
import { createRateEnsurer, type RateStore } from "./cache";
import type { RateSnapshot } from "./provider";

const snap = (date: string): RateSnapshot => ({ date, rates: { MAD: 10 } });
function fakeStore(have: string[] = []) {
  const saved: RateSnapshot[] = [];
  const store: RateStore = { hasDate: async (d) => have.includes(d) || saved.some((s) => s.date === d), save: async (s) => { saved.push(s); } };
  return { store, saved };
}
const at = (iso: string) => () => new Date(iso);

describe("createRateEnsurer", () => {
  it("does nothing when the day is already stored", async () => {
    const { store, saved } = fakeStore(["2026-12-12"]);
    let calls = 0;
    const ensure = createRateEnsurer({ store, fetch: async () => { calls++; return snap("2026-12-12"); }, now: at("2026-12-12T10:00:00Z") });
    expect(await ensure("2026-12-12")).toEqual({ ok: true, fetched: false });
    expect(calls).toBe(0);
    expect(saved).toHaveLength(0);
  });
  it("fetches and stores a missing day once", async () => {
    const { store, saved } = fakeStore();
    let calls = 0;
    const ensure = createRateEnsurer({ store, fetch: async (t) => { calls++; return snap(t); }, now: at("2026-12-12T10:00:00Z") });
    expect(await ensure("2026-11-01")).toEqual({ ok: true, fetched: true });
    expect(await ensure("2026-11-01")).toEqual({ ok: true, fetched: false });
    expect(calls).toBe(1);
    expect(saved[0].date).toBe("2026-11-01");
  });
  it("stores a recent day under the date the provider actually returned", async () => {
    const { store, saved } = fakeStore();
    const ensure = createRateEnsurer({ store, fetch: async (t) => (t === "latest" ? snap("2026-12-11") : null), now: at("2026-12-12T10:00:00Z") });
    expect((await ensure("2026-12-12")).ok).toBe(true);
    expect(saved[0].date).toBe("2026-12-11");
  });
  it("refuses dates the source cannot price, without calling it", async () => {
    const { store } = fakeStore();
    let calls = 0;
    const ensure = createRateEnsurer({ store, fetch: async () => { calls++; return null; }, now: at("2026-12-12T10:00:00Z") });
    expect(await ensure("2023-01-01")).toEqual({ ok: false, reason: "too_old" });
    expect(await ensure("2027-05-05")).toEqual({ ok: false, reason: "future" });
    expect(await ensure("bad")).toEqual({ ok: false, reason: "invalid" });
    expect(calls).toBe(0);
  });
  it("backs off after a failure instead of hammering the provider", async () => {
    const { store } = fakeStore();
    let calls = 0; let t = new Date("2026-12-12T10:00:00Z").getTime();
    const ensure = createRateEnsurer({ store, fetch: async () => { calls++; return null; }, now: () => new Date(t), retryAfterMs: 600_000 });
    expect(await ensure("2026-11-01")).toEqual({ ok: false, reason: "provider_unavailable" });
    const afterFirst = calls;
    await ensure("2026-11-01"); await ensure("2026-11-01");
    expect(calls).toBe(afterFirst);                 // no new attempts within the window
    t += 601_000;
    await ensure("2026-11-01");
    expect(calls).toBeGreaterThan(afterFirst);      // tries again later
  });
});
