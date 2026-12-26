import { expect, test } from '@playwright/test';
import { CONSENT, fakeSupabase, signIn } from './fake-supabase';
import { openAt } from './helpers';

test.use({ viewport: { width: 1280, height: 860 } });

test('a holding is added, counted, changed, closed and removed with undo', async ({ page }) => {
  await openAt(page, '/money/own');
  const total = page.getByTestId('own-total');
  await expect(total).toHaveText('₹13,41,150');
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Add what I own' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Give it a name first.');
  await dialog.getByLabel('What is it?').fill('NPS from work');
  await dialog.getByLabel('Type').selectOption('NPS');
  await dialog.getByLabel('Worth today (₹)').fill('a lot');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Write what it is worth today');
  await dialog.getByLabel('Worth today (₹)').fill('58,850');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(total).toHaveText('₹14,00,000');
  // Its cost is unknown, so the gain does not change and the screen says so.
  await expect(page.getByText('3 things have no cost written down')).toBeVisible();

  const edit = page.getByRole('button', { name: 'Edit NPS from work' });
  await edit.click();
  await dialog.getByLabel('Closed or sold').check();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(total).toHaveText('₹13,41,150');
  await page.getByText('Closed or sold (1)').click();
  await edit.click();
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('NPS from work', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Closed or sold (1)')).toBeVisible();
});

