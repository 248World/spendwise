import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  gain: "bg-gain-tint text-gain",
  loss: "bg-loss-tint text-loss",
  warn: "bg-warn-tint text-warn",
  neutral: "bg-paper text-mute",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone])}>{children}</span>;
}
