"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toMinorUnits } from "@/lib/money";
import { friendlyDbError } from "@/lib/db-errors";
import { transferServerSchema } from "@/lib/validators/savings";
import { checkRateDate } from "@/lib/fx/provider";
import { ensureRates, fxConfigured } from "@/lib/fx/server";
import { rateProblem } from "@/lib/fx/messages";
import type { ActionResult } from "@/types/actions";

export async function recordTransfer(input: unknown): Promise<ActionResult> {
  const parsed = transferServerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS: only finds accounts that belong to the signed-in user.
  const { data: accts } = await supabase.from("accounts").select("id, currency").in("id", [v.fromAccountId, v.toAccountId]);
  const from = accts?.find((a: { id: string }) => a.id === v.fromAccountId) as { id: string; currency: string } | undefined;
  const to = accts?.find((a: { id: string }) => a.id === v.toAccountId) as { id: string; currency: string } | undefined;
  if (!from) return { ok: false, error: "That account was not found.", fieldErrors: { fromAccountId: ["Choose an account"] } };
  if (!to) return { ok: false, error: "That account was not found.", fieldErrors: { toAccountId: ["Choose an account"] } };
  const crossCurrency = from.currency !== to.currency;

  let minor: number;
  let received: number | null = null;
  try {
    minor = toMinorUnits(v.amount, from.currency);
    if (crossCurrency && v.toAmount) received = toMinorUnits(v.toAmount, to.currency);
  } catch {
    return { ok: false, error: "Invalid amount for this currency.", fieldErrors: { amount: ["Invalid amount for this currency"] } };
  }

  if (crossCurrency) {
    const range = checkRateDate(v.date, new Date().toISOString().slice(0, 10));
    if (!range.ok) return { ok: false, error: rateProblem(range.reason)!, fieldErrors: { date: [rateProblem(range.reason)!] } };
    if (!fxConfigured()) return { ok: false, error: rateProblem("not_configured")! };
    await ensureRates(v.date);
  }

  const { error } = await supabase.rpc("record_transfer", {
    p_from_account: v.fromAccountId,
    p_to_account: v.toAccountId,
    p_amount: minor,
    p_description: v.description || null,
    p_notes: v.notes || null,
    p_date: v.date,
    p_goal_id: v.goalId || null,
    p_key: v.idempotencyKey,
    p_to_amount: received,
  });
  if (error) {
    console.error("record_transfer failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: v.goalId ? "Saved toward your goal." : "Transfer saved." };
}
