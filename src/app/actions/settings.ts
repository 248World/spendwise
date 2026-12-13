"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/db-errors";
import { accountSettingsSchema, archiveSchema, changePasswordSchema, profileSchema } from "@/lib/validators/settings";
import type { ActionResult } from "@/types/actions";

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

const invalid = (error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }): ActionResult =>
  ({ ok: false, error: "Please fix the highlighted fields.", fieldErrors: error.flatten().fieldErrors });

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { supabase, user } = await requireUser();
  // Row Level Security and column permissions limit this to the person's own preferences.
  const { error } = await supabase.from("profiles").update({ display_name: v.displayName, default_currency: v.currency, timezone: v.timezone }).eq("id", user.id);
  if (error) {
    console.error("update profile failed:", error.code, error.message);
    return { ok: false, error: "Your changes could not be saved. Please try again." };
  }
  return { ok: true, message: "Your preferences were saved." };
}

export async function changePassword(input: unknown): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { supabase, user } = await requireUser();
  if (!user.email) return { ok: false, error: "This account cannot change its password here." };

  // Prove the person knows the current password before allowing a change (protects a left-open session).
  const check = await supabase.auth.signInWithPassword({ email: user.email, password: v.currentPassword });
  if (check.error) return { ok: false, error: "Your current password is not correct.", fieldErrors: { currentPassword: ["Incorrect password"] } };

  const { error } = await supabase.auth.updateUser({ password: v.password });
  if (error) {
    console.error("change password failed:", error.code, error.message);
    return { ok: false, error: "The new password was not accepted. Try a different one." };
  }
  await supabase.auth.signOut({ scope: "others" }); // any other device must sign in again
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

export async function signOutOtherSessions(): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) return { ok: false, error: "Could not sign out the other devices. Please try again." };
  return { ok: true, message: "Every other device has been signed out." };
}

export async function updateAccountSettings(input: unknown): Promise<ActionResult> {
  const parsed = accountSettingsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("update_account", { p_account_id: v.accountId, p_name: v.name, p_allow_overdraft: v.allowOverdraft, p_is_archived: null });
  if (error) {
    if (error.code !== "23505") console.error("update account failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: "Account updated." };
}

export async function setAccountArchived(input: unknown): Promise<ActionResult> {
  const parsed = archiveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That request was not valid. Reload the page and try again." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("update_account", { p_account_id: parsed.data.accountId, p_name: null, p_allow_overdraft: null, p_is_archived: parsed.data.archived });
  if (error) {
    console.error("archive account failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  return { ok: true, message: parsed.data.archived ? "Account archived." : "Account restored." };
}
