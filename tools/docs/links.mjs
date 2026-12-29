// Checks the internal links of the built documentation: the page exists, and
// its anchor too.
//
//   node tools/docs/links.mjs <dist> <base>
//   node tools/docs/links.mjs apps/docs/dist /fdw-kit/
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ORIGIN = 'http://docs.invalid';

const attributes = (html, name) =>
  Array.from(html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g')), (m) =>
    m[1].replaceAll('&amp;', '&'),
  );

/** The broken links; `files`: every built file, path → HTML (or null). */
export function findBrokenLinks(files, base) {
  const broken = [];
  for (const [file, html] of files) {
    if (html === null) continue;
    const here = new URL(base + file.replace(/index\.html$/, ''), ORIGIN);
    for (const href of attributes(html, 'href')) {
      if (!URL.canParse(href, here)) {
        broken.push(`${file}: ${href} (not a URL)`);
        continue;
      }
      const url = new URL(href, here);
      if (url.origin !== ORIGIN) continue;
      if (!url.pathname.startsWith(base)) {
        broken.push(`${file}: ${href} (outside of ${base})`);
        continue;
      }
      const target = decodeURIComponent(url.pathname.slice(base.length));
      const found = [target, path.posix.join(target, 'index.html')].find((f) =>
        files.has(f),
      );
      if (found === undefined) {
        broken.push(`${file}: ${href} (no such page)`);
        continue;
      }
      const anchor = decodeURIComponent(url.hash.slice(1));
      const page = files.get(found);
      if (anchor && page && !attributes(page, 'id').includes(anchor)) {
        broken.push(`${file}: ${href} (no such anchor)`);
      }
    }
  }
  return broken;
}

export function readSite(directory) {
  return new Map(
    globSync('**/*.*', { cwd: directory }).map((file) => [
      file.split(path.sep).join('/'),
      file.endsWith('.html')
        ? readFileSync(path.join(directory, file), 'utf8')
        : null,
    ]),
  );
}

if (import.meta.main) {
  const [directory, base] = process.argv.slice(2);
  if (!directory || !base) {
    console.error('Usage: node tools/docs/links.mjs <dist> <base>');
    process.exit(2);
  }
  const files = readSite(directory);
  const pages = [...files.values()].filter((html) => html !== null).length;
  const broken = findBrokenLinks(files, base);
  if (pages === 0) broken.push(`no page in ${directory}: build it first`);
  for (const link of broken) console.error(link);
  console.log(`${pages} pages, ${broken.length} broken link(s)`);
  process.exitCode = broken.length > 0 ? 1 : 0;
}
