-- SpendWise schema. Money is stored as BIGINT minor units (cents). Never floats.

create type public.account_type      as enum ('cash','bank','savings','other');
create type public.transaction_type  as enum ('income','expense','transfer_out','transfer_in','reversal');
create type public.ledger_direction  as enum ('credit','debit');
create type public.transaction_status as enum ('posted','reversed');
create type public.category_kind     as enum ('income','expense');
create type public.goal_status       as enum ('active','completed','archived');

create function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────── profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  default_currency text not null default 'MAD' check (default_currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'UTC',
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── accounts
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  type public.account_type not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  opening_balance bigint not null default 0 check (opening_balance >= 0),
  current_balance bigint not null default 0,
  allow_overdraft boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, name),
  check (allow_overdraft or current_balance >= 0)   -- last line of defence against overspending
);
create index accounts_user_idx on public.accounts (user_id);
create trigger accounts_updated before update on public.accounts
  for each row execute function public.set_updated_at();

-- ───────────── categories (user_id NULL = system default)
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  kind public.category_kind not null,
  created_at timestamptz not null default now()
);
create unique index categories_unique_name on public.categories
  (coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, lower(name));

-- ───────────── transactions (the ledger)
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  account_id uuid not null,
  type public.transaction_type not null,
  direction public.ledger_direction not null,
  status public.transaction_status not null default 'posted',
  amount bigint not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  category_id uuid references public.categories(id) on delete set null,
  counterparty text check (counterparty is null or length(counterparty) <= 120),
  description text not null check (length(trim(description)) between 1 and 200),
  notes text check (notes is null or length(notes) <= 2000),
  payment_method text check (payment_method in ('cash','card','bank_transfer','mobile','other')),
  occurred_on date not null default current_date,
  transfer_id uuid,
  reversal_of uuid references public.transactions(id),
  idempotency_key text check (idempotency_key is null or length(idempotency_key) between 8 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  check (type <> 'reversal' or reversal_of is not null),
  check (type = 'reversal' or reversal_of is null),
  check (type not in ('transfer_out','transfer_in') or transfer_id is not null),
  check (type not in ('income','expense') or transfer_id is null),
  check (
    (type = 'income'       and direction = 'credit') or
    (type = 'expense'      and direction = 'debit')  or
    (type = 'transfer_in'  and direction = 'credit') or
    (type = 'transfer_out' and direction = 'debit')  or
    type = 'reversal'
  )
);
create index tx_user_date_idx   on public.transactions (user_id, occurred_on desc, created_at desc);
create index tx_account_idx     on public.transactions (account_id);
create index tx_transfer_idx    on public.transactions (transfer_id) where transfer_id is not null;
create index tx_budget_idx      on public.transactions (user_id, category_id, occurred_on)
  where status = 'posted' and type = 'expense';
create unique index tx_idempotency_uq on public.transactions (user_id, idempotency_key)
  where idempotency_key is not null;
create unique index tx_one_reversal_uq on public.transactions (reversal_of)
  where reversal_of is not null;
create trigger transactions_updated before update on public.transactions
  for each row execute function public.set_updated_at();

-- Ledger immutability: only description/notes/category/counterparty/payment_method can change,
-- and status may go posted -> reversed. Deletes are blocked (cascade from account/user removal allowed).
create function public.transactions_guard() returns trigger language plpgsql as $$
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
     or new.created_at <> old.created_at then
    raise exception 'ledger_immutable: protected fields cannot change';
  end if;
  if new.status <> old.status and not (old.status = 'posted' and new.status = 'reversed') then
    raise exception 'ledger_immutable: invalid status change';
  end if;
  return new;
end $$;
create trigger transactions_guard_trg before update or delete on public.transactions
  for each row execute function public.transactions_guard();

-- ───────────── budgets
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  month date not null check (month = date_trunc('month', month)::date),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  limit_amount bigint not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month)
);
create trigger budgets_updated before update on public.budgets
  for each row execute function public.set_updated_at();

