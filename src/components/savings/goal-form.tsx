"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { createGoal } from "@/app/actions/goals";
import { CURRENCIES } from "@/lib/validators/auth";
import { goalSchema, type GoalFields } from "@/lib/validators/savings";

const fieldClass = "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";

export function GoalForm({ defaultCurrency, savingsAccounts }: { defaultCurrency: string; savingsAccounts: { id: string; name: string; currency: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const { register, handleSubmit, reset, setError: setFieldError, formState: { errors } } = useForm<GoalFields>({
    resolver: zodResolver(goalSchema),
    defaultValues: { name: "", targetAmount: "", currency: defaultCurrency, deadline: "", accountId: "" },
  });

  const onSubmit = (values: GoalFields) => {
    setError(undefined);
    setNotice(undefined);
    start(async () => {
      const res = await createGoal(values);
      if (res.ok) {
        setNotice(res.message);
        reset({ ...values, name: "", targetAmount: "", deadline: "", accountId: "" });
        router.refresh();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof GoalFields, { message: msgs[0] });
        });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormError message={error} />
      <FormNotice message={notice} />
      <Field id="name" label="Goal name" error={errors.name?.message}>
        <Input id="name" autoComplete="off" placeholder="Emergency fund" {...register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="targetAmount" label="Target" error={errors.targetAmount?.message}>
          <Input id="targetAmount" inputMode="decimal" {...register("targetAmount")} />
        </Field>
        <Field id="currency" label="Currency" error={errors.currency?.message}>
          <select id="currency" className={fieldClass} {...register("currency")}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <Field id="deadline" label="Deadline (optional)" error={errors.deadline?.message}>
        <Input id="deadline" type="date" {...register("deadline")} />
      </Field>
      <Field id="accountId" label="Savings account (optional)" error={errors.accountId?.message}>
        <select id="accountId" className={fieldClass} {...register("accountId")}>
          <option value="">Any savings account</option>
          {savingsAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </Field>
      <Button type="submit" disabled={pending} className="w-full bg-emerald-600 hover:bg-emerald-700">
        {pending ? "Creating…" : "Create goal"}
      </Button>
    </form>
  );
}
