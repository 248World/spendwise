import { describe, it, expect } from "vitest";
import { friendlyDbError } from "./db-errors";

describe("friendlyDbError", () => {
  it("maps known database errors", () => {
    expect(friendlyDbError({ message: "insufficient_funds" })).toMatch(/not enough/i);
    expect(friendlyDbError({ message: "account_not_found" })).toMatch(/not found/i);
  });
  it("maps duplicate names", () => {
    expect(friendlyDbError({ code: "23505", message: "duplicate key value" })).toMatch(/already have/i);
  });
  it("never leaks unknown internals", () => {
    const out = friendlyDbError({ message: 'relation "x" does not exist at character 12' });
    expect(out).not.toMatch(/relation/);
  });
  it("handles missing errors", () => {
    expect(friendlyDbError(null)).toBeTruthy();
  });
});
