import { describe, it, expect } from "vitest";
import { newIdempotencyKey } from "./idempotency";

describe("newIdempotencyKey", () => {
  it("is 32 hex characters and unique", () => {
    const keys = new Set(Array.from({ length: 500 }, newIdempotencyKey));
    expect(keys.size).toBe(500);
    for (const k of keys) expect(k).toMatch(/^[0-9a-f]{32}$/);
  });
});
