import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { CONSENT, fakeSupabase, signIn } from './fake-supabase';
import { openAt } from './helpers';

test.use({ viewport: { width: 1280, height: 860 } });

const ideas = (page: Page) => page.getByTestId('ideas').getByRole('heading');
const slot = (page: Page, name: string) => page.getByRole('textbox', { name });
/** The dialog fits a phone, has room for fingers, and is accessible. */
async function checkDialog(page: Page) {
  const small = await page
    .getByRole('dialog')
    .evaluate((element) =>
      [...element.querySelectorAll('button, .field, label:has(.check, .sr-only)')]
        .filter((item) => item.getBoundingClientRect().height < 43.5)
        .map((item) => item.textContent!.trim()),
    );
  expect(small).toEqual([]);
  const wide = await page.getByRole('dialog').evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(wide).toBe(0);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations.map(({ id, nodes }) => [id, nodes.map((n) => n.html)])).toEqual([]);
}

test('ideas follow the diet, the foods to leave out, the meal and the words', async ({ page }) => {
  await openAt(page, '/meals/ideas');
  await page.getByLabel('Search food ideas').fill('chicken');
  await expect(page.getByText('Nothing fits all of that')).toBeVisible();
  await page.getByRole('combobox', { name: 'Diet' }).selectOption('Anything');
  await expect(ideas(page).first()).toHaveText('Chicken curry and rice');
  await page.getByLabel('Search food ideas').fill('peanut');
  await expect(ideas(page).first()).toBeVisible();
  await page.getByText('Leave out: Sesame').click();
  await page.getByLabel('Peanuts', { exact: true }).check();
  await expect(page.getByText('Nothing fits all of that')).toBeVisible();
  await page.getByLabel('Search food ideas').fill('');
  await page.getByText('Dinner', { exact: true }).click();
  await page.getByLabel('Kind of food').selectOption('Indian meals');
  for (const text of await page.getByTestId('ideas').locator('li').allInnerTexts()) {
    expect(text).toContain('Dinner');
    expect(text).not.toMatch(/Contains:.*(peanut|sesame)/i);
  }
});

test('an idea goes to a chosen day with its shopping, and undo takes both back', async ({
  page,
}) => {
  await openAt(page, '/meals/ideas');
  await page.getByLabel('Search food ideas').fill('palak');
  await page.getByRole('button', { name: /Add to my menu.*Palak paneer and roti/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('This replaces “Leftover egg curry”.')).toBeVisible();
  await dialog.getByLabel('Day').selectOption('2026-12-27');
  await dialog.getByText('Dinner', { exact: true }).click();
  await expect(dialog.getByText('This replaces')).toHaveCount(0);
  await dialog.getByLabel('Also put what it needs on the shopping list').check();
  await dialog.getByRole('button', { name: 'Add to my menu' }).click();
  await page.getByRole('link', { name: 'Menu', exact: true }).click();
  await page.getByText('Sun', { exact: true }).click();
  await expect(slot(page, 'Dinner')).toHaveValue('Palak paneer and roti');
  // Spinach is on the list already. Paneer was bought, so it is needed again.
  await expect(page.getByText('9 to buy')).toBeVisible();
  await expect(page.getByText('Spinach', { exact: false })).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(slot(page, 'Dinner')).toHaveValue('');
  await expect(page.getByText('5 to buy')).toBeVisible();
});

test('what an idea needs goes on the shopping list once', async ({ page }) => {
  await openAt(page, '/meals/ideas');
  await page.getByLabel('Search food ideas').fill('lauki');
  const add = page.getByRole('button', { name: /Add to shopping list.*Lauki chana dal/ });
  await add.click();
  await expect(page.getByText('5 things added to your shopping list')).toBeVisible();
  await add.click();
  await expect(page.getByText('All of it is on your shopping list already')).toBeVisible();
});

test('empty meals are filled only after a look, and undo empties them again', async ({ page }) => {
  await openAt(page, '/meals');
  await page.getByRole('button', { name: 'Plan next week' }).click();
  await expect(page.getByText('Next week’s menu')).toBeVisible();
  await page.getByRole('button', { name: 'Fill my empty meals' }).click();
  const dialog = page.getByRole('dialog');
  const rows = dialog.getByRole('listitem');
  await expect(rows).toHaveCount(28);
  await checkDialog(page);
  const first = await rows.first().locator('.check-row').innerText();
  await rows
    .first()
    .getByRole('button', { name: /Another/ })
    .click();
  expect(await rows.first().locator('.check-row').innerText()).not.toBe(first);
  const kept = (await rows.first().locator('.check-row').innerText()).split('\n').pop()!.trim();
  await rows.nth(1).getByRole('checkbox').uncheck();
  await dialog.getByRole('button', { name: 'Add 27 meals' }).click();
  await expect(slot(page, 'Breakfast')).toHaveValue(kept);
  await expect(slot(page, 'Lunch')).toHaveValue('');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(slot(page, 'Breakfast')).toHaveValue('');
});

test('only open places from now on are offered this week', async ({ page }) => {
  await openAt(page, '/meals');
  await page.getByRole('button', { name: 'Fill my empty meals' }).click();
  // The sample leaves Saturday's snack and Sunday's dinner open.
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(2);
});

test('the dialogs fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openAt(page, '/meals');
  await page.getByRole('button', { name: 'Fill my empty meals' }).click();
  await checkDialog(page);
  await page.screenshot({ path: 'test-results/screens/meals-fill-360.png' });
  await page.goto('/meals/ideas');
  await page.getByText('Leave out: Sesame').click();
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(result.violations).toEqual([]);
  await page
    .getByRole('button', { name: /Add to my menu/ })
    .first()
    .click();
  await checkDialog(page);
  await page.screenshot({ path: 'test-results/screens/meals-put-360.png' });
});

