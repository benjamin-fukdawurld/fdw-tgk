// Checks the sources of the documentation:
// - every page has a title and a description;
// - every English page has its French translation, and the reverse;
// - every tutorial has a live example (<Example name="…" />).
// The API reference, generated, is not checked.
//
//   node tools/docs/pages.mjs [apps/docs/src/content/docs]
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

const FRENCH = 'fr/';

/** The problems of the pages, `pages` being a map: path → text. */
export function findProblems(pages) {
  const problems = [];
  const slug = (file) => file.replace(/\.mdx?$/, '');
  const slugs = new Set([...pages.keys()].map(slug));

  for (const [file, text] of pages) {
    const frontmatter = /^---\n(.*?)\n---/s.exec(text)?.[1] ?? '';
    for (const field of ['title', 'description']) {
      if (!new RegExp(`^${field}: *\\S`, 'm').test(frontmatter)) {
        problems.push(`${file}: no ${field}`);
      }
    }

    const french = file.startsWith(FRENCH);
    const page = french ? slug(file).slice(FRENCH.length) : slug(file);
    if (!slugs.has(french ? page : FRENCH + page)) {
      problems.push(`${file}: no ${french ? 'English' : 'French'} version`);
    }

    if (page.startsWith('tutorials/') && !/<Example\s/.test(text)) {
      problems.push(`${file}: a tutorial needs a live example`);
    }
  }
  return problems;
}

export function readPages(directory) {
  return new Map(
    globSync('**/*.{md,mdx}', { cwd: directory })
      .map((file) => file.split(path.sep).join('/'))
      .filter((file) => !/^(fr\/)?api\//.test(file))
      .sort()
      .map((file) => [
        file,
        readFileSync(path.join(directory, file), 'utf8').replaceAll(
          '\r\n',
          '\n',
        ),
      ]),
  );
}

if (import.meta.main) {
  const pages = readPages(process.argv[2] ?? 'apps/docs/src/content/docs');
  const problems = findProblems(pages);
  if (pages.size === 0) problems.push('no page found');
  for (const problem of problems) console.error(problem);
  console.log(`${pages.size} pages, ${problems.length} problem(s)`);
  process.exitCode = problems.length > 0 ? 1 : 0;
}
