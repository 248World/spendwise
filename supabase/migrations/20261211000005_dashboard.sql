-- Dashboard aggregates. All SECURITY INVOKER: Row Level Security applies, and every query also
-- filters on the caller's id explicitly. Only POSTED income and expense rows count, so transfers,
-- reversal entries and reversed originals never appear in income or expense figures.

create function public.cashflow_summary(p_from date, p_to date, p_currency text)
returns table (income bigint, expense bigint)
language sql stable security invoker set search_path = public, pg_temp as $$
  select coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::bigint,
         coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::bigint
    from public.transactions t
   where t.user_id = (select auth.uid())
     and t.status = 'posted' and t.type in ('income', 'expense')
     and t.currency = p_currency
     and t.occurred_on between p_from and p_to;
$$;

create function public.spending_by_category(p_from date, p_to date, p_currency text)
returns table (category_id uuid, category_name text, total bigint)
language sql stable security invoker set search_path = public, pg_temp as $$
  select t.category_id, coalesce(c.name, 'Uncategorized'), sum(t.amount)::bigint
    from public.transactions t
    left join public.categories c on c.id = t.category_id
   where t.user_id = (select auth.uid())
     and t.status = 'posted' and t.type = 'expense'
     and t.currency = p_currency
     and t.occurred_on between p_from and p_to
   group by t.category_id, c.name
   order by 3 desc, 2;
$$;

-- One row per day / week (Monday start) / month in the range, including empty ones.
create function public.cashflow_series(p_from date, p_to date, p_currency text, p_bucket text)
returns table (bucket date, income bigint, expense bigint)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if p_bucket not in ('day', 'week', 'month') then raise exception 'invalid_bucket'; end if;
  if p_from > p_to then raise exception 'invalid_range'; end if;
  if p_to - p_from > 3700 then raise exception 'range_too_large'; end if;
  return query
  with b as (
    select generate_series(date_trunc(p_bucket, p_from::timestamp),
                           date_trunc(p_bucket, p_to::timestamp),
                           ('1 ' || p_bucket)::interval)::date as start_day
  )
  select b.start_day,
         coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::bigint,
         coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::bigint
    from b
    left join public.transactions t
      on date_trunc(p_bucket, t.occurred_on::timestamp)::date = b.start_day
     and t.user_id = (select auth.uid())
     and t.status = 'posted' and t.type in ('income', 'expense')
     and t.currency = p_currency
     and t.occurred_on between p_from and p_to
   group by b.start_day
   order by b.start_day;
end $$;

revoke execute on function
  public.cashflow_summary(date, date, text),
  public.spending_by_category(date, date, text),
  public.cashflow_series(date, date, text, text)
from public, anon, authenticated;
grant execute on function
  public.cashflow_summary(date, date, text),
  public.spending_by_category(date, date, text),
  public.cashflow_series(date, date, text, text)
to authenticated;
