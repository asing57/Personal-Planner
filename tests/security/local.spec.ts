// Runs the real migration files in a small in-memory PostgreSQL (PGlite), so no Docker is needed.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { openDatabase } from './database';
import { Ids, newIds, Row, TableCase, TABLES } from './rows';

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const DENIED = { code: '42501' };
const ids: Record<string, Ids> = { [A]: newIds(), [B]: newIds() };
let db: PGlite;

/** Runs one statement as a signed-in user, a visitor or the server, as the Data API does. */
async function as(who: string, sql: string, values: unknown[] = []): Promise<Row[]> {
  return db.transaction(async (tx) => {
    const role = who === 'anon' || who === 'service_role' ? who : 'authenticated';
    await tx.exec(`set local role ${role}`);
    if (role === 'authenticated')
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [who]);
    return (await tx.query<Row>(sql, values)).rows;
  });
}

function insert(who: string, table: string, row: Row): Promise<Row[]> {
  const names = Object.keys(row);
  const marks = names.map((_, i) => `$${i + 1}`);
  return as(
    who,
    `insert into ${table} (${names.join()}) values (${marks.join()}) returning *`,
    Object.values(row),
  );
}

function update(who: string, table: string, row: Row, owner: string): Promise<Row[]> {
  const names = Object.keys(row);
  const sets = names.map((name, i) => `${name} = $${i + 1}`);
  return as(who, `update ${table} set ${sets.join()} where user_id = '${owner}' returning *`, [
    ...Object.values(row),
  ]);
}

/**
 * Runs a statement without asking for rows back, then undoes it. Asking for rows applies the
 * reading rule too, which can hide a missing writing rule. Returns what user B would be left with.
 */
async function blind(who: string, sql: string, values: unknown[], table: string): Promise<Row[]> {
  let left: Row[] = [];
  await db.transaction(async (tx) => {
    await tx.exec('set local role authenticated');
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [who]);
    await tx.query(sql, values);
    await tx.exec('reset role');
    left = (await tx.query<Row>(`select * from ${table} where user_id = '${B}'`)).rows;
    await tx.rollback();
  });
  return left;
}

const everything = (table: string) =>
  db.query<Row>(`select * from ${table} order by user_id`).then((result) => result.rows);
const rowOf = ({ row }: TableCase, owner: string): Row => ({ ...row(ids[owner]), user_id: owner });

beforeAll(async () => {
  db = await openDatabase([A, B]);
  for (const table of TABLES)
    for (const owner of [A, B])
      await insert(table.owner.insert ? owner : 'service_role', table.name, rowOf(table, owner));
}, 60_000);

describe('every table', () => {
  it('is covered by these tests and has Row Level Security on', async () => {
    const { rows } = await db.query<{ name: string; secured: boolean }>(
      `select relname as name, relrowsecurity as secured from pg_class
       where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f')`,
    );
    expect(rows.map((row) => row.name).sort()).toEqual(TABLES.map((table) => table.name).sort());
    expect(rows.filter((row) => !row.secured)).toEqual([]);
  });
  it('gives access only to the signed-in owner', async () => {
    const { rows } = await db.query<{ roles: string }>(
      `select distinct roles::text as roles from pg_policies where schemaname = 'public'`,
    );
    expect(rows).toEqual([{ roles: '{authenticated}' }]);
    const grants = await db.query(
      `select * from information_schema.role_table_grants
       where table_schema = 'public' and grantee in ('anon', 'PUBLIC')`,
    );
    expect(grants.rows).toEqual([]);
    // Truncate would ignore Row Level Security.
    const truncate = await db.query(
      `select * from information_schema.role_table_grants where table_schema = 'public'
       and grantee = 'authenticated' and privilege_type not in ('SELECT','INSERT','UPDATE','DELETE')`,
    );
    expect(truncate.rows).toEqual([]);
  });
  it('stays closed when a future migration forgets to grant access', async () => {
    await db.exec('create table public.later (id int)');
    await expect(as(A, 'select * from later')).rejects.toMatchObject(DENIED);
    await db.exec('drop table public.later');
  });
});

