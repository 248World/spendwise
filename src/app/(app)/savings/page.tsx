import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { progressPercent, remainingAmount } from "@/lib/goals";
import { archiveGoal } from "@/app/actions/goals";
import { GoalForm } from "@/components/savings/goal-form";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Savings" };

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
        <h1 className="font-serif text-3xl font-medium tracking-tight text-ink md:text-4xl">Savings goals</h1>
        <Link href="/transfers/new" className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink-soft">Move money</Link>
      </div>

      {savingsAccounts.length === 0 && (
        <p className="rounded-md bg-warn-tint px-3 py-2 text-sm text-warn">
          Goals are funded by transfers into a savings account. <Link href="/accounts" className="font-medium underline">Add a savings account</Link> first.
        </p>
      )}

      {goals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-mute">No goals yet. Create your first one below.</div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {goals.map((g) => {
            const s = saved.get(g.id) ?? 0;
            const target = Number(g.target_amount);
            const pct = progressPercent(s, target);
            return (
              <li key={g.id} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-ink">{g.name}</p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-mute">
                      <span>{g.account?.name ?? "Any savings account"}</span>
                      {g.deadline && <span>By {g.deadline}</span>}
                    </p>
                  </div>
                  <span className="rounded-full bg-gain-tint px-2 py-0.5 text-xs font-medium text-gain">{pct}%</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-gain" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-sm text-ink-soft">
                  <span className="font-semibold tabular-nums">{formatMoney(s, g.currency)}</span> of {formatMoney(target, g.currency)}
                </p>
                <p className="text-xs text-mute">{remainingAmount(s, target) === 0 ? "Goal reached 🎉" : `${formatMoney(remainingAmount(s, target), g.currency)} to go`}</p>
                <div className="mt-3 flex items-center gap-2">
                  <Link href={`/transfers/new?goal=${g.id}`} className="rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-white hover:bg-ink-soft">Add money</Link>
                  <form action={archiveGoal}>
                    <input type="hidden" name="goalId" value={g.id} />
                    <Button type="submit" variant="ghost" size="sm" className="text-mute">Archive</Button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <h2 className="mb-4 text-[15px] font-semibold text-ink">New goal</h2>
        <div className="max-w-sm"><GoalForm defaultCurrency={profile?.default_currency ?? "MAD"} savingsAccounts={savingsAccounts} /></div>
      </section>
    </div>
  );
}
