import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:4300',
    // Uses the Chrome already installed on this laptop, so nothing extra is downloaded.
    channel: 'chrome',
    timezoneId: 'Asia/Kolkata',
    locale: 'en-IN',
    // Requests are answered by the tests, which a service worker would hide. pwa.spec.ts allows it.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npx ng build --configuration production,e2e && node scripts/headers.mjs dist/e2e/browser src/environments/environment.e2e.ts && node tests/serve-dist.mjs',
    url: 'http://localhost:4300',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
