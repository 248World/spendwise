"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError, FormNotice } from "@/components/auth/field";
import { changePassword } from "@/app/actions/settings";
import { changePasswordSchema, type ChangePasswordFields } from "@/lib/validators/settings";

export function PasswordForm() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const { register, handleSubmit, reset, setError: setFieldError, formState: { errors } } = useForm<ChangePasswordFields>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });

  const onSubmit = (values: ChangePasswordFields) => {
    setError(undefined);
    setNotice(undefined);
    start(async () => {
      const res = await changePassword(values);
      if (res.ok) {
        setNotice(res.message);
        reset();
      } else {
        setError(res.error);
        Object.entries(res.fieldErrors ?? {}).forEach(([k, msgs]) => {
          if (msgs?.[0]) setFieldError(k as keyof ChangePasswordFields, { message: msgs[0] });
        });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-md space-y-4" noValidate>
      <FormError message={error} />
      <FormNotice message={notice} />
      <Field id="currentPassword" label="Current password" error={errors.currentPassword?.message}>
        <Input id="currentPassword" type="password" autoComplete="current-password" {...register("currentPassword")} />
      </Field>
      <Field id="newPassword" label="New password" hint="At least 8 characters, with a letter and a number." error={errors.password?.message}>
        <Input id="newPassword" type="password" autoComplete="new-password" {...register("password")} />
      </Field>
      <Field id="confirmNewPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
        <Input id="confirmNewPassword" type="password" autoComplete="new-password" {...register("confirmPassword")} />
      </Field>
      <Button type="submit" disabled={pending}>{pending ? "Changing…" : "Change password"}</Button>
    </form>
  );
}
