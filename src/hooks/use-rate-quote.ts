"use client";

import { useEffect, useState } from "react";
import { quoteConversion, type QuoteResult } from "@/app/actions/fx";

export type RateQuoteState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; quote: Extract<QuoteResult, { ok: true }> }
  | { status: "error"; message: string };

const AMOUNT = /^\d+([.,]\d{1,3})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Looks up the exchange rate (after a short pause in typing) whenever the amount, currencies or date change. */
export function useRateQuote(amount: string, from: string, to: string, date: string): RateQuoteState {
  const active = Boolean(from && to && from !== to && AMOUNT.test(amount.trim()) && DATE.test(date));
  const key = active ? [amount.trim(), from, to, date].join("|") : "";
  const [done, setDone] = useState<{ key: string; result: QuoteResult } | null>(null);

  useEffect(() => {
    if (!key) return;
    const [a, f, t, d] = key.split("|");
    const timer = setTimeout(async () => {
      const result = await quoteConversion({ amount: a, from: f, to: t, date: d });
      setDone({ key, result });
    }, 450);
    return () => clearTimeout(timer);
  }, [key]);

  if (!key) return { status: "idle" };
  if (done?.key !== key) return { status: "loading" };
  return done.result.ok ? { status: "ready", quote: done.result } : { status: "error", message: done.result.error };
}
