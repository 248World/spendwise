-- System categories are reference data, not fake data, so they ship with the migration.
insert into public.categories (user_id, name, kind) values
  (null, 'Groceries', 'expense'), (null, 'Dining Out', 'expense'), (null, 'Transport', 'expense'),
  (null, 'Housing & Rent', 'expense'), (null, 'Utilities', 'expense'), (null, 'Health', 'expense'),
  (null, 'Education', 'expense'), (null, 'Entertainment', 'expense'), (null, 'Shopping', 'expense'),
  (null, 'Travel', 'expense'), (null, 'Subscriptions', 'expense'), (null, 'Insurance', 'expense'),
  (null, 'Personal Care', 'expense'), (null, 'Gifts & Donations', 'expense'),
  (null, 'Taxes & Fees', 'expense'), (null, 'Other Expenses', 'expense'),
  (null, 'Salary', 'income'), (null, 'Freelance', 'income'), (null, 'Business', 'income'),
  (null, 'Investments', 'income'), (null, 'Gifts Received', 'income'), (null, 'Refunds', 'income'),
  (null, 'Other Income', 'income')
on conflict do nothing;
