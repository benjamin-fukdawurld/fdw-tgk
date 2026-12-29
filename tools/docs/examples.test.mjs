import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findExamples, findProblems } from './examples.mjs';

const run = (more = {}) => ({
  page: 'a/index.html',
  name: 'a',
  output: 'one\ntwo',
  errors: [],
  ...more,
});
const expected = new Map([['a', 'one\ntwo']]);

test('accepts the same output as in Node', () => {
  assert.deepEqual(findProblems([run()], expected), []);
});

test('reports another output, or none', () => {
  assert.deepEqual(
    findProblems([run({ output: 'one' }), run({ output: null })], expected),
    [
      'a/index.html: a: printed "one" instead of "one\\ntwo"',
      'a/index.html: a: printed null instead of "one\\ntwo"',
    ],
  );
});

test('reports the errors of the page', () => {
  assert.deepEqual(findProblems([run({ errors: ['Error: no'] })], expected), [
    'a/index.html: a: Error: no',
  ]);
});

test('reports an example that did not run', () => {
  assert.deepEqual(findProblems([], expected), ['a: on no page']);
});

test('finds the examples of the built pages, in order', () => {
  const files = new Map([
    ['a/index.html', '<div data-example="b"></div><div data-example="a">'],
    ['index.html', '<p>data-example</p>'],
    ['a.css', null],
  ]);
  assert.deepEqual([...findExamples(files)], [['a/index.html', ['b', 'a']]]);
});
