import { z } from "zod";
import { amount } from "./transactions";

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Pick a valid month");

export const budgetSchema = z.object({
  categoryId: z.string().uuid("Choose a category"),
  limitAmount: amount,
  currency: z.string().regex(/^[A-Z]{3}$/, "Choose a currency"),
  month: monthSchema,
});
export type BudgetFields = z.infer<typeof budgetSchema>;

export const budgetUpdateSchema = z.object({
  budgetId: z.string().uuid(),
  limitAmount: amount,
});
