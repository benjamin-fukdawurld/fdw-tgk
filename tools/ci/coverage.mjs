// The coverage of the packages, from the reports their tests leave under
// coverage/ (tools/vitest/coverage.mjs).
//
//   node tools/ci/coverage.mjs                    prints the table
//   node tools/ci/coverage.mjs --update <file>    writes it into a document
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const BEGIN = '<!-- coverage:start -->';
export const FINISH = '<!-- coverage:end -->';

const COLUMNS = ['lines', 'branches', 'functions', 'statements'];
const SUMMARY = 'coverage-summary.json';

/** The totals of each measured package, by its path, sorted by path. */
export function readReports(directory) {
  return globSync(`**/${SUMMARY}`, { cwd: directory })
    .map((file) => ({
      name: path.dirname(file).split(path.sep).join('/'),
      total: JSON.parse(readFileSync(path.join(directory, file), 'utf8')).total,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** A package without code has nothing to cover: a dash, not 0 or 100 %. */
function percent(metric) {
  return metric?.total > 0 ? `${metric.pct.toFixed(1)} %` : '–';
}

function toLine({ name, total }) {
  return `| ${[name, ...COLUMNS.map((c) => percent(total[c]))].join(' | ')} |`;
}

/** The Markdown table; `extraLines` are rows already written. */
export function toTable(reports, extraLines = []) {
  return [
    '| Package | Lines | Branches | Functions | Statements |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...[...reports.map(toLine), ...extraLines].sort(),
  ].join('\n');
}

const packageOf = (line) => line.split('|')[1]?.trim() ?? '';

/**
 * `text` with its table replaced. The row of a package that was not measured
 * this time is kept as long as `isPackage` says the package still exists.
 */
export function replaceTable(text, reports, isPackage) {
  const begin = text.indexOf(BEGIN);
  const finish = text.indexOf(FINISH);
  if (begin === -1 || finish < begin) {
    throw new Error(`The document needs ${BEGIN} then ${FINISH}`);
  }
  const measured = new Set(reports.map((r) => r.name));
  const kept = text
    .slice(begin, finish)
    .split('\n')
    .filter((line) => {
      const name = packageOf(line);
      return name.includes('/') && !measured.has(name) && isPackage(name);
    });
  const head = text.slice(0, begin + BEGIN.length);
  return `${head}\n\n${toTable(reports, kept)}\n\n${text.slice(finish)}`;
}

if (import.meta.main) {
  const reports = readReports('coverage');
  if (reports.length === 0) {
    console.error('No coverage report: run `npm run coverage` first.');
    process.exit(1);
  }
  const [flag, file] = process.argv.slice(2);
  if (flag === '--update' && file) {
    const text = readFileSync(file, 'utf8');
    writeFileSync(file, replaceTable(text, reports, existsSync));
    console.log(`${file}: ${reports.length} package(s) updated`);
  } else {
    console.log(toTable(reports));
  }
}
