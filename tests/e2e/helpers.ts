import { expect, Page } from '@playwright/test';

export const PAGES = [
  'today',
  'week',
  'habits',
  'health',
  'meals',
  'home',
  'people',
  'journal',
  'notes',
  'library',
  'goals',
  'money',
] as const;
/** The parts of Money beside its first screen. */
export const MONEY = ['own', 'buckets', 'sip'] as const;
/** The parts of Meals beside the menu. */
export const FOOD = ['ideas', 'day'] as const;
export const WIDTHS = [360, 768, 1024, 1280] as const;

/** Opens a screen as if today were Friday 25 Dec 2026, 10 am in India. */
export async function openAt(page: Page, path: string): Promise<void> {
  await page.clock.install({ time: new Date('2026-12-25T10:00:00+05:30') });
  await page.goto(path);
  await expect(page.locator('main')).not.toBeEmpty();
  await expect(page.getByText('Loading your plan')).toBeHidden();
}
