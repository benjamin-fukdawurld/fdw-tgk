import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** The packages linked from a sibling repository. */
const LINKED = /^(@fdw-kit\/[^/]+)/;

/** The manifest of the package that holds a file. */
function readManifest(filename) {
  let dir = path.dirname(filename);
  while (!existsSync(path.join(dir, 'package.json'))) {
    const parent = path.dirname(dir);
    if (parent === dir) return {};
    dir = parent;
  }
  return JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
}

/**
 * A linked package that is imported must be declared by the package that
 * imports it. `@nx/dependency-checks` cannot tell: Nx does not see the imports
 * of packages linked from outside the workspace.
 */
export const linkedDependencies = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      missing:
        "'{{name}}' is imported but missing from the dependencies of package.json.",
    },
  },
  create(context) {
    let declared;
    const check = (node, source) => {
      const name = LINKED.exec(source?.value)?.[1];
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
    };
  },
};
