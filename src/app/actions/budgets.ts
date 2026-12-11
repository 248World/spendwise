"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { toMinorUnits } from "@/lib/money";
import { friendlyDbError } from "@/lib/db-errors";
import { monthStart } from "@/lib/dates";
import { budgetSchema, budgetUpdateSchema } from "@/lib/validators/budgets";
import type { ActionResult } from "@/types/actions";

const DUPLICATE = "You already have a budget for that category this month.";

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function createBudget(input: unknown): Promise<ActionResult> {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;

  let limit: number;
  try {
    limit = toMinorUnits(v.limitAmount, v.currency);
  } catch {
    return { ok: false, error: "Invalid amount for this currency.", fieldErrors: { limitAmount: ["Invalid amount for this currency"] } };
  }
  if (limit <= 0) return { ok: false, error: "The limit must be above zero.", fieldErrors: { limitAmount: ["Must be above zero"] } };

  const { supabase, user } = await requireUser();
  // The database policy also checks the category is a visible expense category.
  const { error } = await supabase.from("budgets").insert({
    user_id: user.id, category_id: v.categoryId, month: monthStart(v.month), currency: v.currency, limit_amount: limit,
  });
  if (error) {
    console.error("create budget failed:", error.code, error.message);
    return { ok: false, error: error.code === "42501" ? "Choose a valid expense category." : friendlyDbError(error, undefined, DUPLICATE) };
  }
  return { ok: true, message: "Budget saved." };
}

export async function updateBudget(input: unknown): Promise<ActionResult> {
  const parsed = budgetUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a valid amount, like 2000 or 2000.50." };

  const { supabase } = await requireUser();
  const { data: budget } = await supabase.from("budgets").select("currency").eq("id", parsed.data.budgetId).maybeSingle();
  if (!budget) return { ok: false, error: "That budget was not found." };

  let limit: number;
  try {
    limit = toMinorUnits(parsed.data.limitAmount, budget.currency);
  } catch {
    return { ok: false, error: "Invalid amount for this currency." };
  }
  if (limit <= 0) return { ok: false, error: "The limit must be above zero." };

  const { error } = await supabase.from("budgets").update({ limit_amount: limit }).eq("id", parsed.data.budgetId);
  if (error) {
    console.error("update budget failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: "Budget updated." };
}

export async function deleteBudget(budgetId: string): Promise<ActionResult> {
  const id = z.string().uuid().safeParse(budgetId);
  if (!id.success) return { ok: false, error: "That budget was not found." };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("budgets").delete().eq("id", id.data);
  if (error) {
    console.error("delete budget failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: "Budget removed." };
}
