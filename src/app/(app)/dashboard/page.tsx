import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addMinor, formatMoney } from "@/lib/money";
import { budgetState } from "@/lib/budgets";
import { bucketLabel, resolveRange } from "@/lib/ranges";
import { monthLabel } from "@/lib/dates";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RangeFilter } from "@/components/dashboard/range-filter";
import { CashflowChart, type CashflowPoint } from "@/components/dashboard/cashflow-chart";
import { SpendingChart, type SpendingSlice } from "@/components/dashboard/spending-chart";
import { TransactionList, TX_SELECT, type TxRow } from "@/components/transactions/transaction-list";

export const metadata = { title: "Dashboard · SpendWise" };

interface SearchParams { range?: string; from?: string; to?: string; cur?: string }
interface AccountRow { type: string; currency: string; current_balance: number }
interface CatRow { category_id: string | null; category_name: string; total: number }
interface SeriesRow { bucket: string; income: number; expense: number }
interface BudgetRow { budget_id: string; category_name: string; currency: string; limit_amount: number; spent_amount: number }

const TOP_CATEGORIES = 6;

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
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Add an account to get started. <Link href="/accounts" className="font-medium text-emerald-700 hover:underline">Go to accounts</Link>
        </div>
      </div>
    );
  }

  const defaultCurrency = profile?.default_currency ?? "MAD";
  const currencies = [...new Set(accounts.map((a) => a.currency))].sort((a, b) => (a === defaultCurrency ? -1 : b === defaultCurrency ? 1 : a.localeCompare(b)));
  const cur = sp.cur && currencies.includes(sp.cur) ? sp.cur : currencies[0];
  const range = resolveRange(sp, profile?.timezone ?? "UTC");
  const args = { p_from: range.from, p_to: range.to, p_currency: cur };

  const [summaryRes, catRes, seriesRes, budgetRes, recentRes] = await Promise.all([
    supabase.rpc("cashflow_summary", args),
    supabase.rpc("spending_by_category", args),
    supabase.rpc("cashflow_series", { ...args, p_bucket: range.bucket }),
    supabase.rpc("budget_progress", { p_month: range.to }),
    supabase.from("transactions").select(TX_SELECT).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(8),
  ]);
  for (const [name, res] of [["summary", summaryRes], ["categories", catRes], ["series", seriesRes], ["budgets", budgetRes]] as const) {
    if (res.error) console.error(`dashboard ${name} failed:`, res.error.code, res.error.message);
  }
  const loadFailed = Boolean(summaryRes.error || catRes.error || seriesRes.error);

  // Balances (integers only)
  let available = 0;
  let savings = 0;
  for (const a of accounts.filter((x) => x.currency === cur)) {
    if (a.type === "savings") savings = addMinor(savings, Number(a.current_balance));
    else available = addMinor(available, Number(a.current_balance));
  }
  const totalBalance = addMinor(available, savings);

  const s = (summaryRes.data as { income: number; expense: number }[] | null)?.[0];
  const income = Number(s?.income ?? 0);
  const expense = Number(s?.expense ?? 0);
  const net = addMinor(income, -expense);

  const cats = ((catRes.data ?? []) as CatRow[]).map((c) => ({ name: c.category_name, value: Number(c.total) }));
  const top = cats.slice(0, TOP_CATEGORIES);
  const rest = cats.slice(TOP_CATEGORIES).reduce((sum, c) => addMinor(sum, c.value), 0);
  const slices: SpendingSlice[] = rest > 0 ? [...top, { name: "Other", value: rest }] : top;

  const series: CashflowPoint[] = ((seriesRes.data ?? []) as SeriesRow[]).map((r) => ({
    label: bucketLabel(r.bucket, range.bucket), income: Number(r.income), expense: Number(r.expense),
  }));
  const hasActivity = income > 0 || expense > 0;

  const budgets = ((budgetRes.data ?? []) as BudgetRow[])
    .filter((b) => b.currency === cur)
    .map((b) => ({ ...b, spent: Number(b.spent_amount), limit: Number(b.limit_amount) }))
    .map((b) => ({ ...b, state: budgetState(b.spent, b.limit) }))
    .sort((a, b) => b.state.pct - a.state.pct)
    .slice(0, 4);
  const barTone = { ok: "bg-emerald-600", warning: "bg-amber-500", over: "bg-red-600" } as const;

  const recent = (recentRes.data ?? []) as unknown as TxRow[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">{range.label} · {cur}</p>
        </div>
        <Link href="/transactions/new" className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">Add transaction</Link>
      </div>

      <RangeFilter range={range} currency={cur} currencies={currencies} />

      {loadFailed && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Some figures could not be loaded. Please refresh the page.</p>}

      <section aria-label="Balances" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiCard label="Total balance" value={formatMoney(totalBalance, cur)} tone={totalBalance < 0 ? "text-red-600" : "text-slate-900"} hint="Available + savings" />
        <KpiCard label="Available" value={formatMoney(available, cur)} tone={available < 0 ? "text-red-600" : "text-slate-900"} hint="Excludes savings accounts" />
        <KpiCard label="Savings" value={formatMoney(savings, cur)} tone="text-emerald-700" hint="Kept separate" />
        <KpiCard label="Income" value={formatMoney(income, cur)} tone="text-emerald-700" hint={range.label} />
        <KpiCard label="Expenses" value={formatMoney(expense, cur)} tone="text-red-600" hint={range.label} />
        <KpiCard label="Net cash flow" value={`${net > 0 ? "+" : ""}${formatMoney(net, cur)}`} tone={net < 0 ? "text-red-600" : "text-emerald-700"} hint="Income − expenses" />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-3">
          <h2 className="mb-3 text-base font-semibold text-slate-900">Income vs expenses</h2>
          {hasActivity ? <CashflowChart data={series} currency={cur} /> : <p className="py-16 text-center text-sm text-slate-500">No income or expenses in this period.</p>}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2">
          <h2 className="mb-3 text-base font-semibold text-slate-900">Where the money went</h2>
          {slices.length > 0 ? <SpendingChart data={slices} currency={cur} total={expense} /> : <p className="py-16 text-center text-sm text-slate-500">No expenses in this period.</p>}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Budgets · {monthLabel(range.to.slice(0, 7))}</h2>
            <Link href={`/budgets?month=${range.to.slice(0, 7)}`} className="text-sm text-emerald-700 hover:underline">Manage</Link>
          </div>
          {budgets.length === 0 ? (
            <p className="text-sm text-slate-500">No {cur} budgets for this month. <Link href="/budgets" className="font-medium text-emerald-700 hover:underline">Set one</Link>.</p>
          ) : (
            <ul className="space-y-3">
              {budgets.map((b) => (
                <li key={b.budget_id}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium text-slate-900">{b.category_name}</span>
                    <span className="tabular-nums text-slate-600">{formatMoney(b.spent, cur)} / {formatMoney(b.limit, cur)}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.min(b.state.pct, 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${b.category_name} budget used`}>
                    <div className={`h-full rounded-full ${barTone[b.state.level]}`} style={{ width: `${Math.min(b.state.pct, 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent transactions</h2>
            <Link href="/transactions" className="text-sm text-emerald-700 hover:underline">View all</Link>
          </div>
          {recent.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">Nothing recorded yet.</p> : <TransactionList rows={recent} />}
        </section>
      </div>
    </div>
  );
}
