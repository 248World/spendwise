import { splitMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

const SIZES = {
  hero: { whole: "text-5xl md:text-6xl", frac: "text-2xl md:text-3xl" },
  xl: { whole: "text-3xl", frac: "text-xl" },
  lg: { whole: "text-2xl", frac: "text-base" },
} as const;

/** Large money figure: serif digits, fraction and currency code visually quieter. */
export function Money({ minor, currency, size = "lg", className }: { minor: number; currency: string; size?: keyof typeof SIZES; className?: string }) {
  const p = splitMoney(minor, currency);
  const s = SIZES[size];
  return (
    <span className={cn("font-serif font-medium tabular-nums tracking-tight", className)}>
      <span className={s.whole}>{p.negative ? "\u2212" : ""}{p.whole}</span>
      {p.fraction ? <span className={cn(s.frac, "opacity-55")}>.{p.fraction}</span> : null}
      <span className="ml-2 font-sans text-xs font-medium tracking-normal text-mute">{p.currency}</span>
    </span>
  );
}
