import { createClient } from "@/lib/supabase/server";
import { formatMoney, addMinor } from "@/lib/money";
import { AccountForm } from "@/components/accounts/account-form";
import type { Account } from "@/types/db";

export const metadata = { title: "Accounts" };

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
  const fmt = (m: Map<string, number>) => (m.size ? [...m].map(([c, v]) => formatMoney(v, c)).join(", ") : "—");

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-medium tracking-tight text-ink md:text-4xl">Accounts</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-sm text-mute">Available balance</p>
          <p className="mt-1 font-serif text-2xl font-medium tracking-tight text-ink">{fmt(available)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-sm text-mute">Savings</p>
          <p className="mt-1 text-xl font-semibold text-gain">{fmt(savings)}</p>
        </div>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {accounts.map((a) => (
          <li key={a.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-sm font-medium text-ink">{a.name}</p>
              <p className="mt-0.5 flex gap-x-3 text-xs text-mute"><span className="capitalize">{a.type}</span><span>{a.currency}</span>{a.allow_overdraft && <span>Overdraft allowed</span>}</p>
            </div>
            <p className={`text-sm font-semibold tabular-nums ${Number(a.current_balance) < 0 ? "text-loss" : "text-ink"}`}>
              {formatMoney(Number(a.current_balance), a.currency)}
            </p>
          </li>
        ))}
      </ul>
      <section className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <h2 className="mb-4 text-[15px] font-semibold text-ink">Add an account</h2>
        <div className="max-w-sm"><AccountForm defaultCurrency={profile?.default_currency ?? "MAD"} /></div>
      </section>
    </div>
  );
}
