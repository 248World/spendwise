import { addMinor, formatMoney } from "@/lib/money";
import { percentChange } from "@/lib/compare";
import { progressPercent } from "@/lib/goals";
import { CATEGORY_COLORS } from "@/components/dashboard/spending-chart";

export interface CategoryRow { category_name: string; total: number; prev_total: number; txn_count: number }

/** Ranked categories with their share of the total and the change against the previous period. */
export function CategoryTable({ rows, currency, kind }: { rows: CategoryRow[]; currency: string; kind: "income" | "expense" }) {
  const total = rows.reduce((sum, r) => addMinor(sum, Number(r.total)), 0);
  const visible = rows.filter((r) => Number(r.total) > 0 || Number(r.prev_total) > 0);

  return (
    <ul className="divide-y divide-line">
      {visible.map((r, i) => {
        const t = Number(r.total);
        const ch = percentChange(t, Number(r.prev_total));
        const good = kind === "income" ? ch?.direction === "up" : ch?.direction === "down";
        const tone = !ch || ch.direction === "flat" ? "text-mute" : good ? "text-gain" : "text-loss";
        const pct = progressPercent(t, total);
        return (
          <li key={r.category_name} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                <span className="truncate font-medium text-ink">{r.category_name}</span>
                <span className="shrink-0 text-xs text-mute">{Number(r.txn_count)} {Number(r.txn_count) === 1 ? "entry" : "entries"}</span>
              </span>
              <span className="shrink-0 tabular-nums text-ink">{formatMoney(t, currency)}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
              </div>
              <span className="w-9 text-right text-xs tabular-nums text-mute">{pct}%</span>
              <span className={`w-28 text-right text-xs tabular-nums ${tone}`}>
                {ch ? (ch.direction === "flat" ? "No change" : `${ch.direction === "up" ? "Up" : "Down"} ${ch.pct}%`) : Number(r.prev_total) === 0 && t > 0 ? "New this period" : "No earlier data"}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
