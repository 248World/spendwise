import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { progressPercent, remainingAmount } from "@/lib/goals";
import { archiveGoal } from "@/app/actions/goals";
import { GoalForm } from "@/components/savings/goal-form";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Savings · SpendWise" };

interface Goal {
  id: string; name: string; target_amount: number; currency: string; deadline: string | null; status: string;
  account: { name: string } | null;
}

export default async function SavingsPage() {
  const supabase = await createClient();
  const [{ data: goalRows }, { data: progressRows }, { data: accountRows }, { data: profile }] = await Promise.all([
    supabase.from("savings_goals").select("id, name, target_amount, currency, deadline, status, account:accounts(name)").neq("status", "archived").order("created_at"),
    supabase.from("goal_progress").select("goal_id, saved_amount"),
    supabase.from("accounts").select("id, name, currency").eq("type", "savings").eq("is_archived", false).order("created_at"),
    supabase.from("profiles").select("default_currency").single(),
  ]);
  const goals = (goalRows ?? []) as unknown as Goal[];
  const saved = new Map((progressRows ?? []).map((r: { goal_id: string; saved_amount: number }) => [r.goal_id, Number(r.saved_amount)]));
  const savingsAccounts = (accountRows ?? []) as { id: string; name: string; currency: string }[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Savings goals</h1>
        <Link href="/transfers/new" className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">Move money</Link>
      </div>

      {savingsAccounts.length === 0 && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Goals are funded by transfers into a savings account. <Link href="/accounts" className="font-medium underline">Add a savings account</Link> first.
        </p>
      )}

      {goals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No goals yet. Create your first one below.</div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {goals.map((g) => {
            const s = saved.get(g.id) ?? 0;
            const target = Number(g.target_amount);
            const pct = progressPercent(s, target);
            return (
              <li key={g.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">{g.name}</p>
                    <p className="text-xs text-slate-500">
                      {g.account?.name ?? "Any savings account"}{g.deadline ? ` · by ${g.deadline}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{pct}%</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  <span className="font-semibold tabular-nums">{formatMoney(s, g.currency)}</span> of {formatMoney(target, g.currency)}
                </p>
                <p className="text-xs text-slate-500">{remainingAmount(s, target) === 0 ? "Goal reached 🎉" : `${formatMoney(remainingAmount(s, target), g.currency)} to go`}</p>
                <div className="mt-3 flex items-center gap-2">
                  <Link href={`/transfers/new?goal=${g.id}`} className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">Add money</Link>
                  <form action={archiveGoal}>
                    <input type="hidden" name="goalId" value={g.id} />
                    <Button type="submit" variant="ghost" size="sm" className="text-slate-500">Archive</Button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">New goal</h2>
        <div className="max-w-sm"><GoalForm defaultCurrency={profile?.default_currency ?? "MAD"} savingsAccounts={savingsAccounts} /></div>
      </section>
    </div>
  );
}
