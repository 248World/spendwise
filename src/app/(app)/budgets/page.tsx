import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, addMinor } from "@/lib/money";
import { budgetState, type BudgetLevel } from "@/lib/budgets";
import { currentMonth, isValidMonth, monthLabel, monthStart, shiftMonth } from "@/lib/dates";
import { BudgetForm } from "@/components/budgets/budget-form";
import { BudgetActions } from "@/components/budgets/budget-actions";

export const metadata = { title: "Budgets · SpendWise" };

interface Row { budget_id: string; category_id: string; category_name: string; currency: string; limit_amount: number; spent_amount: number }

const TONE: Record<BudgetLevel, { bar: string; badge: string; text: string; label: string }> = {
  ok: { bar: "bg-emerald-600", badge: "bg-emerald-50 text-emerald-700", text: "text-slate-600", label: "On track" },
  warning: { bar: "bg-amber-500", badge: "bg-amber-50 text-amber-800", text: "text-amber-700", label: "Near limit" },
  over: { bar: "bg-red-600", badge: "bg-red-50 text-red-700", text: "text-red-600", label: "Over budget" },
};

function plainAmount(minor: number, currency: string) {
  // "2000.50"-style text for the edit box, using integer maths only.
  const exp = currency === "JPY" ? 0 : currency === "KWD" ? 3 : 2;
  if (exp === 0) return String(minor);
  const base = 10 ** exp;
  const frac = String(minor % base).padStart(exp, "0").replace(/0+$/, "");
  return `${Math.floor(minor / base)}${frac ? "." + frac : ""}`;
}

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month: requested } = await searchParams;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("default_currency, timezone").single();
  const thisMonth = currentMonth(profile?.timezone ?? "UTC");
  const month = isValidMonth(requested) ? requested : thisMonth;

  const [{ data: progress }, { data: cats }] = await Promise.all([
    supabase.rpc("budget_progress", { p_month: monthStart(month) }),
    supabase.from("categories").select("id, name").eq("kind", "expense").order("name"),
  ]);
  const rows = (progress ?? []) as Row[];
  const budgeted = new Set(rows.map((r) => r.category_id));
  const available = ((cats ?? []) as { id: string; name: string }[]).filter((c) => !budgeted.has(c.id));

  const totals = new Map<string, { limit: number; spent: number }>();
  for (const r of rows) {
    const t = totals.get(r.currency) ?? { limit: 0, spent: 0 };
    totals.set(r.currency, { limit: addMinor(t.limit, Number(r.limit_amount)), spent: addMinor(t.spent, Number(r.spent_amount)) });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Budgets</h1>
        <div className="flex items-center gap-1 text-sm">
          <Link href={`/budgets?month=${shiftMonth(month, -1)}`} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-100" aria-label="Previous month">‹</Link>
          <span className="min-w-36 text-center font-medium text-slate-900">{monthLabel(month)}</span>
          <Link href={`/budgets?month=${shiftMonth(month, 1)}`} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-100" aria-label="Next month">›</Link>
          {month !== thisMonth && <Link href="/budgets" className="ml-2 text-emerald-700 hover:underline">This month</Link>}
        </div>
      </div>

      {totals.size > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {[...totals].map(([cur, t]) => {
            const s = budgetState(t.spent, t.limit);
            return (
              <div key={cur} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm text-slate-500">Total in {cur}</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                  {formatMoney(t.spent, cur)} <span className="text-sm font-normal text-slate-500">of {formatMoney(t.limit, cur)}</span>
                </p>
                <p className={`text-xs ${TONE[s.level].text}`}>
                  {s.remaining >= 0 ? `${formatMoney(s.remaining, cur)} left` : `${formatMoney(-s.remaining, cur)} over`}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No budgets for {monthLabel(month)} yet. Set your first one below.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((r) => {
            const spent = Number(r.spent_amount);
            const limit = Number(r.limit_amount);
            const s = budgetState(spent, limit);
            const tone = TONE[s.level];
            return (
              <li key={r.budget_id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-slate-900">{r.category_name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone.badge}`}>{tone.label}</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.min(s.pct, 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${r.category_name} budget used`}>
                  <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${Math.min(s.pct, 100)}%` }} />
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  <span className="font-semibold tabular-nums">{formatMoney(spent, r.currency)}</span> of {formatMoney(limit, r.currency)} · {s.pct}%
                </p>
                <p className={`text-xs ${tone.text}`}>
                  {s.remaining >= 0 ? `${formatMoney(s.remaining, r.currency)} remaining` : `${formatMoney(-s.remaining, r.currency)} over the limit`}
                </p>
                <BudgetActions budgetId={r.budget_id} name={r.category_name} currentLimit={plainAmount(limit, r.currency)} />
              </li>
            );
          })}
        </ul>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Set a budget for {monthLabel(month)}</h2>
        <div className="max-w-sm"><BudgetForm month={month} defaultCurrency={profile?.default_currency ?? "MAD"} categories={available} /></div>
      </section>
    </div>
  );
}
