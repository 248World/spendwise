/** Maps messages raised by our SQL functions to text that is safe and friendly to show. */
const MESSAGES: Record<string, string> = {
  insufficient_funds: "Not enough money in that account.",
  account_not_found: "That account was not found.",
  account_archived: "That account is archived.",
  invalid_category: "Choose a valid category for this type of entry.",
  invalid_amount: "Enter an amount greater than zero.",
  currency_mismatch: "Those accounts use different currencies.",
  idempotency_key_reused: "This entry was already submitted with different details. Reload the page and try again.",
  same_account: "Choose two different accounts.",
  goal_not_found: "That savings goal was not found.",
  goal_inactive: "That savings goal is no longer active.",
  goal_requires_savings_account: "Goal contributions must go into a savings account.",
  goal_account_mismatch: "That goal is linked to a different savings account.",
  transaction_not_found: "That transaction was not found.",
  already_reversed: "This transaction has already been reversed.",
  cannot_reverse_reversal: "A reversal cannot be reversed. Record a new entry instead.",
  not_editable: "Only income and expenses can be edited.",
  rate_unavailable: "No exchange rate is available for that currency on that date.",
  rate_out_of_range: "That amount is more than 10% away from the market exchange rate. Check it and try again.",
  unknown_currency: "That currency is not supported.",
  amount_too_small: "That amount is too small to convert.",
  balance_negative: "That account is overdrawn, so overdraft cannot be turned off yet.",
};

export function friendlyDbError(
  error: { message?: string; code?: string } | null | undefined,
  fallback = "Something went wrong. Please try again.",
  duplicate = "You already have an account with that name."
): string {
  if (!error) return fallback;
  if (error.code === "23505") return duplicate;
  if (error.code === "42501") return "You do not have permission to do that.";
  const msg = (error.message ?? "").trim();
  return MESSAGES[msg] ?? fallback;
}
