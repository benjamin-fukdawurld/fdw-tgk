import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { linkedDependencies } from './linked-dependencies.mjs';

/** The messages for a file of a package with this manifest. */
function lint(t, manifest, code) {
  const dir = mkdtempSync(path.join(tmpdir(), 'linked-'));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(path.join(dir, 'src'));
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify(manifest));
  return new Linter({ cwd: dir })
    .verify(
      code,
      {
        files: ['**/*.ts'],
        languageOptions: { parser: tseslint.parser },
        plugins: { local: { rules: { linked: linkedDependencies } } },
        rules: { 'local/linked': 'error' },
      },
      path.join(dir, 'src/index.ts'),
    )
    .map((m) => m.message);
}

const missing =
  "'@fdw-kit/events' is imported but missing from the dependencies of package.json.";

for (const code of [
  "import { EventBus } from '@fdw-kit/events';",
  "import type { EventOf } from '@fdw-kit/events';",
  "import '@fdw-kit/events/sub';",
  "export { EventBus } from '@fdw-kit/events';",
  "export * from '@fdw-kit/events';",
  "const events = import('@fdw-kit/events');",
  "type Bus = import('@fdw-kit/events').EventBus;",
]) {
  test(`reports an undeclared package: ${code}`, (t) => {
    const manifest = { dependencies: { '@fdw-kit/pipeline': '0.0.1' } };
    assert.deepEqual(lint(t, manifest, code), [missing]);
  });
}

test('does not accept a devDependency', (t) => {
  const manifest = { devDependencies: { '@fdw-kit/events': '0.0.1' } };
  assert.deepEqual(lint(t, manifest, "import '@fdw-kit/events';"), [missing]);
});

test('accepts declared packages, and ignores the others', (t) => {
  const manifest = {
    dependencies: { '@fdw-kit/events': '0.0.1' },
    peerDependencies: { '@fdw-kit/pipeline': '0.0.1' },
  };
  const code = `
    import '@fdw-kit/events';
    import '@fdw-kit/pipeline';
    import 'vitest';
    import './local.js';
    export const a = 1;
  `;
  assert.deepEqual(lint(t, manifest, code), []);
});
