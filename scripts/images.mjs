// Draws the app icons and takes the landing page pictures from a running copy of the app.
// Usage: node scripts/images.mjs [address]
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4200';
mkdirSync('public/icons', { recursive: true });
mkdirSync('public/shots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });

// Icons. Phones cut the corners off a "maskable" icon, so its kite is smaller.
const icon = (size, kite) => `
  <body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:linear-gradient(#7fcfdc,#cdeae6)">
    <svg viewBox="0 0 24 28" style="height:${kite * 100}%;transform:rotate(12deg)">
      <path d="M12 1L23 12L12 23Z" fill="#f7c234"/><path d="M12 1L1 12L12 23Z" fill="#cc1f5f"/>
      <path d="M12 20L16.5 27H7.5Z" fill="#0e8ca0"/>
    </svg></body>`;
for (const [name, size, kite] of [
  ['icon-192', 192, 0.74],
  ['icon-512', 512, 0.74],
  ['maskable-512', 512, 0.54],
  ['apple-touch-icon', 180, 0.7],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(icon(size, kite));
  await page.screenshot({ path: `public/icons/${name}.png` });
  await page.close();
}

for (const [name, path, width, height] of [
  ['today', '/today', 1280, 800],
  ['journal', '/journal', 390, 800],
]) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1.5,
    timezoneId: 'Asia/Kolkata',
    colorScheme: 'light',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00+05:30'));
  await page.goto(base + path);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page
    .getByText('This is sample data')
    .first()
    .evaluate((text) => text.parentElement.remove());
  await page.evaluate(() => document.fonts.ready);
  const png = (await page.screenshot()).toString('base64');
  const webp = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), {
      width: image.width,
      height: image.height,
    });
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.86);
  }, png);
  writeFileSync(`public/shots/${name}.webp`, Buffer.from(webp.split(',')[1], 'base64'));
  await context.close();
}
await browser.close();
