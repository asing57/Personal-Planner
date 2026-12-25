import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { openDatabase } from './database';

it('the week-4 report counts only people whose fourth week is over', async () => {
  const ids = [1, 2, 3].map((n) => `${n}`.repeat(8) + '-1111-4111-8111-111111111111');
  const db = await openDatabase(ids);
  const visit = (person: number, daysAgo: number) =>
    db.query(
      `insert into activity_days (user_id, day)
       values ($1, date_trunc('week', now() at time zone 'Asia/Kolkata')::date - $2::int)`,
      [ids[person], daysAgo],
    );
  await visit(0, 70); // Came back on day 30.
  await visit(0, 40);
  await visit(1, 70); // Came back on day 20 only.
  await visit(1, 50);
  await visit(2, 14); // Too new to count.
  const { rows } = await db.query<Record<string, unknown>>(
    readFileSync('supabase/reports/week-4-retention.sql', 'utf8'),
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ people: 2, came_back_in_week_4: 1, percent: '50.0' });
});
