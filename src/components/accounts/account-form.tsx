"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { CurrencyOptions } from "@/components/ui/currency-options";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { createAccount } from "@/app/actions/accounts";
import { ACCOUNT_TYPES } from "@/lib/validators/auth";
import { accountSchema, type AccountFields } from "@/lib/validators/transactions";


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
          <Select id="type" {...register("type")}>
            {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </Select>
        </Field>
        <Field id="currency" label="Currency" error={errors.currency?.message}>
          <Select id="currency" {...register("currency")}>
            <CurrencyOptions preferred={[defaultCurrency]} />
          </Select>
        </Field>
      </div>
      <Field id="openingBalance" label="Opening balance" error={errors.openingBalance?.message}>
        <Input id="openingBalance" inputMode="decimal" {...register("openingBalance")} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-ink-soft">
        <input type="checkbox" className="h-4 w-4 accent-ink" {...register("allowOverdraft")} />
        Allow this account to go below zero
      </label>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating…" : "Add account"}
      </Button>
    </form>
  );
}
