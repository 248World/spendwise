import { z } from "zod";
import { passwordRule, currencyCode } from "./auth";
import { isValidTimeZone } from "../timezones";

export const profileSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your name").max(60, "At most 60 characters"),
  currency: currencyCode,
  timezone: z.string().refine(isValidTimeZone, "Choose a timezone from the list"),
});
export type ProfileFields = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(72),
    password: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" })
  .refine((d) => d.password !== d.currentPassword, { path: ["password"], message: "Choose a password you are not already using" });
export type ChangePasswordFields = z.infer<typeof changePasswordSchema>;

export const accountSettingsSchema = z.object({
  accountId: z.string().uuid(),
  name: z.string().trim().min(1, "Name the account").max(80, "At most 80 characters"),
  allowOverdraft: z.boolean(),
});
export type AccountSettingsFields = z.infer<typeof accountSettingsSchema>;

export const archiveSchema = z.object({ accountId: z.string().uuid(), archived: z.boolean() });
