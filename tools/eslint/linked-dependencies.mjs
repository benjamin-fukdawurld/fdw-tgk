import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import ts from 'typescript';

/** The packages linked from a sibling repository. */
const LINKED = /^(@fdw-kit\/[^/]+)/;

/** The linked package a module specifier belongs to, if any. */
const linkedName = (specifier) => LINKED.exec(specifier)?.[1];

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** The manifest of the package that holds a file. */
function readManifest(filename) {
  let dir = path.dirname(filename);
  while (!existsSync(path.join(dir, 'package.json'))) {
    const parent = path.dirname(dir);
    if (parent === dir) return {};
    dir = parent;
  }
  return readJson(path.join(dir, 'package.json'));
}

/** The linked packages imported by the sources of a package, specs excluded. */
function importedBy(dir) {
  const src = path.join(dir, 'src');
  const names = new Set();
  if (!existsSync(src)) return names;
  for (const file of readdirSync(src, { recursive: true })) {
    if (!/\.tsx?$/.test(file) || /\.spec\.tsx?$/.test(file)) continue;
    const text = readFileSync(path.join(src, file), 'utf8');
    for (const { fileName } of ts.preProcessFile(text).importedFiles) {
      const name = linkedName(fileName);
      if (name) names.add(name);
    }
  }
  return names;
}

/** The version of a package as installed for a directory, if it is. */
function installedVersion(dir, name) {
  const folders = createRequire(path.join(dir, 'package.json')).resolve.paths(
    name,
  );
  const manifest = folders
    .map((folder) => path.join(folder, name, 'package.json'))
    .find((file) => existsSync(file));
  return manifest && readJson(manifest).version;
}

/** The field of the manifest a dependency is declared in, by its AST node. */
function fieldOf(node) {
  const field = node.parent.parent;
  const isTopLevel =
    field.type === 'JSONProperty' &&
    field.parent.parent.type === 'JSONExpressionStatement';
  return isTopLevel ? field.key.value : undefined;
}

/**
 * Keeps the linked packages a package declares in step with those it imports:
 *
 * - in a source file, an import must be declared;
 * - in `package.json`, a declared package must be imported by the sources, at
 *   the exact version of the linked one.
 *
 * `@nx/dependency-checks` cannot tell: Nx does not see the imports of packages
 * linked from outside the workspace.
 */
export const linkedDependencies = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      missing:
        "'{{name}}' is imported but missing from the dependencies of package.json.",
      unused: "'{{name}}' is declared but not imported by the sources.",
      version:
        "'{{name}}' is declared as '{{declared}}' but the linked package is at '{{actual}}'.",
    },
  },
  create(context) {
    const dir = path.dirname(context.filename);
    let declared;
    let imported;
    const check = (node, source) => {
      const name = linkedName(source?.value);
      if (!name) return;
      if (!declared) {
        const { dependencies, peerDependencies } = readManifest(
          context.filename,
        );
        declared = { ...dependencies, ...peerDependencies };
      }
      if (!Object.hasOwn(declared, name)) {
        context.report({ node, messageId: 'missing', data: { name } });
      }
    };
    return {
      ImportDeclaration: (node) => check(node, node.source),
      ImportExpression: (node) => check(node, node.source),
      ExportNamedDeclaration: (node) => check(node, node.source),
      ExportAllDeclaration: (node) => check(node, node.source),
      TSImportType: (node) =>
        check(node, node.source ?? node.argument?.literal),
      // Only package.json, parsed by jsonc-eslint-parser, has these nodes.
      JSONProperty(node) {
        const name = linkedName(node.key.value);
        if (!name) return;
        if (!['dependencies', 'peerDependencies'].includes(fieldOf(node))) {
          return;
        }
        imported ??= importedBy(dir);
        if (!imported.has(name)) {
          context.report({ node, messageId: 'unused', data: { name } });
        }
        const actual = installedVersion(dir, name);
        if (actual && node.value.value !== actual) {
          context.report({
            node: node.value,
            messageId: 'version',
            data: { name, declared: node.value.value, actual },
          });
        }
      },
    };
  },
};
