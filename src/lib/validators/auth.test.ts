import { describe, it, expect } from "vitest";
import { loginSchema, registerSchema, resetSchema, onboardingSchema } from "./auth";
import { toMinorUnits } from "../money";
import { CURRENCIES } from "../currencies";

describe("auth validators", () => {
  it("normalises email", () => {
    expect(loginSchema.parse({ email: "  Me@Example.COM ", password: "x" }).email).toBe("me@example.com");
  });
  it("rejects weak or mismatched passwords", () => {
    const base = { displayName: "A", email: "a@b.co" };
    expect(registerSchema.safeParse({ ...base, password: "short1", confirmPassword: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "onlyletters", confirmPassword: "onlyletters" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "12345678", confirmPassword: "12345678" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "goodpass1", confirmPassword: "goodpass2" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "goodpass1", confirmPassword: "goodpass1" }).success).toBe(true);
  });
  it("rejects passwords over 72 characters", () => {
    const long = "a1".repeat(40);
    expect(resetSchema.safeParse({ password: long, confirmPassword: long }).success).toBe(false);
  });
  it("every supported currency can be parsed by the money helpers", () => {
    for (const c of CURRENCIES) expect(() => toMinorUnits("1", c.code), c.code).not.toThrow();
  });
  it("validates onboarding input", () => {
    const ok = { displayName: "A", currency: "MAD", timezone: "Africa/Casablanca", accountName: "Main", accountType: "bank", openingBalance: "1500.50" };
    expect(onboardingSchema.safeParse(ok).success).toBe(true);
    expect(onboardingSchema.safeParse({ ...ok, openingBalance: "-5" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...ok, currency: "XXX" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...ok, accountType: "crypto" }).success).toBe(false);
  });
});
