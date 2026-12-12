"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/db-errors";
import { editSchema, reverseSchema } from "@/lib/validators/history";
import type { ActionResult } from "@/types/actions";

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return supabase;
}

export async function editTransaction(input: unknown): Promise<ActionResult> {
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;
  const supabase = await requireUser();
  const { error } = await supabase.rpc("update_transaction_details", {
    p_transaction_id: v.transactionId,
    p_description: v.description,
    p_notes: v.notes || null,
    p_category_id: v.categoryId || null,
  });
  if (error) {
    console.error("edit transaction failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: "Changes saved." };
}

export async function reverseTransaction(input: unknown): Promise<ActionResult> {
  const parsed = reverseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Something is wrong with that request. Reload the page and try again." };
  const v = parsed.data;
  const supabase = await requireUser();
  const { error } = await supabase.rpc("reverse_transaction", {
    p_transaction_id: v.transactionId,
    p_reason: v.reason || null,
    p_key: v.idempotencyKey,
  });
  if (error) {
    console.error("reverse transaction failed:", error.code, error.message);
    if (error.message === "insufficient_funds") {
      return { ok: false, error: "Reversing this would take an account below zero. Add money to it first, or allow overdraft on that account." };
    }
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: "Transaction reversed." };
}
