-- Monthly budget progress, computed in the database so figures are exact (integer minor units).
-- SECURITY INVOKER: Row Level Security applies, so each user only ever sees their own rows.
-- Only POSTED expenses in the budget's own currency count. Transfers, income, reversal entries
-- and reversed expenses are all excluded.
create function public.budget_progress(p_month date)
returns table (
  budget_id uuid, category_id uuid, category_name text,
  currency text, limit_amount bigint, spent_amount bigint
)
language sql stable security invoker set search_path = public, pg_temp as $$
  select b.id, b.category_id, c.name, b.currency, b.limit_amount,
         coalesce(sum(t.amount), 0)::bigint
    from public.budgets b
    join public.categories c on c.id = b.category_id
    left join public.transactions t
      on t.user_id = b.user_id
     and t.category_id = b.category_id
     and t.currency = b.currency
     and t.type = 'expense'
     and t.status = 'posted'
     and t.occurred_on >= b.month
     and t.occurred_on < (b.month + interval '1 month')::date
   where b.month = date_trunc('month', p_month)::date
   group by b.id, c.name
   order by c.name;
$$;

revoke execute on function public.budget_progress(date) from public, anon, authenticated;
grant execute on function public.budget_progress(date) to authenticated;
