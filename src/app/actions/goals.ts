"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { toMinorUnits } from "@/lib/money";
import { friendlyDbError } from "@/lib/db-errors";
import { goalSchema } from "@/lib/validators/savings";
import type { ActionResult } from "@/types/actions";

export async function createGoal(input: unknown): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (v.accountId) {
    const { data: acc } = await supabase.from("accounts").select("currency, type").eq("id", v.accountId).maybeSingle();
    if (!acc) return { ok: false, error: "That account was not found.", fieldErrors: { accountId: ["Choose a savings account"] } };
    if (acc.type !== "savings") return { ok: false, error: "Link goals to a savings account.", fieldErrors: { accountId: ["Choose a savings account"] } };
    if (acc.currency !== v.currency) return { ok: false, error: "The goal and account must use the same currency.", fieldErrors: { currency: ["Must match the account"] } };
  }

  let target: number;
  try {
    target = toMinorUnits(v.targetAmount, v.currency);
  } catch {
    return { ok: false, error: "Invalid target for this currency.", fieldErrors: { targetAmount: ["Invalid amount for this currency"] } };
  }
  if (target <= 0) return { ok: false, error: "The target must be above zero.", fieldErrors: { targetAmount: ["Must be above zero"] } };

  const { error } = await supabase.from("savings_goals").insert({
    user_id: user.id,
    name: v.name,
    target_amount: target,
    currency: v.currency,
    deadline: v.deadline || null,
    account_id: v.accountId || null,
  });
  if (error) {
    console.error("create goal failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: "Goal created." };
}

export async function archiveGoal(formData: FormData): Promise<void> {
  const id = z.string().uuid().safeParse(formData.get("goalId"));
  if (!id.success) return;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  // RLS limits this to the signed-in user's own goals.
  await supabase.from("savings_goals").update({ status: "archived" }).eq("id", id.data);
}
