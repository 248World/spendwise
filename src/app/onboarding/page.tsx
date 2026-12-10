import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "@/components/auth/onboarding-form";

export const metadata = { title: "Set up · SpendWise" };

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
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Let&rsquo;s set you up</h1>
        <p className="mb-5 mt-1 text-sm text-slate-500">Two minutes, and you can change everything later.</p>
        <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
          <OnboardingGate />
        </Suspense>
      </div>
    </main>
  );
}
