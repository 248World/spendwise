"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { currencyExponent, formatMoney } from "@/lib/money";

export interface CashflowPoint { label: string; income: number; expense: number }

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function CashflowChart({ data, currency }: { data: CashflowPoint[]; currency: string }) {
  const divisor = 10 ** currencyExponent(currency); // display scaling for the axis only
  return (
    <div className="h-64 w-full" role="img" aria-label="Income versus expenses chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} width={44} tickFormatter={(v: number) => compact.format(v / divisor)} />
          <Tooltip
            cursor={{ fill: "#f1f5f9" }}
            formatter={(value, name) => [formatMoney(Number(value), currency), String(name)]}
          />
          <Bar dataKey="income" name="Income" fill="#059669" radius={[3, 3, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expense" name="Expenses" fill="#dc2626" radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
