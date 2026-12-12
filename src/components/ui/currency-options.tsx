import { COMMON_CURRENCIES, CURRENCIES, currencyName } from "@/lib/currencies";

/** <option>s for every supported currency: common ones first, then the full A to Z list. Use inside a <Select>. */
export function CurrencyOptions({ preferred = [] }: { preferred?: string[] }) {
  const common = [...new Set([...preferred, ...COMMON_CURRENCIES])];
  const rest = CURRENCIES.filter((c) => !common.includes(c.code));
  return (
    <>
      <optgroup label="Common">
        {common.map((code) => <option key={code} value={code}>{code}, {currencyName(code)}</option>)}
      </optgroup>
      <optgroup label="All currencies">
        {rest.map((c) => <option key={c.code} value={c.code}>{c.code}, {c.name}</option>)}
      </optgroup>
    </>
  );
}
