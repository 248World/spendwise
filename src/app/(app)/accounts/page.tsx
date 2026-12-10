import { createClient } from "@/lib/supabase/server";
import { formatMoney, addMinor } from "@/lib/money";
import { AccountForm } from "@/components/accounts/account-form";
import type { Account } from "@/types/db";

export const metadata = { title: "Accounts · SpendWise" };

export default async function AccountsPage() {
  const supabase = await createClient();
  const [{ data }, { data: profile }] = await Promise.all([
    supabase.from("accounts").select("id, name, type, currency, opening_balance, current_balance, allow_overdraft, is_archived").eq("is_archived", false).order("created_at"),
    supabase.from("profiles").select("default_currency").single(),
  ]);
  const accounts = (data ?? []) as Account[];

  // Savings are shown separately from spendable money, per currency (integers only).
  const available = new Map<string, number>();
  const savings = new Map<string, number>();
  for (const a of accounts) {
    const bucket = a.type === "savings" ? savings : available;
    bucket.set(a.currency, addMinor(bucket.get(a.currency) ?? 0, Number(a.current_balance)));
  }
  const fmt = (m: Map<string, number>) => (m.size ? [...m].map(([c, v]) => formatMoney(v, c)).join(" · ") : "—");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Accounts</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Available balance</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{fmt(available)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Savings</p>
          <p className="mt-1 text-xl font-semibold text-emerald-700">{fmt(savings)}</p>
        </div>
      </div>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {accounts.map((a) => (
          <li key={a.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-900">{a.name}</p>
              <p className="text-xs text-slate-500">{a.type} · {a.currency}{a.allow_overdraft ? " · overdraft allowed" : ""}</p>
            </div>
            <p className={`text-sm font-semibold tabular-nums ${Number(a.current_balance) < 0 ? "text-red-600" : "text-slate-900"}`}>
              {formatMoney(Number(a.current_balance), a.currency)}
            </p>
          </li>
        ))}
      </ul>
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Add an account</h2>
        <div className="max-w-sm"><AccountForm defaultCurrency={profile?.default_currency ?? "MAD"} /></div>
      </section>
    </div>
  );
}
