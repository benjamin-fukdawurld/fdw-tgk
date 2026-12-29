// Runs the live examples of the built documentation in a browser: every "Run"
// button must print what the same file prints in Node.
//
//   node tools/docs/examples.mjs <dist> <base> <examples>
//   node tools/docs/examples.mjs apps/docs/dist /fdw-kit/ apps/docs/src/examples
//
// `Math.random` is fixed on both sides, for the examples left to chance.
// Uses the Chrome of the machine; CHROME_PATH gives another browser.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { readSite } from './links.mjs';

const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
};

/** Run in Node and in the page, so without anything from this file. */
const fixChance = () => {
  Math.random = () => 0.5;
};

/** The problems of the runs; `expected`: name of an example → its output. */
export function findProblems(runs, expected) {
  const problems = [];
  for (const { page, name, output, errors } of runs) {
    const where = `${page}: ${name}`;
    for (const error of errors) problems.push(`${where}: ${error}`);
    if (output !== expected.get(name)) {
      problems.push(
        `${where}: printed ${JSON.stringify(output)} instead of ${JSON.stringify(expected.get(name))}`,
      );
    }
  }
  const run = new Set(runs.map(({ name }) => name));
  for (const name of expected.keys()) {
    if (!run.has(name)) problems.push(`${name}: on no page`);
  }
  return problems;
}

/** The pages with live examples, path → names. */
export function findExamples(files) {
  const pages = new Map();
  for (const [file, html] of files) {
    const names = Array.from(
      (html ?? '').matchAll(/\sdata-example="([^"]+)"/g),
      (match) => match[1],
    );
    if (names.length > 0) pages.set(file, names);
  }
  return pages;
}

/** Serves the built files under `base`, on a free port. */
async function serve(directory, base, files) {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = decodeURIComponent(pathname.slice(base.length)).replace(
      /(^|\/)$/,
      '$1index.html',
    );
    // Only what was listed: nothing outside of the directory.
    if (!pathname.startsWith(base) || !files.has(file)) {
      response.writeHead(404).end();
      return;
    }
    const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
    response.writeHead(200, { 'content-type': type });
    response.end(readFileSync(path.join(directory, file)));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

async function runInNode(directory, name) {
  const file = path.resolve(directory, `${name}.ts`);
  const { default: example } = await import(pathToFileURL(file).href);
  const lines = [];
  await example((line) => lines.push(line));
  return lines.join('\n');
}

/** Clicks every button of a page. */
async function runPage(browser, url, file, names) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const runs = [];
  try {
    await page.goto(url + file.replace(/index\.html$/, ''));
    for (const [index, name] of names.entries()) {
      const element = page.locator('[data-example]').nth(index);
      let output = null;
      try {
        await element.locator(':scope > button').click();
        const printed = element.locator(':scope > pre');
        await printed.waitFor({ state: 'visible' });
        output = await printed.textContent();
      } catch (error) {
        errors.push(String(error).split('\n')[0]);
      }
      runs.push({ page: file, name, output, errors: errors.splice(0) });
    }
  } finally {
    await page.close();
  }
  return runs;
}

if (import.meta.main) {
  const [directory, base, sources] = process.argv.slice(2);
  if (!directory || !base || !sources) {
    console.error(
      'Usage: node tools/docs/examples.mjs <dist> <base> <examples>',
    );
    process.exit(2);
  }
  const files = readSite(directory);
  const pages = findExamples(files);
  const names = new Set([...pages.values()].flat());
  const expected = new Map();
  fixChance();
  for (const name of names) expected.set(name, await runInNode(sources, name));

  const server = await serve(directory, base, files);
  let runs = [];
  try {
    const { CHROME_PATH } = process.env;
    const browser = await chromium.launch({
      timeout: 30_000,
      ...(CHROME_PATH
        ? { executablePath: CHROME_PATH }
        : { channel: 'chrome' }),
    });
    try {
      const context = await browser.newContext();
      context.setDefaultTimeout(10_000);
      await context.addInitScript(fixChance);
      const url = `http://127.0.0.1:${server.address().port}${base}`;
      runs = (
        await Promise.all(
          [...pages].map(([file, found]) => runPage(context, url, file, found)),
        )
      ).flat();
    } finally {
      await browser.close();
    }
  } finally {
    server.close();
  }

  const problems = findProblems(runs, expected);
  if (runs.length === 0) {
    problems.push(`no example in ${directory}: build it first`);
  }
  for (const problem of problems) console.error(problem);
  console.log(
    `${runs.length} examples run in a browser, ${problems.length} problem(s)`,
  );
  process.exitCode = problems.length > 0 ? 1 : 0;
}
