"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { createAccount } from "@/app/actions/accounts";
import { CURRENCIES, ACCOUNT_TYPES } from "@/lib/validators/auth";
import { accountSchema, type AccountFields } from "@/lib/validators/transactions";

const control = "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";

export function AccountForm({ defaultCurrency }: { defaultCurrency: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const { register, handleSubmit, reset, setError: setFieldError, formState: { errors } } = useForm<AccountFields>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name: "", type: "bank", currency: defaultCurrency, openingBalance: "0", allowOverdraft: false },
  });

  const onSubmit = (values: AccountFields) => {
    setError(undefined);
    setNotice(undefined);
    start(async () => {
      const res = await createAccount(values);
      if (res.ok) {
        setNotice(res.message);
        reset({ ...values, name: "", openingBalance: "0" });
        router.refresh();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof AccountFields, { message: msgs[0] });
        });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormError message={error} />
      <FormNotice message={notice} />
      <Field id="name" label="Account name" error={errors.name?.message}>
        <Input id="name" autoComplete="off" {...register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="type" label="Type" error={errors.type?.message}>
          <select id="type" className={control} {...register("type")}>
            {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
        </Field>
        <Field id="currency" label="Currency" error={errors.currency?.message}>
          <select id="currency" className={control} {...register("currency")}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <Field id="openingBalance" label="Opening balance" error={errors.openingBalance?.message}>
        <Input id="openingBalance" inputMode="decimal" {...register("openingBalance")} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="h-4 w-4 accent-emerald-600" {...register("allowOverdraft")} />
        Allow this account to go below zero
      </label>
      <Button type="submit" disabled={pending} className="w-full bg-emerald-600 hover:bg-emerald-700">
        {pending ? "Creating…" : "Add account"}
      </Button>
    </form>
  );
}
