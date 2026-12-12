-- Transaction history: one function does search, filters, sorting and paging in the database.
-- SECURITY INVOKER (Row Level Security applies) and it also filters on the caller's id.
-- The search text is escaped, so %, _ and \ typed by a person are matched literally.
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
  transfer_id uuid, reversal_of uuid, total_count bigint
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
         t.transfer_id, t.reversal_of, count(*) over ()::bigint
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

revoke execute on function public.list_transactions(text, text, uuid, uuid, text, date, date, text, text, int, int) from public, anon, authenticated;
grant execute on function public.list_transactions(text, text, uuid, uuid, text, date, date, text, text, int, int) to authenticated;
