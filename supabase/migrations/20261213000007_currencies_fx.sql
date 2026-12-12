-- Currencies and exchange rates.
--
-- Money in the ledger stays in each ACCOUNT's own currency. When something is paid in another
-- currency, the account is charged the converted amount and the original amount, the rate and the
-- rate's date are stored with the transaction for good. Nothing is ever re-valued later.
--
-- Rates live in public.fx_rates, which people can read but never write: only the server (using the
-- service role) stores rates it fetched. The database does all conversion maths in exact numerics.

-- ───────────── currencies (reference data, same list as src/lib/currencies.ts)
create table public.currencies (
  code text primary key check (code ~ '^[A-Z]{3}$'),
  name text not null,
  minor_units smallint not null check (minor_units between 0 and 4)
);
insert into public.currencies (code, name, minor_units) values
  ('AED', 'UAE dirham', 2),
  ('AFN', 'Afghan afghani', 2),
  ('ALL', 'Albanian lek', 2),
  ('AMD', 'Armenian dram', 2),
  ('AOA', 'Angolan kwanza', 2),
  ('ARS', 'Argentine peso', 2),
  ('AUD', 'Australian dollar', 2),
  ('AWG', 'Aruban florin', 2),
  ('AZN', 'Azerbaijani manat', 2),
  ('BAM', 'Bosnia and Herzegovina convertible mark', 2),
  ('BBD', 'Barbadian dollar', 2),
  ('BDT', 'Bangladeshi taka', 2),
  ('BHD', 'Bahraini dinar', 3),
  ('BIF', 'Burundian franc', 0),
  ('BMD', 'Bermudian dollar', 2),
  ('BND', 'Brunei dollar', 2),
  ('BOB', 'Bolivian boliviano', 2),
  ('BRL', 'Brazilian real', 2),
  ('BSD', 'Bahamian dollar', 2),
  ('BTN', 'Bhutanese ngultrum', 2),
  ('BWP', 'Botswana pula', 2),
  ('BYN', 'Belarusian ruble', 2),
  ('BZD', 'Belize dollar', 2),
  ('CAD', 'Canadian dollar', 2),
  ('CDF', 'Congolese franc', 2),
  ('CHF', 'Swiss franc', 2),
  ('CLP', 'Chilean peso', 0),
  ('CNY', 'Chinese yuan', 2),
  ('COP', 'Colombian peso', 2),
  ('CRC', 'Costa Rican colón', 2),
  ('CUP', 'Cuban peso', 2),
  ('CVE', 'Cape Verdean escudo', 2),
  ('CZK', 'Czech koruna', 2),
  ('DJF', 'Djiboutian franc', 0),
  ('DKK', 'Danish krone', 2),
  ('DOP', 'Dominican peso', 2),
  ('DZD', 'Algerian dinar', 2),
  ('EGP', 'Egyptian pound', 2),
  ('ERN', 'Eritrean nakfa', 2),
  ('ETB', 'Ethiopian birr', 2),
  ('EUR', 'Euro', 2),
  ('FJD', 'Fijian dollar', 2),
  ('FKP', 'Falkland Islands pound', 2),
  ('GBP', 'Pound sterling', 2),
  ('GEL', 'Georgian lari', 2),
  ('GHS', 'Ghanaian cedi', 2),
  ('GIP', 'Gibraltar pound', 2),
  ('GMD', 'Gambian dalasi', 2),
  ('GNF', 'Guinean franc', 0),
  ('GTQ', 'Guatemalan quetzal', 2),
  ('GYD', 'Guyanese dollar', 2),
  ('HKD', 'Hong Kong dollar', 2),
  ('HNL', 'Honduran lempira', 2),
  ('HTG', 'Haitian gourde', 2),
  ('HUF', 'Hungarian forint', 2),
  ('IDR', 'Indonesian rupiah', 2),
  ('ILS', 'Israeli new shekel', 2),
  ('INR', 'Indian rupee', 2),
  ('IQD', 'Iraqi dinar', 3),
  ('IRR', 'Iranian rial', 2),
  ('ISK', 'Icelandic króna', 0),
  ('JMD', 'Jamaican dollar', 2),
  ('JOD', 'Jordanian dinar', 3),
  ('JPY', 'Japanese yen', 0),
  ('KES', 'Kenyan shilling', 2),
  ('KGS', 'Kyrgyzstani som', 2),
  ('KHR', 'Cambodian riel', 2),
  ('KMF', 'Comorian franc', 0),
  ('KPW', 'North Korean won', 2),
  ('KRW', 'South Korean won', 0),
  ('KWD', 'Kuwaiti dinar', 3),
  ('KYD', 'Cayman Islands dollar', 2),
  ('KZT', 'Kazakhstani tenge', 2),
  ('LAK', 'Lao kip', 2),
  ('LBP', 'Lebanese pound', 2),
  ('LKR', 'Sri Lankan rupee', 2),
  ('LRD', 'Liberian dollar', 2),
  ('LSL', 'Lesotho loti', 2),
  ('LYD', 'Libyan dinar', 3),
  ('MAD', 'Moroccan dirham', 2),
  ('MDL', 'Moldovan leu', 2),
  ('MGA', 'Malagasy ariary', 2),
  ('MKD', 'Macedonian denar', 2),
  ('MMK', 'Myanmar kyat', 2),
  ('MNT', 'Mongolian tögrög', 2),
  ('MOP', 'Macanese pataca', 2),
  ('MRU', 'Mauritanian ouguiya', 2),
  ('MUR', 'Mauritian rupee', 2),
  ('MVR', 'Maldivian rufiyaa', 2),
  ('MWK', 'Malawian kwacha', 2),
  ('MXN', 'Mexican peso', 2),
  ('MYR', 'Malaysian ringgit', 2),
  ('MZN', 'Mozambican metical', 2),
  ('NAD', 'Namibian dollar', 2),
  ('NGN', 'Nigerian naira', 2),
  ('NIO', 'Nicaraguan córdoba', 2),
  ('NOK', 'Norwegian krone', 2),
  ('NPR', 'Nepalese rupee', 2),
  ('NZD', 'New Zealand dollar', 2),
  ('OMR', 'Omani rial', 3),
  ('PAB', 'Panamanian balboa', 2),
  ('PEN', 'Peruvian sol', 2),
  ('PGK', 'Papua New Guinean kina', 2),
  ('PHP', 'Philippine peso', 2),
  ('PKR', 'Pakistani rupee', 2),
  ('PLN', 'Polish złoty', 2),
  ('PYG', 'Paraguayan guaraní', 0),
  ('QAR', 'Qatari riyal', 2),
  ('RON', 'Romanian leu', 2),
  ('RSD', 'Serbian dinar', 2),
  ('RUB', 'Russian ruble', 2),
  ('RWF', 'Rwandan franc', 0),
  ('SAR', 'Saudi riyal', 2),
  ('SBD', 'Solomon Islands dollar', 2),
  ('SCR', 'Seychellois rupee', 2),
  ('SDG', 'Sudanese pound', 2),
  ('SEK', 'Swedish krona', 2),
  ('SGD', 'Singapore dollar', 2),
  ('SHP', 'Saint Helena pound', 2),
  ('SLE', 'Sierra Leonean leone', 2),
  ('SOS', 'Somali shilling', 2),
  ('SRD', 'Surinamese dollar', 2),
  ('SSP', 'South Sudanese pound', 2),
  ('STN', 'São Tomé and Príncipe dobra', 2),
  ('SVC', 'Salvadoran colón', 2),
  ('SYP', 'Syrian pound', 2),
  ('SZL', 'Swazi lilangeni', 2),
  ('THB', 'Thai baht', 2),
  ('TJS', 'Tajikistani somoni', 2),
  ('TMT', 'Turkmenistan manat', 2),
  ('TND', 'Tunisian dinar', 3),
  ('TOP', 'Tongan paʻanga', 2),
  ('TRY', 'Turkish lira', 2),
  ('TTD', 'Trinidad and Tobago dollar', 2),
  ('TWD', 'New Taiwan dollar', 2),
  ('TZS', 'Tanzanian shilling', 2),
  ('UAH', 'Ukrainian hryvnia', 2),
  ('UGX', 'Ugandan shilling', 0),
  ('USD', 'United States dollar', 2),
  ('UYU', 'Uruguayan peso', 2),
  ('UZS', 'Uzbekistani soʻm', 2),
  ('VES', 'Venezuelan bolívar', 2),
  ('VND', 'Vietnamese đồng', 0),
  ('VUV', 'Vanuatu vatu', 0),
  ('WST', 'Samoan tālā', 2),
  ('XAF', 'Central African CFA franc', 0),
  ('XCD', 'East Caribbean dollar', 2),
  ('XCG', 'Caribbean guilder', 2),
  ('XOF', 'West African CFA franc', 0),
  ('XPF', 'CFP franc', 0),
  ('YER', 'Yemeni rial', 2),
  ('ZAR', 'South African rand', 2),
  ('ZMW', 'Zambian kwacha', 2),
  ('ZWG', 'Zimbabwe Gold', 2);

