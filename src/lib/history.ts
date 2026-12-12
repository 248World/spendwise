import { isValidIsoDate } from "./dates";

export const PAGE_SIZE = 25;

export type Order = "newest" | "oldest" | "highest" | "lowest";
export type Kind = "" | "income" | "expense" | "transfer" | "reversal";

export const ORDERS: { value: Order; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "highest", label: "Highest amount" },
  { value: "lowest", label: "Lowest amount" },
];
export const KINDS: { value: Kind; label: string }[] = [
  { value: "", label: "All types" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expenses" },
  { value: "transfer", label: "Transfers" },
  { value: "reversal", label: "Reversals" },
];

export interface HistoryFilters {
  q: string; kind: Kind; account: string; category: string; currency: string;
  from: string; to: string; order: Order; page: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Turns untrusted URL parameters into safe filters. Anything invalid is quietly dropped. */
export function parseHistoryParams(sp: Raw): HistoryFilters {
  const kind = first(sp.kind);
  const order = first(sp.order);
  const from = isValidIsoDate(first(sp.from)) ? first(sp.from) : "";
  let to = isValidIsoDate(first(sp.to)) ? first(sp.to) : "";
  if (from && to && from > to) to = "";
  const page = Number.parseInt(first(sp.page), 10);
  return {
    q: first(sp.q).trim().slice(0, 80),
    kind: KINDS.some((k) => k.value === kind) ? (kind as Kind) : "",
    account: isUuid(first(sp.account)) ? first(sp.account) : "",
    category: isUuid(first(sp.category)) ? first(sp.category) : "",
    currency: /^[A-Z]{3}$/.test(first(sp.currency)) ? first(sp.currency) : "",
    from, to,
    order: ORDERS.some((o) => o.value === order) ? (order as Order) : "newest",
    page: Number.isFinite(page) ? Math.min(Math.max(page, 1), 10_000) : 1,
  };
}

/** Query string for a filter set, leaving out defaults. Returns "" or "?a=b". */
export function toQueryString(f: HistoryFilters, overrides: Partial<HistoryFilters> = {}): string {
  const m = { ...f, ...overrides };
  const p = new URLSearchParams();
  if (m.q) p.set("q", m.q);
  if (m.kind) p.set("kind", m.kind);
  if (m.account) p.set("account", m.account);
  if (m.category) p.set("category", m.category);
  if (m.currency) p.set("currency", m.currency);
  if (m.from) p.set("from", m.from);
  if (m.to) p.set("to", m.to);
  if (m.order !== "newest") p.set("order", m.order);
  if (m.page > 1) p.set("page", String(m.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function activeFilterCount(f: HistoryFilters): number {
  return [f.q, f.kind, f.account, f.category, f.currency, f.from, f.to].filter(Boolean).length;
}

export function rpcArgs(f: HistoryFilters, page: number = f.page) {
  const sort = f.order === "highest" || f.order === "lowest" ? "amount" : "date";
  const dir = f.order === "oldest" || f.order === "lowest" ? "asc" : "desc";
  return {
    p_q: f.q || null, p_kind: f.kind || null, p_account: f.account || null, p_category: f.category || null,
    p_currency: f.currency || null, p_from: f.from || null, p_to: f.to || null,
    p_sort: sort, p_dir: dir, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE,
  };
}
