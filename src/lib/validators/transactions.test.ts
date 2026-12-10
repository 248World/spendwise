import { describe, it, expect } from "vitest";
import { txFieldsSchema, txServerSchema, accountSchema } from "./transactions";

const ok = {
  accountId: "3f2b8c1e-9d4a-4b6e-8f10-2a5c7d9e1b34",
  amount: "25.50",
  date: "2026-12-10",
};

describe("transaction validators", () => {
  it("accepts a minimal valid entry", () => {
    expect(txFieldsSchema.safeParse(ok).success).toBe(true);
  });
  it("rejects negative, zero-less, and non-numeric amounts", () => {
    for (const amount of ["-5", "abc", "", "1e3", "1.2345", "--1"]) {
      expect(txFieldsSchema.safeParse({ ...ok, amount }).success, amount).toBe(false);
    }
  });
  it("rejects impossible dates", () => {
    for (const date of ["2026-02-30", "2026-13-01", "10/12/2026", ""]) {
      expect(txFieldsSchema.safeParse({ ...ok, date }).success, date).toBe(false);
    }
  });
  it("rejects a non-uuid account id", () => {
    expect(txFieldsSchema.safeParse({ ...ok, accountId: "1 OR 1=1" }).success).toBe(false);
  });
  it("rejects unknown payment methods", () => {
    expect(txFieldsSchema.safeParse({ ...ok, paymentMethod: "crypto" }).success).toBe(false);
  });
  it("requires an idempotency key on the server", () => {
    expect(txServerSchema.safeParse(ok).success).toBe(false);
    expect(txServerSchema.safeParse({ ...ok, idempotencyKey: "abcdefgh-1234" }).success).toBe(true);
  });
  it("validates accounts", () => {
    const acc = { name: "Wallet", type: "cash", currency: "MAD", openingBalance: "0", allowOverdraft: false };
    expect(accountSchema.safeParse(acc).success).toBe(true);
    expect(accountSchema.safeParse({ ...acc, currency: "mad" }).success).toBe(false);
    expect(accountSchema.safeParse({ ...acc, name: "  " }).success).toBe(false);
  });
});
