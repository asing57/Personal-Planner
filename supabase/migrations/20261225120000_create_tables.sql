-- Payday Planner tables.
-- Money is whole paise (bigint). Calendar dates are "date". "Today" is Asia/Kolkata.
-- Links between tables include user_id, so a row can never point to another person's row.

-- Nothing new is open to the app until a migration grants it.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres
  revoke execute on functions from public;

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  salary_day smallint check (salary_day between 1 and 31),
  take_home bigint check (take_home >= 0),
  planned_savings bigint not null default 0 check (planned_savings >= 0),
  -- Which privacy notice the person agreed to, and when. The time is set by the database.
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.salary_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  take_home bigint not null check (take_home >= 0),
  planned_savings bigint not null default 0 check (planned_savings >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, start_date),
  check (end_date > start_date)
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  -- 0 = Sunday ... 6 = Saturday
  rest_days smallint[] not null default '{}'
    check (rest_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  created_at timestamptz not null default now(),
  unique (user_id, habit_id, log_date),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  monthly_amount bigint check (monthly_amount >= 0),
  saved_amount bigint not null default 0 check (saved_amount >= 0),
  target_amount bigint check (target_amount > 0),
  habit_id uuid,
  habit_target integer check (habit_target > 0),
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, habit_id) references public.habits (user_id, id)
    on delete set null (habit_id)
);
create index on public.goals (user_id, habit_id);

create table public.goal_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, goal_id) references public.goals (user_id, id) on delete cascade
);
create index on public.goal_steps (user_id, goal_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  due_date date not null,
  done boolean not null default false,
  goal_step_id uuid,
  created_at timestamptz not null default now(),
  foreign key (user_id, goal_step_id) references public.goal_steps (user_id, id)
    on delete set null (goal_step_id)
);
create index on public.tasks (user_id, due_date);
create index on public.tasks (user_id, goal_step_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  event_date date not null,
  -- Minutes after midnight, India time
  start_minute smallint not null check (start_minute between 0 and 1439),
  minutes smallint not null check (minutes > 0),
  created_at timestamptz not null default now(),
  check (start_minute + minutes <= 1440)
);
create index on public.events (user_id, event_date);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null check (kind in ('Rent', 'EMI', 'SIP', 'Card bill', 'Bill')),
  amount bigint not null check (amount > 0),
  due_day smallint not null check (due_day between 1 and 31),
  first_due date not null,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

-- One row for one due date of a bill. "Already logged" belongs here, not to the bill for ever.
create table public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bill_id uuid not null,
  due_date date not null,
  paid boolean not null default false,
  already_logged bigint not null default 0 check (already_logged >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, bill_id, due_date),
  foreign key (user_id, bill_id) references public.bills (user_id, id) on delete cascade
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note text not null check (char_length(btrim(note)) between 1 and 200),
  amount bigint not null check (amount > 0),
  category text not null
    check (category in ('Food', 'Travel', 'Shopping', 'Health', 'Fun', 'Home', 'Other')),
  spent_on date not null,
  created_at timestamptz not null default now()
);
create index on public.expenses (user_id, spent_on);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  text text not null default '' check (char_length(text) <= 500),
  mood text check (mood in ('Rough', 'Low', 'Okay', 'Good', 'Great')),
  created_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create table public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

-- Only a user and a date, to measure week-4 retention. Nothing else belongs here.
create table public.activity_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  primary key (user_id, day)
);

-- Written only by Edge Functions after Razorpay's signature is checked.
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  offer text not null check (offer in ('lifetime', 'year')),
  amount bigint not null check (amount > 0),
  status text not null default 'created' check (status in ('created', 'paid', 'failed', 'refunded')),
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  expires_at timestamptz
);
create index on public.purchases (user_id);
