export interface AuditEntry {
  id: string;
  action: string;
  entity_type: string;
  created_at: string;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Plain-language summary of one audit log row. */
export function describeAudit(e: AuditEntry): { title: string; details: string[] } {
  switch (e.action) {
    case "transaction.income": return { title: "Recorded as income", details: [] };
    case "transaction.expense": return { title: "Recorded as an expense", details: [] };
    case "transaction.transfer": return { title: "Transfer recorded", details: [] };
    case "transaction.reverse": {
      const reason = text(e.after_data?.reason);
      return { title: "Reversed", details: reason ? [`Reason: ${reason}`] : [] };
    }
    case "transaction.edit": {
      const b = e.before_data ?? {};
      const a = e.after_data ?? {};
      const details: string[] = [];
      if (text(b.description) !== text(a.description)) details.push(`Description changed from \u201c${text(b.description)}\u201d to \u201c${text(a.description)}\u201d`);
      const bn = text(b.notes);
      const an = text(a.notes);
      if (bn !== an) details.push(!bn ? "A note was added" : !an ? "The note was removed" : "The note was changed");
      if ((b.category_id ?? null) !== (a.category_id ?? null)) details.push("The category was changed");
      return { title: "Details edited", details };
    }
    default: return { title: e.action, details: [] };
  }
}
