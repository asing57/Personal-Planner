import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/security/{local,misuse,saving,secrets,payments,retention}.spec.ts'],
    testTimeout: 20_000,
  },
});
