import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addMinor, formatMoney } from "@/lib/money";
import { budgetState } from "@/lib/budgets";
import { percentChange, previousPeriod, type Change } from "@/lib/compare";
import { progressPercent } from "@/lib/goals";
import { addDays, daysBetween, monthLabel, rangeText, todayIn } from "@/lib/dates";
import { bucketLabel, bucketTitle, resolveRange } from "@/lib/ranges";
import { EmptyState, PageHeader, Panel } from "@/components/ui/panel";
import { Money } from "@/components/ui/money";
import { Badge } from "@/components/ui/badge";
import { RangeFilter } from "@/components/dashboard/range-filter";
import { CashflowChart, CashflowLegend, type CashflowPoint } from "@/components/dashboard/cashflow-chart";
import { SpendingChart, type SpendingSlice } from "@/components/dashboard/spending-chart";
import { TransactionList, TX_SELECT, type TxRow } from "@/components/transactions/transaction-list";

export const metadata = { title: "Overview" };

interface SearchParams { range?: string; from?: string; to?: string; cur?: string }
interface AccountRow { type: string; currency: string; current_balance: number }
interface CatRow { category_name: string; total: number }
interface SeriesRow { bucket: string; income: number; expense: number }
interface BudgetRow { budget_id: string; category_name: string; currency: string; limit_amount: number; spent_amount: number }

const TOP_CATEGORIES = 6;
const BAR = { ok: "bg-gain", warning: "bg-warn", over: "bg-loss" } as const;

function changeText(c: Change | null) {
  if (!c) return "No earlier period to compare";
  if (c.direction === "flat") return "Same as the previous period";
  return `${c.pct}% ${c.direction === "up" ? "more" : "less"} than the previous period`;
}

