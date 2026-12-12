import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { Skeleton } from "@/components/ui/panel";

export const metadata = { title: "Set up your account" };

async function OnboardingGate() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("display_name, onboarded").eq("id", user.id).single();
  if (profile?.onboarded) redirect("/dashboard");
  return <OnboardingForm defaultName={profile?.display_name ?? ""} />;
}

export default function OnboardingPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-6 py-12">
      <p className="mb-10 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink font-serif text-lg font-medium leading-none text-white" aria-hidden="true">S</span>
        <span className="font-serif text-xl font-medium tracking-tight text-ink">SpendWise</span>
      </p>
      <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">Let&rsquo;s set up your account</h1>
      <p className="mb-8 mt-2 text-mute">Pick your currency and add the first account you want to track. You can change both later.</p>
      <Suspense fallback={<div className="space-y-4"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-40 w-full" /></div>}>
        <OnboardingGate />
      </Suspense>
    </main>
  );
}
