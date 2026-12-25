-- Limits that keep one account from filling the free database, on purpose or by mistake.
-- The app has its own friendlier messages. These rules hold even when someone skips the app.

-- Rows added together keep the order in which they were added.
do $$
declare
  t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'created_at'
  loop
    execute format('alter table public.%I alter column created_at set default clock_timestamp()', t);
  end loop;
end $$;

-- Up to 10,000 crore rupees. Larger numbers are mistakes, and could be rounded by a browser.
alter table public.profiles
  add constraint sane_pay check (take_home <= 10000000000000 and planned_savings <= 10000000000000);
alter table public.salary_cycles
  add constraint sane_pay check (take_home <= 10000000000000 and planned_savings <= 10000000000000);
alter table public.bills add constraint sane_amount check (amount <= 10000000000000);
alter table public.bill_payments add constraint sane_amount check (already_logged <= 10000000000000);
alter table public.expenses add constraint sane_amount check (amount <= 10000000000000);
alter table public.goals add constraint sane_amounts check (
  coalesce(monthly_amount, 0) <= 10000000000000
  and saved_amount <= 10000000000000
  and coalesce(target_amount, 1) <= 10000000000000
);
alter table public.habits add constraint few_rest_days check (cardinality(rest_days) <= 7);

-- Runs with the rights of the person, so it can only ever count their own rows.
create function public.limit_rows() returns trigger
language plpgsql set search_path = ''
as $$
declare
  most integer := tg_argv[0]::integer;
  too_many boolean;
begin
  execute format(
    'select count(*) > $1 from (
       select 1 from public.%I where user_id = (select auth.uid()) limit $1 + 1
     ) as own', tg_table_name)
    into too_many using most;
  if too_many then
    raise exception 'Limit reached for %', tg_table_name using errcode = 'P0001';
  end if;
  return null;
end $$;

do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('habits', 6), ('goals', 5), ('goal_steps', 250), ('bills', 100), ('bill_payments', 5000),
      ('salary_cycles', 600), ('tasks', 20000), ('events', 20000), ('expenses', 50000),
      ('habit_logs', 30000), ('journal_entries', 10000), ('weekly_reviews', 2000)
    ) as limits (name, most)
  loop
    execute format(
      'create trigger limit_rows after insert on public.%I
         for each statement execute function public.limit_rows(%s)', t.name, t.most);
  end loop;
end $$;