describe.each(TABLES)('$name', (table) => {
  const { name, change, owner: may } = table;

  it('user A sees only their own rows, and never those of user B', async () => {
    const rows = await as(A, `select * from ${name}`);
    expect(rows).toHaveLength(1);
    expect(rows[0]['user_id']).toBe(A);
    expect(await as(A, `select * from ${name} where user_id = '${B}'`)).toEqual([]);
  });

  it('user A cannot add, change or delete rows of user B', async () => {
    const before = await everything(name);
    await expect(insert(A, name, rowOf(table, B))).rejects.toMatchObject(DENIED);
    if (may.update) expect(await update(A, name, change, B)).toEqual([]);
    else await expect(update(A, name, change, B)).rejects.toMatchObject(DENIED);
    const remove = as(A, `delete from ${name} where user_id = '${B}' returning *`);
    if (may.delete) expect(await remove).toEqual([]);
    else await expect(remove).rejects.toMatchObject(DENIED);
    expect(await everything(name)).toEqual(before);
  });

  it('user A cannot hand their own row to user B', async () => {
    await expect(update(A, name, { user_id: B }, A)).rejects.toMatchObject(DENIED);
    await expect(blind(A, `update ${name} set user_id = '${B}'`, [], name)).rejects.toMatchObject(
      DENIED,
    );
  });

  it('blind changes by user A never reach rows of user B', async () => {
    const theirs = (await everything(name)).filter((row) => row['user_id'] === B);
    const row = rowOf(table, B);
    const names = Object.keys(row);
    const marks = names.map((_, i) => `$${i + 1}`).join();
    await expect(
      blind(A, `insert into ${name} (${names.join()}) values (${marks})`, Object.values(row), name),
    ).rejects.toMatchObject(DENIED);

    const [[column, value]] = Object.entries(change);
    const everyRow = blind(A, `update ${name} set ${column} = $1`, [value], name);
    if (may.update) expect(await everyRow).toEqual(theirs);
    else await expect(everyRow).rejects.toMatchObject(DENIED);

    const removeAll = blind(A, `delete from ${name}`, [], name);
    if (may.delete) expect(await removeAll).toEqual(theirs);
    else await expect(removeAll).rejects.toMatchObject(DENIED);
  });

  it('a visitor who is not signed in can do nothing', async () => {
    await expect(as('anon', `select * from ${name}`)).rejects.toMatchObject(DENIED);
    await expect(insert('anon', name, rowOf(table, B))).rejects.toMatchObject(DENIED);
    await expect(update('anon', name, change, B)).rejects.toMatchObject(DENIED);
    await expect(as('anon', `delete from ${name}`)).rejects.toMatchObject(DENIED);
  });

  it('the owner can do exactly what is intended', async () => {
    const changed = update(A, name, change, A);
    if (may.update) expect(await changed).toHaveLength(1);
    else await expect(changed).rejects.toMatchObject(DENIED);
    if (!may.insert) await expect(insert(A, name, rowOf(table, A))).rejects.toMatchObject(DENIED);
    if (!may.delete) await expect(as(A, `delete from ${name}`)).rejects.toMatchObject(DENIED);
  });
});

describe('links between tables', () => {
  const FOREIGN_KEY = { code: '23503' };
  it('cannot point to a row of another person', async () => {
    const theirs = ids[B];
    const mine = [
      ['habit_logs', { habit_id: theirs.habit, log_date: '2026-12-20' }],
      ['habit_amounts', { habit_id: theirs.habit, log_date: '2026-12-20', amount: 1 }],
      ['bill_payments', { bill_id: theirs.bill, due_date: '2027-01-05' }],
      ['goal_steps', { goal_id: theirs.goal, title: 'x' }],
      ['goals', { name: 'x', habit_id: theirs.habit }],
      ['tasks', { title: 'x', due_date: '2026-12-25', goal_step_id: theirs.step }],
    ] as const;
    for (const [table, row] of mine)
      await expect(insert(A, table, row), table).rejects.toMatchObject(FOREIGN_KEY);
  });
  it('keep a goal when its habit is deleted', async () => {
    await as(A, `delete from habits`);
    const goals = await as(A, 'select habit_id from goals');
    expect(goals).toEqual([{ habit_id: null }]);
    expect(await as(B, 'select * from habits')).toHaveLength(1);
  });
});

