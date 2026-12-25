// Takes screenshots of a running copy of the app. Usage: node scripts/shots.mjs <folder> [address] [name filter]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [folder, base = 'http://localhost:4200', only = ''] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const shots = [
  ['landing-1280-day', '/', 1280, 800, 12, 'light'],
  ['landing-360-evening', '/', 360, 740, 17, 'light'],
  ['today-1280-day', '/today', 1280, 800, 12, 'light'],
  ['today-1280-morning', '/today', 1280, 800, 7, 'light'],
  ['today-1280-evening', '/today', 1280, 800, 17, 'light'],
  ['today-1280-night-dark', '/today', 1280, 800, 21, 'dark'],
  ['today-768-day', '/today', 768, 1024, 12, 'light'],
  ['today-360-day', '/today', 360, 740, 12, 'light'],
  ['money-1280-day', '/money', 1280, 800, 12, 'light'],
  ['money-360-dark', '/money', 360, 740, 21, 'dark'],
  ['week-1280-day', '/week', 1280, 800, 12, 'light'],
  ['week-360-day', '/week', 360, 740, 12, 'light'],
  ['goals-1280-day', '/goals', 1280, 800, 12, 'light'],
  ['goals-360-dark', '/goals', 360, 740, 21, 'dark'],
  ['settings-1280-day', '/settings', 1280, 800, 12, 'light'],
  ['setup-1280-day', '/setup', 1280, 800, 12, 'light'],
  ['pricing-1280-day', '/pricing', 1280, 800, 12, 'light'],
];
for (const [name, path, width, height, hour, colorScheme] of shots.filter(([n]) =>
  n.includes(only),
)) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme,
    timezoneId: 'Asia/Kolkata',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(name, 'ERROR', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log(name, 'console', m.text()));
  await page.clock.setFixedTime(
    new Date(`2026-12-25T${String(hour).padStart(2, '0')}:00:00+05:30`),
  );
  await page.goto(base + path);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) console.log(name, 'sideways scroll', wide);
  await page.screenshot({ path: `${folder}/${name}.png`, fullPage: true });
  await context.close();
}
await browser.close();
