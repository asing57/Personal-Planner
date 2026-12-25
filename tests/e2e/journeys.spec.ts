import { expect, test } from '@playwright/test';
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

test('the N key adds an expense, which lowers safe to spend', async ({ page }) => {
  await openAt(page, '/today');
  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Expense', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Add expense' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Enter an amount');
  await dialog.getByLabel('What was it for?').fill('Notebook');
  await dialog.getByLabel('Amount in ₹').fill('1,250');
  await dialog.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹19,250');
  await expect(page.getByText('Expense added')).toBeVisible();
  await page.clock.fastForward(6500);
  await expect(page.getByText('Expense added')).toBeHidden();
});

test('overspending is stated plainly', async ({ page }) => {
  await openAt(page, '/today');
  await page.keyboard.press('n');
  await page.getByText('Expense', { exact: true }).click();
  await page.getByLabel('What was it for?').fill('Laptop');
  await page.getByLabel('Amount in ₹').fill('22800');
  await page.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByText('You have overspent by')).toBeVisible();
  await expect(page.getByTestId('safe-amount')).toHaveText('₹2,300');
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