alter table public.profiles       add constraint profiles_currency_fk       foreign key (default_currency) references public.currencies (code);
alter table public.accounts       add constraint accounts_currency_fk       foreign key (currency)         references public.currencies (code);
alter table public.transactions   add constraint transactions_currency_fk   foreign key (currency)         references public.currencies (code);
alter table public.budgets        add constraint budgets_currency_fk        foreign key (currency)         references public.currencies (code);
alter table public.savings_goals  add constraint savings_goals_currency_fk  foreign key (currency)         references public.currencies (code);

-- ───────────── exchange rates: units of QUOTE per 1 US dollar, one row per currency per day
create table public.fx_rates (
  rate_date date not null,
  quote text not null references public.currencies (code),
  rate numeric(28, 12) not null check (rate > 0),
  source text not null,
  fetched_at timestamptz not null default now(),
  primary key (rate_date, quote)
);

alter table public.currencies enable row level security;
alter table public.fx_rates   enable row level security;
create policy currencies_select on public.currencies for select to authenticated using (true);
create policy fx_rates_select   on public.fx_rates   for select to authenticated using (true);
revoke all on public.currencies, public.fx_rates from anon, authenticated;
grant select on public.currencies, public.fx_rates to authenticated;
grant select, insert, update on public.fx_rates to service_role;

