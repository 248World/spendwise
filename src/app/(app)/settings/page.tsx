import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { timezoneGroups } from "@/lib/timezones";
import { PageHeader, Panel } from "@/components/ui/panel";
import { ProfileForm } from "@/components/settings/profile-form";
import { PasswordForm } from "@/components/settings/password-form";
import { SessionPanel } from "@/components/settings/session-panel";
import { AccountSettings, type SettingsAccount } from "@/components/settings/account-settings";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: accounts }] = await Promise.all([
    supabase.from("profiles").select("display_name, default_currency, timezone").single(),
    supabase.from("accounts").select("id, name, type, currency, current_balance, allow_overdraft, is_archived").order("created_at"),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Your profile, security and accounts." />

      <Panel title="Profile and preferences">
        <ProfileForm
          email={user.email ?? ""}
          initial={{ displayName: profile?.display_name ?? "", currency: profile?.default_currency ?? "MAD", timezone: profile?.timezone ?? "UTC" }}
          zones={timezoneGroups(profile?.timezone)}
        />
      </Panel>

      <Panel title="Accounts" action={<Link href="/accounts" className="text-sm text-mute underline underline-offset-4 hover:text-ink">Add an account</Link>}>
        <AccountSettings accounts={(accounts ?? []) as SettingsAccount[]} />
      </Panel>

      <Panel title="Password">
        <PasswordForm />
      </Panel>

      <Panel title="Sessions">
        <SessionPanel />
      </Panel>

      <Panel title="Your data">
        <p className="max-w-md text-sm text-mute">Your records belong to you. Download everything you have recorded as a spreadsheet file at any time.</p>
        <a href="/reports/export?kind=transactions&scope=all" download className="mt-3 inline-flex h-10 items-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-paper">
          Download all transactions (CSV)
        </a>
      </Panel>
    </div>
  );
}
