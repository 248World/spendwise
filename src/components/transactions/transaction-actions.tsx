"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { editTransaction, reverseTransaction } from "@/app/actions/history";
import { newIdempotencyKey } from "@/lib/idempotency";
import { editFieldsSchema, type EditFields } from "@/lib/validators/history";

export interface ActionCategory { id: string; name: string }

export function TransactionActions({ id, canEdit, canReverse, isTransfer, description, notes, categoryId, categories }: {
  id: string; canEdit: boolean; canReverse: boolean; isTransfer: boolean;
  description: string; notes: string; categoryId: string; categories: ActionCategory[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [key] = useState(newIdempotencyKey); // stays the same across retries, so a retry can never double-post
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const { register, handleSubmit, reset, setError: setFieldError, formState: { errors } } = useForm<EditFields>({
    resolver: zodResolver(editFieldsSchema),
    defaultValues: { description, notes, categoryId },
  });

  const save = (values: EditFields) => {
    setError(undefined);
    start(async () => {
      const res = await editTransaction({ ...values, transactionId: id });
      if (res.ok) {
        setNotice(res.message);
        setEditing(false);
        router.refresh();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof EditFields, { message: msgs[0] });
        });
      }
    });
  };

  const reverse = () => {
    setError(undefined);
    start(async () => {
      const res = await reverseTransaction({ transactionId: id, reason, idempotencyKey: key });
      if (res.ok) {
        setConfirming(false);
        setNotice(res.message);
        router.refresh();
      } else {
        setConfirming(false);
        setError(res.error);
      }
    });
  };

  if (!canEdit && !canReverse) return <p className="text-sm text-mute">This entry cannot be changed. History is kept as recorded.</p>;

  return (
    <div className="space-y-4">
      <FormError message={error} />
      <FormNotice message={notice} />

      {editing ? (
        <form onSubmit={handleSubmit(save)} className="space-y-4" noValidate>
          <Field id="description" label="Description" error={errors.description?.message}>
            <Input id="description" autoComplete="off" {...register("description")} />
          </Field>
          <Field id="categoryId" label="Category" error={errors.categoryId?.message}>
            <Select id="categoryId" {...register("categoryId")}>
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field id="notes" label="Notes" error={errors.notes?.message}>
            <Textarea id="notes" rows={3} {...register("notes")} />
          </Field>
          <p className="text-xs text-mute">The amount, account and date are locked once a transaction is recorded. To change them, reverse it and record a new one.</p>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
            <Button variant="ghost" disabled={pending} onClick={() => { setEditing(false); reset({ description, notes, categoryId }); setError(undefined); }}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canEdit && <Button variant="outline" onClick={() => { setNotice(undefined); setEditing(true); }}>Edit details</Button>}
          {canReverse && <Button variant="danger" onClick={() => { setNotice(undefined); setConfirming(true); }}>Reverse transaction</Button>}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Reverse this transaction?"
        tone="destructive"
        confirmLabel="Reverse it"
        pending={pending}
        onConfirm={reverse}
        onCancel={() => { if (!pending) setConfirming(false); }}
        description={isTransfer
          ? "Both sides of this transfer will be undone and the balances restored. The original stays in your history, marked as reversed."
          : "An opposite entry will be added and the balance restored. The original stays in your history, marked as reversed."}
      >
        <label htmlFor="reason" className="mb-1.5 block text-sm font-medium text-ink-soft">Reason (optional)</label>
        <Textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: entered twice" maxLength={300} />
      </ConfirmDialog>
    </div>
  );
}
