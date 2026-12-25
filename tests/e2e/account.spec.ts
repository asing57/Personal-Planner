import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { CONSENT, fakeSupabase, signIn, USER } from './fake-supabase';
import { openAt } from './helpers';

const audit = async (page: Page) =>
  (
    await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  ).violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]);

test('first sign-in asks for consent, then six short questions, and keeps the plan', async ({
  page,
}) => {
  const supabase = await fakeSupabase(page);
  await openAt(page, '/');
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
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
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
  // Only the version is sent. The database adds the person and the time.
  expect(supabase.saved).toEqual([{ consent_version: CONSENT }]);

  const next = page.getByRole('button', { name: 'Next question' });
  await page.getByLabel('Your name').fill('Asha');
  await next.click();
  await page.getByText('Read', { exact: true }).click();
  await next.click();
  await page.getByLabel('Goal', { exact: true }).fill('Emergency fund');
  await page.getByLabel('Amount needed').fill('150000');
  await page.getByLabel('Set aside each month').fill('10000');
  await next.click();
  await page.getByLabel('Salary day').fill('40');
  await next.click();
  await expect(page.getByRole('alert')).toHaveText('Enter a day from 1 to 31.');
  await page.getByLabel('Salary day').fill('1');
  await expect(page.getByText('1 Dec to 31 Dec').first()).toBeVisible();
  await next.click();
  await page.getByLabel('Monthly take-home pay').fill('80000');
  await page.getByLabel('Already spent this cycle').fill('6500');
  await expect(page.getByTestId('setup-amount')).toHaveText('₹63,500');
  await next.click();
  await page.getByRole('button', { name: '+ Rent' }).click();
  await page.getByLabel('Amount in ₹').fill('20000');
  await page.getByLabel('Due day').fill('5');
  await page.getByRole('button', { name: '+ Credit card' }).click();
  await page.getByLabel('Amount in ₹').nth(1).fill('12000');
  await page.getByLabel('Due day').nth(1).fill('28');
  await expect(page.getByTestId('setup-amount')).toHaveText('₹31,500');
  await page.getByRole('button', { name: 'See my plan' }).click();

  await expect(page.getByTestId('safe-amount')).toHaveText('₹31,500');
  // The rent of the 5th was paid before the app was opened, so the card is next.
  await expect(page.getByText('Credit card ₹12,000')).toBeVisible();
  await expect.poll(() => supabase.tables['habits']?.map((row) => row['name'])).toEqual(['Read']);
  await expect.poll(() => supabase.tables['goals']?.length).toBe(1);
  await expect.poll(() => supabase.tables['activity_days']).toEqual([{ day: '2026-12-25' }]);

  await page.reload();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹31,500');
  await expect(page.getByText(`Signed in as ${USER.email}`)).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await expect(page.getByLabel('Name')).toHaveValue('Asha');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
  // Nothing of the plan stays on a shared computer.
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/Emergency|asha/i);
});

/** Signs in to an account that has agreed and has a small plan. */
async function openPlan(page: Page) {
  const supabase = await fakeSupabase(page, CONSENT);
  Object.assign(supabase.profile, { name: 'Asha', salary_day: 1, take_home: 8_000_000 });
  supabase.tables['tasks'] = [
    { id: 't1', title: 'Pay the plumber', due_date: '2026-12-25', done: false },
  ];
  await openAt(page, '/sign-in');
  await signIn(page);
  await expect(page.getByText('Pay the plumber')).toBeVisible();
  return supabase;
}

