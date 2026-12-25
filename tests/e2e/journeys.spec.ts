import AxeBuilder from '@axe-core/playwright';
import { expect, Locator, Page, test } from '@playwright/test';
import { openAt } from './helpers';

test.use({ viewport: { width: 1280, height: 860 } });

test('safe to spend shows the full sum, and paying a bill does not change it', async ({ page }) => {
  await openAt(page, '/');
  await page.getByRole('link', { name: 'Try with sample data' }).click();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹20,500');
  await page.getByRole('link', { name: 'Money', exact: true }).first().click();
  await expect(page.locator('app-sum-breakdown')).toContainText('−₹43,000');
  await expect(page.getByTestId('sum-total')).toHaveText('₹20,500');
  await page.getByRole('checkbox', { name: /Credit card/ }).check();
  await expect(page.getByTestId('sum-total')).toHaveText('₹20,500');
});

test('finishing a thing flies its kite', async ({ page }) => {
  await openAt(page, '/today');
  const up = page.locator('[data-kite="up"]');
  await expect(up).toHaveCount(4);
  await page.getByRole('checkbox', { name: 'Book the car service' }).check();
  await expect(up).toHaveCount(5);
  await expect(page.getByTestId('day-progress')).toContainText('5 of 11 done today');
});

test('a counted habit fills up and is done at its target', async ({ page }) => {
  await openAt(page, '/today');
  const water = page.locator('app-habit-tile').filter({ hasText: 'Drink water' });
  const more = water.getByRole('button', { name: /^Add 1 glasses/ });
  await expect(water).toContainText('5 of 8 glasses');
  for (let i = 0; i < 3; i++) await more.click();
  await expect(water).toContainText('8 of 8 glasses');
  await expect(water.getByRole('checkbox')).toBeChecked();
  await expect(page.getByTestId('day-progress')).toContainText('5 of 11 done today');
  // The same glass of water is shown under Health.
  await page.getByRole('link', { name: 'Health', exact: true }).click();
  await expect(page.locator('section', { hasText: 'Drank one' })).toContainText('8');
});

test('the shopping list takes a line, ticks it and clears it', async ({ page }) => {
  await openAt(page, '/meals');
  await page.getByLabel('Add to the shopping list').fill('Milk, 1 litre');
  await page.keyboard.press('Enter');
  const milk = page.getByRole('checkbox', { name: /Milk, 1 litre/ });
  await milk.check();
  await page.getByRole('button', { name: 'Clear what is bought' }).click();
  await expect(milk).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(milk).toBeChecked();
});

test('people, chores and notes can be added, and removing offers undo', async ({ page }) => {
  await openAt(page, '/people');
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Add a person' }).click();
  await dialog.locator('button.btn').first().click();
  await expect(dialog.getByRole('alert')).toContainText('Fill in “Name” first');
  await dialog.getByLabel('Name').fill('Kabir');
  await dialog.locator('button.btn').first().click();
  await expect(page.getByRole('heading', { name: 'Kabir' })).toBeVisible();

  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'Add a chore' }).click();
  await dialog.getByLabel('Chore').fill('Dust the fans');
  await dialog.locator('button.btn').first().click();
  await expect(page.getByRole('checkbox', { name: /Dust the fans/ })).toBeVisible();

  await page.getByRole('link', { name: 'Notes', exact: true }).click();
  const note = page.getByRole('button', { name: 'Edit Gift ideas for Priya' });
  await note.click();
  await dialog.getByRole('button', { name: 'Remove note' }).click();
  await expect(note).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(note).toBeVisible();
});

test('a colour theme can be chosen, and is remembered', async ({ page }) => {
  await openAt(page, '/today');
  await page.getByRole('button', { name: 'Colours' }).click();
  await page.getByRole('dialog').getByText('Jacaranda').click();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'jacaranda');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'jacaranda');
});

