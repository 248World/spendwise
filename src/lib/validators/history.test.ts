import { describe, it, expect } from "vitest";
import { editFieldsSchema, editSchema, reverseSchema } from "./history";

const ID = "3f2b8c1e-9d4a-4b6e-8f10-2a5c7d9e1b34";

describe("history validators", () => {
  it("accepts a valid edit and rejects an empty description", () => {
    expect(editFieldsSchema.safeParse({ description: "Taxi", notes: "", categoryId: "" }).success).toBe(true);
    expect(editFieldsSchema.safeParse({ description: "  " }).success).toBe(false);
    expect(editFieldsSchema.safeParse({ description: "x".repeat(201) }).success).toBe(false);
  });
  it("requires a real transaction id", () => {
    expect(editSchema.safeParse({ description: "x", transactionId: "nope" }).success).toBe(false);
    expect(editSchema.safeParse({ description: "x", transactionId: ID }).success).toBe(true);
  });
  it("validates reversals", () => {
    expect(reverseSchema.safeParse({ transactionId: ID, idempotencyKey: "abcdefgh1234" }).success).toBe(true);
    expect(reverseSchema.safeParse({ transactionId: ID, idempotencyKey: "short" }).success).toBe(false);
    expect(reverseSchema.safeParse({ transactionId: ID, reason: "r".repeat(301), idempotencyKey: "abcdefgh1234" }).success).toBe(false);
  });
});
