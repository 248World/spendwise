import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TransactionForm, type AccountOption, type CategoryOption } from "@/components/transactions/transaction-form";

export const metadata = { title: "Add transaction · SpendWise" };

export default async function NewTransactionPage() {
  const supabase = await createClient();
  const [{ data: accounts }, { data: categories }] = await Promise.all([
    supabase.from("accounts").select("id, name, currency, current_balance").eq("is_archived", false).order("created_at"),
    supabase.from("categories").select("id, name, kind").order("name"),
  ]);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">Add transaction</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <TransactionForm accounts={(accounts ?? []) as AccountOption[]} categories={(categories ?? []) as CategoryOption[]} />
      </div>
      <p className="text-center text-sm text-slate-500">
        Moving money between your own accounts? <Link href="/transfers/new" className="font-medium text-emerald-700 hover:underline">Make a transfer</Link>
      </p>
    </div>
  );
}
