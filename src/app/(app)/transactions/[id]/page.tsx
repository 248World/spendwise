import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, rangeText } from "@/lib/dates";
import { formatMoney, formatRate } from "@/lib/money";
import { describeAudit, type AuditEntry } from "@/lib/audit";
import { isUuid } from "@/lib/history";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import { Panel } from "@/components/ui/panel";
import { TransactionActions } from "@/components/transactions/transaction-actions";

export const metadata = { title: "Transaction" };

interface Tx {
  id: string; type: "income" | "expense" | "transfer_out" | "transfer_in" | "reversal"; direction: "credit" | "debit";
  status: "posted" | "reversed"; amount: number; currency: string; description: string; counterparty: string | null;
  notes: string | null; payment_method: string | null; occurred_on: string; created_at: string; updated_at: string;
  transfer_id: string | null; reversal_of: string | null; category_id: string | null;
  original_amount: number | null; original_currency: string | null; fx_rate: number | null; fx_rate_date: string | null;
  account: { name: string } | null; category: { name: string } | null;
}

const KIND: Record<Tx["type"], string> = { income: "Income", expense: "Expense", transfer_out: "Transfer out", transfer_in: "Transfer in", reversal: "Reversal" };
const METHOD: Record<string, string> = { cash: "Cash", card: "Card", bank_transfer: "Bank transfer", mobile: "Mobile payment", other: "Other" };
const none = Promise.resolve({ data: null });

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-4 py-3 text-sm sm:grid-cols-4">
      <dt className="text-mute">{label}</dt>
      <dd className="col-span-2 break-words text-ink sm:col-span-3">{children}</dd>
    </div>
  );
}

