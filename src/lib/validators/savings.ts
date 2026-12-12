import { z } from "zod";
import { isSupportedCurrency } from "../currencies";
import { amount, isoDate, optionalText } from "./transactions";

const uuidOrEmpty = z.union([z.string().uuid(), z.literal("")]).optional();

const transferBase = z.object({
  fromAccountId: z.string().uuid("Choose an account"),
  toAccountId: z.string().uuid("Choose an account"),
  amount,
  date: isoDate,
  description: optionalText(200),
  notes: optionalText(2000),
  goalId: uuidOrEmpty,
  /** What the destination account really received, when it is in another currency. */
  toAmount: z.union([amount, z.literal("")]).optional(),
});
const differentAccounts = (d: { fromAccountId: string; toAccountId: string }) => d.fromAccountId !== d.toAccountId;
const differentMsg = { path: ["toAccountId"], message: "Choose two different accounts" };

export const transferFieldsSchema = transferBase.refine(differentAccounts, differentMsg);
export const transferServerSchema = transferBase
  .extend({ idempotencyKey: z.string().min(8).max(100) })
  .refine(differentAccounts, differentMsg);
export type TransferFields = z.infer<typeof transferFieldsSchema>;

export const goalSchema = z.object({
  name: z.string().trim().min(1, "Name your goal").max(80),
  targetAmount: amount,
  currency: z.string().refine(isSupportedCurrency, "Choose a currency"),
  deadline: z.union([isoDate, z.literal("")]).optional(),
  accountId: uuidOrEmpty,
});
export type GoalFields = z.infer<typeof goalSchema>;
