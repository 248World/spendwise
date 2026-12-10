"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { completeOnboarding } from "@/app/actions/onboarding";
import { ACCOUNT_TYPES, CURRENCIES, onboardingSchema, type OnboardingInput } from "@/lib/validators/auth";
import { Field, FormError } from "./field";

const selectClass =
  "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const { register, handleSubmit, setValue, setError: setFieldError, formState: { errors } } = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      displayName: defaultName, currency: "MAD", timezone: "UTC",
      accountName: "Main account", accountType: "bank", openingBalance: "0",
    },
  });

  useEffect(() => {
    try { setValue("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"); } catch { /* keep UTC */ }
  }, [setValue]);

  const onSubmit = (values: OnboardingInput) => {
    setError(undefined);
    start(async () => {
      const res = await completeOnboarding(values);
      if (res && !res.ok) {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof OnboardingInput, { message: msgs[0] });
        });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field id="displayName" label="Your name" error={errors.displayName?.message}>
        <Input id="displayName" autoComplete="name" {...register("displayName")} />
      </Field>
      <Field id="currency" label="Default currency" error={errors.currency?.message}>
        <select id="currency" className={selectClass} {...register("currency")}>
          {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <input type="hidden" {...register("timezone")} />
      <div className="rounded-lg border border-slate-200 p-4 space-y-4">
        <p className="text-sm font-medium text-slate-900">Your first account</p>
        <Field id="accountName" label="Account name" error={errors.accountName?.message}>
          <Input id="accountName" {...register("accountName")} />
        </Field>
        <Field id="accountType" label="Type" error={errors.accountType?.message}>
          <select id="accountType" className={selectClass} {...register("accountType")}>
            {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
        </Field>
        <Field id="openingBalance" label="Current balance" error={errors.openingBalance?.message}>
          <Input id="openingBalance" inputMode="decimal" {...register("openingBalance")} />
        </Field>
      </div>
      <Button type="submit" disabled={pending} className="w-full bg-emerald-600 hover:bg-emerald-700">
        {pending ? "Setting up…" : "Finish setup"}
      </Button>
    </form>
  );
}