describe('special rules', () => {
  it('the database, not the browser, sets the time of consent', async () => {
    await expect(update(A, 'profiles', { consented_at: '2020-01-01' }, A)).rejects.toMatchObject(
      DENIED,
    );
    const [before] = await as(A, 'select consented_at from profiles');
    const [same] = await update(A, 'profiles', { name: 'x' }, A);
    expect(same['consented_at']).toEqual(before['consented_at']);
    // What the app sends when someone agrees again, to a newer notice.
    const [after] = await as(
      A,
      `insert into profiles (consent_version) values ('newer')
       on conflict (user_id) do update set consent_version = excluded.consent_version
       returning consent_version, consented_at`,
    );
    expect(after['consent_version']).toBe('newer');
    expect(after['consented_at']).not.toEqual(before['consented_at']);
  });
  it('activity can only be recorded for today', async () => {
    await expect(insert(A, 'activity_days', { day: '2026-01-01' })).rejects.toMatchObject(DENIED);
  });
  it('rejects values that the app must never store', async () => {
    const CHECK = { code: '23514' };
    const expense = { note: 'x', amount: 100, category: 'Food', spent_on: '2026-12-25' };
    for (const [table, row] of [
      ['expenses', { ...expense, amount: 0 }],
      ['expenses', { ...expense, category: 'Stocks' }],
      ['expenses', { ...expense, note: ' ' }],
      ['events', { title: 'x', event_date: '2026-12-25', start_minute: 1400, minutes: 60 }],
      ['weekly_reviews', { week_start: '2026-12-25' }],
      ['habits', { name: 'x', rest_days: [7] }],
      ['habits', { name: 'x', target: 8 }],
      ['habits', { name: 'x', target: 0, unit: 'glasses' }],
      ['health_logs', { kind: 'weight', log_date: '2026-12-25', amount: 1 }],
      ['health_logs', { kind: 'water', log_date: '2026-12-25', amount: -1 }],
      ['people', { name: 'x', birthday: '1990-12-29' }],
      ['people', { name: 'x', birthday: '13-01' }],
      ['notes', { title: 'x', text: 'x'.repeat(2001), hue: 1 }],
      ['shopping_items', { title: ' ', aisle: 'Dairy' }],
    ] as [string, Row][])
      await expect(insert(A, table, row), JSON.stringify(row)).rejects.toMatchObject(CHECK);
  });
  it('refuses more rows than one person can need', async () => {
    const tooMany = Array.from({ length: 13 }, (_, i) => `('Habit ${i}')`).join();
    await expect(as(B, `insert into habits (name) values ${tooMany}`)).rejects.toMatchObject({
      code: 'P0001',
    });
    const enough = Array.from({ length: 11 }, (_, i) => `('Habit ${i}')`).join();
    expect(await as(B, `insert into habits (name) values ${enough} returning id`)).toHaveLength(11);
    // The rows of user B do not use up the room of user A.
    expect(await as(A, `insert into habits (name) values ${enough} returning id`)).toHaveLength(11);
    await as(B, `delete from habits where name like 'Habit %'`);
  });
  it('deleting an account deletes all of its rows, and nobody else’s', async () => {
    await db.exec(`delete from auth.users where id = '${A}'`);
    for (const { name } of TABLES)
      expect(
        (await everything(name)).map((row) => row['user_id']),
        name,
      ).toEqual([B]);
  });
});
