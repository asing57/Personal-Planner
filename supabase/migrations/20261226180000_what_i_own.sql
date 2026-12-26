-- What a person owns, money in and out of it, and their four-bucket plan.
-- The same rules as before: every row belongs to one person, and only that person can reach it.
-- The limits match the forms of the app, so the app never accepts what the database refuses.

create table public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  type text not null check (type in ('Fixed deposit', 'Mutual fund', 'Stocks', 'ETF', 'Bonds',
    'Gold', 'PPF', 'EPF', 'NPS', 'Property', 'Cash', 'Other')),
  provider text not null default '' check (char_length(provider) <= 120),
  -- Never a full account number: only the last four characters.
  ending text not null default '' check (ending ~ '^[A-Za-z0-9]{0,4}$'),
  value bigint not null check (value between 0 and 10000000000000),
  -- Empty when the cost is not known.
  invested bigint check (invested between 0 and 10000000000000),
  rate numeric(5, 2) check (rate between 0 and 100),
  start_date date,
  matures_on date,
  units numeric(14, 4) check (units >= 0),
  unit_price numeric(14, 4) check (unit_price >= 0),
  notes text not null default '' check (char_length(notes) <= 2000),
  goal_id uuid,
  bucket smallint check (bucket between 1 and 4),
  closed boolean not null default false,
  as_of date not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, id),
  foreign key (user_id, goal_id) references public.goals (user_id, id)
    on delete set null (goal_id),
  constraint one_purpose check (goal_id is null or bucket is null),
  constraint matures_after_start check (matures_on >= start_date)
);
create index on public.holdings (user_id, goal_id);

create table public.holding_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  holding_id uuid not null,
  kind text not null check (kind in ('Put in', 'Took out', 'Income', 'Fee')),
  amount bigint not null check (amount between 1 and 10000000000000),
  move_date date not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (user_id, holding_id) references public.holdings (user_id, id) on delete cascade
);
create index on public.holding_moves (user_id, holding_id);

-- One plan for each person. `plan` lets two devices save the same row.
create table public.bucket_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan text not null default 'main' check (plan = 'main'),
  monthly_spending bigint not null check (monthly_spending between 1 and 10000000000000),
  multiple smallint not null default 25 check (multiple in (25, 30)),
  stage text not null default 'build' check (stage in ('build', 'use')),
  years smallint not null check (years between 1 and 50),
  inflation numeric(5, 2) not null check (inflation between 0 and 20),
  growth numeric(5, 2) not null check (growth between 0 and 30),
  contribution bigint not null default 0 check (contribution between 0 and 10000000000000),
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, plan)
);

do $$
declare
  t record;
begin
  for t in
    select * from (values ('holdings', 200), ('holding_moves', 2000), ('bucket_plans', 1))
      as tables (name, most)
  loop
    execute format('alter table public.%I enable row level security', t.name);
    execute format(
      'revoke all on table public.%I from public, anon, authenticated, service_role', t.name);
    execute format('grant select, insert, update, delete on table public.%I to authenticated',
      t.name);
    execute format(
      'create policy "Read own rows" on public.%I for select to authenticated
         using ((select auth.uid()) = user_id)', t.name);
    execute format(
      'create policy "Add own rows" on public.%I for insert to authenticated
         with check ((select auth.uid()) = user_id)', t.name);
    execute format(
      'create policy "Change own rows" on public.%I for update to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t.name);
    execute format(
      'create policy "Delete own rows" on public.%I for delete to authenticated
         using ((select auth.uid()) = user_id)', t.name);
    execute format(
      'create trigger limit_rows after insert on public.%I
         for each statement execute function public.limit_rows(%s)', t.name, t.most);
  end loop;
end $$;
