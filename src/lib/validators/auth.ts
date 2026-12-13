import { z } from "zod";
import { isSupportedCurrency } from "../currencies";

/** A currency from the full catalogue (src/lib/currencies.ts). */
export const currencyCode = z.string().refine(isSupportedCurrency, "Choose a currency");
export const ACCOUNT_TYPES = ["cash", "bank", "savings", "other"] as const;

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
export const passwordRule = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(72),
});

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(1, "Enter your name").max(60),
    email,
    password: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password: passwordRule, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const onboardingSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your name").max(60),
  currency: currencyCode,
  timezone: z.string().min(1).max(64),
  accountName: z.string().trim().min(1, "Name your first account").max(80),
  accountType: z.enum(ACCOUNT_TYPES),
  openingBalance: z
    .string()
    .trim()
    .regex(/^\d+([.,]\d{1,3})?$/, "Enter a valid amount, like 1500 or 1500.50"),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotInput = z.infer<typeof forgotSchema>;
export type ResetInput = z.infer<typeof resetSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