-- ───────────── what a transaction remembers about a conversion
alter table public.transactions
  add column original_amount   bigint check (original_amount > 0),
  add column original_currency text references public.currencies (code),
  add column fx_rate           numeric(28, 12) check (fx_rate > 0),
  add column fx_rate_date      date,
  add constraint tx_original_pair      check ((original_amount is null) = (original_currency is null)),
  add constraint tx_fx_pair            check ((fx_rate is null) = (fx_rate_date is null)),
  add constraint tx_original_needs_fx  check (original_currency is null or fx_rate is not null),
  add constraint tx_original_types     check (original_currency is null or type in ('income', 'expense', 'reversal'));

-- the new columns are part of the permanent record
create or replace function public.transactions_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if pg_trigger_depth() < 2 then
      raise exception 'ledger_immutable: transactions cannot be deleted';
    end if;
    return old;
  end if;
  if new.id <> old.id or new.user_id <> old.user_id or new.account_id <> old.account_id
     or new.type <> old.type or new.direction <> old.direction or new.amount <> old.amount
     or new.currency <> old.currency or new.occurred_on <> old.occurred_on
     or new.transfer_id is distinct from old.transfer_id
     or new.reversal_of is distinct from old.reversal_of
     or new.idempotency_key is distinct from old.idempotency_key
     or new.original_amount is distinct from old.original_amount
     or new.original_currency is distinct from old.original_currency
     or new.fx_rate is distinct from old.fx_rate
     or new.fx_rate_date is distinct from old.fx_rate_date
     or new.created_at <> old.created_at then
    raise exception 'ledger_immutable: protected fields cannot change';
  end if;
  if new.status <> old.status and not (old.status = 'posted' and new.status = 'reversed') then
    raise exception 'ledger_immutable: invalid status change';
  end if;
  return new;
end $$;

