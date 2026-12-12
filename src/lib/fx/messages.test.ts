import { describe, it, expect } from "vitest";
import { rateProblem } from "./messages";

describe("rateProblem", () => {
  it("explains each refusal", () => {
    expect(rateProblem("too_old")).toMatch(/2 March 2024/);
    expect(rateProblem("future")).toMatch(/future/);
    expect(rateProblem("invalid")).toMatch(/valid date/);
    expect(rateProblem("not_configured")).toMatch(/not set up/);
  });
  it("returns null for anything else", () => expect(rateProblem("provider_unavailable")).toBeNull());
});
