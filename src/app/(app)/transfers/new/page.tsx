import { createClient } from "@/lib/supabase/server";
import { TransferForm, type TransferAccount, type TransferGoal } from "@/components/transactions/transfer-form";

export const metadata = { title: "Move money" };

export default async function NewTransferPage({ searchParams }: { searchParams: Promise<{ goal?: string }> }) {
  const { goal } = await searchParams;
  const supabase = await createClient();
  const [{ data: accounts }, { data: goals }] = await Promise.all([
    supabase.from("accounts").select("id, name, type, currency, current_balance").eq("is_archived", false).order("created_at"),
    supabase.from("savings_goals").select("id, name, currency, account_id").eq("status", "active").order("created_at"),
  ]);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="font-serif text-3xl font-medium tracking-tight text-ink md:text-4xl">Move money</h1>
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <TransferForm accounts={(accounts ?? []) as TransferAccount[]} goals={(goals ?? []) as TransferGoal[]} defaultGoalId={goal} />
      </div>
    </div>
  );
}
