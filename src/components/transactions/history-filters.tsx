import Link from "next/link";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { KINDS, ORDERS, activeFilterCount, type HistoryFilters } from "@/lib/history";

interface Option { id: string; name: string }

export function HistoryFilterBar({ filters, accounts, categories, currencies }: {
  filters: HistoryFilters; accounts: Option[]; categories: Option[]; currencies: string[];
}) {
  const secondary = [filters.kind, filters.account, filters.category, filters.currency, filters.from, filters.to].filter(Boolean).length;
  const total = activeFilterCount(filters);

  return (
    <form action="/transactions" method="get" className="space-y-3 rounded-xl border border-line bg-surface p-4" role="search" aria-label="Filter transactions">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
          <Input name="q" defaultValue={filters.q} placeholder="Search description, merchant or notes" className="pl-9" aria-label="Search transactions" maxLength={80} />
        </div>
        <div className="sm:w-48">
          <Select name="order" defaultValue={filters.order} aria-label="Sort order">
            {ORDERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </div>
        <Button type="submit" className="sm:w-24">Search</Button>
      </div>

      <details open={secondary > 0} className="group">
        <summary className="inline-flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
          More filters
          {secondary > 0 && <span className="rounded-full bg-ink px-1.5 text-xs text-white">{secondary}</span>}
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5 text-sm font-medium text-ink-soft">Type
            <Select name="kind" defaultValue={filters.kind}>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</Select>
          </label>
          <label className="space-y-1.5 text-sm font-medium text-ink-soft">Account
            <Select name="account" defaultValue={filters.account}><option value="">All accounts</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          </label>
          <label className="space-y-1.5 text-sm font-medium text-ink-soft">Category
            <Select name="category" defaultValue={filters.category}><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </label>
          {currencies.length > 1 && (
            <label className="space-y-1.5 text-sm font-medium text-ink-soft">Currency
              <Select name="currency" defaultValue={filters.currency}><option value="">All currencies</option>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
            </label>
          )}
          <label className="space-y-1.5 text-sm font-medium text-ink-soft">From
            <Input type="date" name="from" defaultValue={filters.from} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-ink-soft">To
            <Input type="date" name="to" defaultValue={filters.to} />
          </label>
        </div>
      </details>

      {total > 0 && (
        <p className="text-sm text-mute">
          {total} {total === 1 ? "filter" : "filters"} applied.{" "}
          <Link href="/transactions" className="font-medium text-ink underline underline-offset-4 hover:no-underline">Clear all</Link>
        </p>
      )}
    </form>
  );
}
