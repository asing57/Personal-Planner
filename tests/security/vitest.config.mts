import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/security/{local,saving,secrets,payments}.spec.ts'],
    testTimeout: 20_000,
  },
});
