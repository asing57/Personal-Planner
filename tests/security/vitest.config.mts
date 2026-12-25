import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/security/{local,secrets}.spec.ts'], testTimeout: 20_000 },
});
