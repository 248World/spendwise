-- Report aggregates. SECURITY INVOKER: Row Level Security applies, and each query also filters on the
-- caller's id. Only POSTED rows count, so reversed entries, reversal entries and transfers never leak in
-- to income or expense figures.

-- Per-category totals for a period next to the previous period, for income or expenses.
create function public.category_comparison(
  p_from date, p_to date, p_prev_from date, p_prev_to date, p_currency text, p_kind text)
returns table (category_id uuid, category_name text, total bigint, prev_total bigint, txn_count bigint)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if p_kind not in ('income', 'expense') then raise exception 'invalid_kind'; end if;
  if p_from > p_to or p_prev_from > p_prev_to then raise exception 'invalid_range'; end if;
  if p_to - p_from > 3700 or p_prev_to - p_prev_from > 3700 then raise exception 'range_too_large'; end if;
  return query
  select t.category_id,
         coalesce(c.name, 'Uncategorized'),
         coalesce(sum(t.amount) filter (where t.occurred_on between p_from and p_to), 0)::bigint,
         coalesce(sum(t.amount) filter (where t.occurred_on between p_prev_from and p_prev_to), 0)::bigint,
         (count(*) filter (where t.occurred_on between p_from and p_to))::bigint
    from public.transactions t
    left join public.categories c on c.id = t.category_id
   where t.user_id = (select auth.uid())
     and t.status = 'posted'
     and t.type = p_kind::public.transaction_type
     and t.currency = p_currency
     and (t.occurred_on between p_from and p_to or t.occurred_on between p_prev_from and p_prev_to)
   group by t.category_id, c.name
   order by 3 desc, 4 desc, 2;
end $$;

-- Money moved into and out of savings accounts in a period (posted transfers only).
create function public.savings_flow(p_from date, p_to date, p_currency text)
returns table (deposited bigint, withdrawn bigint)
language sql stable security invoker set search_path = public, pg_temp as $$
  select coalesce(sum(t.amount) filter (where t.type = 'transfer_in'), 0)::bigint,
         coalesce(sum(t.amount) filter (where t.type = 'transfer_out'), 0)::bigint
    from public.transactions t
    join public.accounts a on a.id = t.account_id
   where t.user_id = (select auth.uid())
     and a.type = 'savings'
     and t.status = 'posted'
     and t.type in ('transfer_in', 'transfer_out')
     and t.currency = p_currency
     and t.occurred_on between p_from and p_to;
$$;

revoke execute on function
  public.category_comparison(date, date, date, date, text, text), public.savings_flow(date, date, text)
from public, anon, authenticated;
grant execute on function
  public.category_comparison(date, date, date, date, text, text), public.savings_flow(date, date, text)
to authenticated;
