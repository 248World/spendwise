"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSupportedCurrency } from "@/lib/currencies";
import { friendlyDbError } from "@/lib/db-errors";
import { toDecimalString, toMinorUnits } from "@/lib/money";
import { isValidIsoDate } from "@/lib/dates";
import { checkRateDate } from "@/lib/fx/provider";
import { ensureRates, fxConfigured } from "@/lib/fx/server";
import { rateProblem } from "@/lib/fx/messages";

const quoteSchema = z.object({
  amount: z.string().trim().regex(/^\d+([.,]\d{1,3})?$/),
  from: z.string().refine(isSupportedCurrency),
  to: z.string().refine(isSupportedCurrency),
  date: z.string().refine(isValidIsoDate),
});

export type QuoteResult =
  | { ok: true; rate: number; rateDate: string; converted: number; convertedText: string }
  | { ok: false; error: string };

/** Prices an amount in another currency on a date, without saving anything. */
export async function quoteConversion(input: unknown): Promise<QuoteResult> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success || parsed.data.from === parsed.data.to) return { ok: false, error: "Enter an amount and choose two different currencies." };
  const { amount, from, to, date } = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let minor: number;
  try { minor = toMinorUnits(amount, from); } catch { return { ok: false, error: "Invalid amount for that currency." }; }

  const range = checkRateDate(date, new Date().toISOString().slice(0, 10));
  if (!range.ok) return { ok: false, error: rateProblem(range.reason) ?? "That date cannot be priced." };

  if (!fxConfigured()) return { ok: false, error: rateProblem("not_configured")! };
  await ensureRates(date); // never throws; the database below decides whether a usable rate exists

  const { data, error } = await supabase.rpc("fx_quote", { p_amount: minor, p_from: from, p_to: to, p_on: date });
  if (error) {
    if (error.message !== "rate_unavailable") console.error("fx_quote failed:", error.code, error.message);
    return { ok: false, error: friendlyDbError(error) };
  }
  const row = (data as { rate: number; rate_date: string; converted: number }[] | null)?.[0];
  if (!row || row.converted == null) return { ok: false, error: "No exchange rate is available for that currency on that date." };
  const converted = Number(row.converted);
  return { ok: true, rate: Number(row.rate), rateDate: row.rate_date, converted, convertedText: toDecimalString(converted, to) };
}
