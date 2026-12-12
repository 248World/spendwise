import { formatRate } from "@/lib/money";
import { rangeText } from "@/lib/dates";
import type { RateQuoteState } from "@/hooks/use-rate-quote";

/** Shows the rate that will be locked onto the transaction, or why it cannot be priced. */
export function RateQuote({ state, from, to, date, resultLabel }: { state: RateQuoteState; from: string; to: string; date: string; resultLabel: string }) {
  if (state.status === "idle") return null;
  const box = "rounded-lg border px-4 py-3 text-sm";
  if (state.status === "loading") return <p className={`${box} border-line bg-paper text-mute`} role="status">Getting the exchange rate…</p>;
  if (state.status === "error") return <p className={`${box} border-loss/20 bg-loss-tint text-loss`} role="alert">{state.message}</p>;
  const q = state.quote;
  return (
    <div className={`${box} space-y-1 border-line bg-paper`} role="status">
      <p className="text-ink">
        <span className="font-medium tabular-nums">1 {from} = {formatRate(q.rate)} {to}</span>
      </p>
      <p className="text-mute">
        {resultLabel} about <span className="font-medium tabular-nums text-ink">{q.convertedText} {to}</span>
        {q.rateDate !== date ? `, using the rate from ${rangeText(q.rateDate, q.rateDate)}` : `, using the rate for ${rangeText(q.rateDate, q.rateDate)}`}.
      </p>
      <p className="text-xs text-mute">This rate is saved with the transaction and will not change later. Daily market rates are a guide, so your bank may differ slightly.</p>
    </div>
  );
}