-- ───────────── savings goals
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  target_amount bigint not null check (target_amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  deadline date,
  account_id uuid,
  status public.goal_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete set null (account_id)
);
create trigger goals_updated before update on public.savings_goals
  for each row execute function public.set_updated_at();

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal_id uuid not null,
  transaction_id uuid not null unique,
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade,
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete cascade
);
create index goal_contrib_goal_idx on public.goal_contributions (goal_id);

-- Progress counts only contributions whose transfer is still posted (reversals remove progress).
create view public.goal_progress with (security_invoker = true) as
select g.id as goal_id, g.user_id, g.target_amount,
       coalesce(sum(gc.amount) filter (where t.status = 'posted'), 0)::bigint as saved_amount
from public.savings_goals g
left join public.goal_contributions gc on gc.goal_id = g.id
left join public.transactions t on t.id = gc.transaction_id
group by g.id;

-- ───────────── audit log (append-only)
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_user_idx   on public.audit_logs (user_id, created_at desc);
create index audit_entity_idx on public.audit_logs (entity_type, entity_id);

create function public.audit_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' or pg_trigger_depth() < 2 then
    raise exception 'audit_immutable: audit logs are append-only';
  end if;
  return old;
end $$;
create trigger audit_guard_trg before update or delete on public.audit_logs
  for each row execute function public.audit_guard();

-- ───────────── privileges: start from zero, grant only what is needed
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select on public.profiles, public.accounts, public.categories, public.transactions,
  public.budgets, public.savings_goals, public.goal_contributions, public.audit_logs,
  public.goal_progress to authenticated;
grant insert on public.profiles to authenticated;
grant update (display_name, default_currency, timezone, onboarded) on public.profiles to authenticated;
grant insert, update, delete on public.categories, public.budgets, public.savings_goals to authenticated;

-- ───────────── Row Level Security
alter table public.profiles          enable row level security;
alter table public.accounts          enable row level security;
alter table public.categories        enable row level security;
alter table public.transactions      enable row level security;
alter table public.budgets           enable row level security;
alter table public.savings_goals     enable row level security;
alter table public.goal_contributions enable row level security;
alter table public.audit_logs        enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_delete on public.profiles for delete to authenticated using (false);

-- categories: system rows readable by all, custom rows owned
create policy categories_select on public.categories for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy categories_insert on public.categories for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy categories_update on public.categories for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy categories_delete on public.categories for delete to authenticated
  using (user_id = (select auth.uid()));

-- budgets (category must be a visible expense category: blocks IDOR on category ids)
create policy budgets_select on public.budgets for select to authenticated using (user_id = (select auth.uid()));
create policy budgets_insert on public.budgets for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.categories c where c.id = category_id and c.kind = 'expense'
      and (c.user_id is null or c.user_id = (select auth.uid()))));
create policy budgets_update on public.budgets for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.categories c where c.id = category_id and c.kind = 'expense'
      and (c.user_id is null or c.user_id = (select auth.uid()))));
create policy budgets_delete on public.budgets for delete to authenticated using (user_id = (select auth.uid()));

-- savings goals
create policy goals_select on public.savings_goals for select to authenticated using (user_id = (select auth.uid()));
create policy goals_insert on public.savings_goals for insert to authenticated with check (user_id = (select auth.uid()));
create policy goals_update on public.savings_goals for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy goals_delete on public.savings_goals for delete to authenticated using (user_id = (select auth.uid()));

-- financial tables: read-only for users. All writes go through SECURITY DEFINER functions.
-- (No INSERT/UPDATE/DELETE privilege is granted; explicit deny policies are kept for clarity.)
do $$
declare t text;
begin
  foreach t in array array['accounts','transactions','goal_contributions','audit_logs'] loop
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (false)', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (false)', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (false)', t || '_delete', t);
  end loop;
end $$;
