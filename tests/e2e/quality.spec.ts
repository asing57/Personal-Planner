import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { FOOD, MONEY, openAt, PAGES, WIDTHS } from './helpers';

for (const { name, path } of [
  ...PAGES.map((page) => ({ name: page as string, path: `/${page}` })),
  ...MONEY.map((part) => ({ name: `money-${part}`, path: `/money/${part}` })),
  ...FOOD.map((part) => ({ name: `meals-${part}`, path: `/meals/${part}` })),
  ...['settings', 'setup', 'pricing', 'privacy', 'terms'].map((page) => ({
    name: page,
    path: `/${page}`,
  })),
  { name: 'landing', path: '/' },
]) {
  for (const width of WIDTHS) {
    test(`${name} at ${width}px fits, and has large enough touch targets`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 740 : 900 });
      await openAt(page, path);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `test-results/screens/${name}-${width}-light.png`,
        fullPage: true,
      });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);

      if (width < 1024) {
        const small = await page.evaluate(() =>
          [...document.querySelectorAll('a, button, select, summary, label:has(input)')]
            .filter(
              (element) => element.checkVisibility() && !element.classList.contains('sr-only'),
            )
            // Links inside a sentence follow the text, as WCAG allows.
            .filter((element) => !element.matches('.prose p a'))
            .filter((element) => element.getBoundingClientRect().height < 43.5)
            .map((element) => element.textContent!.trim()),
        );
        expect(small).toEqual([]);
      }
    });
  }

  for (const scheme of ['light', 'dark'] as const) {
    test(`${name} meets WCAG AA in ${scheme} mode`, async ({ page }) => {
      test.slow(); // Two full accessibility checks and pictures of a long page.
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of [360, 1280]) {
        await page.setViewportSize({ width, height: 860 });
        if (width === 360) await openAt(page, path);
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(
          result.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]),
        ).toEqual([]);
        if (scheme === 'dark') {
          await page.screenshot({
            path: `test-results/screens/${name}-${width}-dark.png`,
            fullPage: true,
          });
        }
      }
    });
  }

  if (![...PAGES, 'money-own', 'money-buckets', 'meals-ideas', 'meals-day'].includes(name))
    continue;
  test(`${name} has a useful empty state`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openAt(page, `${path}?state=empty`);
    await expect(page.getByRole('button', { name: 'Try with sample data' }).first()).toBeVisible();
    await page.screenshot({ path: `test-results/screens/${name}-empty.png`, fullPage: true });
  });
}

test('the rupee sign uses the app font', async ({ page }) => {
  await openAt(page, '/today');
  expect(await page.evaluate(() => document.fonts.check("700 60px 'Figtree Variable'", '₹'))).toBe(
    true,
  );
});

test('with reduced motion a kite is up at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAt(page, '/today');
  const up = page.locator('[data-kite="up"]');
  await expect(up).toHaveCount(4);
  await page.getByRole('checkbox', { name: 'Book the car service' }).check();
  await expect(up).toHaveCount(5);
  const place = () => up.last().evaluate((kite) => kite.getBoundingClientRect().top);
  const first = await place();
  await page.waitForTimeout(300);
  expect(await place()).toBe(first);
});