function Figure({ label, minor, currency, tone, note }: { label: string; minor: number; currency: string; tone: string; note: string }) {
  return (
    <div className="px-5 py-4 first:pl-0 md:py-1">
      <p className="text-sm text-mute">{label}</p>
      <p className={`mt-1 ${tone}`}><Money minor={minor} currency={currency} size="lg" /></p>
      <p className="mt-1 text-xs text-mute">{note}</p>
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const supabase = await createClient();

  const [{ data: profile }, { data: accountRows }] = await Promise.all([
    supabase.from("profiles").select("default_currency, timezone").single(),
    supabase.from("accounts").select("type, currency, current_balance").eq("is_archived", false),
  ]);
  const accounts = (accountRows ?? []) as AccountRow[];

  if (accounts.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
        <EmptyState title="Add your first account">
          Balances, charts and budgets appear once you have an account. <Link href="/accounts" className="font-medium text-ink underline underline-offset-4">Add an account</Link>
        </EmptyState>
      </div>
    );
  }

  const tz = profile?.timezone ?? "UTC";
  const today = todayIn(tz);
  const defaultCurrency = profile?.default_currency ?? "MAD";
  const currencies = [...new Set(accounts.map((a) => a.currency))].sort((a, b) => (a === defaultCurrency ? -1 : b === defaultCurrency ? 1 : a.localeCompare(b)));
  const cur = sp.cur && currencies.includes(sp.cur) ? sp.cur : currencies[0];
  const range = resolveRange(sp, tz);
  const prev = previousPeriod(range.from, range.to, daysBetween, addDays);
  const args = { p_from: range.from, p_to: range.to, p_currency: cur };

  const [summaryRes, prevRes, catRes, seriesRes, budgetRes, recentRes] = await Promise.all([
    supabase.rpc("cashflow_summary", args),
    supabase.rpc("cashflow_summary", { p_from: prev.from, p_to: prev.to, p_currency: cur }),
    supabase.rpc("spending_by_category", args),
    supabase.rpc("cashflow_series", { ...args, p_bucket: range.bucket }),
    supabase.rpc("budget_progress", { p_month: range.to }),
    supabase.from("transactions").select(TX_SELECT).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(8),
  ]);
  for (const [name, res] of [["summary", summaryRes], ["previous", prevRes], ["categories", catRes], ["series", seriesRes], ["budgets", budgetRes]] as const) {
    if (res.error) console.error(`dashboard ${name} failed:`, res.error.code, res.error.message);
  }
  const loadFailed = Boolean(summaryRes.error || catRes.error || seriesRes.error);

  let available = 0;
  let savings = 0;
  for (const a of accounts.filter((x) => x.currency === cur)) {
    if (a.type === "savings") savings = addMinor(savings, Number(a.current_balance));
    else available = addMinor(available, Number(a.current_balance));
  }
  const total = addMinor(available, savings);
  const savingsShare = total > 0 && savings > 0 ? progressPercent(savings, total) : 0;

  const row = (res: typeof summaryRes) => (res.data as { income: number; expense: number }[] | null)?.[0];
  const income = Number(row(summaryRes)?.income ?? 0);
  const expense = Number(row(summaryRes)?.expense ?? 0);
  const net = addMinor(income, -expense);
  const prevIncome = Number(row(prevRes)?.income ?? 0);
  const prevExpense = Number(row(prevRes)?.expense ?? 0);

  const cats = ((catRes.data ?? []) as CatRow[]).map((c) => ({ name: c.category_name, value: Number(c.total) }));
  const rest = cats.slice(TOP_CATEGORIES).reduce((sum, c) => addMinor(sum, c.value), 0);
  const slices: SpendingSlice[] = rest > 0 ? [...cats.slice(0, TOP_CATEGORIES), { name: "Other", value: rest }] : cats.slice(0, TOP_CATEGORIES);

  const series: CashflowPoint[] = ((seriesRes.data ?? []) as SeriesRow[]).map((r) => ({
    label: bucketLabel(r.bucket, range.bucket), title: bucketTitle(r.bucket, range.bucket), income: Number(r.income), expense: Number(r.expense),
  }));

  const budgets = ((budgetRes.data ?? []) as BudgetRow[])
    .filter((b) => b.currency === cur)
    .map((b) => ({ ...b, spent: Number(b.spent_amount), limit: Number(b.limit_amount) }))
    .map((b) => ({ ...b, state: budgetState(b.spent, b.limit) }))
    .sort((a, b) => b.state.pct - a.state.pct)
    .slice(0, 4);

  const recent = (recentRes.data ?? []) as unknown as TxRow[];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={<>{range.label}, {rangeText(range.from, range.to)}</>}
        action={<Link href="/transactions/new" className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink-soft md:hidden">Add transaction</Link>}
      />

      <RangeFilter range={range} currency={cur} currencies={currencies} />

      {loadFailed && <p role="alert" className="rounded-lg border border-loss/20 bg-loss-tint px-3 py-2 text-sm text-loss">Some figures could not be loaded. Refresh the page to try again.</p>}

      {/* Balance */}
      <section className="rounded-2xl border border-line bg-surface p-6 md:p-8" aria-label="Balance">
        <p className="text-sm text-mute">Total balance</p>
        <p className={`mt-2 ${total < 0 ? "text-loss" : "text-ink"}`}><Money minor={total} currency={cur} size="hero" /></p>

        {total > 0 && (
          <div className="mt-6 max-w-xl">
            <div className="flex h-1.5 overflow-hidden rounded-full bg-line" role="img" aria-label={`${savingsShare}% of your balance is in savings`}>
              <div className="h-full bg-ink" style={{ width: `${100 - savingsShare}%` }} />
              <div className="h-full bg-gain" style={{ width: `${savingsShare}%` }} />
            </div>
            <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-ink" /><dt className="text-mute">Available</dt><dd className="font-medium tabular-nums text-ink">{formatMoney(available, cur)}</dd></div>
              <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-gain" /><dt className="text-mute">Savings</dt><dd className="font-medium tabular-nums text-ink">{formatMoney(savings, cur)}</dd></div>
            </dl>
          </div>
        )}
        {total <= 0 && (
          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div className="flex gap-2"><dt className="text-mute">Available</dt><dd className="font-medium tabular-nums text-ink">{formatMoney(available, cur)}</dd></div>
            <div className="flex gap-2"><dt className="text-mute">Savings</dt><dd className="font-medium tabular-nums text-ink">{formatMoney(savings, cur)}</dd></div>
          </dl>
        )}
      </section>

      {/* Period figures: one ruled strip, not three boxes */}
      <section aria-label="This period" className="grid divide-y divide-line rounded-xl border border-line bg-surface px-5 md:grid-cols-3 md:divide-x md:divide-y-0 md:px-8 md:py-5">
        <Figure label="Income" minor={income} currency={cur} tone="text-gain" note={changeText(percentChange(income, prevIncome))} />
        <div className="md:pl-5"><Figure label="Expenses" minor={expense} currency={cur} tone="text-loss" note={changeText(percentChange(expense, prevExpense))} /></div>
        <div className="md:pl-5"><Figure label="Net cash flow" minor={net} currency={cur} tone={net < 0 ? "text-loss" : "text-gain"} note={net < 0 ? "You spent more than you earned" : net > 0 ? "You kept more than you spent" : "Income matched spending"} /></div>
      </section>

      <Panel title="Money in and out" action={<CashflowLegend />} bodyClassName="pt-6">
        {income > 0 || expense > 0
          ? <CashflowChart data={series} currency={cur} />
          : <EmptyState title="Nothing in this period">Income and expenses you record will be charted here.</EmptyState>}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Where the money went">
          {slices.length > 0
            ? <SpendingChart data={slices} currency={cur} total={expense} />
            : <EmptyState title="No expenses yet">Record an expense and its categories show up here.</EmptyState>}
        </Panel>

        <Panel title={`Budgets for ${monthLabel(range.to.slice(0, 7))}`} action={<Link href={`/budgets?month=${range.to.slice(0, 7)}`} className="text-sm text-mute underline underline-offset-4 hover:text-ink">Manage</Link>}>
          {budgets.length === 0 ? (
            <EmptyState title={`No ${cur} budgets this month`}>
              Set a monthly limit for a category to see how it is going. <Link href="/budgets" className="font-medium text-ink underline underline-offset-4">Set a budget</Link>
            </EmptyState>
          ) : (
            <ul className="space-y-5">
              {budgets.map((b) => (
                <li key={b.budget_id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm font-medium text-ink">
                      {b.category_name}
                      {b.state.level === "warning" && <Badge tone="warn">Near limit</Badge>}
                      {b.state.level === "over" && <Badge tone="loss">Over budget</Badge>}
                    </span>
                    <span className="text-sm tabular-nums text-mute"><span className="text-ink">{formatMoney(b.spent, cur)}</span> of {formatMoney(b.limit, cur)}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.min(b.state.pct, 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${b.category_name} budget used`}>
                    <div className={`h-full rounded-full ${BAR[b.state.level]}`} style={{ width: `${Math.min(b.state.pct, 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section aria-label="Recent transactions">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink">Recent transactions</h2>
          <Link href="/transactions" className="text-sm text-mute underline underline-offset-4 hover:text-ink">See all</Link>
        </div>
        {recent.length === 0
          ? <EmptyState title="Nothing recorded yet">Add your first transaction to start your history.</EmptyState>
          : <TransactionList rows={recent} today={today} />}
      </section>
    </div>
  );
}
