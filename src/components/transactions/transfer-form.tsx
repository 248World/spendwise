"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { RateQuote } from "@/components/transactions/rate-quote";
import { useRateQuote } from "@/hooks/use-rate-quote";
import { recordTransfer } from "@/app/actions/transfers";
import { formatMoney } from "@/lib/money";
import { newIdempotencyKey } from "@/lib/idempotency";
import { transferFieldsSchema, type TransferFields } from "@/lib/validators/savings";

export interface TransferAccount { id: string; name: string; type: string; currency: string; current_balance: number }
export interface TransferGoal { id: string; name: string; currency: string; account_id: string | null }


function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function TransferForm({ accounts, goals, defaultGoalId }: { accounts: TransferAccount[]; goals: TransferGoal[]; defaultGoalId?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [key, setKey] = useState(newIdempotencyKey);

  const startGoal = goals.find((g) => g.id === defaultGoalId);
  const startTo =
    (startGoal?.account_id && accounts.find((a) => a.id === startGoal.account_id)) ||
    (startGoal && accounts.find((a) => a.type === "savings" && a.currency === startGoal.currency)) ||
    accounts.find((a) => a.type === "savings") ||
    accounts[1] || accounts[0];
  const startFrom = accounts.find((a) => a.id !== startTo?.id && a.type !== "savings" && a.currency === startTo?.currency) ||
    accounts.find((a) => a.id !== startTo?.id) || accounts[0];

  const { register, handleSubmit, setValue, setError: setFieldError, reset, control, formState: { errors } } = useForm<TransferFields>({
    resolver: zodResolver(transferFieldsSchema),
    defaultValues: {
      fromAccountId: startFrom?.id ?? "", toAccountId: startTo?.id ?? "", amount: "", date: "",
      description: "", notes: "", goalId: startGoal?.id ?? "", toAmount: "",
    },
  });

  useEffect(() => { setValue("date", localToday()); }, [setValue]);

  const fromId = useWatch({ control, name: "fromAccountId" });
  const toId = useWatch({ control, name: "toAccountId" });
  const from = accounts.find((a) => a.id === fromId);
  const to = accounts.find((a) => a.id === toId);
  const amountText = useWatch({ control, name: "amount" }) ?? "";
  const dateText = useWatch({ control, name: "date" }) ?? "";
  const cross = Boolean(from && to && from.currency !== to.currency);
  const quote = useRateQuote(amountText, cross && from ? from.currency : "", cross && to ? to.currency : "", dateText);
  const goalChoices = to?.type === "savings"
    ? goals.filter((g) => g.currency === to.currency && (!g.account_id || g.account_id === to.id))
    : [];

  const onSubmit = (values: TransferFields) => {
    setError(undefined);
    setNotice(undefined);
    const goalId = goalChoices.some((g) => g.id === values.goalId) ? values.goalId : "";
    start(async () => {
      const res = await recordTransfer({ ...values, goalId, toAmount: cross ? values.toAmount : "", idempotencyKey: key });
      if (res.ok) {
        setNotice(res.message);
        setKey(newIdempotencyKey());
        reset({ ...values, amount: "", description: "", notes: "", toAmount: "" });
        router.refresh();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof TransferFields, { message: msgs[0] });
        });
      }
    });
  };

  if (accounts.length < 2) {
    return (
      <p className="rounded-md bg-warn-tint px-3 py-2 text-sm text-warn">
        You need at least two accounts to move money. <Link href="/accounts" className="font-medium underline">Add one</Link>.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormError message={error} />
      <FormNotice message={notice} />

      <Field id="amount" label={`Amount${from ? ` (${from.currency})` : ""}`} error={errors.amount?.message}>
        <Input id="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" className="h-16 font-serif text-3xl font-medium tabular-nums" {...register("amount")} />
      </Field>

      <Field id="fromAccountId" label="From" error={errors.fromAccountId?.message}>
        <Select id="fromAccountId" {...register("fromAccountId")}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}, {formatMoney(Number(a.current_balance), a.currency)}</option>)}
        </Select>
      </Field>

      <Field id="toAccountId" label="To" error={errors.toAccountId?.message}>
        <Select id="toAccountId" {...register("toAccountId")}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.type === "savings" ? " (savings)" : ""}, {formatMoney(Number(a.current_balance), a.currency)}</option>)}
        </Select>
      </Field>

      {cross && from && to && (
        <>
          <RateQuote state={quote} from={from.currency} to={to.currency} date={dateText} resultLabel="The destination will receive" />
          <Field id="toAmount" label={`Amount actually received in ${to.currency} (optional)`} hint="Leave empty to use the converted amount. Enter your bank's figure if it differs." error={errors.toAmount?.message}>
            <Input id="toAmount" inputMode="decimal" autoComplete="off" placeholder={quote.status === "ready" ? quote.quote.convertedText : "0.00"} {...register("toAmount")} />
          </Field>
        </>
      )}

      {goalChoices.length > 0 && (
        <Field id="goalId" label="Count toward a savings goal" error={errors.goalId?.message}>
          <Select id="goalId" {...register("goalId")}>
            <option value="">No goal</option>
            {goalChoices.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </Select>
        </Field>
      )}

      <Field id="date" label="Date" error={errors.date?.message}>
        <Input id="date" type="date" {...register("date")} />
      </Field>
      <Field id="description" label="Description" error={errors.description?.message}>
        <Input id="description" autoComplete="off" placeholder="Transfer" {...register("description")} />
      </Field>
      <Field id="notes" label="Notes" error={errors.notes?.message}>
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>

      <Button type="submit" disabled={pending} className="h-12 w-full text-base">
        {pending ? "Moving…" : "Move money"}
      </Button>
      <p className="text-center text-xs text-mute">Transfers never count as income or expenses.</p>
    </form>
  );
}