test('a removed task can be brought back in the same place', async ({ page }) => {
  await openAt(page, '/today');
  const tasks = page.locator('app-task-row');
  await page.getByRole('button', { name: 'Edit Book the car service' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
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
  await page.clock.fastForward(20_500);
  await expect(page.getByText('Expense added')).toBeHidden();
});

test('overspending is stated plainly', async ({ page }) => {
  await openAt(page, '/today');
  await typeLine(page, 'Bought laptop 22800');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Overspent by')).toBeVisible();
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

test('a task can be moved to another day', async ({ page }) => {
  await openAt(page, '/today');
  await page.getByRole('button', { name: 'Edit Send leave request to Farhan' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Save it as')).toBeHidden();
  await dialog.getByLabel('Name').fill('Send leave request');
  await dialog.getByLabel('Day').fill('2026-12-27');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('app-task-row')).toHaveCount(2);
  await page.getByRole('link', { name: 'Week' }).click();
  await expect(page.getByTestId('week-grid')).toContainText('Send leave request');
});

test('tasks left from earlier can be moved to today, and back', async ({ page }) => {
  await openAt(page, '/today');
  await page.getByRole('button', { name: 'Move to today' }).click();
  await expect(page.getByText('left from earlier')).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('left from earlier')).toBeVisible();
});

test('a different pay for this cycle changes the amount', async ({ page }) => {
  await openAt(page, '/money');
  await page.getByRole('button', { name: 'Change pay for this cycle' }).click();
  await page.getByLabel('Take-home pay this cycle').fill('90,000');
  await page.getByRole('button', { name: 'Save for this cycle' }).click();
  await expect(page.getByTestId('sum-total')).toHaveText('₹30,500');
});

test('habits and goals can be added, up to the limits', async ({ page }) => {
  await openAt(page, '/today');
  for (const name of ['Stretch', 'Floss', 'Sketch', 'No phone in bed']) {
    await page.getByRole('button', { name: 'Add a habit' }).click();
    await page.getByRole('dialog').getByLabel('Habit', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Save habit' }).click();
  }
  await expect(page.locator('app-habit-tile')).toHaveCount(12);
  await expect(page.getByRole('button', { name: 'Add a habit' })).toBeHidden();

  await page.getByRole('link', { name: 'Goals' }).click();
  await page.getByRole('button', { name: 'Add a goal' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Goal', { exact: true }).fill('New laptop');
  await dialog.getByLabel('Saved so far').fill('5000');
  await dialog.getByRole('button', { name: 'Save goal' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Enter the amount needed');
  await dialog.getByLabel('Amount needed').fill('60000');
  await dialog.getByRole('button', { name: 'Add a step' }).click();
  await dialog.getByRole('textbox', { name: 'Step 1' }).fill('Compare three models');
  await dialog.getByRole('button', { name: 'Save goal' }).click();
  await expect(page.getByText('Compare three models')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a goal' })).toBeHidden();
});

test('search finds things in every screen and opens them', async ({ page }) => {
  await openAt(page, '/today');
  await page.keyboard.press('/');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('zzz');
  await expect(dialog.getByText('Nothing matches')).toBeVisible();
  await dialog.getByRole('searchbox').fill('insur');
  await dialog.getByRole('button', { name: /Renew bike insurance/ }).click();
  await expect(page).toHaveURL(/week/);
  await expect(page.getByRole('heading', { name: 'Edit task' })).toBeVisible();
  await expect(page.getByLabel('Name')).toHaveValue('Renew bike insurance');
});

test('the landing page answers with the real rules', async ({ page }) => {
  await openAt(page, '/');
  await expect(page.getByTestId('demo-amount')).toHaveText('₹23,500');
  await page.getByLabel('Spent so far').fill('10000');
  await expect(page.getByTestId('demo-amount')).toHaveText('₹20,000');
  await page.getByLabel('Try a line of your own').fill('Rent 18000 on 5th every month');
  await expect(page.getByTestId('demo-understood')).toContainText('Monthly bill, ₹18,000');
});

test('dark mode can be chosen, and is remembered', async ({ page }) => {
  await openAt(page, '/settings');
  await page.getByText('Dark', { exact: true }).click();
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await background();
  await page.reload();
  expect(await background()).toBe(dark);
  await page.getByText('Light', { exact: true }).click();
  expect(await background()).not.toBe(dark);
});

test('the laptop menu folds to icons, keeps its names and stays folded', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAt(page, '/today');
  const menu = page.getByRole('navigation', { name: 'Main' });
  const width = async () => (await menu.boundingBox())!.width;
  const open = await width();
  await page.getByRole('button', { name: 'Fold the menu' }).click();
  await expect.poll(width).toBeLessThan(open / 2);
  await page.reload();
  await expect.poll(width).toBeLessThan(open / 2);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(result.violations.map(({ id }) => id)).toEqual([]);
  await menu.getByRole('link', { name: 'Notes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Notes' })).toBeVisible();
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect.poll(width).toBe(open);
});
