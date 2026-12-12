import Link from "next/link";
import { PRESETS, type ResolvedRange } from "@/lib/ranges";
import { cn } from "@/lib/utils";

function href(params: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `/dashboard?${s}` : "/dashboard";
}

function Segment({ children, on, href: to }: { children: React.ReactNode; on: boolean; href: string }) {
  return (
    <Link href={to} aria-current={on ? "true" : undefined}
      className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-sm", on ? "bg-ink font-medium text-white" : "text-mute hover:text-ink")}>
      {children}
    </Link>
  );
}

export function RangeFilter({ range, currency, currencies }: { range: ResolvedRange; currency: string; currencies: string[] }) {
  const customParams = range.key === "custom" ? { from: range.from, to: range.to } : {};
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="-mx-4 max-w-[100vw] overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="inline-flex gap-0.5 rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Period">
          {PRESETS.map((p) => <Segment key={p.key} on={range.key === p.key} href={href({ range: p.key, cur: currency })}>{p.label}</Segment>)}
          <details className="group relative">
            <summary className={cn("cursor-pointer list-none whitespace-nowrap rounded-md px-3 py-1.5 text-sm [&::-webkit-details-marker]:hidden", range.key === "custom" ? "bg-ink font-medium text-white" : "text-mute hover:text-ink")}>
              Custom
            </summary>
            <form action="/dashboard" method="get" className="absolute left-0 top-full z-20 mt-2 w-72 space-y-3 rounded-xl border border-line bg-surface p-4 shadow-lg shadow-ink/10">
              <input type="hidden" name="range" value="custom" />
              <input type="hidden" name="cur" value={currency} />
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-sm text-ink-soft">From
                  <input type="date" name="from" defaultValue={range.from} required className="h-10 w-full rounded-lg border border-line-strong bg-surface px-2" />
                </label>
                <label className="space-y-1 text-sm text-ink-soft">To
                  <input type="date" name="to" defaultValue={range.to} required className="h-10 w-full rounded-lg border border-line-strong bg-surface px-2" />
                </label>
              </div>
              <button type="submit" className="h-10 w-full rounded-lg bg-ink text-sm font-medium text-white hover:bg-ink-soft">Apply range</button>
            </form>
          </details>
        </div>
      </div>

      {currencies.length > 1 && (
        <div className="inline-flex gap-0.5 rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Currency">
          {currencies.map((c) => (
            <Segment key={c} on={c === currency} href={href({ range: range.key, ...customParams, cur: c })}>{c}</Segment>
          ))}
        </div>
      )}
    </div>
  );
}
