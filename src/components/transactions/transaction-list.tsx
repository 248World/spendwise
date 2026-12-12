import { formatMoney } from "@/lib/money";
import { dayHeading } from "@/lib/dates";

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

const KIND: Record<TxRow["type"], string> = {
  income: "Income", expense: "Expense", transfer_out: "Transfer out", transfer_in: "Transfer in", reversal: "Reversal",
};

/** Rows grouped under day headings, like a bank statement. Rows must already be sorted newest first. */
export function TransactionList({ rows, today }: { rows: TxRow[]; today: string }) {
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
          <ul className="divide-y divide-line">
            {g.items.map((r) => {
              const neutral = r.type === "transfer_in" || r.type === "transfer_out" || r.type === "reversal";
              const tone = neutral ? "text-ink" : r.direction === "credit" ? "text-gain" : "text-loss";
              const sign = r.direction === "credit" ? "+" : "\u2212";
              return (
                <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-medium text-ink ${r.status === "reversed" ? "text-mute line-through" : ""}`}>{r.description}</p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-mute">
                      <span>{r.category?.name ?? KIND[r.type]}</span>
                      <span>{r.account?.name ?? "Account"}</span>
                      {r.status === "reversed" && <span className="text-warn">Reversed</span>}
                    </p>
                  </div>
                  <p className={`shrink-0 text-sm font-medium tabular-nums ${r.status === "reversed" ? "text-faint line-through" : tone}`}>
                    {sign}{formatMoney(Number(r.amount), r.currency)}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