-- ───────────── conversion functions
-- Rate from one currency to another on a date, going through USD. Uses the newest stored day on or
-- before the date, no more than 7 days back, and says so in rate_date. Never a future day.
create function public.fx_rate(p_from text, p_to text, p_on date)
returns table (rate numeric, rate_date date)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
#variable_conflict use_column
declare
  v_day date; v_need int; v_from numeric; v_to numeric;
begin
  if p_from = p_to then
    return query select 1::numeric, p_on;
    return;
  end if;
  v_need := (p_from <> 'USD')::int + (p_to <> 'USD')::int;   -- USD itself is never stored
  select f.d into v_day
    from (select r.rate_date as d, count(*) as c
            from public.fx_rates r
           where r.rate_date between p_on - 7 and p_on and r.quote in (p_from, p_to)
           group by r.rate_date) f
   where f.c = v_need
   order by f.d desc
   limit 1;
  if v_day is null then raise exception 'rate_unavailable'; end if;
  v_from := case when p_from = 'USD' then 1 else (select r.rate from public.fx_rates r where r.rate_date = v_day and r.quote = p_from) end;
  v_to   := case when p_to   = 'USD' then 1 else (select r.rate from public.fx_rates r where r.rate_date = v_day and r.quote = p_to)   end;
  return query select round(v_to / v_from, 12), v_day;
end $$;

-- Exact conversion of minor units, allowing for different decimal places (for example USD to JPY or KWD).
create function public.convert_minor(p_amount bigint, p_from text, p_to text, p_rate numeric)
returns bigint
language sql stable security invoker set search_path = public, pg_temp as $$
  select round(p_amount::numeric * p_rate * power(10::numeric, (t.minor_units - f.minor_units)::numeric))::bigint
    from public.currencies f, public.currencies t
   where f.code = p_from and t.code = p_to;
$$;

create function public.fx_quote(p_amount bigint, p_from text, p_to text, p_on date)
returns table (rate numeric, rate_date date, converted bigint)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
#variable_conflict use_column
declare v_rate numeric; v_day date;
begin
  select fr.rate, fr.rate_date into v_rate, v_day from public.fx_rate(p_from, p_to, p_on) fr;
  return query select v_rate, v_day, public.convert_minor(p_amount, p_from, p_to, v_rate);
end $$;

-- ───────────── posting functions, now currency-aware
drop function public.record_income(uuid, bigint, uuid, text, text, text, date, text);
drop function public.record_expense(uuid, bigint, uuid, text, text, text, text, date, text);
drop function public._post_single(public.transaction_type, uuid, bigint, uuid, text, text, text, text, date, text);
drop function public.record_transfer(uuid, uuid, bigint, text, text, date, uuid, text);

