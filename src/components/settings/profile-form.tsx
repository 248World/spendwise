"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { CurrencyOptions } from "@/components/ui/currency-options";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { updateProfile } from "@/app/actions/settings";
import type { ZoneGroup } from "@/lib/timezones";
import { profileSchema, type ProfileFields } from "@/lib/validators/settings";

export function ProfileForm({ email, initial, zones }: { email: string; initial: ProfileFields; zones: ZoneGroup[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const { register, handleSubmit, setValue, setError: setFieldError, reset, formState: { errors, isDirty } } = useForm<ProfileFields>({
    resolver: zodResolver(profileSchema),
    defaultValues: initial,
  });

  const device = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  const known = new Set(zones.flatMap((g) => g.zones.map((z) => z.value)));

  const onSubmit = (values: ProfileFields) => {
    setError(undefined);
    setNotice(undefined);
    start(async () => {
      const res = await updateProfile(values);
      if (res.ok) {
        setNotice(res.message);
        reset(values);
        router.refresh();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof ProfileFields, { message: msgs[0] });
        });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-md space-y-4" noValidate>
      <FormError message={error} />
      <FormNotice message={notice} />
      <Field id="email" label="Email" hint="Your sign-in address. It cannot be changed here.">
        <Input id="email" value={email} readOnly disabled />
      </Field>
      <Field id="displayName" label="Your name" error={errors.displayName?.message}>
        <Input id="displayName" autoComplete="name" {...register("displayName")} />
      </Field>
      <Field id="currency" label="Default currency" hint="Used for new accounts, budgets and goals, and shown first on the overview. Existing records keep their own currency." error={errors.currency?.message}>
        <Select id="currency" {...register("currency")}><CurrencyOptions preferred={[initial.currency]} /></Select>
      </Field>
      <Field id="timezone" label="Timezone" hint="Decides when a day or month starts for budgets, reports and the overview." error={errors.timezone?.message}>
        <Select id="timezone" {...register("timezone")}>
          {zones.map((g) => (
            <optgroup key={g.region} label={g.region === "UTC" ? "Universal" : g.region}>
              {g.zones.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
            </optgroup>
          ))}
        </Select>
      </Field>
      {device && known.has(device) && device !== initial.timezone && (
        <button type="button" onClick={() => setValue("timezone", device, { shouldDirty: true })}
          className="text-sm text-ink underline underline-offset-4 hover:no-underline">
          Use this device&rsquo;s timezone ({device.replace(/_/g, " ")})
        </button>
      )}
      <Button type="submit" disabled={pending || !isDirty}>{pending ? "Saving…" : "Save preferences"}</Button>
    </form>
  );
}
