"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toMinorUnits } from "@/lib/money";
import { friendlyDbError } from "@/lib/db-errors";
import { transferServerSchema } from "@/lib/validators/savings";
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

  // RLS: only finds the account if it belongs to the signed-in user.
  const { data: from } = await supabase.from("accounts").select("currency").eq("id", v.fromAccountId).maybeSingle();
  if (!from) return { ok: false, error: "That account was not found.", fieldErrors: { fromAccountId: ["Choose an account"] } };

  let minor: number;
  try {
    minor = toMinorUnits(v.amount, from.currency);
  } catch {
    return { ok: false, error: "Invalid amount for this currency.", fieldErrors: { amount: ["Invalid amount for this currency"] } };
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
  });
  if (error) {
    console.error("record_transfer failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: v.goalId ? "Saved toward your goal." : "Transfer saved." };
}
