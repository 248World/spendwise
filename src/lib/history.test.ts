import { describe, it, expect } from "vitest";
import { activeFilterCount, parseHistoryParams, rpcArgs, toQueryString } from "./history";

const ID = "3f2b8c1e-9d4a-4b6e-8f10-2a5c7d9e1b34";

describe("parseHistoryParams", () => {
  it("defaults to newest, page 1, no filters", () => {
    const f = parseHistoryParams({});
    expect(f).toMatchObject({ q: "", kind: "", order: "newest", page: 1 });
    expect(activeFilterCount(f)).toBe(0);
  });
  it("accepts valid values", () => {
    const f = parseHistoryParams({ q: " taxi ", kind: "expense", account: ID, category: ID, currency: "MAD", from: "2026-12-01", to: "2026-12-31", order: "highest", page: "3" });
    expect(f).toMatchObject({ q: "taxi", kind: "expense", account: ID, currency: "MAD", from: "2026-12-01", to: "2026-12-31", order: "highest", page: 3 });
    expect(activeFilterCount(f)).toBe(7);
  });
  it("drops anything invalid or hostile", () => {
    const f = parseHistoryParams({ kind: "gift", account: "1 OR 1=1", category: "x", currency: "mad", from: "2026-02-30", to: "nope", order: "random", page: "-4" });
    expect(f).toMatchObject({ kind: "", account: "", category: "", currency: "", from: "", to: "", order: "newest", page: 1 });
  });
  it("drops a reversed date range's end date", () => {
    expect(parseHistoryParams({ from: "2026-12-31", to: "2026-12-01" }).to).toBe("");
  });
  it("limits search length, page size and takes the first of repeated params", () => {
    expect(parseHistoryParams({ q: "a".repeat(500) }).q).toHaveLength(80);
    expect(parseHistoryParams({ page: "999999" }).page).toBe(10_000);
    expect(parseHistoryParams({ kind: ["income", "expense"] }).kind).toBe("income");
  });
});

describe("toQueryString", () => {
  it("omits defaults and round-trips", () => {
    const f = parseHistoryParams({ q: "taxi & bus", kind: "expense", order: "oldest", page: "2" });
    const qs = toQueryString(f);
    expect(qs).toBe("?q=taxi+%26+bus&kind=expense&order=oldest&page=2");
    expect(parseHistoryParams(Object.fromEntries(new URLSearchParams(qs)))).toEqual(f);
    expect(toQueryString(parseHistoryParams({}))).toBe("");
  });
  it("applies overrides", () => {
    const f = parseHistoryParams({ q: "x", page: "4" });
    expect(toQueryString(f, { page: 1 })).toBe("?q=x");
  });
});

describe("rpcArgs", () => {
  it("maps orders to sort and direction, and pages to offsets", () => {
    expect(rpcArgs(parseHistoryParams({ order: "highest" }))).toMatchObject({ p_sort: "amount", p_dir: "desc", p_offset: 0, p_limit: 25 });
    expect(rpcArgs(parseHistoryParams({ order: "lowest" }))).toMatchObject({ p_sort: "amount", p_dir: "asc" });
    expect(rpcArgs(parseHistoryParams({ order: "oldest", page: "3" }))).toMatchObject({ p_sort: "date", p_dir: "asc", p_offset: 50 });
  });
  it("sends null for empty filters", () => {
    expect(rpcArgs(parseHistoryParams({}))).toMatchObject({ p_q: null, p_kind: null, p_account: null, p_currency: null, p_from: null });
  });
});
