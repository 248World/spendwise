"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "./button";

/** Modal confirmation built on the native <dialog>: focus is trapped, Escape closes it, the page behind is inert. */
export function ConfirmDialog({ open, title, description, confirmLabel, tone = "default", pending = false, onConfirm, onCancel, children }: {
  open: boolean; title: string; description: ReactNode; confirmLabel: string; tone?: "default" | "destructive";
  pending?: boolean; onConfirm: () => void; onCancel: () => void; children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      onClick={(e) => { if (e.target === ref.current && !pending) onCancel(); }}
      aria-labelledby="confirm-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl shadow-ink/20 backdrop:bg-ink/40"
    >
      <div className="p-6">
        <h2 id="confirm-title" className="font-serif text-2xl font-medium tracking-tight">{title}</h2>
        <div className="mt-2 text-sm leading-relaxed text-mute">{description}</div>
        {children ? <div className="mt-4">{children}</div> : null}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel} disabled={pending}>Cancel</Button>
          <Button variant={tone === "destructive" ? "destructive" : "default"} onClick={onConfirm} disabled={pending}>
            {pending ? "Working…" : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
