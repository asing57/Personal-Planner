// Signs in to the real test project as two robot accounts and tries to reach each other's rows.
// Uses only the publishable key, exactly as the app does. It clears the robots' rows afterwards.
import '@angular/compiler';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { emptyData } from '../../src/app/data/models';
import { SupabaseRepository } from '../../src/app/data/supabase/supabase-repository';
import { environment } from '../../src/environments/environment';
import { fullPlan, sorted } from './plan';
import { Ids, newIds, Row, TableCase, TABLES } from './rows';

process.loadEnvFile('.env.test.local');
const { supabaseUrl, supabaseKey } = environment;
if (!supabaseUrl || !supabaseKey) throw new Error('Fill in src/environments/environment.ts first.');

interface Person {
  db: SupabaseClient;
  id: string;
  ids: Ids;
}
const connect = () =>
  createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const visitor = connect();
let a: Person;
let b: Person;

// The app's own saving code, signed in as robot A instead of a person in a browser.
vi.mock('../../src/app/data/supabase/client', async (original) => ({
  ...(await original<object>()),
  supabase: async () => a.db,
}));

async function signIn(letter: 'A' | 'B'): Promise<Person> {
  const db = connect();
  const { data, error } = await db.auth.signInWithPassword({
    email: process.env[`ROBOT_${letter}_EMAIL`]!,
    password: process.env[`ROBOT_${letter}_PASSWORD`]!,
  });
  if (error) throw new Error(`Robot ${letter} could not sign in: ${error.message}`);
  return { db, id: data.user.id, ids: newIds() };
}

async function clear({ db, id }: Person): Promise<void> {
  // The other way round, so linked rows go first.
  for (const { name, owner } of [...TABLES].reverse())
    if (owner.delete) {
      const { error } = await db.from(name).delete().eq('user_id', id);
      if (error) throw new Error(`${name}: ${error.message}`);
    }
}

async function fill({ db, id, ids }: Person): Promise<void> {
  for (const { name, row, owner } of TABLES) {
    if (!owner.insert) continue;
    const { error } = await db.from(name).insert({ ...row(ids), user_id: id });
    // Today's activity stays from an earlier run, because nobody may delete it.
    if (error && !(name === 'activity_days' && error.code === '23505'))
      throw new Error(`${name}: ${error.message}`);
  }
}

const rowsOf = async ({ db, id }: Person, name: string): Promise<Row[]> => {
  const { data, error } = await db.from(name).select('*').eq('user_id', id);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data;
};

beforeAll(async () => {
  [a, b] = await Promise.all([signIn('A'), signIn('B')]);
  expect(a.id).not.toBe(b.id);
  await Promise.all([clear(a), clear(b)]);
  await Promise.all([fill(a), fill(b)]);
});
afterAll(async () => {
  if (a && b) await Promise.all([clear(a), clear(b)]);
});

describe.each(TABLES)('$name', (table: TableCase) => {
  const { name, row, change, owner: may } = table;

  it('user A cannot read, add, change or delete rows of user B', async () => {
    const before = await rowsOf(b, name);
    // Activity days of earlier test days stay, because nobody may delete them.
    if (may.delete) expect(before).toHaveLength(1);
    else if (may.insert) expect(before.length).toBeGreaterThan(0);
    expect(before.every((found) => found['user_id'] === b.id)).toBe(true);

    const read = await a.db.from(name).select('*');
    expect(read.error).toBeNull();
    expect(read.data!.filter((found) => found.user_id !== a.id)).toEqual([]);

    const added = await a.db.from(name).insert({ ...row(b.ids), user_id: b.id });
    expect(added.error?.code).toBe('42501');

    const changed = await a.db.from(name).update(change).eq('user_id', b.id);
    const removed = await a.db.from(name).delete().eq('user_id', b.id);
    expect(changed.error?.code).toBe(may.update ? undefined : '42501');
    expect(removed.error?.code).toBe(may.delete ? undefined : '42501');
    expect(await rowsOf(b, name)).toEqual(before);
  });

  it('a visitor who is not signed in can do nothing', async () => {
    const results = await Promise.all([
      visitor.from(name).select('*'),
      visitor.from(name).insert({ ...row(b.ids), user_id: b.id }),
      visitor.from(name).update(change).eq('user_id', b.id),
      visitor.from(name).delete().eq('user_id', b.id),
    ]);
    expect(results.map(({ error }) => error?.code)).toEqual(['42501', '42501', '42501', '42501']);
  });
});

it('the app saves a full plan, reads it back, changes it and clears it', async () => {
  await clear(a);
  const { error } = await a.db.from('profiles').insert({ consent_version: 'test' });
  expect(error).toBeNull();
  const app = new SupabaseRepository();
  const plan = fullPlan();
  await app.save(emptyData(), plan);
  const loaded = await app.load();
  expect(sorted(loaded)).toEqual(sorted(plan));

  const { life } = loaded;
  const changed = {
    ...loaded,
    life: { ...life, meals: life.meals.slice(1), notes: life.notes.slice(1) },
  };
  await app.save(loaded, changed);
  expect(sorted(await app.load())).toEqual(sorted(changed));
  await app.save(changed, emptyData());
  expect(await app.load()).toEqual(emptyData());
}, 60_000);

it('sign-in settings are right for a test project', async () => {
  const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
    headers: { apikey: supabaseKey },
  });
  const settings = await response.json();
  expect(settings.external.google, 'Google sign-in is on').toBe(true);
  expect(settings.external.email, 'Password sign-in for robots is on').toBe(true);
  expect(settings.external.anonymous_users, 'Anonymous sign-in is off').toBe(false);
  expect(settings.mailer_autoconfirm, 'New email accounts need confirmation').toBe(false);
});

describe('a stranger with the public key', () => {
  it('cannot make an account without Google', async () => {
    const stranger = connect();
    const email = `stranger-${crypto.randomUUID()}@example.com`;
    const made = await stranger.auth.signUp({ email, password: crypto.randomUUID() });
    expect(made.error).not.toBeNull();
    expect(made.data.user).toBeNull();
    const link = await stranger.auth.signInWithOtp({ email });
    expect(link.error).not.toBeNull();
    const nobody = await stranger.auth.signInAnonymously();
    expect(nobody.error).not.toBeNull();
    console.log('Refused with:', made.error?.message, '|', link.error?.message);
  });

  it('cannot upload a file', async () => {
    const { error } = await a.db.storage.createBucket('mine');
    expect(error).not.toBeNull();
    const upload = await a.db.storage.from('mine').upload('x.txt', 'x');
    expect(upload.error).not.toBeNull();
  });
});
