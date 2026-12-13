import type { ReactNode } from "react";

/** One headline number with a label and a short note, used in ruled strips rather than boxed cards. */
export function Figure({ label, tone = "text-ink", note, children }: { label: string; tone?: string; note?: string; children: ReactNode }) {
  return (
    <div className="px-5 py-4 first:pl-0 md:py-1">
      <p className="text-sm text-mute">{label}</p>
      <p className={`mt-1 ${tone}`}>{children}</p>
      {note ? <p className="mt-1 text-xs text-mute">{note}</p> : null}
    </div>
  );
}
