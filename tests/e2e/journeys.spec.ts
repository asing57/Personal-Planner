import { expect, Locator, Page, test } from '@playwright/test';
import { openAt } from './helpers';

test.use({ viewport: { width: 1280, height: 860 } });

test('safe to spend shows the full sum, and paying a bill does not change it', async ({ page }) => {
  await openAt(page, '/');
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,500');
  await page.getByText('See the full sum').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('−₹43,000');
  await expect(dialog.getByTestId('sum-total')).toHaveText('₹20,500');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.getByRole('checkbox', { name: /Credit card/ }).check();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,500');
  await expect(page.getByText('House rent')).toBeVisible();
});

test('finishing things lifts the kite', async ({ page }) => {
  await openAt(page, '/today');
  const height = async () => {
    const transform = await page.getByTestId('kite').getAttribute('transform');
    return Number(/translate\(\S+ (\S+)\)/.exec(transform!)![1]);
  };
  const before = await height();
  await page.getByRole('checkbox', { name: 'Book the car service' }).check();
  await expect.poll(height).toBeLessThan(before - 3);
  await expect(page.getByTestId('day-progress')).toHaveText('3 of 6 done today');
});

test('a removed task can be brought back in the same place', async ({ page }) => {
  await openAt(page, '/today');
  const tasks = page.locator('app-task-row');
  await page.getByRole('button', { name: 'Remove Book the car service' }).click();
  await expect(tasks).toHaveCount(2);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(tasks).toHaveCount(3);
  await expect(tasks.nth(1)).toContainText('Book the car service');
});

/** Opens quick add with the N key and types one line. */
async function typeLine(page: Page, line: string): Promise<Locator> {
  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('textbox').first()).toBeFocused();
  await page.keyboard.type(line);
  return dialog;
}

test('typing an expense lowers safe to spend', async ({ page }) => {
  await openAt(page, '/today');
  const dialog = await typeLine(page, 'Spent 450 lunch');
  await expect(dialog.getByTestId('understood')).toHaveText('Expense, ₹450, Food, Today');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,050');
  await expect(page.getByText('Expense added')).toBeVisible();
  await page.clock.fastForward(6500);
  await expect(page.getByText('Expense added')).toBeHidden();
});

test('overspending is stated plainly', async ({ page }) => {
  await openAt(page, '/today');
  await typeLine(page, 'Bought laptop 22800');
  await page.keyboard.press('Enter');
  await expect(page.getByText('You have overspent by')).toBeVisible();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹2,300');
});

test('typing an event puts it in the week, and it can be undone', async ({ page }) => {
  await openAt(page, '/week');
  const dialog = await typeLine(page, 'Physio tomorrow 7am 45 min');
  await expect(dialog.getByTestId('understood')).toHaveText('Event, Tomorrow, 7 am, 45 minutes');
  await dialog.getByRole('button', { name: 'Add event' }).click();
  await expect(page.getByTestId('week-grid')).toContainText('Physio');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('week-grid')).not.toContainText('Physio');
});

test('a new monthly bill counts from its first due date, not before', async ({ page }) => {
  await openAt(page, '/today');
  const dialog = await typeLine(page, 'Parking 1800 on 5th every month');
  await expect(dialog.getByTestId('understood')).toContainText('first due 5 Jan 2027');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Bill added, first due 5 Jan')).toBeVisible();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,500');
  await page.getByRole('link', { name: 'Week' }).click();
  await page.getByRole('button', { name: 'Following week' }).click();
  await page.getByRole('button', { name: 'Following week' }).click();
  await expect(page.getByTestId('week-grid')).toContainText('Parking');
});

test('a bill due this cycle counts at once, without card spending already logged', async ({
  page,
}) => {
  await openAt(page, '/today');
  const dialog = await typeLine(page, 'Second credit card 5000 on 30th every month');
  await dialog.getByLabel('Already logged in ₹').fill('2,000');
  await dialog.getByRole('button', { name: 'Add bill' }).click();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹17,500');
});

