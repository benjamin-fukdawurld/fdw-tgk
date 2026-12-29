// Prints the version of each package linked from a sibling repository. Nx does
// not see these packages: as an input of its tasks (nx.json), this output makes
// it run them again when a version changes.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const read = (dir) =>
  JSON.parse(readFileSync(path.join(root, dir, 'package.json'), 'utf8'));

for (const [name, spec] of Object.entries(read('.').devDependencies)) {
  if (!spec.startsWith('file:')) continue;
  console.log(`${name}@${read(spec.slice('file:'.length)).version}`);
}
