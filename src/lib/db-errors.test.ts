import { describe, it, expect } from "vitest";
import { friendlyDbError } from "./db-errors";

describe("friendlyDbError", () => {
  it("maps known database errors", () => {
    expect(friendlyDbError({ message: "insufficient_funds" })).toMatch(/not enough/i);
    expect(friendlyDbError({ message: "account_not_found" })).toMatch(/not found/i);
  });
  it("maps savings goal errors", () => {
    expect(friendlyDbError({ message: "goal_requires_savings_account" })).toMatch(/savings account/i);
    expect(friendlyDbError({ message: "currency_mismatch" })).toMatch(/currencies/i);
  });
  it("maps duplicate names", () => {
    expect(friendlyDbError({ code: "23505", message: "duplicate key value" })).toMatch(/already have/i);
  });
  it("never leaks unknown internals", () => {
    const out = friendlyDbError({ message: 'relation "x" does not exist at character 12' });
    expect(out).not.toMatch(/relation/);
  });
  it("allows a custom duplicate message and maps permission errors", () => {
    expect(friendlyDbError({ code: "23505" }, undefined, "Budget exists.")).toBe("Budget exists.");
    expect(friendlyDbError({ code: "42501" })).toMatch(/permission/i);
  });
  it("maps history errors", () => {
    expect(friendlyDbError({ message: "already_reversed" })).toMatch(/already been reversed/i);
    expect(friendlyDbError({ message: "not_editable" })).toMatch(/only income and expenses/i);
  });
  it("maps currency conversion errors", () => {
    expect(friendlyDbError({ message: "rate_unavailable" })).toMatch(/no exchange rate/i);
    expect(friendlyDbError({ message: "rate_out_of_range" })).toMatch(/10%/);
  });
  it("handles missing errors", () => {
    expect(friendlyDbError(null)).toBeTruthy();
  });
});