-- p_amount is in p_currency (default: the account's own currency). When the currency differs, the
-- account is charged the converted amount, or p_account_amount if given, which must be within 10%
-- of the market conversion (so a real bank rate or fee fits, but a made-up number does not).
create function public._post_single(
  p_type public.transaction_type, p_account_id uuid, p_amount bigint, p_category_id uuid,
  p_counterparty text, p_description text, p_notes text, p_payment_method text,
  p_date date, p_key text, p_currency text, p_account_amount bigint) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public.require_uid();
  v_acc public.accounts%rowtype;
  v_ex public.transactions%rowtype;
  v_dir public.ledger_direction;
  v_id uuid;
  v_date date := coalesce(p_date, current_date);
  v_ledger bigint := p_amount;
  v_orig_amount bigint; v_orig_currency text; v_rate numeric; v_rate_date date; v_market bigint;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  if p_account_amount is not null and p_account_amount <= 0 then raise exception 'invalid_amount'; end if;

  if p_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_key, 0));
    select * into v_ex from public.transactions where user_id = v_uid and idempotency_key = p_key;
    if found then
      if v_ex.account_id <> p_account_id or coalesce(v_ex.original_amount, v_ex.amount) <> p_amount or v_ex.type <> p_type then
        raise exception 'idempotency_key_reused';
      end if;
      return v_ex.id;
    end if;
  end if;

  select * into v_acc from public.accounts where id = p_account_id and user_id = v_uid for update;
  if not found then raise exception 'account_not_found'; end if;
  if v_acc.is_archived then raise exception 'account_archived'; end if;

  if p_category_id is not null then
    perform 1 from public.categories
      where id = p_category_id
        and kind = (case when p_type = 'income' then 'income' else 'expense' end)::public.category_kind
        and (user_id is null or user_id = v_uid);
    if not found then raise exception 'invalid_category'; end if;
  end if;

  if p_currency is not null and p_currency <> v_acc.currency then
    select fr.rate, fr.rate_date into v_rate, v_rate_date from public.fx_rate(p_currency, v_acc.currency, v_date) fr;
    v_market := public.convert_minor(p_amount, p_currency, v_acc.currency, v_rate);
    if v_market is null then raise exception 'unknown_currency'; end if;
    if v_market <= 0 then raise exception 'amount_too_small'; end if;
    v_ledger := coalesce(p_account_amount, v_market);
    if abs(v_ledger - v_market) * 10 > v_market then raise exception 'rate_out_of_range'; end if;
    v_orig_amount := p_amount;
    v_orig_currency := p_currency;
  elsif p_account_amount is not null and p_account_amount <> p_amount then
    raise exception 'invalid_amount';
  end if;

  v_dir := (case when p_type = 'income' then 'credit' else 'debit' end)::public.ledger_direction;
  if v_dir = 'debit' and not v_acc.allow_overdraft and v_acc.current_balance < v_ledger then
    raise exception 'insufficient_funds';
  end if;

  insert into public.transactions (user_id, account_id, type, direction, amount, currency, category_id,
    counterparty, description, notes, payment_method, occurred_on, idempotency_key,
    original_amount, original_currency, fx_rate, fx_rate_date)
  values (v_uid, p_account_id, p_type, v_dir, v_ledger, v_acc.currency, p_category_id,
    nullif(trim(p_counterparty), ''),
    coalesce(nullif(trim(p_description), ''), nullif(trim(p_counterparty), ''),
             case when p_type = 'income' then 'Income' else 'Expense' end),
    nullif(trim(p_notes), ''), p_payment_method, v_date, p_key,
    v_orig_amount, v_orig_currency, v_rate, v_rate_date)
  returning id into v_id;

  update public.accounts
     set current_balance = current_balance + case when v_dir = 'credit' then v_ledger else -v_ledger end
   where id = p_account_id;

  perform public.write_audit(v_uid, 'transaction.' || p_type::text, 'transaction', v_id, null,
    (select to_jsonb(t) from public.transactions t where t.id = v_id));
  return v_id;
end $$;

create function public.record_income(
  p_account_id uuid, p_amount bigint, p_category_id uuid default null, p_counterparty text default null,
  p_description text default null, p_notes text default null, p_date date default null,
  p_key text default null, p_currency text default null, p_account_amount bigint default null) returns uuid
language sql security definer set search_path = public, pg_temp as $$
  select public._post_single('income', p_account_id, p_amount, p_category_id, p_counterparty,
                             p_description, p_notes, null, p_date, p_key, p_currency, p_account_amount);
$$;

create function public.record_expense(
  p_account_id uuid, p_amount bigint, p_category_id uuid default null, p_counterparty text default null,
  p_description text default null, p_payment_method text default null, p_notes text default null,
  p_date date default null, p_key text default null, p_currency text default null,
  p_account_amount bigint default null) returns uuid
language sql security definer set search_path = public, pg_temp as $$
  select public._post_single('expense', p_account_id, p_amount, p_category_id, p_counterparty,
                             p_description, p_notes, p_payment_method, p_date, p_key, p_currency, p_account_amount);
$$;