for (const palette of ['monsoon', 'indigo', 'jacaranda', 'lotus', 'marigold', 'graphite']) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`the ${palette} colours stay readable in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.addInitScript((id) => localStorage.setItem('planner-palette', id), palette);
      for (const path of ['/today', '/notes']) {
        await openAt(page, path);
        await expect(page.locator('html')).toHaveAttribute('data-palette', palette);
        const result = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
        expect(
          result.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]),
        ).toEqual([]);
      }
    });
  }
}

test('on a phone, the week opens at today with earlier days folded away', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openAt(page, '/week');
  await expect(page.getByTestId('week-list').getByText('Fri, 25 Dec')).toBeInViewport();
  await expect(page.getByTestId('week-list').getByText('Sprint planning')).toBeHidden();
  await page.getByText('Earlier this week').click();
  await expect(page.getByTestId('week-list').getByText('Sprint planning')).toBeVisible();
});

const dialogs = [
  { name: 'add', path: '/today', open: 'Add' },
  { name: 'add-event', path: '/today', open: 'Add' },
  { name: 'add-card', path: '/today', open: 'Add' },
  { name: 'many', path: '/today', open: 'Add' },
  { name: 'review', path: '/week', open: 'Start review' },
  { name: 'search', path: '/today', open: 'Search' },
  { name: 'habit', path: '/today', open: 'Add a habit' },
  { name: 'goal', path: '/goals', open: 'Edit Get stronger' },
  { name: 'task', path: '/today', open: 'Edit Book the car service' },
  { name: 'pay', path: '/money', open: 'Change pay for this cycle' },
  { name: 'holding', path: '/money/own', open: 'Edit Two-year deposit' },
  { name: 'move', path: '/money/own', open: 'Note one' },
  { name: 'workout', path: '/health', open: 'Add a workout' },
  { name: 'chore', path: '/home', open: 'Add a chore' },
  { name: 'renewal', path: '/home', open: 'Add a renewal' },
  { name: 'person', path: '/people', open: 'Add a person' },
  { name: 'note', path: '/notes', open: 'Write a note' },
  { name: 'title', path: '/library', open: 'Add a title' },
];
for (const { name, path, open } of dialogs) {
  for (const width of [360, 1280]) {
    test(`the ${name} dialog fits and is accessible at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await openAt(page, path);
      await page.getByRole('button', { name: open }).first().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const line = {
        add: 'Lunch with the whole team 450',
        'add-event': 'Dentist Tue 4pm',
        'add-card': 'Credit card 12000 on 28th every month',
      }[name];
      if (name === 'search') await dialog.getByRole('searchbox').fill('food');
      if (line) await dialog.getByRole('textbox').first().fill(line);
      if (name === 'many') {
        await dialog.getByRole('button', { name: /Clear your head/ }).click();
        await page.screenshot({ path: `test-results/screens/dialog-write-${width}.png` });
        await dialog
          .getByRole('textbox')
          .fill(
            'Call mom\nDentist Tue 4pm\nSpent 450 lunch\nDinner 900\nRent 18000 on 5th every month',
          );
        await dialog.getByRole('button', { name: 'Review before saving' }).click();
        await dialog.getByRole('button', { name: 'Change Dentist Tue 4pm' }).click();
      }
      if (name === 'review') {
        await dialog.getByRole('button', { name: 'Next', exact: true }).click();
        await dialog.getByRole('button', { name: 'Next', exact: true }).click();
      }
      await page.screenshot({ path: `test-results/screens/dialog-${name}-${width}.png` });
      expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
      if (width === 360) {
        const small = await dialog.evaluate((element) =>
          [...element.querySelectorAll('button, .field, label:has(.check, .sr-only)')]
            .filter((item) => item.getBoundingClientRect().height < 43.5)
            .map((item) => item.textContent!.trim()),
        );
        expect(small).toEqual([]);
      }
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        result.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]),
      ).toEqual([]);
    });
  }
}

test('the folded parts of Money fit a phone and are accessible', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/money/buckets', '/money/sip']) {
    await openAt(page, path);
    // Outer ones first, so the ones inside can be reached.
    for (const summary of await page.locator('main summary').all()) await summary.click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(result.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual(
      [],
    );
    await page.screenshot({
      path: `test-results/screens/open${path.replaceAll('/', '-')}-360.png`,
      fullPage: true,
    });
  }
});

test('the expense list fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openAt(page, '/money');
  await page.getByText('See all 8 expenses').click();
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await overflow()).toBe(0);
  await page.getByRole('button', { name: 'Edit Gift for Neha' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/screens/expenses-360.png' });
});

test('overspending is readable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openAt(page, '/today');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('Bought laptop 22800');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Overspent by')).toBeVisible();
  const result = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  expect(result.violations).toEqual([]);
  await page.screenshot({ path: 'test-results/screens/overspent-360.png' });
});

for (const [hour, sky] of [
  ['06', 'morning'],
  ['12', 'day'],
  ['17', 'evening'],
  ['21', 'night'],
]) {
  test(`the ${sky} sky keeps its text readable`, async ({ page }) => {
    await page.clock.install({ time: new Date(`2026-12-25T${hour}:00:00+05:30`) });
    await page.goto('/today');
    await expect(page.locator('.sky')).toHaveAttribute('data-sky', sky);
    const result = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    expect(result.violations).toEqual([]);
  });
}
