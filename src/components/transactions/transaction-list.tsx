import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { dayHeading, rangeText } from "@/lib/dates";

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
  original_amount?: number | null;
  original_currency?: string | null;
}

/** The select list that matches TxRow. */
export const TX_SELECT =
  "id, type, direction, status, amount, currency, description, counterparty, occurred_on, account:accounts(name), category:categories(name), original_amount, original_currency";

/** A row as returned by the list_transactions database function. */
export interface HistoryRpcRow {
  id: string; type: TxRow["type"]; direction: TxRow["direction"]; status: TxRow["status"]; amount: number; currency: string;
  description: string; counterparty: string | null; occurred_on: string; account_name: string; category_name: string | null;
  original_amount: number | null; original_currency: string | null;
}

export function fromHistoryRow(r: HistoryRpcRow): TxRow {
  return {
    id: r.id, type: r.type, direction: r.direction, status: r.status, amount: Number(r.amount), currency: r.currency,
    description: r.description, counterparty: r.counterparty, occurred_on: r.occurred_on,
    account: { name: r.account_name }, category: r.category_name ? { name: r.category_name } : null,
    original_amount: r.original_amount == null ? null : Number(r.original_amount), original_currency: r.original_currency,
  };
}

const KIND: Record<TxRow["type"], string> = {
  income: "Income", expense: "Expense", transfer_out: "Transfer out", transfer_in: "Transfer in", reversal: "Reversal",
};

function Row({ r, showDate }: { r: TxRow; showDate: boolean }) {
  const neutral = r.type === "transfer_in" || r.type === "transfer_out" || r.type === "reversal";
  const tone = neutral ? "text-ink" : r.direction === "credit" ? "text-gain" : "text-loss";
  const sign = r.direction === "credit" ? "+" : "\u2212";
  return (
    <li>
      <Link href={`/transactions/${r.id}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-paper/70 focus-visible:bg-paper">
        <div className="min-w-0">
          <p className={`truncate text-sm font-medium ${r.status === "reversed" ? "text-mute line-through" : "text-ink"}`}>{r.description}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-mute">
            {showDate && <span>{rangeText(r.occurred_on, r.occurred_on)}</span>}
            <span>{r.category?.name ?? KIND[r.type]}</span>
            <span>{r.account?.name ?? "Account"}</span>
            {r.original_currency && r.original_amount != null && <span>Paid {formatMoney(Number(r.original_amount), r.original_currency)}</span>}
            {r.status === "reversed" && <span className="text-warn">Reversed</span>}
          </p>
        </div>
        <p className={`shrink-0 text-sm font-medium tabular-nums ${r.status === "reversed" ? "text-faint line-through" : tone}`}>
          {sign}{formatMoney(Number(r.amount), r.currency)}
        </p>
      </Link>
    </li>
  );
}

/** Rows grouped under day headings like a bank statement, or a flat list (use flat when sorting by amount). */
export function TransactionList({ rows, today, grouped = true }: { rows: TxRow[]; today: string; grouped?: boolean }) {
  if (!grouped) {
    return (
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {rows.map((r) => <Row key={r.id} r={r} showDate />)}
      </ul>
    );
  }
  const groups: { day: string; items: TxRow[] }[] = [];
  for (const r of rows) {
    const last = groups[groups.length - 1];
    if (last && last.day === r.occurred_on) last.items.push(r);
    else groups.push({ day: r.occurred_on, items: [r] });
  }
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      {groups.map((g, gi) => (
        <section key={g.day} className={gi > 0 ? "border-t border-line" : ""}>
          <h3 className="bg-paper/70 px-5 py-2 text-xs font-medium text-mute">{dayHeading(g.day, today)}</h3>
          <ul className="divide-y divide-line">{g.items.map((r) => <Row key={r.id} r={r} showDate={false} />)}</ul>
        </section>
      ))}
    </div>
  );
}
