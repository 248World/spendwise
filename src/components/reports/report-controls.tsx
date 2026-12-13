import Link from "next/link";
import { VIEWS, reportHref, type ReportPeriod } from "@/lib/reports";
import { cn } from "@/lib/utils";

function Seg({ on, href, children }: { on: boolean; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={on ? "true" : undefined}
      className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-sm", on ? "bg-ink font-medium text-white" : "text-mute hover:text-ink")}>
      {children}
    </Link>
  );
}

export function ReportControls({ period, currency, currencies }: { period: ReportPeriod; currency: string; currencies: string[] }) {
  const step = "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink hover:bg-paper";
  const off = "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-faint";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="inline-flex gap-0.5 rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Report type">
        {VIEWS.map((v) => <Seg key={v.value} on={period.view === v.value} href={reportHref(v.value, null, currency)}>{v.label}</Seg>)}
      </div>

      <div className="flex items-center gap-2">
        <Link href={reportHref(period.view, period.prevKey, currency)} className={step} aria-label="Previous period" rel="prev">
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5l-5 5 5 5" /></svg>
        </Link>
        <span className="min-w-40 text-center text-sm font-medium text-ink">{period.label}</span>
        {period.nextKey
          ? <Link href={reportHref(period.view, period.nextKey, currency)} className={step} aria-label="Next period" rel="next"><svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5l5 5-5 5" /></svg></Link>
          : <span className={off} aria-disabled="true"><svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5l5 5-5 5" /></svg></span>}
      </div>

      {currencies.length > 1 && (
        <div className="inline-flex gap-0.5 rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Currency">
          {currencies.map((c) => <Seg key={c} on={c === currency} href={reportHref(period.view, period.key, c)}>{c}</Seg>)}
        </div>
      )}
    </div>
  );
}

export function ExportMenu({ period, currency }: { period: ReportPeriod; currency: string }) {
  const q = (kind: string, scope: string) => `/reports/export?${new URLSearchParams({ kind, scope, view: period.view, p: period.key, cur: currency }).toString()}`;
  const item = "block px-4 py-2.5 text-sm text-ink hover:bg-paper";
  return (
    <details className="relative">
      <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-paper [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3v10M6 9l4 4 4-4M4 16h12" /></svg>
        Export CSV
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg shadow-ink/10">
        <a className={item} href={q("transactions", "period")} download>Transactions in this period<span className="block text-xs text-mute">Every income, expense and transfer, all currencies</span></a>
        <a className={item} href={q("categories", "period")} download>Category summary<span className="block text-xs text-mute">Totals per category in {currency}, with the previous period</span></a>
        <a className={`${item} border-t border-line`} href={q("transactions", "all")} download>All transactions, ever<span className="block text-xs text-mute">Your complete history</span></a>
      </div>
    </details>
  );
}
