export type AccountType = "cash" | "bank" | "savings" | "other";

export interface Profile {
  id: string;
  display_name: string | null;
  default_currency: string;
  timezone: string;
  onboarded: boolean;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  opening_balance: number;
  current_balance: number;
  allow_overdraft: boolean;
  is_archived: boolean;
}
