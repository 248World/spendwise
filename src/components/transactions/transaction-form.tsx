"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { CurrencyOptions } from "@/components/ui/currency-options";
import { RateQuote } from "@/components/transactions/rate-quote";
import { useRateQuote } from "@/hooks/use-rate-quote";
import { recordExpense, recordIncome } from "@/app/actions/transactions";
import { formatMoney } from "@/lib/money";
import { newIdempotencyKey } from "@/lib/idempotency";
import { PAYMENT_METHODS, txFieldsSchema, type TxFields } from "@/lib/validators/transactions";

export interface AccountOption { id: string; name: string; currency: string; current_balance: number }
export interface CategoryOption { id: string; name: string; kind: "income" | "expense" }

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
    defaultValues: { accountId: accounts[0]?.id ?? "", amount: "", categoryId: "", counterparty: "", description: "", notes: "", date: "", paymentMethod: "card", currency: "", accountAmount: "" },
  });

  useEffect(() => {
    setValue("date", localToday());
  }, [setValue]);

  const accountId = useWatch({ control, name: "accountId" });
  const selected = accounts.find((a) => a.id === accountId);
  const amountText = useWatch({ control, name: "amount" }) ?? "";
  const currency = useWatch({ control, name: "currency" }) ?? "";
  const dateText = useWatch({ control, name: "date" }) ?? "";
  const foreign = Boolean(selected && currency && currency !== selected.currency);
  const quote = useRateQuote(amountText, foreign ? currency : "", foreign && selected ? selected.currency : "", dateText);
  const options = categories.filter((c) => c.kind === mode);

  const onSubmit = (values: TxFields) => {
    setError(undefined);
    setNotice(undefined);
    start(async () => {
      const send = mode === "income" ? recordIncome : recordExpense;
      const res = await send({ ...values, currency: foreign ? values.currency : "", accountAmount: foreign ? values.accountAmount : "", idempotencyKey: key });
      if (res.ok) {
        setNotice(res.message);
        setKey(newIdempotencyKey()); // next entry gets a fresh key
        reset({ ...values, amount: "", counterparty: "", description: "", notes: "", accountAmount: "" });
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
    return <p className="rounded-md bg-warn-tint px-3 py-2 text-sm text-warn">Create an account first, then you can record transactions.</p>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-line p-1" role="tablist" aria-label="Transaction type">
        {(["expense", "income"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m}
            onClick={() => { setMode(m); setValue("categoryId", ""); setNotice(undefined); }}
            className={`h-10 rounded-md text-sm font-medium ${mode === m ? "bg-surface text-ink shadow-sm" : "text-mute hover:text-ink"}`}>
            {m === "expense" ? "Expense" : "Income"}
          </button>
        ))}
      </div>

      <FormError message={error} />
      <FormNotice message={notice} />

      <Field id="amount" label={`Amount${(foreign ? currency : selected?.currency) ? ` (${foreign ? currency : selected?.currency})` : ""}`} error={errors.amount?.message}>
        <Input id="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" className="h-16 font-serif text-3xl font-medium tabular-nums" {...register("amount")} />
      </Field>

      <Field id="accountId" label={mode === "income" ? "Receiving account" : "Pay from"} error={errors.accountId?.message}>
        <Select id="accountId" {...register("accountId")}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}, {formatMoney(Number(a.current_balance), a.currency)}</option>)}
        </Select>
      </Field>

      <Field id="currency" label="Currency of this amount" hint="Choose another currency if you paid or were paid in it. The account is charged the converted amount." error={errors.currency?.message}>
        <Select id="currency" {...register("currency")}>
          <option value="">Same as the account{selected ? ` (${selected.currency})` : ""}</option>
          <CurrencyOptions />
        </Select>
      </Field>

      {foreign && selected && (
        <>
          <RateQuote state={quote} from={currency} to={selected.currency} date={dateText} resultLabel={mode === "income" ? "The account will receive" : "The account will be charged"} />
          <Field id="accountAmount" label={`Actual amount on your statement in ${selected.currency} (optional)`} hint="Leave empty to use the converted amount. Enter your bank's figure if it differs." error={errors.accountAmount?.message}>
            <Input id="accountAmount" inputMode="decimal" autoComplete="off" placeholder={quote.status === "ready" ? quote.quote.convertedText : "0.00"} {...register("accountAmount")} />
          </Field>
        </>
      )}

      <Field id="categoryId" label="Category" error={errors.categoryId?.message}>
        <Select id="categoryId" {...register("categoryId")}>
          <option value="">No category</option>
          {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>

      <Field id="counterparty" label={mode === "income" ? "Source" : "Merchant"} error={errors.counterparty?.message}>
        <Input id="counterparty" autoComplete="off" {...register("counterparty")} />
      </Field>

      {mode === "expense" && (
        <Field id="paymentMethod" label="Payment method" error={errors.paymentMethod?.message}>
          <Select id="paymentMethod" {...register("paymentMethod")}>
            {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{PM_LABEL[p]}</option>)}
          </Select>
        </Field>
      )}

      <Field id="date" label="Date" error={errors.date?.message}>
        <Input id="date" type="date" {...register("date")} />
      </Field>

      <Field id="description" label="Description" error={errors.description?.message}>
        <Input id="description" autoComplete="off" {...register("description")} />
      </Field>

      <Field id="notes" label="Notes" error={errors.notes?.message}>
        <Textarea id="notes" rows={3} {...register("notes")} />
      </Field>

      <Button type="submit" disabled={pending}
        className="h-12 w-full text-base">
        {pending ? "Saving…" : mode === "expense" ? "Save expense" : "Save income"}
      </Button>
    </form>
  );
}
