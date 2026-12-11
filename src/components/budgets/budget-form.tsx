"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { createBudget } from "@/app/actions/budgets";
import { CURRENCIES } from "@/lib/validators/auth";
import { budgetSchema, type BudgetFields } from "@/lib/validators/budgets";

const fieldClass = "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";

export function BudgetForm({ month, defaultCurrency, categories }: { month: string; defaultCurrency: string; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const { register, handleSubmit, reset, setError: setFieldError, formState: { errors } } = useForm<BudgetFields>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { categoryId: "", limitAmount: "", currency: defaultCurrency, month },
  });

  const onSubmit = (values: BudgetFields) => {
    setError(undefined);
    setNotice(undefined);
    start(async () => {
      const res = await createBudget({ ...values, month });
      if (res.ok) {
        setNotice(res.message);
        reset({ categoryId: "", limitAmount: "", currency: values.currency, month });
        router.refresh();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof BudgetFields, { message: msgs[0] });
        });
      }
    });
  };

  if (categories.length === 0) {
    return <p className="text-sm text-slate-500">Every expense category already has a budget this month.</p>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormError message={error} />
      <FormNotice message={notice} />
      <Field id="categoryId" label="Category" error={errors.categoryId?.message}>
        <select id="categoryId" className={fieldClass} {...register("categoryId")}>
          <option value="">Choose a category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="limitAmount" label="Monthly limit" error={errors.limitAmount?.message}>
          <Input id="limitAmount" inputMode="decimal" placeholder="2000" {...register("limitAmount")} />
        </Field>
        <Field id="currency" label="Currency" error={errors.currency?.message}>
          <select id="currency" className={fieldClass} {...register("currency")}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <input type="hidden" {...register("month")} />
      <Button type="submit" disabled={pending} className="w-full bg-emerald-600 hover:bg-emerald-700">
        {pending ? "Saving…" : "Set budget"}
      </Button>
    </form>
  );
}
