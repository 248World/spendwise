import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "Transactions · SpendWise" };

interface Row {
  id: string;
  type: "income" | "expense" | "transfer_out" | "transfer_in" | "reversal";
  direction: "credit" | "debit";
  status: "posted" | "reversed";
  amount: number;
  currency: string;
  description: string;
  counterparty: string | null;
  occurred_on: string;
  account: { name: string } | null;
  category: { name: string } | null;
}

const LABEL: Record<Row["type"], string> = {
  income: "Income", expense: "Expense", transfer_out: "Transfer out", transfer_in: "Transfer in", reversal: "Reversal",
};

export default async function TransactionsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("transactions")
    .select("id, type, direction, status, amount, currency, description, counterparty, occurred_on, account:accounts(name), category:categories(name)")
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Transactions</h1>
        <Link href="/transactions/new" className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">Add</Link>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Nothing recorded yet. <Link href="/transactions/new" className="font-medium text-emerald-700 hover:underline">Add your first transaction</Link>.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {rows.map((r) => {
            const isTransfer = r.type === "transfer_in" || r.type === "transfer_out";
            const sign = r.direction === "credit" ? "+" : "-";
            const tone = isTransfer || r.type === "reversal" ? "text-slate-700" : r.direction === "credit" ? "text-emerald-700" : "text-red-600";
            return (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className={`truncate text-sm font-medium text-slate-900 ${r.status === "reversed" ? "line-through opacity-60" : ""}`}>{r.description}</p>
                  <p className="truncate text-xs text-slate-500">
                    {r.occurred_on} · {r.account?.name ?? "Account"} · {r.category?.name ?? LABEL[r.type]}
                    {r.status === "reversed" ? " · reversed" : ""}
                  </p>
                </div>
                <p className={`shrink-0 text-sm font-semibold tabular-nums ${tone}`}>{sign}{formatMoney(Number(r.amount), r.currency)}</p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-slate-500">Showing the latest 50. Search, filters and pagination come with the history step.</p>
    </div>
  );
}
