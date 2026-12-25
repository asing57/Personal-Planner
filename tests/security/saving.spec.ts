// Saves plans the way the app does, into the real tables, and reads them back.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { emptyData, Goal, MAX_HABITS, PlannerData } from '../../src/app/data/models';
import { sampleData } from '../../src/app/data/sample/sample-data';
import {
  profileRow,
  readRows,
  Row,
  stepsBetween,
  TABLES,
} from '../../src/app/data/supabase/tables';
import { openDatabase } from './database';

const ME = '11111111-1111-1111-1111-111111111111';
let db: PGlite;

async function asMe(sql: string, values: unknown[] = []): Promise<Row[]> {
  return db.transaction(async (tx) => {
    await tx.exec('set local role authenticated');
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [ME]);
    return (await tx.query<Row>(sql, values)).rows;
  });
}

/** What Supabase does with the app's requests: add or change, and delete. */
async function save(before: PlannerData, after: PlannerData): Promise<number> {
  const profile = Object.entries(profileRow(after));
  await asMe(
    `update profiles set ${profile.map(([name], i) => `${name} = $${i + 1}`).join()}`,
    profile.map(([, value]) => value),
  );
  const steps = stepsBetween(before, after);
  for (const step of steps) {
    const names = Object.keys(step.rows[0]);
    if (step.action === 'put')
      await asMe(
        `insert into ${step.table} (${names.join()})
         select ${names.join()} from json_populate_recordset(null::${step.table}, $1::json)
         on conflict (${step.key.join()}) do update
         set ${names.map((name) => `${name} = excluded.${name}`).join()}`,
        [JSON.stringify(step.rows)],
      );
    else
      for (const row of step.rows)
        await asMe(
          `delete from ${step.table} where ${names.map((n, i) => `${n} = $${i + 1}`).join(' and ')}`,
          Object.values(row),
        );
  }
  return steps.length;
}

async function load(): Promise<PlannerData> {
  // As the Data API returns it: dates as text, amounts as numbers.
  const json = async (sql: string) =>
    ((await asMe(`select coalesce(json_agg(t), '[]') as rows from (${sql}) t`))[0]['rows'] ??
      []) as Row[];
  const lists: Record<string, Row[]> = {};
  for (const { name } of TABLES)
    lists[name] = await json(`select * from ${name} order by created_at, id`);
  return readRows((await json('select * from profiles'))[0], lists);
}

/** The sample uses short ids. The database needs real ones. */
function withRealIds(data: PlannerData): PlannerData {
  let text = JSON.stringify(data);
  const ids = new Set(
    [data.tasks, data.events, data.bills, data.expenses, data.habits, data.goals]
      .flat()
      .map(({ id }) => id)
      .concat(data.goals.flatMap((goal) => goal.steps.map(({ id }) => id))),
  );
  for (const id of ids) text = text.replaceAll(`"${id}"`, `"${crypto.randomUUID()}"`);
  return JSON.parse(text) as PlannerData;
}

/** The clock of the test database is too coarse to order rows that are added together. */
const sorted = (data: PlannerData) => {
  const by = <T>(items: T[]) =>
    [...items].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  return {
    ...data,
    bills: by(data.bills.map((bill) => ({ firstDue: '2000-01-01', ...bill }))),
    habitLogs: by(data.habitLogs),
    tasks: by(data.tasks),
    events: by(data.events),
    expenses: by(data.expenses),
    habits: by(data.habits),
    billPayments: by(data.billPayments),
    journal: by(data.journal),
    goals: by(data.goals.map((goal) => JSON.parse(JSON.stringify(goal)) as Goal)),
  };
};

// The sample shows more habits than an account may keep, and counts, which have no columns yet.
const sample = sampleData('2026-12-25');
const habits = sample.habits
  .slice(0, MAX_HABITS)
  .map(({ target: _target, unit: _unit, ...habit }) => habit);
const full = withRealIds({
  ...sample,
  habits,
  habitLogs: sample.habitLogs.filter((log) => habits.some(({ id }) => id === log.habitId)),
  cycles: [
    { start: '2026-12-01', end: '2026-12-31', takeHome: 8_000_000, plannedSavings: 1_000_000 },
  ],
  journal: [{ date: '2026-12-25', text: 'A good day', mood: 'Good' }],
  reviewedWeeks: ['2026-12-21'],
});

beforeAll(async () => {
  db = await openDatabase([ME]);
  await asMe(`insert into profiles (consent_version) values ('test')`);
}, 60_000);

it('a full plan comes back exactly as it was saved', async () => {
  await save(emptyData(), full);
  expect(sorted(await load())).toEqual(sorted(full));
});

it('saves nothing when nothing changed, and one row for one change', async () => {
  const loaded = await load();
  expect(stepsBetween(loaded, loaded)).toEqual([]);
  const tasks = loaded.tasks.map((task, i) => (i ? task : { ...task, done: !task.done }));
  const [step, ...rest] = stepsBetween(loaded, { ...loaded, tasks });
  expect(rest).toEqual([]);
  expect(step.rows).toHaveLength(1);
});

it('removes a habit with its history in one step, and undo brings everything back', async () => {
  const before = await load();
  const gym = before.habits[0].id;
  const without: PlannerData = {
    ...before,
    habits: before.habits.slice(1),
    habitLogs: before.habitLogs.filter((log) => log.habitId !== gym),
    goals: before.goals.map((goal) =>
      goal.habit?.habitId === gym ? { ...goal, habit: undefined } : goal,
    ),
  };
  const deletes = stepsBetween(before, without).filter((step) => step.action === 'delete');
  expect(deletes).toEqual([{ table: 'habits', action: 'delete', rows: [{ id: gym }] }]);
  await save(before, without);
  expect(sorted(await load())).toEqual(sorted(without));
  await save(without, before);
  expect(sorted(await load())).toEqual(sorted(before));
});

it('unticking a paid bill and clearing everything both work', async () => {
  const before = await load();
  const unpaid = { ...before, billPayments: before.billPayments.slice(1) };
  await save(before, unpaid);
  expect((await load()).billPayments).toHaveLength(before.billPayments.length - 1);
  await save(unpaid, emptyData());
  expect(await load()).toEqual(emptyData());
});
