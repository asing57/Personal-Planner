-- Week-4 retention: of the people who started in a given week, how many opened the app again
-- 28 to 34 days after their first day?
-- Run it in the Supabase dashboard, under SQL Editor. It reads only a person's number and dates.
with firsts as (
  select user_id, min(day) as first_day
  from public.activity_days
  group by user_id
)
select
  date_trunc('week', first_day)::date as started_in_week_of,
  count(*) as people,
  count(*) filter (where back) as came_back_in_week_4,
  round(100.0 * count(*) filter (where back) / count(*), 1) as percent
from (
  select
    f.first_day,
    exists (
      select 1
      from public.activity_days a
      where a.user_id = f.user_id
        and a.day between f.first_day + 28 and f.first_day + 34
    ) as back
  from firsts f
  -- Only people whose fourth week is over, so nobody is counted too early.
  where f.first_day + 34 < (now() at time zone 'Asia/Kolkata')::date
) people
group by 1
order by 1;
