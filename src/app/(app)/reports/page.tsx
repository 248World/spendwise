import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addMinor, formatMoney } from "@/lib/money";
import { budgetState } from "@/lib/budgets";
import { describeChange, percentChange } from "@/lib/compare";
import { progressPercent, remainingAmount } from "@/lib/goals";
import { rangeText, todayIn } from "@/lib/dates";
import { bucketLabel, bucketTitle } from "@/lib/ranges";
import { resolveReportPeriod } from "@/lib/reports";
import { toQueryString, parseHistoryParams } from "@/lib/history";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Panel } from "@/components/ui/panel";
import { Figure } from "@/components/ui/figure";
import { Money } from "@/components/ui/money";
import { CashflowChart, CashflowLegend, type CashflowPoint } from "@/components/dashboard/cashflow-chart";
import { ExportMenu, ReportControls } from "@/components/reports/report-controls";
import { CategoryTable, type CategoryRow } from "@/components/reports/category-table";
import { TransactionList, fromHistoryRow, type HistoryRpcRow } from "@/components/transactions/transaction-list";

export const metadata = { title: "Reports" };

interface SeriesRow { bucket: string; income: number; expense: number }
interface BudgetRow { budget_id: string; category_name: string; currency: string; limit_amount: number; spent_amount: number }
interface GoalRow { id: string; name: string; target_amount: number; currency: string; deadline: string | null }