-- Transfers may now cross currencies. p_amount leaves the source in its currency; the destination
-- receives the converted amount, or p_to_amount if given (within 10% of the market conversion).
create function public.record_transfer(
  p_from_account uuid, p_to_account uuid, p_amount bigint, p_description text default null,
  p_notes text default null, p_date date default null, p_goal_id uuid default null,
  p_key text default null, p_to_amount bigint default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public.require_uid();
  v_from public.accounts%rowtype; v_to public.accounts%rowtype;
  v_goal public.savings_goals%rowtype; v_ex public.transactions%rowtype;
  v_tid uuid := gen_random_uuid(); v_in uuid; v_desc text;
  v_date date := coalesce(p_date, current_date);
  v_to_amount bigint := p_amount;
  v_rate numeric; v_rate_date date; v_market bigint;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  if p_to_amount is not null and p_to_amount <= 0 then raise exception 'invalid_amount'; end if;
  if p_from_account = p_to_account then raise exception 'same_account'; end if;

  if p_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_key, 0));
    select * into v_ex from public.transactions where user_id = v_uid and idempotency_key = p_key;
    if found then
      if v_ex.type <> 'transfer_out' or v_ex.account_id <> p_from_account or v_ex.amount <> p_amount then
        raise exception 'idempotency_key_reused';
      end if;
      return v_ex.transfer_id;
    end if;
  end if;

  perform 1 from public.accounts where id in (p_from_account, p_to_account) and user_id = v_uid
    order by id for update;
  select * into v_from from public.accounts where id = p_from_account and user_id = v_uid;
  if not found then raise exception 'account_not_found'; end if;
  select * into v_to from public.accounts where id = p_to_account and user_id = v_uid;
  if not found then raise exception 'account_not_found'; end if;
  if v_from.is_archived or v_to.is_archived then raise exception 'account_archived'; end if;

  if v_from.currency <> v_to.currency then
    select fr.rate, fr.rate_date into v_rate, v_rate_date from public.fx_rate(v_from.currency, v_to.currency, v_date) fr;
    v_market := public.convert_minor(p_amount, v_from.currency, v_to.currency, v_rate);
    if v_market is null then raise exception 'unknown_currency'; end if;
    if v_market <= 0 then raise exception 'amount_too_small'; end if;
    v_to_amount := coalesce(p_to_amount, v_market);
    if abs(v_to_amount - v_market) * 10 > v_market then raise exception 'rate_out_of_range'; end if;
  elsif p_to_amount is not null and p_to_amount <> p_amount then
    raise exception 'invalid_amount';
  end if;

  if not v_from.allow_overdraft and v_from.current_balance < p_amount then
    raise exception 'insufficient_funds';
  end if;

  if p_goal_id is not null then
    select * into v_goal from public.savings_goals where id = p_goal_id and user_id = v_uid;
    if not found then raise exception 'goal_not_found'; end if;
    if v_goal.status <> 'active' then raise exception 'goal_inactive'; end if;
    if v_to.type <> 'savings' then raise exception 'goal_requires_savings_account'; end if;
    if v_goal.currency <> v_to.currency then raise exception 'currency_mismatch'; end if;
    if v_goal.account_id is not null and v_goal.account_id <> p_to_account then
      raise exception 'goal_account_mismatch';
    end if;
  end if;

  v_desc := coalesce(nullif(trim(p_description), ''), 'Transfer');

  insert into public.transactions (user_id, account_id, type, direction, amount, currency, counterparty,
    description, notes, occurred_on, transfer_id, idempotency_key, fx_rate, fx_rate_date)
  values (v_uid, p_from_account, 'transfer_out', 'debit', p_amount, v_from.currency, v_to.name,
    v_desc, nullif(trim(p_notes), ''), v_date, v_tid, p_key, v_rate, v_rate_date);
  insert into public.transactions (user_id, account_id, type, direction, amount, currency, counterparty,
    description, notes, occurred_on, transfer_id, fx_rate, fx_rate_date)
  values (v_uid, p_to_account, 'transfer_in', 'credit', v_to_amount, v_to.currency, v_from.name,
    v_desc, nullif(trim(p_notes), ''), v_date, v_tid, v_rate, v_rate_date)
  returning id into v_in;

  update public.accounts set current_balance = current_balance - p_amount where id = p_from_account;
  update public.accounts set current_balance = current_balance + v_to_amount where id = p_to_account;

  if p_goal_id is not null then
    insert into public.goal_contributions (user_id, goal_id, transaction_id, amount)
    values (v_uid, p_goal_id, v_in, v_to_amount);
  end if;

  perform public.write_audit(v_uid, 'transaction.transfer', 'transfer', v_tid, null,
    jsonb_build_object('from', p_from_account, 'to', p_to_account, 'amount', p_amount,
                       'to_amount', v_to_amount, 'rate', v_rate, 'goal_id', p_goal_id));
  return v_tid;