export default async function TransactionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  // Row Level Security: someone else's transaction simply comes back as null here.
  const { data } = await supabase
    .from("transactions")
    .select("id, type, direction, status, amount, currency, description, counterparty, notes, payment_method, occurred_on, created_at, updated_at, transfer_id, reversal_of, category_id, original_amount, original_currency, fx_rate, fx_rate_date, account:accounts(name), category:categories(name)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const t = data as unknown as Tx;
  const isTransfer = t.type === "transfer_in" || t.type === "transfer_out";

  const entityIds = [t.id, t.transfer_id, t.reversal_of].filter((v): v is string => Boolean(v));
  const [partnerRes, reversedByRes, originalRes, auditRes, catRes, profileRes] = await Promise.all([
    isTransfer
      ? supabase.from("transactions").select("id, amount, currency, account:accounts(name)").eq("transfer_id", t.transfer_id!).neq("id", t.id).in("type", ["transfer_in", "transfer_out"]).maybeSingle()
      : none,
    supabase.from("transactions").select("id").eq("reversal_of", t.id).maybeSingle(),
    t.reversal_of ? supabase.from("transactions").select("id, description").eq("id", t.reversal_of).maybeSingle() : none,
    supabase.from("audit_logs").select("id, action, entity_type, created_at, before_data, after_data").in("entity_id", entityIds).order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name, kind").order("name"),
    supabase.from("profiles").select("timezone").single(),
  ]);
  const partner = partnerRes.data as { id: string; amount: number; currency: string; account: { name: string } | null } | null;
  const reversedBy = reversedByRes.data as { id: string } | null;
  const original = originalRes.data as { id: string; description: string } | null;
  const audit = (auditRes.data ?? []) as AuditEntry[];
  const tz = profileRes.data?.timezone ?? "UTC";
  const categories = ((catRes.data ?? []) as { id: string; name: string; kind: string }[]).filter((c) => c.kind === t.type).map(({ id: cid, name }) => ({ id: cid, name }));

  const neutral = isTransfer || t.type === "reversal";
  const tone = t.status === "reversed" ? "text-faint" : neutral ? "text-ink" : t.direction === "credit" ? "text-gain" : "text-loss";
  const canEdit = t.type === "income" || t.type === "expense";
  const canReverse = t.status === "posted" && t.type !== "reversal";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/transactions" className="inline-block text-sm text-mute underline underline-offset-4 hover:text-ink">Back to transactions</Link>

      <section className="rounded-2xl border border-line bg-surface p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{KIND[t.type]}</Badge>
          {t.status === "reversed" && <Badge tone="warn">Reversed</Badge>}
        </div>
        <h1 className="mt-3 break-words font-serif text-3xl font-medium tracking-tight text-ink">{t.description}</h1>
        <p className="mt-1 text-sm text-mute">{rangeText(t.occurred_on, t.occurred_on)}</p>
        <p className={`mt-5 ${tone} ${t.status === "reversed" ? "line-through" : ""}`}>
          <Money minor={Number(t.amount)} currency={t.currency} size="hero" />
        </p>
      </section>

      {t.status === "reversed" && (
        <p className="rounded-lg border border-warn/25 bg-warn-tint px-4 py-3 text-sm text-warn">
          This transaction was reversed and no longer counts toward your balance, budgets or reports.{" "}
          {reversedBy && <Link href={`/transactions/${reversedBy.id}`} className="font-medium underline underline-offset-4 hover:no-underline">See the reversal</Link>}
        </p>
      )}
      {t.type === "reversal" && original && (
        <p className="rounded-lg border border-line bg-paper px-4 py-3 text-sm text-ink-soft">
          This entry reverses <Link href={`/transactions/${original.id}`} className="font-medium text-ink underline underline-offset-4 hover:no-underline">{original.description}</Link>.
        </p>
      )}

      <Panel title="Details" bodyClassName="py-1">
        <dl className="divide-y divide-line">
          <Item label="Account">{t.account?.name ?? "Unknown"}</Item>
          {partner && <Item label={t.type === "transfer_out" ? "Sent to" : "Received from"}><Link href={`/transactions/${partner.id}`} className="text-ink underline underline-offset-4 hover:no-underline">{partner.account?.name ?? "Other account"}</Link></Item>}
          {partner && partner.currency !== t.currency && t.fx_rate != null && (
            <>
              <Item label={t.type === "transfer_out" ? "Received there" : "Sent from there"}>{formatMoney(Number(partner.amount), partner.currency)}</Item>
              <Item label="Market rate">
                1 {t.type === "transfer_out" ? t.currency : partner.currency} = {formatRate(Number(t.fx_rate))} {t.type === "transfer_out" ? partner.currency : t.currency}
                {t.fx_rate_date && <span className="block text-xs text-mute">Locked using the rate for {rangeText(t.fx_rate_date, t.fx_rate_date)}</span>}
              </Item>
            </>
          )}
          {t.original_currency && t.original_amount != null && (
            <>
              <Item label="Original amount">{formatMoney(Number(t.original_amount), t.original_currency)}</Item>
              {t.fx_rate != null && (
                <Item label="Exchange rate">
                  1 {t.original_currency} = {formatRate(Number(t.fx_rate))} {t.currency}
                  {t.fx_rate_date && <span className="block text-xs text-mute">Locked using the rate for {rangeText(t.fx_rate_date, t.fx_rate_date)}</span>}
                </Item>
              )}
            </>
          )}
          {!isTransfer && <Item label="Category">{t.category?.name ?? "No category"}</Item>}
          {t.counterparty && !isTransfer && <Item label={t.type === "income" ? "Source" : "Merchant"}>{t.counterparty}</Item>}
          {t.payment_method && <Item label="Payment method">{METHOD[t.payment_method] ?? t.payment_method}</Item>}
          <Item label="Date">{rangeText(t.occurred_on, t.occurred_on)}</Item>
          <Item label="Recorded">{formatDateTime(t.created_at, tz)}</Item>
          {t.updated_at !== t.created_at && <Item label="Last changed">{formatDateTime(t.updated_at, tz)}</Item>}
          <Item label="Notes">{t.notes ? <span className="whitespace-pre-wrap">{t.notes}</span> : <span className="text-mute">None</span>}</Item>
        </dl>
      </Panel>

      <Panel title="Actions">
        <TransactionActions
          key={`${t.updated_at}-${t.status}`}
          id={t.id} canEdit={canEdit} canReverse={canReverse} isTransfer={isTransfer}
          description={t.description} notes={t.notes ?? ""} categoryId={t.category_id ?? ""} categories={categories}
        />
      </Panel>

      <Panel title="History of changes">
        {audit.length === 0 ? (
          <p className="text-sm text-mute">No changes have been recorded for this entry.</p>
        ) : (
          <ol className="space-y-5">
            {audit.map((e) => {
              const d = describeAudit(e);
              return (
                <li key={e.id} className="relative border-l border-line-strong pl-5">
                  <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ink" aria-hidden="true" />
                  <p className="text-sm font-medium text-ink">{d.title}</p>
                  {d.details.map((line) => <p key={line} className="text-sm text-ink-soft">{line}</p>)}
                  <p className="mt-0.5 text-xs text-mute">{formatDateTime(e.created_at, tz)}</p>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>
    </div>
  );
}
