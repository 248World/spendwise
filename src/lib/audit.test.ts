import { describe, it, expect } from "vitest";
import { describeAudit, type AuditEntry } from "./audit";

const base: AuditEntry = { id: "1", action: "", entity_type: "transaction", created_at: "2026-12-12T10:00:00Z", before_data: null, after_data: null };

describe("describeAudit", () => {
  it("describes creation and reversal", () => {
    expect(describeAudit({ ...base, action: "transaction.expense" }).title).toBe("Recorded as an expense");
    expect(describeAudit({ ...base, action: "transaction.reverse", after_data: { reason: "Duplicate" } })).toEqual({ title: "Reversed", details: ["Reason: Duplicate"] });
    expect(describeAudit({ ...base, action: "transaction.reverse", after_data: { reason: null } }).details).toEqual([]);
  });
  it("lists only what changed in an edit", () => {
    const e = describeAudit({ ...base, action: "transaction.edit",
      before_data: { description: "Taxi", notes: null, category_id: "a" },
      after_data: { description: "Airport taxi", notes: "late flight", category_id: "a" } });
    expect(e.details).toEqual(["Description changed from \u201cTaxi\u201d to \u201cAirport taxi\u201d", "A note was added"]);
  });
  it("notices category, note removal and note changes", () => {
    expect(describeAudit({ ...base, action: "transaction.edit", before_data: { description: "x", notes: "a", category_id: null }, after_data: { description: "x", notes: null, category_id: "c" } }).details)
      .toEqual(["The note was removed", "The category was changed"]);
    expect(describeAudit({ ...base, action: "transaction.edit", before_data: { description: "x", notes: "a" }, after_data: { description: "x", notes: "b" } }).details).toEqual(["The note was changed"]);
  });
  it("falls back to the raw action name", () => {
    expect(describeAudit({ ...base, action: "something.new" }).title).toBe("something.new");
  });
});
