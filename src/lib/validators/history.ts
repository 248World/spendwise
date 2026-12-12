import { z } from "zod";

export const editFieldsSchema = z.object({
  description: z.string().trim().min(1, "Describe the transaction").max(200, "At most 200 characters"),
  notes: z.string().trim().max(2000, "At most 2000 characters").optional(),
  categoryId: z.union([z.string().uuid(), z.literal("")]).optional(),
});
export type EditFields = z.infer<typeof editFieldsSchema>;

export const editSchema = editFieldsSchema.extend({ transactionId: z.string().uuid() });

export const reverseSchema = z.object({
  transactionId: z.string().uuid(),
  reason: z.string().trim().max(300, "At most 300 characters").optional(),
  idempotencyKey: z.string().min(8).max(100),
});
