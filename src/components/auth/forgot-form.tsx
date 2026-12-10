"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordReset } from "@/app/actions/auth";
import { forgotSchema, type ForgotInput } from "@/lib/validators/auth";
import { Field, FormError, FormNotice } from "./field";

export function ForgotForm() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const { register, handleSubmit, formState: { errors } } = useForm<ForgotInput>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = (values: ForgotInput) => {
    setError(undefined);
    start(async () => {
      const res = await requestPasswordReset(values);
      if (res.ok) setNotice(res.message);
      else setError(res.error);
    });
  };

  if (notice) return <FormNotice message={notice} />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" inputMode="email" {...register("email")} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full bg-emerald-600 hover:bg-emerald-700">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
