-- Secure money functions. Every write to the ledger goes through here, inside one transaction.
-- They are SECURITY DEFINER but derive the user from auth.uid(); the browser never supplies a user id.

create function public.require_uid() returns uuid language plpgsql stable as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return v;
end $$;

create function public.write_audit(p_user uuid, p_action text, p_entity text, p_entity_id uuid,
                                   p_before jsonb, p_after jsonb) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.audit_logs (user_id, action, entity_type, entity_id, before_data, after_data)
  values (p_user, p_action, p_entity, p_entity_id, p_before, p_after);
$$;

-- ───────────── accounts
create function public.create_account(
  p_name text, p_type public.account_type, p_currency text,
  p_opening_balance bigint default 0, p_allow_overdraft boolean default false) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := public.require_uid(); v_id uuid;
begin
  if p_opening_balance is null or p_opening_balance < 0 then
    raise exception 'invalid_amount';
  end if;
  insert into public.accounts (user_id, name, type, currency, opening_balance, current_balance, allow_overdraft)
  values (v_uid, trim(p_name), p_type, upper(p_currency), p_opening_balance, p_opening_balance,
          coalesce(p_allow_overdraft, false))
  returning id into v_id;
  perform public.write_audit(v_uid, 'account.create', 'account', v_id, null,
    (select to_jsonb(a) from public.accounts a where a.id = v_id));
  return v_id;
end $$;

create function public.update_account(
  p_account_id uuid, p_name text, p_allow_overdraft boolean, p_is_archived boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := public.require_uid(); v_old public.accounts%rowtype;
begin
  select * into v_old from public.accounts where id = p_account_id and user_id = v_uid for update;
  if not found then raise exception 'account_not_found'; end if;
  if not coalesce(p_allow_overdraft, v_old.allow_overdraft) and v_old.current_balance < 0 then
    raise exception 'balance_negative';
  end if;
  update public.accounts set
    name = coalesce(nullif(trim(p_name), ''), name),
    allow_overdraft = coalesce(p_allow_overdraft, allow_overdraft),
    is_archived = coalesce(p_is_archived, is_archived)
  where id = p_account_id;
  perform public.write_audit(v_uid, 'account.update', 'account', p_account_id, to_jsonb(v_old),
    (select to_jsonb(a) from public.accounts a where a.id = p_account_id));
end $$;

-- ───────────── single-leg postings (income / expense)
create function public._post_single(
  p_type public.transaction_type, p_account_id uuid, p_amount bigint, p_category_id uuid,
  p_counterparty text, p_description text, p_notes text, p_payment_method text,
  p_date date, p_key text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public.require_uid();
  v_acc public.accounts%rowtype;
  v_ex public.transactions%rowtype;
  v_dir public.ledger_direction;
  v_id uuid;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;

  if p_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_key, 0));
    select * into v_ex from public.transactions where user_id = v_uid and idempotency_key = p_key;
    if found then
      if v_ex.account_id <> p_account_id or v_ex.amount <> p_amount or v_ex.type <> p_type then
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

  v_dir := (case when p_type = 'income' then 'credit' else 'debit' end)::public.ledger_direction;
  if v_dir = 'debit' and not v_acc.allow_overdraft and v_acc.current_balance < p_amount then
    raise exception 'insufficient_funds';
  end if;

  insert into public.transactions (user_id, account_id, type, direction, amount, currency, category_id,
    counterparty, description, notes, payment_method, occurred_on, idempotency_key)
  values (v_uid, p_account_id, p_type, v_dir, p_amount, v_acc.currency, p_category_id,
    nullif(trim(p_counterparty), ''),
    coalesce(nullif(trim(p_description), ''), nullif(trim(p_counterparty), ''),
             case when p_type = 'income' then 'Income' else 'Expense' end),
    nullif(trim(p_notes), ''), p_payment_method, coalesce(p_date, current_date), p_key)
  returning id into v_id;

  update public.accounts
     set current_balance = current_balance + case when v_dir = 'credit' then p_amount else -p_amount end
   where id = p_account_id;

  perform public.write_audit(v_uid, 'transaction.' || p_type::text, 'transaction', v_id, null,
    (select to_jsonb(t) from public.transactions t where t.id = v_id));
  return v_id;
end $$;

create function public.record_income(
  p_account_id uuid, p_amount bigint, p_category_id uuid default null, p_counterparty text default null,
  p_description text default null, p_notes text default null, p_date date default null,
  p_key text default null) returns uuid
language sql security definer set search_path = public, pg_temp as $$
  select public._post_single('income', p_account_id, p_amount, p_category_id, p_counterparty,
                             p_description, p_notes, null, p_date, p_key);
$$;

create function public.record_expense(
  p_account_id uuid, p_amount bigint, p_category_id uuid default null, p_counterparty text default null,
  p_description text default null, p_payment_method text default null, p_notes text default null,
  p_date date default null, p_key text default null) returns uuid
language sql security definer set search_path = public, pg_temp as $$
  select public._post_single('expense', p_account_id, p_amount, p_category_id, p_counterparty,
                             p_description, p_notes, p_payment_method, p_date, p_key);
$$;

