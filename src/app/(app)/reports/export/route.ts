import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupportedCurrency } from "@/lib/currencies";
import { raw, toCsv, type Cell } from "@/lib/csv";
import { formatRateExact, toFixedString } from "@/lib/money";
import { resolveReportPeriod } from "@/lib/reports";

const PAGE = 1000;
const MAX_ROWS = 20_000;
const KIND: Record<string, string> = { income: "Income", expense: "Expense", transfer_out: "Transfer out", transfer_in: "Transfer in", reversal: "Reversal" };

interface Row {
  id: string; type: string; direction: "credit" | "debit"; status: string; amount: number; currency: string;
  description: string; counterparty: string | null; notes: string | null; payment_method: string | null; occurred_on: string;
  transfer_id: string | null; reversal_of: string | null; original_amount: number | null; original_currency: string | null;
  fx_rate: number | null; fx_rate_date: string | null; account: { name: string } | null; category: { name: string } | null;
}
const COLUMNS = "id, type, direction, status, amount, currency, description, counterparty, notes, payment_method, occurred_on, transfer_id, reversal_of, original_amount, original_currency, fx_rate, fx_rate_date, account:accounts(name), category:categories(name)";

const text = (msg: string, status: number) => new NextResponse(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return text("Sign in to export your data.", 401);

  const sp = request.nextUrl.searchParams;
  const kind = sp.get("kind") === "categories" ? "categories" : "transactions";
  const all = sp.get("scope") === "all";
  const { data: profile } = await supabase.from("profiles").select("timezone, default_currency").single();
  const period = resolveReportPeriod(sp.get("view") ?? undefined, sp.get("p") ?? undefined, profile?.timezone ?? "UTC");
  const curParam = sp.get("cur") ?? "";
  const currency = isSupportedCurrency(curParam) ? curParam : profile?.default_currency ?? "MAD";

  let body: string;
  let name: string;

  if (kind === "categories") {
    const args = { p_from: period.from, p_to: period.effectiveTo, p_prev_from: period.prevFrom, p_prev_to: period.prevTo, p_currency: currency };
    const [exp, inc] = await Promise.all([
      supabase.rpc("category_comparison", { ...args, p_kind: "expense" }),
      supabase.rpc("category_comparison", { ...args, p_kind: "income" }),
    ]);
    if (exp.error || inc.error) {
      console.error("category export failed:", exp.error?.message ?? inc.error?.message);
      return text("The export could not be created. Please try again.", 500);
    }
    type C = { category_name: string; total: number; prev_total: number; txn_count: number };
    const rows: Cell[][] = [
      ...((exp.data ?? []) as C[]).map((r) => ["Expense", r.category_name, raw(toFixedString(Number(r.total), currency)), raw(toFixedString(Number(r.prev_total), currency)), Number(r.txn_count), currency, period.from, period.effectiveTo] as Cell[]),
      ...((inc.data ?? []) as C[]).map((r) => ["Income", r.category_name, raw(toFixedString(Number(r.total), currency)), raw(toFixedString(Number(r.prev_total), currency)), Number(r.txn_count), currency, period.from, period.effectiveTo] as Cell[]),
    ];
    body = toCsv(["Type", "Category", "Total", "Previous period total", "Entries", "Currency", "From", "To"], rows);
    name = `spendwise-categories-${period.from}_to_${period.effectiveTo}.csv`;
  } else {
    const range = <Q extends { gte(column: string, value: string): Q; lte(column: string, value: string): Q }>(q: Q): Q =>
      all ? q : q.gte("occurred_on", period.from).lte("occurred_on", period.to);
    const { count, error: countError } = await range(supabase.from("transactions").select("id", { count: "exact", head: true }));
    if (countError) {
      console.error("export count failed:", countError.message);
      return text("The export could not be created. Please try again.", 500);
    }
    if ((count ?? 0) > MAX_ROWS) return text(`That is ${count} rows, more than the ${MAX_ROWS} one export can hold. Choose a shorter period.`, 413);

    const rows: Row[] = [];
    for (let offset = 0; offset < (count ?? 0); offset += PAGE) {
      const { data, error } = await range(supabase.from("transactions").select(COLUMNS))
        .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).order("id")
        .range(offset, offset + PAGE - 1);
      if (error) {
        console.error("export page failed:", error.message);
        return text("The export could not be created. Please try again.", 500);
      }
      rows.push(...((data ?? []) as unknown as Row[]));
    }

    const cells: Cell[][] = rows.map((r) => {
      const signed = toFixedString(r.direction === "debit" ? -Number(r.amount) : Number(r.amount), r.currency);
      return [
        r.occurred_on, KIND[r.type] ?? r.type, r.status === "reversed" ? "Reversed" : "Posted", r.description, r.counterparty,
        r.category?.name ?? "", r.account?.name ?? "", raw(signed), r.currency,
        r.original_amount != null && r.original_currency ? raw(toFixedString(Number(r.original_amount), r.original_currency)) : "", r.original_currency ?? "",
        r.fx_rate != null ? raw(formatRateExact(Number(r.fx_rate))) : "", r.fx_rate_date ?? "",
        r.payment_method ?? "", r.notes, r.id, r.transfer_id, r.reversal_of,
      ];
    });
    body = toCsv(
      ["Date", "Type", "Status", "Description", "Merchant or source", "Category", "Account", "Amount", "Currency", "Original amount", "Original currency", "Exchange rate", "Rate date", "Payment method", "Notes", "Transaction ID", "Transfer ID", "Reversal of"],
      cells,
    );
    name = all ? "spendwise-all-transactions.csv" : `spendwise-transactions-${period.from}_to_${period.to}.csv`;
  }

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