end $$;

-- ───────────── reversals keep the conversion details of what they undo
create or replace function public.reverse_transaction(
  p_transaction_id uuid, p_reason text default null, p_key text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public.require_uid();
  v_orig public.transactions%rowtype; r public.transactions%rowtype; v_acc public.accounts%rowtype;
  v_dir public.ledger_direction; v_first uuid; v_rev uuid; v_n int := 0; v_ex uuid;
begin
  if p_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_key, 0));
    select id into v_ex from public.transactions where user_id = v_uid and idempotency_key = p_key;
    if found then return v_ex; end if;
  end if;

  select * into v_orig from public.transactions where id = p_transaction_id and user_id = v_uid;
  if not found then raise exception 'transaction_not_found'; end if;

  -- lock the transaction (and its transfer partner) in a fixed order, then re-read
  perform 1 from public.transactions
   where user_id = v_uid
     and (id = v_orig.id or (v_orig.transfer_id is not null and transfer_id = v_orig.transfer_id
                             and type in ('transfer_out','transfer_in')))
   order by id for update;
  select * into v_orig from public.transactions where id = p_transaction_id;

  if v_orig.type = 'reversal' then raise exception 'cannot_reverse_reversal'; end if;
  if v_orig.status <> 'posted' then raise exception 'already_reversed'; end if;

  perform 1 from public.accounts
   where user_id = v_uid and id in (
     select account_id from public.transactions
      where user_id = v_uid and status = 'posted'
        and (id = v_orig.id or (v_orig.transfer_id is not null and transfer_id = v_orig.transfer_id
                                and type in ('transfer_out','transfer_in'))))
   order by id for update;

  for r in
    select * from public.transactions
     where user_id = v_uid and status = 'posted' and type in ('income','expense','transfer_in','transfer_out')
       and (id = v_orig.id or (v_orig.transfer_id is not null and transfer_id = v_orig.transfer_id))
     order by id
  loop
    select * into v_acc from public.accounts where id = r.account_id;
    v_dir := (case when r.direction = 'credit' then 'debit' else 'credit' end)::public.ledger_direction;
    if v_dir = 'debit' and not v_acc.allow_overdraft and v_acc.current_balance < r.amount then
      raise exception 'insufficient_funds';
    end if;
    v_n := v_n + 1;
    insert into public.transactions (user_id, account_id, type, direction, amount, currency, category_id,
      counterparty, description, notes, occurred_on, transfer_id, reversal_of, idempotency_key,
      original_amount, original_currency, fx_rate, fx_rate_date)
    values (v_uid, r.account_id, 'reversal', v_dir, r.amount, r.currency, r.category_id, r.counterparty,
      'Reversal: ' || left(r.description, 180), nullif(trim(p_reason), ''), current_date,
      r.transfer_id, r.id, case when v_n = 1 then p_key else null end,
      r.original_amount, r.original_currency, r.fx_rate, r.fx_rate_date)
    returning id into v_rev;
    if v_n = 1 then v_first := v_rev; end if;
    update public.accounts
       set current_balance = current_balance + case when v_dir = 'credit' then r.amount else -r.amount end
     where id = r.account_id;
    update public.transactions set status = 'reversed' where id = r.id;
  end loop;

  perform public.write_audit(v_uid, 'transaction.reverse', 'transaction', v_orig.id, to_jsonb(v_orig),
    jsonb_build_object('reason', p_reason, 'reversal_id', v_first));
  return v_first;
end $$;

