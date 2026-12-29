// Prepares the sibling repositories this one links to (the `siblings` of
// package.json, in dependency order): their packages are consumed built, from
// ../<repository>/packages/*/dist. Run it after a change in one of them.
//
//   npm run siblings
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const { siblings } = JSON.parse(
  readFileSync(path.join(root, 'package.json'), 'utf8'),
);

// Inherited from this workspace, it would make Nx build this one instead.
const env = { ...process.env };
delete env.NX_WORKSPACE_ROOT_PATH;

function run(command, cwd) {
  console.log(`${path.basename(cwd)}> ${command}`);
  const { status } = spawnSync(command, {
    cwd,
    env,
    shell: true,
    stdio: 'inherit',
  });
  if (status !== 0) process.exit(status ?? 1);
}

for (const name of siblings) {
  const directory = path.resolve(root, '..', name);
  if (!existsSync(path.join(directory, 'package.json'))) {
    console.error(
      `${directory} is missing: clone ${name} beside this repository.`,
    );
    process.exit(1);
  }
  if (!existsSync(path.join(directory, 'node_modules'))) {
    run('npm ci', directory);
  }
  run('npm run build:packages', directory);
}
