/** Plain-language reason for a date that cannot be priced. Returns null for reasons that need no special text. */
export function rateProblem(reason: string): string | null {
  switch (reason) {
    case "too_old": return "Exchange rates are only available from 2 March 2024.";
    case "future": return "Exchange rates are not available for future dates.";
    case "invalid": return "Pick a valid date.";
    case "not_configured": return "Exchange rates are not set up on this server yet.";
    default: return null;
  }
}
