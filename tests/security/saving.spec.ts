// Saves plans the way the app does, into the real tables, and reads them back.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { AVOID } from '../../src/app/core/food/food';
import { newDay } from '../../src/app/core/life/day-plan';
import { emptyData, PlannerData } from '../../src/app/data/models';
import {
  profileRow,
  readRows,
  Row,
  stepsBetween,
  TABLES,
} from '../../src/app/data/supabase/tables';
import { openDatabase } from './database';
import { fullPlan, sorted } from './plan';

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

const full = fullPlan();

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

it.each(['Gym', 'Read'])(
  'removes %s with its history in one step, and undo brings it back',
  async (name) => {
    const before = await load();
    const { id } = before.habits.find((habit) => habit.name === name)!;
    const isLinked = before.goals.some((goal) => goal.habit?.habitId === id);
    const isCounted = before.life.amounts.some(({ key }) => key === id);
    expect(isLinked || isCounted).toBe(true);
    const without: PlannerData = {
      ...before,
      habits: before.habits.filter((habit) => habit.id !== id),
      habitLogs: before.habitLogs.filter((log) => log.habitId !== id),
      goals: before.goals.map((goal) =>
        goal.habit?.habitId === id ? { ...goal, habit: undefined } : goal,
      ),
    };
    const deletes = stepsBetween(before, without).filter((step) => step.action === 'delete');
    expect(deletes).toEqual([{ table: 'habits', action: 'delete', rows: [{ id }] }]);
    await save(before, without);
    // The app remembers the amounts of a removed habit for undo. The database does not.
    const amounts = without.life.amounts.filter(({ key }) => key !== id);
    expect(sorted(await load())).toEqual(
      sorted({ ...without, life: { ...without.life, amounts } }),
    );
    await save(without, before);
    expect(sorted(await load())).toEqual(sorted(before));
  },
);

it('saves one glass of water, one meal and one note as three small changes', async () => {
  const before = await load();
  const { life } = before;
  const after: PlannerData = {
    ...before,
    life: {
      ...life,
      amounts: [...life.amounts, { key: 'water', date: '2026-12-25', value: 1 }],
      meals: life.meals.filter((meal) => meal !== life.meals[0]),
      notes: life.notes.map((note, i) => (i ? note : { ...note, text: 'New\nlines “kept”' })),
    },
  };
  const steps = stepsBetween(before, after);
  expect(steps.map(({ table, rows }) => [table, rows.length])).toEqual([
    ['meals', 1],
    ['health_logs', 1],
    ['notes', 1],
  ]);
  await save(before, after);
  expect(sorted(await load())).toEqual(sorted(after));
  await save(after, before);
});

it('removing a goal keeps what was put aside for it, and undo links it again', async () => {
  const before = await load();
  const { goalId } = before.life.holdings.find((item) => item.goalId)!;
  const holdings = before.life.holdings.map((item) =>
    item.goalId === goalId ? { ...item, goalId: null } : item,
  );
  const after = {
    ...before,
    goals: before.goals.filter(({ id }) => id !== goalId),
    life: { ...before.life, holdings },
  };
  await save(before, after);
  expect(sorted(await load())).toEqual(sorted(after));
  await save(after, before);
  expect(sorted(await load())).toEqual(sorted(before));
});

it('removing a holding takes its history along in one step', async () => {
  const before = await load();
  const { holdingId } = before.life.moves[0];
  const life = {
    ...before.life,
    holdings: before.life.holdings.filter(({ id }) => id !== holdingId),
    moves: before.life.moves.filter((move) => move.holdingId !== holdingId),
  };
  const after = { ...before, life };
  expect(stepsBetween(before, after)).toHaveLength(1);
  await save(before, after);
  expect(sorted(await load())).toEqual(sorted(after));
  await save(after, before);
});

it('a changed four-bucket plan replaces the old one', async () => {
  const before = await load();
  const buckets = before.life.buckets.map((plan) => ({ ...plan, multiple: 30 as const }));
  const after = { ...before, life: { ...before.life, buckets } };
  await save(before, after);
  expect((await load()).life.buckets).toEqual(buckets);
  await save(after, before);
});

it('a changed day and changed food choices replace the old ones', async () => {
  const before = await load();
  const life = {
    ...before.life,
    routine: [{ ...newDay(), wake: 960, sleep: 480, cutOff: 6 }],
    food: [{ diet: 'Vegan' as const, avoid: [...AVOID] }],
  };
  const after = { ...before, life };
  await save(before, after);
  const loaded = (await load()).life;
  expect([loaded.routine, loaded.food]).toEqual([life.routine, life.food]);
  // What was read back counts as saved, so nothing is sent again.
  expect(stepsBetween(await load(), after)).toEqual([]);
  await save(after, before);
});

it.each([
  `insert into food_choices (avoid) values ('{Something}')`,
  `insert into food_choices (avoid) values ('{Milk,null}')`,
  `insert into food_choices (diet) values ('Other')`,
  `insert into day_plans (wake, sleep) values (0, 1440)`,
  `insert into day_plans (wake, sleep, work_start) values (0, 1000, 60)`,
])('refuses %s', async (sql) => {
  await expect(asMe(sql)).rejects.toThrow(/check constraint/);
});

it('unticking a paid bill and clearing everything both work', async () => {
  const before = await load();
  const unpaid = { ...before, billPayments: before.billPayments.slice(1) };
  await save(before, unpaid);
  expect((await load()).billPayments).toHaveLength(before.billPayments.length - 1);
  await save(unpaid, emptyData());
  expect(await load()).toEqual(emptyData());
});