const BAR = { ok: "bg-gain", warning: "bg-warn", over: "bg-loss" } as const;
const none = Promise.resolve({ data: null, error: null });

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await createClient();

  const [{ data: profile }, { data: accountRows }] = await Promise.all([
    supabase.from("profiles").select("default_currency, timezone").single(),
    supabase.from("accounts").select("currency").eq("is_archived", false),
  ]);
  const currencies = [...new Set((accountRows ?? []).map((a: { currency: string }) => a.currency))].sort();
  if (currencies.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reports" />
        <EmptyState title="Nothing to report yet">Reports are built from your accounts and transactions. <Link href="/accounts" className="font-medium text-ink underline underline-offset-4">Add an account</Link> to begin.</EmptyState>
      </div>
    );
  }

  const tz = profile?.timezone ?? "UTC";
  const today = todayIn(tz);
  const preferred = profile?.default_currency ?? currencies[0];
  const cur = sp.cur && currencies.includes(sp.cur) ? sp.cur : currencies.includes(preferred) ? preferred : currencies[0];
  const period = resolveReportPeriod(sp.view, sp.p, tz);
  const now = { p_from: period.from, p_to: period.effectiveTo, p_currency: cur };
  const catArgs = { p_from: period.from, p_to: period.effectiveTo, p_prev_from: period.prevFrom, p_prev_to: period.prevTo, p_currency: cur };

  const [summaryRes, prevRes, seriesRes, expRes, incRes, flowRes, goalsRes, progRes, budgetRes, topRes] = await Promise.all([
    supabase.rpc("cashflow_summary", now),
    supabase.rpc("cashflow_summary", { p_from: period.prevFrom, p_to: period.prevTo, p_currency: cur }),
    supabase.rpc("cashflow_series", { ...now, p_bucket: period.bucket }),
    supabase.rpc("category_comparison", { ...catArgs, p_kind: "expense" }),
    supabase.rpc("category_comparison", { ...catArgs, p_kind: "income" }),
    supabase.rpc("savings_flow", now),
    supabase.from("savings_goals").select("id, name, target_amount, currency, deadline").eq("currency", cur).neq("status", "archived").order("created_at"),
    supabase.from("goal_progress").select("goal_id, saved_amount"),
    period.view === "month" ? supabase.rpc("budget_progress", { p_month: period.from }) : none,
    supabase.rpc("list_transactions", { p_kind: "expense", p_currency: cur, p_from: period.from, p_to: period.effectiveTo, p_sort: "amount", p_dir: "desc", p_limit: 5, p_offset: 0 }),
  ]);
  for (const [name, res] of [["summary", summaryRes], ["series", seriesRes], ["expenses", expRes], ["income", incRes], ["savings", flowRes]] as const) {
    if (res.error) console.error(`reports ${name} failed:`, res.error.code, res.error.message);
  }
  const loadFailed = Boolean(summaryRes.error || seriesRes.error || expRes.error || incRes.error);

  const one = (res: typeof summaryRes) => (res.data as { income: number; expense: number }[] | null)?.[0];
  const income = Number(one(summaryRes)?.income ?? 0);
  const expense = Number(one(summaryRes)?.expense ?? 0);
  const net = addMinor(income, -expense);
  const prevIncome = Number(one(prevRes)?.income ?? 0);
  const prevExpense = Number(one(prevRes)?.expense ?? 0);
  const keptPct = income > 0 && net > 0 ? progressPercent(net, income) : 0;

  const series = (seriesRes.data ?? []) as SeriesRow[];
  const points: CashflowPoint[] = series.map((r) => ({
    label: bucketLabel(r.bucket, period.bucket), title: bucketTitle(r.bucket, period.bucket), income: Number(r.income), expense: Number(r.expense),
  }));
  const hasActivity = income > 0 || expense > 0;

  const expenseRows = (expRes.data ?? []) as CategoryRow[];
  const incomeRows = (incRes.data ?? []) as CategoryRow[];
  const flow = (flowRes.data as { deposited: number; withdrawn: number }[] | null)?.[0];
  const deposited = Number(flow?.deposited ?? 0);
  const withdrawn = Number(flow?.withdrawn ?? 0);
  const savedNet = addMinor(deposited, -withdrawn);

  const saved = new Map(((progRes.data ?? []) as { goal_id: string; saved_amount: number }[]).map((r) => [r.goal_id, Number(r.saved_amount)]));
  const goals = (goalsRes.data ?? []) as GoalRow[];
  const budgets = ((budgetRes.data ?? []) as BudgetRow[]).filter((b) => b.currency === cur)
    .map((b) => ({ ...b, spent: Number(b.spent_amount), limit: Number(b.limit_amount) }))
    .map((b) => ({ ...b, state: budgetState(b.spent, b.limit) }))
    .sort((a, b) => b.state.pct - a.state.pct);
  const top = ((topRes.data ?? []) as HistoryRpcRow[]).map(fromHistoryRow);
  const seeAll = `/transactions${toQueryString(parseHistoryParams({ kind: "expense", currency: cur, from: period.from, to: period.effectiveTo, order: "highest" }))}`;
  const showTable = period.view !== "month" && series.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={<>{period.label}{period.inProgress ? `, so far (to ${rangeText(period.effectiveTo, period.effectiveTo)})` : ""}</>}
        action={<ExportMenu period={period} currency={cur} />}
      />
      <ReportControls period={period} currency={cur} currencies={currencies} />

      {loadFailed && <p role="alert" className="rounded-lg border border-loss/20 bg-loss-tint px-3 py-2 text-sm text-loss">Some figures could not be loaded. Refresh the page to try again.</p>}

      <section aria-label="Summary" className="grid divide-y divide-line rounded-xl border border-line bg-surface px-5 md:grid-cols-4 md:divide-x md:divide-y-0 md:px-8 md:py-5">
        <Figure label="Income" tone="text-gain" note={describeChange(percentChange(income, prevIncome))}><Money minor={income} currency={cur} size="lg" /></Figure>
        <div className="md:pl-5"><Figure label="Expenses" tone="text-loss" note={describeChange(percentChange(expense, prevExpense))}><Money minor={expense} currency={cur} size="lg" /></Figure></div>
        <div className="md:pl-5"><Figure label="Net cash flow" tone={net < 0 ? "text-loss" : "text-gain"} note={net < 0 ? "Spent more than earned" : net > 0 ? "Earned more than spent" : "Income matched spending"}><Money minor={net} currency={cur} size="lg" /></Figure></div>
        <div className="md:pl-5"><Figure label="Kept from income" note={income === 0 ? "No income in this period" : net > 0 ? "Share of income left over" : "Nothing left over"}><span className="font-serif text-2xl font-medium tabular-nums">{keptPct}%</span></Figure></div>
      </section>
      {period.inProgress && <p className="-mt-3 text-xs text-mute">This period is still running. Comparisons use the same number of days from the previous one.</p>}

      <Panel title="Money in and out" action={<CashflowLegend />} bodyClassName="pt-6">
        {hasActivity ? <CashflowChart data={points} currency={cur} /> : <EmptyState title="Nothing in this period">Income and expenses you record will be charted here.</EmptyState>}
      </Panel>

      {showTable && hasActivity && (
        <Panel title={period.view === "year" ? "Month by month" : "Day by day"} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-mute">
                <th className="px-5 py-2.5 font-medium">{period.view === "year" ? "Month" : "Day"}</th>
                <th className="px-3 py-2.5 text-right font-medium">Income</th>
                <th className="px-3 py-2.5 text-right font-medium">Expenses</th>
                <th className="px-5 py-2.5 text-right font-medium">Net</th>
              </tr></thead>
              <tbody className="divide-y divide-line tabular-nums">
                {series.map((r) => {
                  const n = addMinor(Number(r.income), -Number(r.expense));
                  return (
                    <tr key={r.bucket}>
                      <td className="px-5 py-2.5 text-ink">{bucketTitle(r.bucket, period.bucket)}</td>
                      <td className="px-3 py-2.5 text-right text-gain">{Number(r.income) ? formatMoney(Number(r.income), cur) : <span className="text-faint">0</span>}</td>
                      <td className="px-3 py-2.5 text-right text-loss">{Number(r.expense) ? formatMoney(Number(r.expense), cur) : <span className="text-faint">0</span>}</td>
                      <td className={`px-5 py-2.5 text-right font-medium ${n < 0 ? "text-loss" : n > 0 ? "text-gain" : "text-faint"}`}>{n === 0 ? "0" : formatMoney(n, cur)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Expenses by category">
          {expenseRows.some((r) => Number(r.total) > 0 || Number(r.prev_total) > 0)
            ? <CategoryTable rows={expenseRows} currency={cur} kind="expense" />
            : <EmptyState title="No expenses in this period" />}
        </Panel>
        <Panel title="Income by category">
          {incomeRows.some((r) => Number(r.total) > 0 || Number(r.prev_total) > 0)
            ? <CategoryTable rows={incomeRows} currency={cur} kind="income" />
            : <EmptyState title="No income in this period" />}
        </Panel>
      </div>

      <Panel title="Savings">
        <div className="grid gap-4 sm:grid-cols-3">
          <div><p className="text-sm text-mute">Moved into savings</p><p className="mt-1 text-gain"><Money minor={deposited} currency={cur} size="lg" /></p></div>
          <div><p className="text-sm text-mute">Taken out of savings</p><p className="mt-1 text-loss"><Money minor={withdrawn} currency={cur} size="lg" /></p></div>
          <div><p className="text-sm text-mute">Net change in savings</p><p className={`mt-1 ${savedNet < 0 ? "text-loss" : "text-ink"}`}><Money minor={savedNet} currency={cur} size="lg" /></p></div>
        </div>
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="mb-3 text-sm font-medium text-ink">Goal progress today</h3>
          {goals.length === 0 ? (
            <p className="text-sm text-mute">No {cur} savings goals yet. <Link href="/savings" className="font-medium text-ink underline underline-offset-4">Create one</Link>.</p>
          ) : (
            <ul className="space-y-4">
              {goals.map((g) => {
                const s = saved.get(g.id) ?? 0;
                const target = Number(g.target_amount);
                const pct = progressPercent(s, target);
                return (
                  <li key={g.id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium text-ink">{g.name}</span>
                      <span className="tabular-nums text-mute"><span className="text-ink">{formatMoney(s, cur)}</span> of {formatMoney(target, cur)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.name} progress`}>
                      <div className="h-full rounded-full bg-gain" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-mute">{pct}% there{g.deadline ? `, due ${rangeText(g.deadline, g.deadline)}` : ""}{remainingAmount(s, target) === 0 ? ", reached" : `, ${formatMoney(remainingAmount(s, target), cur)} to go`}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Panel>

      {period.view === "month" && (
        <Panel title="Budgets this month" action={<Link href={`/budgets?month=${period.key}`} className="text-sm text-mute underline underline-offset-4 hover:text-ink">Manage</Link>}>
          {budgets.length === 0 ? <EmptyState title={`No ${cur} budgets this month`} /> : (
            <ul className="space-y-5">
              {budgets.map((b) => (
                <li key={b.budget_id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm font-medium text-ink">{b.category_name}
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
      )}

      {top.length > 0 && (
        <section aria-label="Largest expenses">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Largest expenses</h2>
            <Link href={seeAll} className="text-sm text-mute underline underline-offset-4 hover:text-ink">See all in history</Link>
          </div>
          <TransactionList rows={top} today={today} grouped={false} />
        </section>
      )}
    </div>
  );
}