test('my day works out meal times, keeps mine, and Today shows them', async ({ page }) => {
  await openAt(page, '/meals/day');
  const flow = page.getByTestId('my-day');
  await page.getByLabel('I wake up').fill('16:00');
  await expect(page.getByRole('alert').first()).toContainText('8 to 22 hours');
  await page.getByLabel('I go to sleep').fill('08:00');
  await page.getByLabel('I exercise').fill('');
  await page.getByLabel('Work starts').fill('21:00');
  await page.getByRole('button', { name: 'Save my day' }).click();
  // Lunch was fixed at 1 pm, when this person now sleeps.
  await expect(page.getByRole('alert').first()).toContainText('Lunch is at a time');
  await page.getByRole('button', { name: /Use 10 pm/ }).click();
  await page.getByLabel('Work ends').fill('06:00');
  await expect(flow).toContainText('after midnight');
  await page.getByLabel('Stop before sleep').selectOption('6');
  await page.getByRole('button', { name: 'Save my day' }).click();
  await expect(page.getByText('Your day is saved')).toBeVisible();
  await page.getByRole('link', { name: 'Today', exact: true }).first().click();
  const menu = page.getByRole('region', { name: 'On the menu' });
  await expect(menu).toContainText('10 pm');
  await expect(menu).toContainText('Last one by 2 am');
});

test('removing my day takes the times away, and undo brings them back', async ({ page }) => {
  await openAt(page, '/meals/day');
  await page.getByRole('button', { name: 'Remove my day' }).click();
  await expect(page.getByRole('button', { name: 'Remove my day' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel('I wake up')).toHaveValue('06:30');
});

test('an account keeps the day and the food choices', async ({ page }) => {
  const supabase = await fakeSupabase(page, CONSENT);
  await openAt(page, '/sign-in');
  await signIn(page);
  await expect(page).toHaveURL(/today|setup/);
  await page.goto('/meals/day');
  await page.getByLabel('I wake up').fill('06:00');
  await page.getByRole('button', { name: 'Save my day' }).click();
  await expect
    .poll(() => supabase.tables['day_plans']?.[0])
    .toMatchObject({
      wake: 360,
      sleep: 1380,
      lunch: null,
      cut_off: null,
    });
  await page.getByRole('link', { name: 'Food ideas' }).click();
  await page.getByRole('combobox', { name: 'Diet' }).selectOption('Vegan');
  await page.getByText('Leave out', { exact: true }).click();
  await page.getByLabel('Soy', { exact: true }).check();
  await expect
    .poll(() => supabase.tables['food_choices']?.[0])
    .toMatchObject({ diet: 'Vegan', avoid: ['Soy'] });
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Diet' })).toHaveValue('Vegan');
  await expect(page.getByText('Leave out: Soy')).toBeVisible();
  // Choosing nothing leaves nothing behind in the database.
  await page.getByText('Leave out: Soy').click();
  await page.getByLabel('Soy', { exact: true }).uncheck();
  await page.getByRole('combobox', { name: 'Diet' }).selectOption('Anything');
  await expect.poll(() => supabase.tables['food_choices']).toHaveLength(0);
});