-- ───────────── history list also returns the original amount and currency
drop function public.list_transactions(text, text, uuid, uuid, text, date, date, text, text, int, int);
create function public.list_transactions(
  p_q text default null,
  p_kind text default null,          -- income | expense | transfer | reversal
  p_account uuid default null,
  p_category uuid default null,
  p_currency text default null,
  p_from date default null,
  p_to date default null,
  p_sort text default 'date',        -- date | amount
  p_dir text default 'desc',         -- asc | desc
  p_limit int default 25,
  p_offset int default 0
)
returns table (
  id uuid, type public.transaction_type, direction public.ledger_direction, status public.transaction_status,
  amount bigint, currency text, description text, counterparty text, notes text, occurred_on date,
  created_at timestamptz, account_id uuid, account_name text, category_id uuid, category_name text,
  transfer_id uuid, reversal_of uuid, original_amount bigint, original_currency text, total_count bigint
)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
#variable_conflict use_column
declare v_pat text;
begin
  if p_sort not in ('date', 'amount') then raise exception 'invalid_sort'; end if;
  if p_dir not in ('asc', 'desc') then raise exception 'invalid_direction'; end if;
  if p_kind is not null and p_kind not in ('income', 'expense', 'transfer', 'reversal') then raise exception 'invalid_kind'; end if;
  if p_limit < 1 or p_limit > 100 then raise exception 'invalid_limit'; end if;
  if p_offset < 0 then raise exception 'invalid_offset'; end if;

  v_pat := case when nullif(trim(p_q), '') is null then null
                else '%' || replace(replace(replace(trim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' end;

  return query
  select t.id, t.type, t.direction, t.status, t.amount, t.currency, t.description, t.counterparty, t.notes,
         t.occurred_on, t.created_at, t.account_id, a.name, t.category_id, c.name,
         t.transfer_id, t.reversal_of, t.original_amount, t.original_currency, count(*) over ()::bigint
    from public.transactions t
    join public.accounts a on a.id = t.account_id
    left join public.categories c on c.id = t.category_id
   where t.user_id = (select auth.uid())
     and (v_pat is null or t.description ilike v_pat or t.counterparty ilike v_pat or t.notes ilike v_pat)
     and (p_kind is null
          or (p_kind = 'transfer' and t.type in ('transfer_in', 'transfer_out'))
          or (p_kind <> 'transfer' and t.type::text = p_kind))
     and (p_account is null or t.account_id = p_account)
     and (p_category is null or t.category_id = p_category)
     and (p_currency is null or t.currency = p_currency)
     and (p_from is null or t.occurred_on >= p_from)
     and (p_to is null or t.occurred_on <= p_to)
   order by
     case when p_sort = 'amount' and p_dir = 'asc'  then t.amount end asc,
     case when p_sort = 'amount' and p_dir = 'desc' then t.amount end desc,
     case when p_sort = 'date' and p_dir = 'asc'  then t.occurred_on end asc,
     case when p_sort = 'date' and p_dir = 'desc' then t.occurred_on end desc,
     t.created_at desc, t.id
   limit p_limit offset p_offset;
end $$;

-- ───────────── who may call what
revoke execute on function
  public.fx_rate(text, text, date), public.convert_minor(bigint, text, text, numeric), public.fx_quote(bigint, text, text, date),
  public._post_single(public.transaction_type, uuid, bigint, uuid, text, text, text, text, date, text, text, bigint),
  public.record_income(uuid, bigint, uuid, text, text, text, date, text, text, bigint),
  public.record_expense(uuid, bigint, uuid, text, text, text, text, date, text, text, bigint),
  public.record_transfer(uuid, uuid, bigint, text, text, date, uuid, text, bigint),
  public.list_transactions(text, text, uuid, uuid, text, date, date, text, text, int, int)
from public, anon, authenticated;
grant execute on function
  public.fx_rate(text, text, date), public.convert_minor(bigint, text, text, numeric), public.fx_quote(bigint, text, text, date),
  public.record_income(uuid, bigint, uuid, text, text, text, date, text, text, bigint),
  public.record_expense(uuid, bigint, uuid, text, text, text, text, date, text, text, bigint),
  public.record_transfer(uuid, uuid, bigint, text, text, date, uuid, text, bigint),
  public.list_transactions(text, text, uuid, uuid, text, date, date, text, text, int, int)
to authenticated;
