"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toMinorUnits } from "@/lib/money";
import { friendlyDbError } from "@/lib/db-errors";
import { accountSchema } from "@/lib/validators/transactions";
import type { ActionResult } from "@/types/actions";

export async function createAccount(input: unknown): Promise<ActionResult> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;

  let opening: number;
  try {
    opening = toMinorUnits(v.openingBalance, v.currency);
  } catch {
    return { ok: false, error: "Invalid balance for this currency.", fieldErrors: { openingBalance: ["Invalid amount for this currency"] } };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.rpc("create_account", {
    p_name: v.name,
    p_type: v.type,
    p_currency: v.currency,
    p_opening_balance: opening,
    p_allow_overdraft: v.allowOverdraft,
  });
  if (error) {
    console.error("create_account failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: "Account created." };
}
