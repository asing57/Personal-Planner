import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { openAt } from './helpers';

const SUPABASE = 'http://localhost:4399';
const USER = { id: '11111111-1111-1111-1111-111111111111', email: 'asha@example.com' };

/** Stands in for Supabase, so these tests need no account and no internet. */
async function fakeSupabase(page: Page, consent: string | null = null) {
  const state = { consent, failConsent: false, saved: [] as unknown[] };
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = [
    part({ alg: 'HS256', typ: 'JWT' }),
    part({ sub: USER.id, role: 'authenticated', exp: 4_000_000_000 }),
    'signature',
  ].join('.');
  await page.route(`${SUPABASE}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const reply = (json: unknown, status = 200) =>
      route.fulfill({
        status,
        json,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      });
    if (request.method() === 'OPTIONS') return reply({});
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
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
    if (url.pathname === '/auth/v1/authorize')
      return route.fulfill({ contentType: 'text/html', body: '<h1>Google</h1>' });
    if (url.pathname === '/rest/v1/profiles') {
      if (state.failConsent) return reply({ message: 'down' }, 500);
      if (request.method() === 'GET')
        return reply(state.consent ? [{ consent_version: state.consent }] : []);
      state.saved.push(request.postDataJSON());
      state.consent = request.postDataJSON().consent_version;
      return reply(null, 201);
    }
    return reply({ message: 'not expected' }, 404);
  });
  return state;
}

async function signIn(page: Page, password = 'right'): Promise<void> {
  await page.getByRole('button', { name: 'Use a test account' }).click();
  await page.getByLabel('Email').fill(USER.email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in with test account' }).click();
}

const audit = async (page: Page) =>
  (
    await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  ).violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]);

test('first sign-in asks for consent before anything else, and remembers it', async ({ page }) => {
  const supabase = await fakeSupabase(page);
  await openAt(page, '/today');
  await page.getByRole('link', { name: 'Sign in' }).click();
  await signIn(page);

  await expect(page.getByRole('heading', { name: 'Before you start: your data' })).toBeVisible();
  await expect(page.getByText('Draft, needs lawyer review')).toBeVisible();
  await expect(page.getByRole('navigation')).toBeHidden();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('button', { name: 'Agree and continue' }).click();
  await expect(page.getByText('Tick the box to agree')).toBeVisible();
  expect(supabase.saved).toEqual([]);

  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Agree and continue' }).click();
  await expect(page.getByTestId('safe-amount')).toBeVisible();
  // Only the version is sent. The database adds the person and the time.
  expect(supabase.saved).toEqual([{ consent_version: '2026-12-25-draft' }]);

  await page.reload();
  await expect(page.getByText(`Signed in as ${USER.email}`)).toBeVisible();
  await expect(page.getByTestId('safe-amount')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('a person who does not agree is signed out and nothing is saved', async ({ page }) => {
  const supabase = await fakeSupabase(page);
  await openAt(page, '/sign-in');
  await signIn(page);
  await page.getByRole('button', { name: 'Do not agree, sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  expect(supabase.saved).toEqual([]);
});

test('a newer notice asks again', async ({ page }) => {
  await fakeSupabase(page, 'an older notice');
  await openAt(page, '/sign-in');
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Before you start: your data' })).toBeVisible();
});

test('a failed account check can be tried again', async ({ page }) => {
  const supabase = await fakeSupabase(page, '2026-12-25-draft');
  supabase.failConsent = true;
  await openAt(page, '/sign-in');
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Your account did not load' })).toBeVisible({
    timeout: 15_000,
  });
  supabase.failConsent = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('safe-amount')).toBeVisible();
});

test('a wrong password is explained', async ({ page }) => {
  await fakeSupabase(page);
  await openAt(page, '/sign-in');
  await signIn(page, 'wrong');
  await expect(page.getByRole('alert')).toContainText('Check the email, password');
});

test('Google sign-in leaves with a one-time code challenge and comes back here', async ({
  page,
}) => {
  await fakeSupabase(page);
  await openAt(page, '/sign-in');
  const leaving = page.waitForRequest(/authorize/);
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  const query = new URL((await leaving).url()).searchParams;
  expect(query.get('provider')).toBe('google');
  expect(query.get('redirect_to')).toBe('http://localhost:4300/sign-in');
  expect(query.get('code_challenge')).toBeTruthy();
});

test('a cancelled Google sign-in is explained', async ({ page }) => {
  await fakeSupabase(page);
  await openAt(page, '/sign-in?error=access_denied&error_description=x');
  await expect(page.getByRole('alert')).toHaveText('Sign-in was cancelled. Nothing has changed.');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`sign-in and consent fit and meet WCAG AA in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await fakeSupabase(page);
    await openAt(page, '/sign-in');
    const check = async (name: string) => {
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 860 });
        const path = `test-results/screens/${name}-${width}-${scheme}.png`;
        await page.screenshot({ path, fullPage: true });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBe(0);
        expect(await audit(page)).toEqual([]);
      }
    };
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await check('sign-in');
    await signIn(page);
    await expect(page.getByRole('checkbox')).toBeVisible();
    await check('consent');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Agree and continue' }).click();
    await expect(page.getByText('Signed in as')).toBeVisible();
    await check('signed-in');
  });
}
