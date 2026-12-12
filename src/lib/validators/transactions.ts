import { z } from "zod";
import { isSupportedCurrency } from "../currencies";

export const PAYMENT_METHODS = ["cash", "card", "bank_transfer", "mobile", "other"] as const;

export const amount = z
  .string()
  .trim()
  .regex(/^\d+([.,]\d{1,3})?$/, "Enter an amount like 25 or 25.50");

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Pick a valid date");

export const optionalText = (max: number) => z.string().trim().max(max, `At most ${max} characters`).optional();

/** Fields the person fills in. Also used for client-side validation. */
export const txFieldsSchema = z.object({
  accountId: z.string().uuid("Choose an account"),
  amount,
  categoryId: z.union([z.string().uuid(), z.literal("")]).optional(),
  counterparty: optionalText(120),
  description: optionalText(200),
  notes: optionalText(2000),
  date: isoDate,
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  /** Currency the amount was paid or received in. Empty means the account's own currency. */
  currency: z.union([z.string().refine(isSupportedCurrency, "Choose a currency"), z.literal("")]).optional(),
  /** What the account was really charged or credited, if different from the market conversion. */
  accountAmount: z.union([amount, z.literal("")]).optional(),
});

/** Server-side schema: same fields plus the duplicate-protection key. */
export const txServerSchema = txFieldsSchema.extend({
  idempotencyKey: z.string().min(8).max(100),
});

export type TxFields = z.infer<typeof txFieldsSchema>;

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Name the account").max(80),
  type: z.enum(["cash", "bank", "savings", "other"]),
  currency: z.string().refine(isSupportedCurrency, "Choose a currency"),
  openingBalance: amount,
  allowOverdraft: z.boolean(),
});
export type AccountFields = z.infer<typeof accountSchema>;