test('an unclear line says why, and can be corrected before saving', async ({ page }) => {
  await openAt(page, '/today');
  const dialog = await typeLine(page, 'Lunch 450');
  await expect(dialog.getByTestId('understood')).toHaveText('Task, Today');
  await expect(dialog.getByText('Saved as a plain task unless you change it')).toBeVisible();
  await dialog.getByText('Expense', { exact: true }).click();
  await expect(dialog.getByLabel('Name')).toHaveValue('Lunch');
  await expect(dialog.getByLabel('Amount in ₹')).toHaveValue('450');
  await dialog.getByLabel('Amount in ₹').fill('abc');
  await dialog.getByRole('button', { name: 'Add expense' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Enter an amount');
  await dialog.getByLabel('Amount in ₹').fill('1,250');
  await expect(dialog.getByLabel('Amount in ₹')).toHaveValue('1,250');
  await dialog.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹19,250');
});

test('clear your head reviews many lines, then saves and undoes them together', async ({
  page,
}) => {
  await openAt(page, '/today');
  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Clear your head/ }).click();
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await dialog
    .getByRole('textbox')
    .fill('- Call mom\n- Dentist Tue 4pm\n- Spent 450 lunch\n\n- Dinner 900\n- Old idea');
  // Closing by accident does not lose the list.
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('heading', { name: 'Clear your head', includeHidden: true }),
  ).toHaveCount(0);
  await page.keyboard.press('n');
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await dialog.getByRole('button', { name: 'Review before saving' }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(5);
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,500');

  await dialog.getByRole('checkbox', { name: /Old idea/ }).uncheck();
  await dialog.getByRole('button', { name: 'Change - Dinner 900' }).click();
  await dialog.getByText('Expense', { exact: true }).click();
  await dialog.getByLabel('Amount in ₹').fill('');
  await dialog.getByRole('button', { name: 'Add 4 things' }).click();
  await expect(dialog.getByRole('alert')).toContainText('One line needs a correction');
  await dialog.getByLabel('Amount in ₹').fill('900');
  await dialog.getByRole('button', { name: 'Add 4 things' }).click();

  await expect(page.getByText('4 things added')).toBeVisible();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹19,150');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,500');
});

test('offline, quick add keeps what was typed', async ({ page, context }) => {
  await openAt(page, '/today');
  const dialog = await typeLine(page, 'Spent 450 lunch');
  await context.setOffline(true);
  await page.keyboard.press('Enter');
  await expect(dialog.getByLabel('Type it the way you would say it')).toHaveValue(
    'Spent 450 lunch',
  );
  await expect(dialog.getByRole('alert')).toContainText('You are offline');
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,500');
});

test('a goal step can be sent to this week', async ({ page }) => {
  await openAt(page, '/goals');
  await expect(page.getByText('Gym 75 of 150')).toBeVisible();
  await page.getByRole('button', { name: 'Add to this week: Book train tickets' }).click();
  await expect(page.getByText('Step added to tomorrow')).toBeVisible();
  await page.getByRole('link', { name: 'Week' }).click();
  await expect(page.getByTestId('week-grid')).toContainText('Book train tickets');
});

test('the Sunday review moves unfinished tasks to next week', async ({ page }) => {
  await openAt(page, '/week');
  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.getByRole('heading', { name: 'What got done' })).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  // 21 to 25 Dec: 420 + 160 + 1,840 + 500
  await expect(page.getByRole('dialog')).toContainText('₹2,920');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('dialog').getByRole('checkbox', { name: 'Renew bike insurance' }).uncheck();
  await page.getByRole('button', { name: 'Finish review' }).click();
  await expect(page.getByText('3 tasks moved to next Monday')).toBeVisible();
  await page.getByRole('button', { name: 'Following week' }).click();
  await expect(page.getByTestId('week-grid')).toContainText('Book the car service');
  await expect(page.getByTestId('week-grid')).not.toContainText('Renew bike insurance');
});

test('sample data can be cleared and restored', async ({ page }) => {
  await openAt(page, '/money');
  await page.getByRole('button', { name: 'Clear sample data' }).click();
  await expect(page.getByText('Money needs your salary date')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: 'Bills and EMIs' })).toBeVisible();
});

test('offline is read-only and says so', async ({ page, context }) => {
  await openAt(page, '/today');
  await context.setOffline(true);
  await expect(page.getByText('You are offline.')).toBeVisible();
  const box = page.getByRole('checkbox', { name: 'Book the car service' });
  await box.click();
  await expect(box).not.toBeChecked();
  await expect(page.getByText('this change was not saved')).toBeVisible();
});

test('a failed load explains itself', async ({ page }) => {
  await openAt(page, '/today?state=error');
  await expect(page.getByRole('heading', { name: 'Your plan did not load' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
