// The coverage options shared by every package of the repository:
//
//   test: { coverage: coverage(import.meta.dirname) }
//   test: { coverage: coverage(import.meta.dirname, { lines: 90 }) }
//
// Each package reports under coverage/<path of the package>, where
// tools/ci/coverage.mjs reads the totals. The second argument is the floor of
// the package: its tests fail below it, and it is only ever raised.
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');

/** @type {import('./coverage.d.mts').coverage} */
export function coverage(packageDir, floor) {
  return {
    enabled: true,
    provider: 'v8',
    include: ['src/**/*.ts'],
    exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts', 'src/**/testing/**'],
    reporter: ['text-summary', 'json-summary', 'lcov'],
    reportsDirectory: path.join(
      root,
      'coverage',
      path.relative(root, packageDir),
    ),
    ...(floor && { thresholds: floor }),
  };
}
