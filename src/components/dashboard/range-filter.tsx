import Link from "next/link";
import { PRESETS, type ResolvedRange } from "@/lib/ranges";

function href(params: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `/dashboard?${s}` : "/dashboard";
}

export function RangeFilter({ range, currency, currencies }: { range: ResolvedRange; currency: string; currencies: string[] }) {
  const pill = (active: boolean) =>
    `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${active ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`;
  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {PRESETS.map((p) => (
          <Link key={p.key} href={href({ range: p.key, cur: currency })} className={pill(range.key === p.key)}>{p.label}</Link>
        ))}
      </div>
      <form action="/dashboard" method="get" className="flex flex-wrap items-end gap-2 text-sm">
        <input type="hidden" name="range" value="custom" />
        <input type="hidden" name="cur" value={currency} />
        <label className="flex flex-col gap-1 text-slate-600">From
          <input type="date" name="from" defaultValue={range.from} required className="h-9 rounded-md border border-slate-300 bg-white px-2" />
        </label>
        <label className="flex flex-col gap-1 text-slate-600">To
          <input type="date" name="to" defaultValue={range.to} required className="h-9 rounded-md border border-slate-300 bg-white px-2" />
        </label>
        <button type="submit" className={`h-9 rounded-md px-3 font-medium ${range.key === "custom" ? "bg-emerald-600 text-white" : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"}`}>Apply</button>
        {currencies.length > 1 && (
          <div className="ml-auto flex items-center gap-1">
            {currencies.map((c) => (
              <Link key={c} href={href({ range: range.key, from: range.key === "custom" ? range.from : undefined, to: range.key === "custom" ? range.to : undefined, cur: c })}
                className={pill(c === currency)}>{c}</Link>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
