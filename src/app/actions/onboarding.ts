"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toMinorUnits } from "@/lib/money";
import { onboardingSchema } from "@/lib/validators/auth";
import type { ActionResult } from "@/types/actions";

function validTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function completeOnboarding(input: unknown): Promise<ActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;
  if (!validTimezone(v.timezone)) return { ok: false, error: "Unknown timezone.", fieldErrors: { timezone: ["Unknown timezone"] } };

  let opening: number;
  try {
    opening = toMinorUnits(v.openingBalance, v.currency);
  } catch {
    return { ok: false, error: "Invalid opening balance.", fieldErrors: { openingBalance: ["Invalid amount for this currency"] } };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Idempotent: a retry never creates a second first account.
  const { count } = await supabase.from("accounts").select("id", { count: "exact", head: true });
  if (!count) {
    const { error } = await supabase.rpc("create_account", {
      p_name: v.accountName,
      p_type: v.accountType,
      p_currency: v.currency,
      p_opening_balance: opening,
      p_allow_overdraft: false,
    });
    if (error) return { ok: false, error: "Could not create your account. Please try again." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: v.displayName, default_currency: v.currency, timezone: v.timezone, onboarded: true })
    .eq("id", user.id);
  if (error) return { ok: false, error: "Could not save your profile. Please try again." };

  redirect("/dashboard");
}
