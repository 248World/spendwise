"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { addMinor, currencyExponent, formatMoney } from "@/lib/money";

export interface CashflowPoint { label: string; title: string; income: number; expense: number }

const GAIN = "#0e7a58";
const LOSS = "#c4372f";
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function ChartTooltip({ active, payload, currency }: { active?: boolean; payload?: { payload: CashflowPoint }[]; currency: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as CashflowPoint;
  const net = addMinor(p.income, -p.expense);
  const rows: [string, string, string][] = [
    ["Income", GAIN, formatMoney(p.income, currency)],
    ["Expenses", LOSS, formatMoney(p.expense, currency)],
  ];
  return (
    <div className="min-w-44 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm shadow-lg shadow-ink/10">
      <p className="mb-1.5 font-medium text-ink">{p.title}</p>
      {rows.map(([name, color, value]) => (
        <p key={name} className="flex items-center justify-between gap-4 text-mute">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: color }} />{name}</span>
          <span className="tabular-nums text-ink">{value}</span>
        </p>
      ))}
      <p className="mt-1.5 flex items-center justify-between gap-4 border-t border-line pt-1.5 text-mute">
        <span>Net</span>
        <span className={`font-medium tabular-nums ${net < 0 ? "text-loss" : "text-gain"}`}>{net > 0 ? "+" : ""}{formatMoney(net, currency)}</span>
      </p>
    </div>
  );
}

export function CashflowLegend() {
  return (
    <div className="flex items-center gap-4 text-sm text-mute">
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: GAIN }} />Income</span>
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: LOSS }} />Expenses</span>
    </div>
  );
}

export function CashflowChart({ data, currency }: { data: CashflowPoint[]; currency: string }) {
  const divisor = 10 ** currencyExponent(currency); // display scaling for axis labels only
  return (
    <div className="h-72 w-full" role="img" aria-label="Chart of income and expenses over the selected period">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: -8 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="#e4e7ee" strokeDasharray="2 5" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#cfd5e0" }} tick={{ fill: "#5d6985", fontSize: 12 }} tickMargin={10} interval="preserveStartEnd" minTickGap={20} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: "#8b95ab", fontSize: 12 }} width={48} tickCount={5} tickFormatter={(v: number) => compact.format(v / divisor)} />
          <Tooltip cursor={{ fill: "#14213d", fillOpacity: 0.04 }} content={(props) => <ChartTooltip active={props.active} payload={props.payload as unknown as { payload: CashflowPoint }[] | undefined} currency={currency} />} />
          <Bar dataKey="income" name="Income" fill={GAIN} radius={[3, 3, 0, 0]} maxBarSize={16} />
          <Bar dataKey="expense" name="Expenses" fill={LOSS} radius={[3, 3, 0, 0]} maxBarSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
