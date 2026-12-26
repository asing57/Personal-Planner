import { expect, test } from '@playwright/test';
import { FOOD, MONEY, openAt, PAGES } from './helpers';

test.describe('installed app', () => {
  test.use({ serviceWorkers: 'allow' });
  test('opens without a connection after the first visit', async ({ page, context }) => {
    await page.goto('/today');
    await expect(page.getByTestId('safe-amount')).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Ready once every file of the app is kept on the device.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const { assetGroups } = await (await fetch('/ngsw.json')).json();
            const names = (await caches.keys()).filter((name) => name.includes('app:cache'));
            const kept = await Promise.all(names.map(async (n) => (await caches.open(n)).keys()));
            return assetGroups[0].urls.length - kept.flat().length;
          }),
        { timeout: 15_000 },
      )
      .toBeLessThanOrEqual(0);
    await context.setOffline(true);
    await page.goto('/money');
    await expect(page.getByRole('heading', { name: 'Money', exact: true })).toBeVisible();
    await expect(page.getByText('You are offline.')).toBeVisible();
  });
});

test('the app can be installed', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/today' });
  for (const icon of manifest.icons) {
    const response = await request.get(`/${icon.src}`);
    expect(response.headers()['content-type']).toBe('image/png');
  }
});

test('every page is sent with strict security headers', async ({ request }) => {
  const headers = (await request.get('/today')).headers();
  const policy = headers['content-security-policy'];
  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain("frame-ancestors 'none'");
  const scripts = policy.split('; ').find((part) => part.startsWith('script-src'))!;
  expect(scripts).not.toMatch(/unsafe|\*/);
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['strict-transport-security']).toContain('max-age=31536000');
});

test('no screen needs anything the security rules block', async ({ page }) => {
  test.slow(); // Opens every screen, one after the other.
  const problems: string[] = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(error.message));
  const screens = [
    ...PAGES,
    ...MONEY.map((part) => `money/${part}`),
    ...FOOD.map((part) => `meals/${part}`),
    'settings',
    'setup',
    'pricing',
  ];
  for (const path of ['/', ...screens.map((name) => `/${name}`)]) await openAt(page, path);
  expect(problems).toEqual([]);
});

test('text typed by a person is never run as code', async ({ page }) => {
  await openAt(page, '/week');
  await page.keyboard.press('n');
  await page.keyboard.type('<img src=x onerror="document.title=1"> <script>1</script>');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('week-grid')).toContainText('<img src=x');
  expect(await page.locator('main img').count()).toBe(0);
  expect(await page.title()).toBe('Week | Planora');
});

test('the landing page pictures load', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAt(page, '/');
  for (const picture of await page.locator('figure img').all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(300);
  }
  await page.screenshot({ path: 'test-results/screens/landing-pictures.png' });
});
