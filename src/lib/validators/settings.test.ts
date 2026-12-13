import { describe, it, expect } from "vitest";
import { accountSettingsSchema, archiveSchema, changePasswordSchema, profileSchema } from "./settings";

const ID = "3f2b8c1e-9d4a-4b6e-8f10-2a5c7d9e1b34";

describe("profileSchema", () => {
  const ok = { displayName: "Amina", currency: "MAD", timezone: "Africa/Casablanca" };
  it("accepts a valid profile", () => expect(profileSchema.safeParse(ok).success).toBe(true));
  it("rejects bad names, currencies and timezones", () => {
    expect(profileSchema.safeParse({ ...ok, displayName: "  " }).success).toBe(false);
    expect(profileSchema.safeParse({ ...ok, displayName: "x".repeat(61) }).success).toBe(false);
    expect(profileSchema.safeParse({ ...ok, currency: "BGN" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...ok, timezone: "Mars/Olympus" }).success).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  const ok = { currentPassword: "oldpass1", password: "newpass22", confirmPassword: "newpass22" };
  it("accepts a good change", () => expect(changePasswordSchema.safeParse(ok).success).toBe(true));
  it("enforces the same strength rules as sign-up", () => {
    expect(changePasswordSchema.safeParse({ ...ok, password: "short1", confirmPassword: "short1" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ ...ok, password: "lettersonly", confirmPassword: "lettersonly" }).success).toBe(false);
  });
  it("needs matching confirmation and a different password", () => {
    expect(changePasswordSchema.safeParse({ ...ok, confirmPassword: "different1" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ ...ok, password: "oldpass1", confirmPassword: "oldpass1" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ ...ok, currentPassword: "" }).success).toBe(false);
  });
});

describe("account settings", () => {
  it("validates edits and archive requests", () => {
    expect(accountSettingsSchema.safeParse({ accountId: ID, name: "Wallet", allowOverdraft: false }).success).toBe(true);
    expect(accountSettingsSchema.safeParse({ accountId: "nope", name: "Wallet", allowOverdraft: false }).success).toBe(false);
    expect(accountSettingsSchema.safeParse({ accountId: ID, name: " ", allowOverdraft: true }).success).toBe(false);
    expect(archiveSchema.safeParse({ accountId: ID, archived: true }).success).toBe(true);
    expect(archiveSchema.safeParse({ accountId: ID, archived: "yes" }).success).toBe(false);
  });
});
