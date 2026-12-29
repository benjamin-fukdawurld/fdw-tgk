import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findProblems } from './pages.mjs';

const page = (body = '') => `---\ntitle: T\ndescription: D\n---\n${body}`;

test('accepts translated pages', () => {
  const pages = new Map([
    ['index.mdx', page()],
    ['fr/index.mdx', page()],
    ['tutorials/a.mdx', page('<Example name="a" />')],
    ['fr/tutorials/a.mdx', page('<Example name="a" />')],
  ]);
  assert.deepEqual(findProblems(pages), []);
});

test('reports a missing translation, both ways', () => {
  const pages = new Map([
    ['guides/a.md', page()],
    ['fr/guides/b.md', page()],
  ]);
  assert.deepEqual(findProblems(pages), [
    'guides/a.md: no French version',
    'fr/guides/b.md: no English version',
  ]);
});

test('reports a missing title or description', () => {
  const pages = new Map([
    ['a.md', '---\ntitle: T\n---\n'],
    ['fr/a.md', 'no frontmatter'],
  ]);
  assert.deepEqual(findProblems(pages), [
    'a.md: no description',
    'fr/a.md: no title',
    'fr/a.md: no description',
  ]);
});

test('reports a tutorial without a live example', () => {
  const pages = new Map([
    ['tutorials/a.md', page()],
    ['fr/tutorials/a.mdx', page('<Example name="a" />')],
  ]);
  assert.deepEqual(findProblems(pages), [
    'tutorials/a.md: a tutorial needs a live example',
  ]);
});
