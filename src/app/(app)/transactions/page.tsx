import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { todayIn } from "@/lib/dates";
import { PAGE_SIZE, activeFilterCount, parseHistoryParams, rpcArgs, toQueryString } from "@/lib/history";
import { EmptyState, PageHeader } from "@/components/ui/panel";
import { TransactionList, type TxRow } from "@/components/transactions/transaction-list";
import { HistoryFilterBar } from "@/components/transactions/history-filters";
import { Pagination } from "@/components/transactions/pagination";

export const metadata = { title: "Transactions" };

interface HistoryRow {
  id: string; type: TxRow["type"]; direction: TxRow["direction"]; status: TxRow["status"]; amount: number; currency: string;
  description: string; counterparty: string | null; occurred_on: string; account_name: string; category_name: string | null; original_amount: number | null; original_currency: string | null; total_count: number;
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseHistoryParams(await searchParams);
  const supabase = await createClient();

  const [{ data: profile }, { data: accounts }, { data: categories }] = await Promise.all([
    supabase.from("profiles").select("timezone").single(),
    supabase.from("accounts").select("id, name, currency").order("created_at"),
    supabase.from("categories").select("id, name").order("name"),
  ]);

  const run = (page: number) => supabase.rpc("list_transactions", rpcArgs(filters, page));
  const { data, error } = await run(filters.page);
  if (error) console.error("list_transactions failed:", error.code, error.message);
  const history = (data ?? []) as HistoryRow[];
  let total = Number(history[0]?.total_count ?? 0);

  // A bookmarked page past the end (e.g. after deleting filters): jump to the last real page.
  if (history.length === 0 && filters.page > 1) {
    const firstPage = await run(1);
    total = Number(((firstPage.data ?? []) as HistoryRow[])[0]?.total_count ?? 0);
    redirect(`/transactions${toQueryString(filters, { page: Math.max(1, Math.ceil(total / PAGE_SIZE)) })}`);
  }

  const rows: TxRow[] = history.map((r) => ({
    id: r.id, type: r.type, direction: r.direction, status: r.status, amount: Number(r.amount), currency: r.currency,
    description: r.description, counterparty: r.counterparty, occurred_on: r.occurred_on,
    account: { name: r.account_name }, category: r.category_name ? { name: r.category_name } : null,
    original_amount: r.original_amount == null ? null : Number(r.original_amount), original_currency: r.original_currency,
  }));
  const currencies = [...new Set((accounts ?? []).map((a: { currency: string }) => a.currency))].sort();
  const filtered = activeFilterCount(filters) > 0;
  const byAmount = filters.order === "highest" || filters.order === "lowest";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description={error ? undefined : total === 0 ? (filtered ? "No matches" : undefined) : `${total} ${total === 1 ? "transaction" : "transactions"}${filtered ? " match your filters" : ""}`}
        action={<Link href="/transactions/new" className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink-soft">Add transaction</Link>}
      />

      <HistoryFilterBar
        filters={filters}
        accounts={(accounts ?? []) as { id: string; name: string }[]}
        categories={(categories ?? []) as { id: string; name: string }[]}
        currencies={currencies}
      />

      {error && <p role="alert" className="rounded-lg border border-loss/20 bg-loss-tint px-3 py-2 text-sm text-loss">Your transactions could not be loaded. Refresh the page to try again.</p>}

      {rows.length === 0 && !error ? (
        filtered
          ? <EmptyState title="No transactions match these filters">Try a different search or <Link href="/transactions" className="font-medium text-ink underline underline-offset-4">clear the filters</Link>.</EmptyState>
          : <EmptyState title="Nothing recorded yet">Income, expenses and transfers are listed here. <Link href="/transactions/new" className="font-medium text-ink underline underline-offset-4">Add your first transaction</Link></EmptyState>
      ) : (
        <>
          <TransactionList rows={rows} today={todayIn(profile?.timezone ?? "UTC")} grouped={!byAmount} />
          <Pagination page={filters.page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/transactions${toQueryString(filters, { page: p })}`} />
        </>
      )}
    </div>
  );
}
