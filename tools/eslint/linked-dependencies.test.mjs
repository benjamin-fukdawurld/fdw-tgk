import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Linter } from 'eslint';
import * as jsonc from 'jsonc-eslint-parser';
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

/**
 * The messages for the manifest of a package with these sources, beside
 * `@fdw-kit/events` and `@fdw-kit/pipeline`, linked at 0.0.2.
 */
function lintManifest(t, manifest, sources) {
  const root = mkdtempSync(path.join(tmpdir(), 'linked-'));
  t.after(() => rmSync(root, { recursive: true }));
  const write = (file, content) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  };
  for (const name of ['@fdw-kit/events', '@fdw-kit/pipeline']) {
    write(
      `node_modules/${name}/package.json`,
      JSON.stringify({ name, version: '0.0.2' }),
    );
  }
  for (const [file, code] of Object.entries(sources)) {
    write(`packages/a/src/${file}`, code);
  }
  const text = JSON.stringify(manifest);
  write('packages/a/package.json', text);
  return new Linter({ cwd: root })
    .verify(
      text,
      {
        files: ['**/package.json'],
        languageOptions: { parser: jsonc },
        plugins: { local: { rules: { linked: linkedDependencies } } },
        rules: { 'local/linked': 'error' },
      },
      path.join(root, 'packages/a/package.json'),
    )
    .map((m) => m.message);
}

const unused = "'@fdw-kit/events' is declared but not imported by the sources.";

for (const field of ['dependencies', 'peerDependencies']) {
  test(`reports an unused package in ${field}`, (t) => {
    const manifest = { [field]: { '@fdw-kit/events': '0.0.2' } };
    assert.deepEqual(lintManifest(t, manifest, { 'index.ts': 'export {};' }), [
      unused,
    ]);
  });
}

test('does not count a spec, a comment or a string as an import', (t) => {
  const manifest = { dependencies: { '@fdw-kit/events': '0.0.2' } };
  const sources = {
    'index.ts': `
      // import '@fdw-kit/events';
      export const name = '@fdw-kit/events';
    `,
    'lib/a.spec.ts': "import '@fdw-kit/events';",
  };
  assert.deepEqual(lintManifest(t, manifest, sources), [unused]);
});

test('reports an unused package without sources', (t) => {
  const manifest = { dependencies: { '@fdw-kit/events': '0.0.2' } };
  assert.deepEqual(lintManifest(t, manifest, {}), [unused]);
});

for (const code of [
  "import type { EventOf } from '@fdw-kit/events';",
  "import '@fdw-kit/events/sub';",
  "export * from '@fdw-kit/events';",
  "const events = import('@fdw-kit/events');",
  "type Bus = import('@fdw-kit/events').EventBus;",
]) {
  test(`finds the import of a declared package: ${code}`, (t) => {
    const manifest = { dependencies: { '@fdw-kit/events': '0.0.2' } };
    assert.deepEqual(lintManifest(t, manifest, { 'lib/a.ts': code }), []);
  });
}

for (const declared of ['0.0.1', '^0.0.2']) {
  test(`reports the version ${declared} of a package linked at 0.0.2`, (t) => {
    const manifest = { dependencies: { '@fdw-kit/events': declared } };
    const sources = { 'index.ts': "import '@fdw-kit/events';" };
    assert.deepEqual(lintManifest(t, manifest, sources), [
      `'@fdw-kit/events' is declared as '${declared}' but the linked package is at '0.0.2'.`,
    ]);
  });
}

test('ignores other packages, other fields and a package not installed', (t) => {
  const manifest = {
    dependencies: { tslib: '^2.3.0', '@fdw-kit/other': '0.0.1' },
    devDependencies: { '@fdw-kit/events': '0.0.1' },
    nx: { dependencies: { '@fdw-kit/pipeline': '0.0.1' } },
  };
  const sources = { 'index.ts': "import '@fdw-kit/other';" };
  assert.deepEqual(lintManifest(t, manifest, sources), []);
});
