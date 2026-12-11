import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TransactionList, TX_SELECT, type TxRow } from "@/components/transactions/transaction-list";

export const metadata = { title: "Transactions · SpendWise" };

export default async function TransactionsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("transactions")
    .select(TX_SELECT)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = (data ?? []) as unknown as TxRow[];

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
        <TransactionList rows={rows} />
      )}
      <p className="text-xs text-slate-500">Showing the latest 50. Search, filters and pagination come with the history step.</p>
    </div>
  );
}
