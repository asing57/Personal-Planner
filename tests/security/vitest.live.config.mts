import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/security/live.spec.ts'], testTimeout: 20_000, hookTimeout: 40_000 },
});
