"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { recordExpense, recordIncome } from "@/app/actions/transactions";
import { formatMoney } from "@/lib/money";
import { newIdempotencyKey } from "@/lib/idempotency";
import { PAYMENT_METHODS, txFieldsSchema, type TxFields } from "@/lib/validators/transactions";

export interface AccountOption { id: string; name: string; currency: string; current_balance: number }
export interface CategoryOption { id: string; name: string; kind: "income" | "expense" }

const fieldClass =
  "w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";
const PM_LABEL: Record<string, string> = { cash: "Cash", card: "Card", bank_transfer: "Bank transfer", mobile: "Mobile payment", other: "Other" };

function localToday() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function TransactionForm({ accounts, categories }: { accounts: AccountOption[]; categories: CategoryOption[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"expense" | "income">("expense");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  // One key per entry. It is kept after a failure, so a retry can never double-post.
  const [key, setKey] = useState(newIdempotencyKey);

  const { register, handleSubmit, setValue, setError: setFieldError, reset, control, formState: { errors } } = useForm<TxFields>({
    resolver: zodResolver(txFieldsSchema),
    defaultValues: { accountId: accounts[0]?.id ?? "", amount: "", categoryId: "", counterparty: "", description: "", notes: "", date: "", paymentMethod: "card" },
  });

  useEffect(() => {
    setValue("date", localToday());
  }, [setValue]);

  const accountId = useWatch({ control, name: "accountId" });
  const selected = accounts.find((a) => a.id === accountId);
  const options = categories.filter((c) => c.kind === mode);

  const onSubmit = (values: TxFields) => {
    setError(undefined);
    setNotice(undefined);
    start(async () => {
      const send = mode === "income" ? recordIncome : recordExpense;
      const res = await send({ ...values, idempotencyKey: key });
      if (res.ok) {
        setNotice(res.message);
        setKey(newIdempotencyKey()); // next entry gets a fresh key
        reset({ ...values, amount: "", counterparty: "", description: "", notes: "" });
        router.refresh();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof TxFields, { message: msgs[0] });
        });
      }
    });
  };

  if (accounts.length === 0) {
    return <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Create an account first, then you can record transactions.</p>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Transaction type">
        {(["expense", "income"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m}
            onClick={() => { setMode(m); setValue("categoryId", ""); setNotice(undefined); }}
            className={`h-10 rounded-md text-sm font-medium ${mode === m ? (m === "expense" ? "bg-white text-red-600 shadow-sm" : "bg-white text-emerald-700 shadow-sm") : "text-slate-500"}`}>
            {m === "expense" ? "Expense" : "Income"}
          </button>
        ))}
      </div>

      <FormError message={error} />
      <FormNotice message={notice} />

      <Field id="amount" label={`Amount${selected ? ` (${selected.currency})` : ""}`} error={errors.amount?.message}>
        <Input id="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" className="h-14 text-2xl font-semibold" {...register("amount")} />
      </Field>

      <Field id="accountId" label={mode === "income" ? "Receiving account" : "Pay from"} error={errors.accountId?.message}>
        <select id="accountId" className={`${fieldClass} h-11`} {...register("accountId")}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {formatMoney(Number(a.current_balance), a.currency)}</option>)}
        </select>
      </Field>

      <Field id="categoryId" label="Category" error={errors.categoryId?.message}>
        <select id="categoryId" className={`${fieldClass} h-11`} {...register("categoryId")}>
          <option value="">No category</option>
          {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>

      <Field id="counterparty" label={mode === "income" ? "Source" : "Merchant"} error={errors.counterparty?.message}>
        <Input id="counterparty" autoComplete="off" {...register("counterparty")} />
      </Field>

      {mode === "expense" && (
        <Field id="paymentMethod" label="Payment method" error={errors.paymentMethod?.message}>
          <select id="paymentMethod" className={`${fieldClass} h-11`} {...register("paymentMethod")}>
            {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{PM_LABEL[p]}</option>)}
          </select>
        </Field>
      )}

      <Field id="date" label="Date" error={errors.date?.message}>
        <Input id="date" type="date" {...register("date")} />
      </Field>

      <Field id="description" label="Description" error={errors.description?.message}>
        <Input id="description" autoComplete="off" {...register("description")} />
      </Field>

      <Field id="notes" label="Notes" error={errors.notes?.message}>
        <textarea id="notes" rows={3} className={`${fieldClass} py-2`} {...register("notes")} />
      </Field>

      <Button type="submit" disabled={pending}
        className={`h-12 w-full text-base ${mode === "expense" ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}`}>
        {pending ? "Saving…" : mode === "expense" ? "Save expense" : "Save income"}
      </Button>
    </form>
  );
}
