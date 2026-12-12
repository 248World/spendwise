import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error ? <p className="text-xs text-mute">{hint}</p> : null}
      {error ? <p role="alert" className="text-sm text-loss">{error}</p> : null}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="rounded-lg border border-loss/20 bg-loss-tint px-3 py-2 text-sm text-loss">{message}</p>;
}

export function FormNotice({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="status" className="rounded-lg border border-gain/20 bg-gain-tint px-3 py-2 text-sm text-gain">{message}</p>;
}
