import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findBrokenLinks } from './links.mjs';

const site = (html) =>
  new Map([
    ['index.html', html],
    ['guide/index.html', '<h2 id="start">Start</h2>'],
    ['style.css', null],
  ]);

test('accepts pages, anchors, files and external links', () => {
  const html = [
    '<a href="/kit/guide/"></a>',
    '<a href="guide/#start"></a>',
    '<link href="/kit/style.css">',
    '<a href="https://example.com/x"></a>',
  ].join('');
  assert.deepEqual(findBrokenLinks(site(html), '/kit/'), []);
});

test('reports a missing page, a missing anchor, a link out of the base', () => {
  const html =
    '<a href="/kit/no/"></a><a href="/kit/guide/#no"></a><a href="/x/"></a>';
  assert.deepEqual(findBrokenLinks(site(html), '/kit/'), [
    'index.html: /kit/no/ (no such page)',
    'index.html: /kit/guide/#no (no such anchor)',
    'index.html: /x/ (outside of /kit/)',
  ]);
});