-- ───────────── transfers (two linked legs, one transaction)
create function public.record_transfer(
  p_from_account uuid, p_to_account uuid, p_amount bigint, p_description text default null,
  p_notes text default null, p_date date default null, p_goal_id uuid default null,
  p_key text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public.require_uid();
  v_from public.accounts%rowtype; v_to public.accounts%rowtype;
  v_goal public.savings_goals%rowtype; v_ex public.transactions%rowtype;
  v_tid uuid := gen_random_uuid(); v_in uuid; v_desc text; v_date date;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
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

  -- lock both accounts in a fixed order so opposite transfers cannot deadlock
  perform 1 from public.accounts where id in (p_from_account, p_to_account) and user_id = v_uid
    order by id for update;
  select * into v_from from public.accounts where id = p_from_account and user_id = v_uid;
  if not found then raise exception 'account_not_found'; end if;
  select * into v_to from public.accounts where id = p_to_account and user_id = v_uid;
  if not found then raise exception 'account_not_found'; end if;
  if v_from.is_archived or v_to.is_archived then raise exception 'account_archived'; end if;
  if v_from.currency <> v_to.currency then raise exception 'currency_mismatch'; end if;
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
  v_date := coalesce(p_date, current_date);

  insert into public.transactions (user_id, account_id, type, direction, amount, currency, counterparty,
    description, notes, occurred_on, transfer_id, idempotency_key)
  values (v_uid, p_from_account, 'transfer_out', 'debit', p_amount, v_from.currency, v_to.name,
    v_desc, nullif(trim(p_notes), ''), v_date, v_tid, p_key);
  insert into public.transactions (user_id, account_id, type, direction, amount, currency, counterparty,
    description, notes, occurred_on, transfer_id)
  values (v_uid, p_to_account, 'transfer_in', 'credit', p_amount, v_to.currency, v_from.name,
    v_desc, nullif(trim(p_notes), ''), v_date, v_tid)
  returning id into v_in;

  update public.accounts set current_balance = current_balance - p_amount where id = p_from_account;
  update public.accounts set current_balance = current_balance + p_amount where id = p_to_account;

  if p_goal_id is not null then
    insert into public.goal_contributions (user_id, goal_id, transaction_id, amount)
    values (v_uid, p_goal_id, v_in, p_amount);
  end if;

  perform public.write_audit(v_uid, 'transaction.transfer', 'transfer', v_tid, null,
    jsonb_build_object('from', p_from_account, 'to', p_to_account, 'amount', p_amount, 'goal_id', p_goal_id));
  return v_tid;
end $$;

-- ───────────── reversals (never edit amounts; post the opposite entry)
create function public.reverse_transaction(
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
      counterparty, description, notes, occurred_on, transfer_id, reversal_of, idempotency_key)
    values (v_uid, r.account_id, 'reversal', v_dir, r.amount, r.currency, r.category_id, r.counterparty,
      'Reversal: ' || left(r.description, 180), nullif(trim(p_reason), ''), current_date,
      r.transfer_id, r.id, case when v_n = 1 then p_key else null end)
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

-- ───────────── safe edits (description / notes / category only)
create function public.update_transaction_details(
  p_transaction_id uuid, p_description text, p_notes text, p_category_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := public.require_uid(); v_old public.transactions%rowtype;
begin
  select * into v_old from public.transactions where id = p_transaction_id and user_id = v_uid for update;
  if not found then raise exception 'transaction_not_found'; end if;
  if v_old.type not in ('income','expense') then raise exception 'not_editable'; end if;
  if p_category_id is not null then
    perform 1 from public.categories
      where id = p_category_id and kind = v_old.type::text::public.category_kind
        and (user_id is null or user_id = v_uid);
    if not found then raise exception 'invalid_category'; end if;
  end if;
  update public.transactions set
    description = coalesce(nullif(trim(p_description), ''), description),
    notes = nullif(trim(p_notes), ''),
    category_id = p_category_id
  where id = p_transaction_id;
  perform public.write_audit(v_uid, 'transaction.edit', 'transaction', p_transaction_id, to_jsonb(v_old),
    (select to_jsonb(t) from public.transactions t where t.id = p_transaction_id));
end $$;

-- ───────────── reconciliation: stored balance must equal opening balance + ledger
create function public.reconcile_accounts()
returns table (account_id uuid, expected bigint, actual bigint, ok boolean)
language sql stable security invoker set search_path = public, pg_temp as $$
  select a.id,
         (a.opening_balance + coalesce(sum(case when t.direction = 'credit' then t.amount else -t.amount end), 0))::bigint,
         a.current_balance,
         a.current_balance = (a.opening_balance + coalesce(sum(case when t.direction = 'credit' then t.amount else -t.amount end), 0))
  from public.accounts a left join public.transactions t on t.account_id = a.id
  group by a.id;
$$;

-- ───────────── lock down execution: only the public RPCs are callable, and only when signed in
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_account(text, public.account_type, text, bigint, boolean),
  public.update_account(uuid, text, boolean, boolean),
  public.record_income(uuid, bigint, uuid, text, text, text, date, text),
  public.record_expense(uuid, bigint, uuid, text, text, text, text, date, text),
  public.record_transfer(uuid, uuid, bigint, text, text, date, uuid, text),
  public.reverse_transaction(uuid, text, text),
  public.update_transaction_details(uuid, text, text, uuid),
  public.reconcile_accounts()
to authenticated;
