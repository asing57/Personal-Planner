// Someone with the public key and their own program must not be able to fill the free project.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { openDatabase } from './database';

const A = randomUUID();
const join = (provider: string) =>
  `insert into auth.users (id, raw_app_meta_data)
   values ('${randomUUID()}', '{"provider": "${provider}"}')`;

describe('new accounts', () => {
  it('come from Google, never from an email and password', async () => {
    const db = await openDatabase([A]);
    await expect(db.exec(join('email'))).rejects.toThrow('New accounts are made with Google');
    await db.exec(join('google'));
    expect((await db.query('select id from auth.users')).rows).toHaveLength(2);
  });

  it('stop at 100, and the people already in stay in', async () => {
    const db = await openDatabase([A]);
    for (let i = 1; i < 100; i++) await db.exec(join('google'));
    await expect(db.exec(join('google'))).rejects.toThrow('The test is full');
    await db.exec(`update auth.users set email = 'still@here' where id = '${A}'`);
    await db.exec(`delete from auth.users where id = '${A}'`);
    await db.exec(join('google'));
  });

  it('cannot reach or switch off the rule', async () => {
    const db = await openDatabase([A]);
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      await expect(db.exec('select private.guard_new_account()')).rejects.toThrow('denied');
      await expect(db.exec('drop trigger guard_new_account on auth.users')).rejects.toThrow();
      await expect(db.exec('drop trigger limit_rows on public.notes')).rejects.toThrow();
      await db.exec('reset role');
    }
  });
});

describe('one account', () => {
  it('cannot keep more rows than its limit, even in one large request', async () => {
    const db = await openDatabase([A]);
    await db.exec(`set request.jwt.claim.sub = '${A}'; set role authenticated`);
    const add = (count: number) =>
      db.exec(
        `insert into public.shopping_items (user_id, title, aisle)
         select '${A}', 'Milk', 'Dairy' from generate_series(1, ${count})`,
      );
    await expect(add(501)).rejects.toThrow('Limit reached');
    await add(500);
    await expect(add(1)).rejects.toThrow('Limit reached');
  });

  it('has a limit on every table that people can add to', async () => {
    const db = await openDatabase([A]);
    const { rows } = await db.query<{ name: string }>(`
      select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
        and has_any_column_privilege('authenticated', c.oid, 'insert')
        and not exists (select 1 from pg_trigger t where t.tgrelid = c.oid and t.tgname = 'limit_rows')`);
    // One row per person, and one per person and day.
    expect(rows.map((row) => row.name).sort()).toEqual(['activity_days', 'profiles']);
  });
});
