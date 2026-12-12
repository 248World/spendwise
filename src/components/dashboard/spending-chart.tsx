"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatMoney, splitMoney } from "@/lib/money";
import { progressPercent } from "@/lib/goals";

export interface SpendingSlice { name: string; value: number }

/** Muted, clearly separable hues. Navy first, so the largest category reads as the anchor. */
export const CATEGORY_COLORS = ["#14213d", "#2f6f8f", "#0e7a58", "#c9a24b", "#b5654a", "#7a6a9a", "#9aa4b5"];

export function SpendingChart({ data, currency, total }: { data: SpendingSlice[]; currency: string; total: number }) {
  const t = splitMoney(total, currency);
  return (
    <div className="space-y-5">
      <div className="relative mx-auto h-44 w-44" role="img" aria-label="Donut chart of spending by category">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} outerRadius={80} paddingAngle={1.5} cornerRadius={3} startAngle={90} endAngle={-270} stroke="none">
              {data.map((d, i) => <Cell key={d.name} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />)}
            </Pie>
            <Tooltip
              contentStyle={{ border: "1px solid #e4e7ee", borderRadius: 8, boxShadow: "0 8px 24px rgba(20,33,61,.10)", fontSize: 13 }}
              formatter={(value, name) => [formatMoney(Number(value), currency), String(name)]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs text-mute">Spent</span>
          <span className="font-serif text-2xl font-medium leading-tight tabular-nums text-ink">{t.whole}<span className="text-base opacity-55">{t.fraction ? `.${t.fraction}` : ""}</span></span>
          <span className="text-xs text-mute">{t.currency}</span>
        </div>
      </div>

      <ul className="space-y-3">
        {data.map((d, i) => {
          const pct = progressPercent(d.value, total);
          return (
            <li key={d.name}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                  <span className="truncate text-ink">{d.name}</span>
                </span>
                <span className="shrink-0 tabular-nums text-ink">{formatMoney(d.value, currency)}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                </div>
                <span className="w-9 text-right text-xs tabular-nums text-mute">{pct}%</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
