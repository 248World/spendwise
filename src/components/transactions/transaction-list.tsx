import { formatMoney } from "@/lib/money";

export interface TxRow {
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

/** The select list that matches TxRow. */
export const TX_SELECT =
  "id, type, direction, status, amount, currency, description, counterparty, occurred_on, account:accounts(name), category:categories(name)";

const LABEL: Record<TxRow["type"], string> = {
  income: "Income", expense: "Expense", transfer_out: "Transfer out", transfer_in: "Transfer in", reversal: "Reversal",
};

export function TransactionList({ rows }: { rows: TxRow[] }) {
  return (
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
  );
}
