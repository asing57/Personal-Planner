-- A person's usual day, and what they eat or leave out. Both are optional.
-- Diet and foods to avoid can say something about health, so they are never logged or counted.
-- The same rules as before: every row belongs to one person, and only that person can reach it.
-- The limits match the forms of the app, so the app never accepts what the database refuses.

-- Times are minutes after midnight. `plan` lets two devices save the same row.
create table public.day_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan text not null default 'main' check (plan = 'main'),
  wake smallint not null check (wake between 0 and 1439),
  sleep smallint not null check (sleep between 0 and 1439),
  work_start smallint check (work_start between 0 and 1439),
  work_end smallint check (work_end between 0 and 1439),
  workout smallint check (workout between 0 and 1439),
  -- Only the meal times that the person chose. The app works out the others.
  breakfast smallint check (breakfast between 0 and 1439),
  lunch smallint check (lunch between 0 and 1439),
  snack smallint check (snack between 0 and 1439),
  dinner smallint check (dinner between 0 and 1439),
  -- Hours before sleep for the last tea or coffee.
  cut_off smallint check (cut_off between 1 and 16),
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, plan),
  constraint work_has_both_ends check ((work_start is null) = (work_end is null))
);

create table public.food_choices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan text not null default 'main' check (plan = 'main'),
  diet text not null default 'Anything'
    check (diet in ('Anything', 'Vegetarian with eggs', 'Vegetarian', 'Vegan')),
  avoid text[] not null default '{}' check (
    cardinality(avoid) <= 10
    and array_position(avoid, null) is null
    and avoid <@ array['Milk', 'Egg', 'Fish', 'Peanuts', 'Nuts', 'Gluten', 'Soy', 'Sesame',
      'Seeds', 'Onion']
  ),
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, plan)
);

do $$
declare
  name text;
begin
  foreach name in array array['day_plans', 'food_choices'] loop
    execute format('alter table public.%I enable row level security', name);
    execute format(
      'revoke all on table public.%I from public, anon, authenticated, service_role', name);
    execute format('grant select, insert, update, delete on table public.%I to authenticated',
      name);
    execute format(
      'create policy "Read own rows" on public.%I for select to authenticated
         using ((select auth.uid()) = user_id)', name);
    execute format(
      'create policy "Add own rows" on public.%I for insert to authenticated
         with check ((select auth.uid()) = user_id)', name);
    execute format(
      'create policy "Change own rows" on public.%I for update to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', name);
    execute format(
      'create policy "Delete own rows" on public.%I for delete to authenticated
         using ((select auth.uid()) = user_id)', name);
    execute format(
      'create trigger limit_rows after insert on public.%I
         for each statement execute function public.limit_rows(1)', name);
  end loop;
end $$;