test('changes are saved, and a failed save is shown and repeated', async ({ page }) => {
  const supabase = await openPlan(page);
  const box = page.getByRole('checkbox', { name: 'Pay the plumber' });
  await box.check();
  await expect.poll(() => supabase.tables['tasks'][0]['done']).toBe(true);

  supabase.failSaving = true;
  await box.uncheck();
  await expect(page.getByText('Your last changes are not saved yet.')).toBeVisible();
  await expect(box).not.toBeChecked();
  supabase.failSaving = false;
  await page.clock.fastForward(16_000);
  await expect(page.getByText('Your last changes are not saved yet.')).toBeHidden();
  await expect.poll(() => supabase.tables['tasks'][0]['done']).toBe(false);

  await page.getByRole('button', { name: 'Edit Pay the plumber' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect.poll(() => supabase.tables['tasks']).toEqual([]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect
    .poll(() => supabase.tables['tasks'].map((row) => row['title']))
    .toEqual(['Pay the plumber']);
});

test('daily life is saved to the account and is still there after a reload', async ({ page }) => {
  const supabase = await openPlan(page);
  const rows = (table: string) => supabase.tables[table] ?? [];
  const dialog = page.getByRole('dialog');
  const go = (name: string) =>
    page.locator('aside').getByRole('link', { name, exact: true }).click();

  await go('Habits');
  await page.getByRole('button', { name: 'Add a habit' }).first().click();
  await dialog.getByLabel('Habit', { exact: true }).fill('Read');
  await dialog.getByLabel('How many').fill('20');
  await dialog.getByLabel('Of what').fill('pages');
  await dialog.getByRole('button', { name: 'Save habit' }).click();
  await page.getByRole('button', { name: 'Add 5 pages: Read' }).click();
  await expect.poll(() => rows('habit_amounts').map((row) => row['amount'])).toEqual([5]);
  expect(rows('habits')[0]).toMatchObject({ name: 'Read', target: 20, unit: 'pages' });

  await go('Health');
  await page.getByRole('button', { name: 'Drank one' }).click();
  await expect
    .poll(() => rows('health_logs'))
    .toEqual([{ kind: 'water', log_date: '2026-12-25', amount: 1 }]);

  await go('Meals');
  await page.getByLabel('Add to the shopping list').fill('Curd, Bananas');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => rows('shopping_items').map((row) => row['aisle']))
    .toEqual(['Dairy', 'Vegetables and fruit']);
  await page.getByLabel('Dinner').fill('Khichdi');
  await page.keyboard.press('Tab');
  await expect.poll(() => rows('meals').map((row) => row['text'])).toEqual(['Khichdi']);

  await go('Notes');
  await page.getByRole('button', { name: 'Write a note' }).first().click();
  await dialog.getByLabel('Title').fill('Wifi');
  await dialog.getByLabel('Note', { exact: true }).fill('Behind the TV');
  await dialog.getByRole('button', { name: 'Save note' }).click();
  await expect.poll(() => rows('notes').map((row) => row['text'])).toEqual(['Behind the TV']);

  await page.reload();
  await expect(page.getByText('Behind the TV')).toBeVisible();
  await go('Meals');
  await expect(page.getByLabel('Dinner')).toHaveValue('Khichdi');
  await expect(page.getByText('Bananas')).toBeVisible();
  await go('Habits');
  await expect(page.getByText('5 of 20 pages')).toBeVisible();

  await go('Notes');
  await page.getByRole('button', { name: 'Edit Wifi' }).click();
  await dialog.getByRole('button', { name: 'Remove note' }).click();
  await expect.poll(() => rows('notes')).toEqual([]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => rows('notes')).toHaveLength(1);
});

test('a new version of the app can open a copy kept by an older one', async ({ page }) => {
  const supabase = await openPlan(page);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('payday-plan')))
    .toContain('Pay the plumber');
  await page.evaluate(() => {
    const copy = JSON.parse(localStorage.getItem('payday-plan')!);
    delete copy.data.life;
    localStorage.setItem('payday-plan', JSON.stringify(copy));
  });
  supabase.down = true;
  await page.reload();
  await expect(page.getByText('Pay the plumber')).toBeVisible({ timeout: 15_000 });
});

test('an unreachable account shows the last plan, read-only', async ({ page }) => {
  const supabase = await openPlan(page);
  await expect
    .poll(() => page.evaluate(() => JSON.stringify(localStorage)))
    .toContain('Pay the plumber');
  supabase.down = true;
  await page.reload();
  await expect(page.getByText('Pay the plumber')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Your account cannot be reached.')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('checkbox', { name: 'Pay the plumber' }).click();
  await expect(page.getByRole('checkbox', { name: 'Pay the plumber' })).not.toBeChecked();
});

test('someone can take their data and delete their account', async ({ page }) => {
  const supabase = await openPlan(page);
  await page.getByRole('link', { name: 'Settings' }).first().click();
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download everything' }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe('personal-planner-2026-12-25.json');
  const text = Buffer.concat(await (await file.createReadStream()).toArray()).toString();
  expect(JSON.parse(text).tasks[0].title).toBe('Pay the plumber');

  await page.getByRole('button', { name: 'Delete my account' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Delete my account' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Type the word delete');
  expect(supabase.functions).toEqual([]);
  await dialog.getByLabel('Type delete to confirm').fill('delete');
  await dialog.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
  expect(supabase.functions).toEqual([['delete-account', { confirm: 'delete' }]]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/plumber|asha/i);
});

test('buying asks the server, and a refusal is explained', async ({ page }) => {
  const supabase = await openPlan(page);
  await page.route('https://checkout.razorpay.com/**', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'window.Razorpay = class {}' }),
  );
  await page.goto('/pricing');
  await page.getByRole('button', { name: 'Pay ₹299' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be confirmed');
  // Only the name of the offer is sent, never a price.
  expect(supabase.functions).toEqual([['create-order', { offer: 'lifetime' }]]);
});

test('a person who does not agree is signed out and nothing is saved', async ({ page }) => {
  const supabase = await fakeSupabase(page);
  await openAt(page, '/sign-in');
  await signIn(page);
  await page.getByRole('button', { name: 'Do not agree, sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in to keep your own plan' })).toBeVisible();
  expect(supabase.saved).toEqual([]);
});

test('a newer notice asks again', async ({ page }) => {
  await fakeSupabase(page, 'an older notice');
  await openAt(page, '/sign-in');
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Before you start: your data' })).toBeVisible();
});

test('a failed account check can be tried again', async ({ page }) => {
  const supabase = await fakeSupabase(page, CONSENT);
  supabase.failConsent = true;
  await openAt(page, '/sign-in');
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Your account did not load' })).toBeVisible({
    timeout: 15_000,
  });
  supabase.failConsent = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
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
    test.slow(); // Nine full accessibility checks.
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
