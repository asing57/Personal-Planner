-- Keeps strangers from filling the free test project. The publishable key is public, so these
-- rules must hold in the database, whatever program someone uses.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- New accounts come from Google only, and there are at most 100 of them during the test.
-- The two robot test accounts exist already, and existing accounts can always sign in.
create function private.guard_new_account() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.raw_app_meta_data ->> 'provider' = 'email' then
    raise exception 'New accounts are made with Google' using errcode = 'P0001';
  end if;
  if (select count(*) from auth.users) >= 100 then
    raise exception 'The test is full' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.guard_new_account() from public, anon, authenticated;

create trigger guard_new_account before insert on auth.users
  for each row execute function private.guard_new_account();

-- Fewer rows for each account. Still years of normal use.
do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('tasks', 5000), ('events', 5000), ('expenses', 8000), ('habit_logs', 15000),
      ('journal_entries', 2000), ('weekly_reviews', 500), ('bill_payments', 3000),
      ('salary_cycles', 200), ('habit_amounts', 15000), ('health_logs', 5000),
      ('workouts', 2000), ('meals', 5000), ('shopping_items', 500), ('chores', 200),
      ('renewals', 200), ('people', 300), ('notes', 300), ('library_items', 1000)
    ) as limits (name, most)
  loop
    execute format('drop trigger limit_rows on public.%I', t.name);
    execute format(
      'create trigger limit_rows after insert on public.%I
         for each statement execute function public.limit_rows(%s)', t.name, t.most);
  end loop;
end $$;

-- Supabase's own helper, which nobody outside the database needs to call.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
