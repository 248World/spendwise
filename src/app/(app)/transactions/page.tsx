import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { todayIn } from "@/lib/dates";
import { EmptyState, PageHeader } from "@/components/ui/panel";
import { TransactionList, TX_SELECT, type TxRow } from "@/components/transactions/transaction-list";

export const metadata = { title: "Transactions" };

export default async function TransactionsPage() {
  const supabase = await createClient();
  const [{ data }, { data: profile }] = await Promise.all([
    supabase.from("transactions").select(TX_SELECT).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(50),
    supabase.from("profiles").select("timezone").single(),
  ]);
  const rows = (data ?? []) as unknown as TxRow[];

  return (
    <div className="space-y-6">
      <PageHeader title="Transactions" description="Your latest 50 entries. Search, filters and reversals arrive in the next step."
        action={<Link href="/transactions/new" className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink-soft">Add transaction</Link>} />
      {rows.length === 0
        ? <EmptyState title="Nothing recorded yet">Income, expenses and transfers will be listed here. <Link href="/transactions/new" className="font-medium text-ink underline underline-offset-4">Add your first transaction</Link></EmptyState>
        : <TransactionList rows={rows} today={todayIn(profile?.timezone ?? "UTC")} />}
    </div>
  );
}
