-- Tables for health, meals, home, people, notes and library, and habits that are counted.
-- The same rules as before: every row belongs to one person, and only that person can reach it.
-- The limits match the forms of the app, so the app never accepts what the database refuses.

-- Habits with a number, such as 8 glasses. Both are empty for a simple tick.
alter table public.habits
  add column target integer check (target between 1 and 100000),
  add column unit text check (char_length(btrim(unit)) between 1 and 20),
  add constraint target_with_unit check ((target is null) = (unit is null));

-- How far a counted habit got on one day. "Done" stays in habit_logs.
create table public.habit_amounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  amount integer not null check (amount between 0 and 1000000),
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, habit_id, log_date),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);

-- Glasses of water, steps, and minutes of sleep.
create table public.health_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('water', 'steps', 'sleep')),
  log_date date not null,
  amount integer not null check (amount between 0 and 1000000),
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, kind, log_date)
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  workout_date date not null,
  minutes integer not null check (minutes between 1 and 100000),
  created_at timestamptz not null default clock_timestamp()
);
create index on public.workouts (user_id);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  meal_date date not null,
  slot text not null check (slot in ('Breakfast', 'Lunch', 'Snack', 'Dinner')),
  text text not null check (char_length(btrim(text)) between 1 and 120),
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, meal_date, slot)
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  aisle text not null
    check (aisle in ('Vegetables and fruit', 'Dairy', 'Kitchen', 'Household', 'Other')),
  done boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.shopping_items (user_id);

create table public.chores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  every_days smallint not null check (every_days between 1 and 366),
  last_done date,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.chores (user_id);

create table public.renewals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  renew_date date not null,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.renewals (user_id);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  relation text not null default '' check (char_length(relation) <= 120),
  -- Month and day only, as MM-DD, or empty. Nobody's year of birth is kept.
  birthday text not null default ''
    check (birthday ~ '^((0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01]))?$'),
  -- Days between two chats, or 0 for no reminder.
  every_days smallint not null default 0 check (every_days between 0 and 366),
  last_spoke date,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.people (user_id);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  text text not null default '' check (char_length(text) <= 2000),
  hue smallint not null check (hue between 0 and 360),
  pinned boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.notes (user_id);

create table public.library_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  made_by text not null default '' check (char_length(made_by) <= 120),
  kind text not null check (kind in ('Book', 'Show', 'Film', 'Course', 'Podcast')),
  place text not null check (place in ('Now', 'Next', 'Finished')),
  progress integer not null default 0 check (progress between 0 and 100000),
  total integer not null default 0 check (total between 0 and 100000),
  hue smallint not null check (hue between 0 and 360),
  created_at timestamptz not null default clock_timestamp()
);
create index on public.library_items (user_id);

-- The same security and a limit on rows for each of them.
do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('habit_amounts', 60000), ('health_logs', 30000), ('workouts', 10000), ('meals', 20000),
      ('shopping_items', 1000), ('chores', 300), ('renewals', 500), ('people', 1000),
      ('notes', 2000), ('library_items', 3000)
    ) as tables (name, most)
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

-- The new design has room for 12 habits. It was 6.
drop trigger limit_rows on public.habits;
create trigger limit_rows after insert on public.habits
  for each statement execute function public.limit_rows(12);
