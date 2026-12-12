import { createClient } from "@supabase/supabase-js";
import { createRateEnsurer, type RateStore } from "./cache";

/**
 * Server-only. Uses the Supabase secret key, which can write the shared exchange-rate table.
 * Never import this from a client component; the key has no NEXT_PUBLIC_ prefix so it cannot reach the browser.
 */
if (typeof window !== "undefined") throw new Error("lib/fx/server must only run on the server");

const BATCH = 200;

function secretKey() {
  return process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
}

export function fxConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && secretKey());
}

function adminStore(): RateStore | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = secretKey();
  if (!url || !key) return null;
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    async hasDate(date) {
      const { data, error } = await db.from("fx_rates").select("rate_date").eq("rate_date", date).limit(1);
      if (error) throw new Error(`fx_rates lookup failed: ${error.message}`);
      return (data ?? []).length > 0;
    },
    async save(snapshot, source) {
      const rows = Object.entries(snapshot.rates).map(([quote, rate]) => ({ rate_date: snapshot.date, quote, rate, source }));
      for (let i = 0; i < rows.length; i += BATCH) {
        const { error } = await db.from("fx_rates").upsert(rows.slice(i, i + BATCH), { onConflict: "rate_date,quote" });
        if (error) throw new Error(`fx_rates save failed: ${error.message}`);
      }
    },
  };
}

let ensurer: ReturnType<typeof createRateEnsurer> | null = null;
let warned = false;

/** Stores the exchange rates for a day if they are missing. Safe to call before any conversion. */
export async function ensureRates(date: string) {
  const store = adminStore();
  if (!store) {
    if (!warned) {
      warned = true;
      console.error("Exchange rates are disabled: set SUPABASE_SECRET_KEY (server only) so rates can be stored.");
    }
    return { ok: false as const, reason: "not_configured" as const };
  }
  ensurer ??= createRateEnsurer({ store });
  try {
    return await ensurer(date);
  } catch (e) {
    console.error("ensureRates failed:", e instanceof Error ? e.message : e);
    return { ok: false as const, reason: "provider_unavailable" as const };
  }
}
