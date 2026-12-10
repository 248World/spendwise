import { describe, it, expect } from "vitest";
import { transferFieldsSchema, transferServerSchema, goalSchema } from "./savings";

const A = "3f2b8c1e-9d4a-4b6e-8f10-2a5c7d9e1b34";
const B = "7a1c9d2e-5b3f-4c8a-9e21-6d4f8b0a2c57";
const ok = { fromAccountId: A, toAccountId: B, amount: "100", date: "2026-12-10" };

describe("transfer validators", () => {
  it("accepts a valid transfer", () => {
    expect(transferFieldsSchema.safeParse(ok).success).toBe(true);
  });
  it("rejects the same account on both sides", () => {
    expect(transferFieldsSchema.safeParse({ ...ok, toAccountId: A }).success).toBe(false);
    expect(transferServerSchema.safeParse({ ...ok, toAccountId: A, idempotencyKey: "abcdefgh1234" }).success).toBe(false);
  });
  it("rejects bad amounts and ids", () => {
    expect(transferFieldsSchema.safeParse({ ...ok, amount: "-1" }).success).toBe(false);
    expect(transferFieldsSchema.safeParse({ ...ok, fromAccountId: "nope" }).success).toBe(false);
  });
  it("needs an idempotency key on the server", () => {
    expect(transferServerSchema.safeParse(ok).success).toBe(false);
    expect(transferServerSchema.safeParse({ ...ok, idempotencyKey: "abcdefgh1234" }).success).toBe(true);
  });
});

describe("goal validator", () => {
  const goal = { name: "Trip", targetAmount: "5000", currency: "MAD" };
  it("accepts a goal with optional deadline and account", () => {
    expect(goalSchema.safeParse(goal).success).toBe(true);
    expect(goalSchema.safeParse({ ...goal, deadline: "2027-06-30", accountId: A }).success).toBe(true);
    expect(goalSchema.safeParse({ ...goal, deadline: "", accountId: "" }).success).toBe(true);
  });
  it("rejects bad input", () => {
    expect(goalSchema.safeParse({ ...goal, targetAmount: "0x" }).success).toBe(false);
    expect(goalSchema.safeParse({ ...goal, deadline: "2027-02-31" }).success).toBe(false);
    expect(goalSchema.safeParse({ ...goal, name: " " }).success).toBe(false);
  });
});
