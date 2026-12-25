import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Runs the real migration files in a small in-memory PostgreSQL, so no Docker is needed. */
export async function openDatabase(users: string[]): Promise<PGlite> {
  const db = new PGlite();
  // The parts of Supabase that the migrations rely on. Old, generous default access is switched on
  // on purpose, to prove that the migrations take it away.
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_app_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public
      grant all on tables to anon, authenticated, service_role;
  `);
  for (const user of users) await db.query('insert into auth.users (id) values ($1)', [user]);
  const folder = join(process.cwd(), 'supabase/migrations');
  for (const file of readdirSync(folder).sort())
    await db.exec(readFileSync(join(folder, file), 'utf8'));
  return db;
}
