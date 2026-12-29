import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  BEGIN,
  FINISH,
  readReports,
  replaceTable,
  toTable,
} from './coverage.mjs';

const report = (name, pct, total = 4) => {
  const metric = { pct, total };
  return {
    name,
    total: {
      lines: metric,
      branches: metric,
      functions: metric,
      statements: metric,
    },
  };
};

test('reads the report of each package, by its path', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'coverage-'));
  t.after(() => rmSync(dir, { recursive: true }));
  for (const name of ['packages/b', 'packages/a']) {
    mkdirSync(path.join(dir, name), { recursive: true });
    writeFileSync(
      path.join(dir, name, 'coverage-summary.json'),
      JSON.stringify({ total: { lines: { pct: 50, total: 2 } } }),
    );
  }
  assert.deepEqual(
    readReports(dir).map((r) => r.name),
    ['packages/a', 'packages/b'],
  );
});

test('writes a dash for a package without code', () => {
  assert.match(toTable([report('packages/a', 100, 0)]), /packages\/a \| – \|/);
});

test('replaces the table, keeps unmeasured packages, drops removed ones', () => {
  const old = toTable([
    report('packages/a', 10),
    report('packages/b', 20),
    report('packages/gone', 30),
  ]);
  const text = replaceTable(
    `Before\n${BEGIN}\n${old}\n${FINISH}\nAfter`,
    [report('packages/a', 75)],
    (name) => name !== 'packages/gone',
  );
  assert.match(text, /^Before\n/);
  assert.match(text, /\nAfter$/);
  assert.match(text, /packages\/a \| 75\.0 %/);
  assert.match(text, /packages\/b \| 20\.0 %/);
  assert.doesNotMatch(text, /packages\/gone/);
});

test('refuses a document without markers', () => {
  assert.throws(() => replaceTable('nothing', [], () => true), /needs/);
});
