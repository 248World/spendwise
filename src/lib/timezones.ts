/** True when the runtime recognises the IANA timezone name (for example "Africa/Casablanca"). */
export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length === 0 || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const FALLBACK = [
  "Africa/Cairo", "Africa/Casablanca", "Africa/Johannesburg", "Africa/Lagos", "Africa/Nairobi", "America/Chicago", "America/Los_Angeles",
  "America/Mexico_City", "America/New_York", "America/Sao_Paulo", "America/Toronto", "Asia/Dubai", "Asia/Hong_Kong", "Asia/Kolkata",
  "Asia/Riyadh", "Asia/Shanghai", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney", "Europe/Berlin", "Europe/Istanbul", "Europe/London",
  "Europe/Madrid", "Europe/Paris", "Pacific/Auckland",
];

export interface ZoneGroup { region: string; zones: { value: string; label: string }[] }

function allZones(): string[] {
  const f = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  const found = typeof f === "function" ? f("timeZone") : [];
  return found.length > 0 ? found : FALLBACK;
}

/** Timezones grouped by region for a picker. Always includes UTC and the person's current zone. */
export function timezoneGroups(current?: string): ZoneGroup[] {
  const names = new Set(allZones());
  names.add("UTC");
  if (current && isValidTimeZone(current)) names.add(current);

  const byRegion = new Map<string, { value: string; label: string }[]>();
  for (const value of names) {
    const i = value.indexOf("/");
    const region = i === -1 ? "UTC" : value.slice(0, i);
    const label = i === -1 ? value : value.slice(i + 1).replace(/_/g, " ").replace(/\//g, " / ");
    (byRegion.get(region) ?? byRegion.set(region, []).get(region)!).push({ value, label });
  }
  return [...byRegion.entries()]
    .sort(([a], [b]) => (a === "UTC" ? -1 : b === "UTC" ? 1 : a.localeCompare(b)))
    .map(([region, zones]) => ({ region, zones: zones.sort((x, y) => x.label.localeCompare(y.label)) }));
}
