import { Page } from '@playwright/test';

export const SUPABASE = 'http://localhost:4399';
export const USER = { id: '11111111-1111-1111-1111-111111111111', email: 'asha@example.com' };
export const CONSENT = '2026-12-26-draft-5';
type Row = Record<string, unknown>;

/**
 * Stands in for Supabase, so browser tests need no account and no internet. It keeps rows in
 * memory between reloads. The real rules are tested against real migrations in tests/security.
 */
export async function fakeSupabase(page: Page, consent: string | null = null) {
  const state = {
    consent,
    failConsent: false,
    failSaving: false,
    down: false,
    saved: [] as unknown[],
    functions: [] as [string, unknown][],
    tables: {} as Record<string, Row[]>,
    profile: { name: '', salary_day: null, take_home: null, planned_savings: 0 } as Row,
  };
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = [
    part({ alg: 'HS256', typ: 'JWT' }),
    part({ sub: USER.id, role: 'authenticated', exp: 4_000_000_000 }),
    'signature',
  ].join('.');

  await page.route(`${SUPABASE}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
    };
    const reply = (json: unknown, status = 200) => route.fulfill({ status, json, headers });
    if (state.down) return route.abort();
    if (method === 'OPTIONS') return reply({});
    if (url.pathname === '/auth/v1/token') {
      if (request.postDataJSON().password !== 'right')
        return reply({ code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      return reply({
        access_token: token,
        refresh_token: 'refresh',
        token_type: 'bearer',
        expires_in: 3600,
        user: { ...USER, aud: 'authenticated', app_metadata: {}, user_metadata: {} },
      });
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/authorize')
      return route.fulfill({ contentType: 'text/html', body: '<h1>Google</h1>' });

    const called = /^\/functions\/v1\/(.+)$/.exec(url.pathname)?.[1];
    if (called) {
      state.functions.push([called, request.postDataJSON()]);
      return reply(
        called === 'delete-account' ? { deleted: true } : { error: 'off' },
        called === 'delete-account' ? 200 : 403,
      );
    }

    const table = /^\/rest\/v1\/(\w+)$/.exec(url.pathname)?.[1];
    if (!table) return reply({ message: 'not expected' }, 404);
    if (table === 'profiles') {
      if (state.failConsent) return reply({ message: 'down' }, 500);
      if (method === 'GET')
        return reply(state.consent ? [{ ...state.profile, consent_version: state.consent }] : []);
      if (method === 'POST') {
        state.saved.push(request.postDataJSON());
        state.consent = request.postDataJSON().consent_version;
        return reply(null, 201);
      }
    }
    if (method !== 'GET' && state.failSaving) return reply({ message: 'down' }, 500);
    if (table === 'profiles') {
      Object.assign(state.profile, request.postDataJSON());
      return reply(null, 204);
    }

    const rows = (state.tables[table] ??= []);
    if (method === 'POST') {
      const key = url.searchParams.get('on_conflict')!.split(',');
      for (const row of [request.postDataJSON()].flat() as Row[]) {
        const old = rows.find((item) => key.every((name) => item[name] === row[name]));
        if (old) Object.assign(old, row);
        else rows.push(row);
      }
      return reply(null, 201);
    }
    if (method === 'DELETE') {
      const tests = [...url.searchParams].map(([name, value]) => {
        const list = value.startsWith('in.')
          ? value
              .slice(4, -1)
              .split(',')
              .map((item) => item.replaceAll('"', ''))
          : [value.replace(/^eq\./, '')];
        return (row: Row) => list.includes(String(row[name]));
      });
      state.tables[table] = rows.filter((row) => !tests.every((test) => test(row)));
      return reply(null, 204);
    }
    return reply(rows);
  });
  return state;
}

export async function signIn(page: Page, password = 'right'): Promise<void> {
  await page.getByRole('button', { name: 'Use a test account' }).click();
  await page.getByLabel('Email').fill(USER.email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in with test account' }).click();
}
