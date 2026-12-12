"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toMinorUnits } from "@/lib/money";
import { friendlyDbError } from "@/lib/db-errors";
import { txServerSchema } from "@/lib/validators/transactions";
import { checkRateDate } from "@/lib/fx/provider";
import { ensureRates, fxConfigured } from "@/lib/fx/server";
import { rateProblem } from "@/lib/fx/messages";
import type { ActionResult } from "@/types/actions";

async function post(kind: "income" | "expense", input: unknown): Promise<ActionResult> {
  const parsed = txServerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Row Level Security means this only finds the account if it belongs to the signed-in user.
  const { data: account } = await supabase.from("accounts").select("currency").eq("id", v.accountId).maybeSingle();
  if (!account) return { ok: false, error: "That account was not found.", fieldErrors: { accountId: ["Choose an account"] } };

  // The amount is typed in the transaction's currency, which may differ from the account's.
  const txCurrency = v.currency || account.currency;
  const foreign = txCurrency !== account.currency;

  let minor: number;
  let accountAmount: number | null = null;
  try {
    minor = toMinorUnits(v.amount, txCurrency);
    if (foreign && v.accountAmount) accountAmount = toMinorUnits(v.accountAmount, account.currency);
  } catch {
    return { ok: false, error: "Invalid amount for this currency.", fieldErrors: { amount: ["Invalid amount for this currency"] } };
  }

  if (foreign) {
    const range = checkRateDate(v.date, new Date().toISOString().slice(0, 10));
    if (!range.ok) return { ok: false, error: rateProblem(range.reason)!, fieldErrors: { date: [rateProblem(range.reason)!] } };
    if (!fxConfigured()) return { ok: false, error: rateProblem("not_configured")! };
    await ensureRates(v.date); // stores the day's rates if missing; the database then locks one onto this transaction
  }

  const common = {
    p_account_id: v.accountId,
    p_amount: minor,
    p_category_id: v.categoryId || null,
    p_counterparty: v.counterparty || null,
    p_description: v.description || null,
    p_notes: v.notes || null,
    p_date: v.date,
    p_key: v.idempotencyKey,
    p_currency: foreign ? txCurrency : null,
    p_account_amount: accountAmount,
  };

  const { error } =
    kind === "income"
      ? await supabase.rpc("record_income", common)
      : await supabase.rpc("record_expense", { ...common, p_payment_method: v.paymentMethod ?? null });

  if (error) {
    console.error(`record_${kind} failed:`, error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: kind === "income" ? "Income saved." : "Expense saved." };
}

export async function recordIncome(input: unknown) {
  return post("income", input);
}
export async function recordExpense(input: unknown) {
  return post("expense", input);
}