test('units and a price give the value', async ({ page }) => {
  await openAt(page, '/money/own');
  await page.getByRole('button', { name: 'Edit Index fund SIP' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Price for one').fill('210.5');
  await expect(dialog.getByLabel('Worth today')).toHaveValue('2,82,491');
});

test('money in changes the value only when asked, and undo brings it back', async ({ page }) => {
  await openAt(page, '/money/own');
  const total = page.getByTestId('own-total');
  const dialog = page.getByRole('dialog');
  const note = async (change: boolean) => {
    await page.getByRole('button', { name: 'Note one' }).click();
    await dialog.getByLabel('Which one?').selectOption({ label: 'Savings account' });
    await dialog.getByLabel('Amount').fill('1000');
    if (change) await dialog.getByLabel('Also change what it is worth').check();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
  };
  await note(false);
  await expect(total).toHaveText('₹13,41,150');
  await note(true);
  await expect(total).toHaveText('₹13,42,150');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(total).toHaveText('₹13,41,150');
});

test('a deposit meant for a goal fills it, and shows on Today and in the week', async ({
  page,
}) => {
  await openAt(page, '/goals');
  const goal = page.locator('article, section, li').filter({ hasText: 'Emergency fund' }).first();
  await expect(goal).toContainText('₹1,12,000');
  await expect(goal).toContainText('Includes ₹50,000 from');
  await goal.getByRole('link', { name: /from what you own/ }).click();
  await page.getByRole('button', { name: 'Edit Rainy day deposit' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Matures on').fill('2026-12-26');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('link', { name: 'Today', exact: true }).first().click();
  await expect(page.getByText('matures tomorrow')).toBeVisible();
  await page.getByRole('link', { name: 'Week', exact: true }).first().click();
  await page.getByRole('button', { name: 'Open Rainy day deposit, which matures' }).first().click();
  await expect(dialog.getByLabel('What is it?')).toHaveValue('Rainy day deposit');
});

test('removing a goal keeps its deposit, and undo links it again', async ({ page }) => {
  await openAt(page, '/goals');
  await page.getByRole('button', { name: 'Edit Emergency fund' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove goal' }).click();
  await expect(page.getByText('Includes ₹50,000')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Includes ₹50,000')).toBeVisible();
});

test('four buckets follow what goes in them and the numbers given', async ({ page }) => {
  await openAt(page, '/money/buckets');
  const have = page.getByTestId('buckets-have');
  await expect(have).toHaveText('₹11.02 lakh');
  await page.getByLabel('Bucket for Savings account').selectOption('1');
  await expect(have).toHaveText('₹11.66 lakh');

  await page.getByText('Change the numbers').click();
  const spent = page.getByLabel('Spent in a month (₹)');
  await spent.fill('one lakh');
  await expect(page.getByRole('alert').first()).toContainText('Write a number from 0');
  await spent.fill('1,00,000');
  await page.getByRole('combobox', { name: /^Goal/ }).selectOption('30');
  await page.getByRole('button', { name: 'Save the numbers' }).click();
  await expect(page.getByText('of ₹3.6 crore set aside')).toBeVisible();

  await page.getByText('Living from them').click();
  await expect(page.getByText('5.6 months')).toBeVisible();

  await page.getByText('How would it have gone in the past?').click();
  await expect(page.getByTestId('replay')).toContainText('All spending would have been covered');
});

test('the SIP calculator answers at once', async ({ page }) => {
  await openAt(page, '/money/sip');
  const value = page.getByTestId('sip-value');
  await page.getByLabel('Yearly return you assume').fill('0');
  await expect(value).toHaveText('₹9 lakh');
  await page.getByLabel('To start with').fill('1,00,000');
  await expect(value).toHaveText('₹10 lakh');
  await page.getByLabel('For how many years').fill('99');
  await expect(page.getByRole('alert')).toContainText('from 1 to 50');
  await expect(value).toHaveText('₹10 lakh');
});

test('amounts can be hidden everywhere, and stay hidden', async ({ page }) => {
  await openAt(page, '/money/own');
  await page.getByRole('button', { name: 'Hide amounts' }).click();
  for (const path of ['/money/own', '/money', '/money/buckets', '/money/sip', '/today', '/goals']) {
    await page.goto(path);
    await expect(page.getByText('₹ •••').first()).toBeVisible();
    expect(await page.locator('main').innerText()).not.toMatch(/₹\s?\d/);
  }
  await page.goto('/money/own');
  await page.getByRole('button', { name: 'Hide amounts' }).click();
  await expect(page.getByTestId('own-total')).toHaveText('₹13,41,150');
});

test('search finds a holding and opens it', async ({ page }) => {
  await openAt(page, '/today');
  await page.getByRole('button', { name: 'Search' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox').fill('coin from amma');
  await dialog.getByRole('button', { name: /Coin from Amma/ }).click();
  await expect(page.getByLabel('What is it?')).toHaveValue('Coin from Amma');
  await expect(page).toHaveURL(/\/money\/own/);
});

test('an account keeps holdings, money in and out, and buckets', async ({ page }) => {
  const supabase = await fakeSupabase(page, CONSENT);
  await openAt(page, '/sign-in');
  await signIn(page);
  await expect(page).toHaveURL(/today|setup/);
  await page.goto('/money/own');
  const dialog = page.getByRole('dialog');
  // Works without a salary.
  await page.getByRole('button', { name: 'Add what I own' }).click();
  await dialog.getByLabel('What is it?').fill('Bank FD');
  await dialog.getByLabel('Worth today (₹)').fill('1,00,000');
  await dialog.getByLabel('Matures on').fill('2027-01-10');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Note one' }).click();
  await dialog.getByLabel('Which one?').selectOption({ label: 'Bank FD' });
  await dialog.getByLabel('Amount').fill('90000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('link', { name: 'Four Buckets' }).click();
  await page.getByLabel('Spent in a month (₹)').fill('40,000');
  await page.getByRole('button', { name: 'Show my buckets' }).click();
  await page.getByLabel('Bucket for Bank FD').selectOption('1');
  await expect(page.getByTestId('buckets-have')).toHaveText('₹1 lakh');

  await expect.poll(() => supabase.tables['bucket_plans']).toHaveLength(1);
  await expect.poll(() => supabase.tables['holdings']?.[0]?.['bucket']).toBe(1);
  expect(supabase.tables['holdings'][0]).toMatchObject({ value: 10_000_000, invested: null });
  expect(supabase.tables['holding_moves'][0]).toMatchObject({ kind: 'Put in', amount: 9_000_000 });
  await page.reload();
  await expect(page.getByTestId('buckets-have')).toHaveText('₹1 lakh');
});
