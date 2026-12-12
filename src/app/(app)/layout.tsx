import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app/app-shell";
import { Skeleton } from "@/components/ui/panel";

async function AuthGate({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("display_name, onboarded").eq("id", user.id).single();
  if (!profile?.onboarded) redirect("/onboarding");

  return <AppShell name={profile.display_name ?? user.email ?? ""}>{children}</AppShell>;
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh md:flex" aria-busy="true" aria-label="Loading">
      <div className="hidden w-60 border-r border-line bg-surface md:block" />
      <div className="flex-1 space-y-4 px-4 py-8 md:px-10">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-40 w-full max-w-5xl" />
        <Skeleton className="h-64 w-full max-w-5xl" />
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}
