import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import type { Account } from "@/types/db";

export const metadata = { title: "Dashboard · SpendWise" };

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("accounts")
    .select("id, name, type, currency, opening_balance, current_balance, allow_overdraft, is_archived")
    .eq("is_archived", false)
    .order("created_at");
  const accounts = (data ?? []) as Account[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <Link href="/transactions/new" className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
          Add transaction
        </Link>
      </div>
      <section>
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-slate-500">Your accounts</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {accounts.map((a) => (
            <li key={a.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">{a.name} · {a.type}</p>
              <p className={`mt-1 text-xl font-semibold ${Number(a.current_balance) < 0 ? "text-red-600" : "text-slate-900"}`}>
                {formatMoney(Number(a.current_balance), a.currency)}
              </p>
            </li>
          ))}
        </ul>
        {accounts.length === 0 && <p className="text-sm text-slate-500">No accounts yet.</p>}
      </section>
      <p className="text-sm text-slate-500">Charts, budgets and monthly totals arrive in a later step.</p>
    </div>
  );
}
