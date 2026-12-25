-- Row Level Security on every table, and only the access each table needs.
-- Signed-out visitors (anon) get nothing at all.

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
    execute format(
      'create policy "Read own rows" on public.%I for select to authenticated
         using ((select auth.uid()) = user_id)', t);
  end loop;

  -- Tables the person can fully manage. The others are handled one by one below.
  foreach t in array array[
    'profiles', 'salary_cycles', 'tasks', 'events', 'bills', 'bill_payments', 'expenses',
    'habits', 'habit_logs', 'goals', 'goal_steps', 'journal_entries', 'weekly_reviews'
  ] loop
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format(
      'create policy "Add own rows" on public.%I for insert to authenticated
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Change own rows" on public.%I for update to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Delete own rows" on public.%I for delete to authenticated
         using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Profiles: the browser may not choose the time of consent.
revoke insert, update on table public.profiles from authenticated;
grant insert (user_id, name, salary_day, take_home, planned_savings, consent_version),
      update (name, salary_day, take_home, planned_savings, consent_version)
  on table public.profiles to authenticated;

create function public.stamp_consent() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.consent_version is distinct from old.consent_version then
    new.consented_at := now();
  end if;
  return new;
end $$;

create trigger stamp_consent before update on public.profiles
  for each row execute function public.stamp_consent();

-- Activity days: a person can only record today, and cannot rewrite the past.
grant select, insert on table public.activity_days to authenticated;
create policy "Add today" on public.activity_days for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and day = (now() at time zone 'Asia/Kolkata')::date
  );

-- Purchases: people can read their own. Only Edge Functions can write.
grant select on table public.purchases to authenticated;
grant select, insert, update on table public.purchases to service_role;
