import { defineConfig } from 'vitest/config';
import { coverage } from '../../tools/vitest/coverage.mjs';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/docs',
  test: {
    name: '@fdw-tgk/docs',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    reporters: ['default'],
    coverage: {
      ...coverage(import.meta.dirname),
      include: ['src/examples/*.ts'],
    },
  },
}));
