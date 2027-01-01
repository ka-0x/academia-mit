import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const header = fs.readFileSync(new URL('../src/components/Header.astro', import.meta.url), 'utf8');

test('header overflow uses native disclosure semantics', () => {
  assert.match(header, /<details class="header-overflow">/);
  assert.match(header, /<summary class="btn btn-icon header-overflow-toggle"/);
  assert.doesNotMatch(header, /role="menu"/);
  assert.doesNotMatch(header, /role="menuitem"/);
});

test('header overflow script closes on outside click and Escape', () => {
  assert.match(header, /!overflow\.contains\(event\.target\)/);
  assert.match(header, /event\.key === 'Escape'/);
  assert.match(header, /summary\?\.focus\(\)/);
});

test('header overflow script closes after an item action', () => {
  assert.match(header, /target\.closest\('\.header-overflow-item'\)/);
  assert.match(header, /overflow\.open = false/);
});

test('header overflow exposes expanded state', () => {
  assert.match(header, /aria-expanded/);
  assert.match(header, /syncExpanded/);
});

test('header overflow contains theme and search actions', () => {
  assert.match(header, /data-theme-toggle/);
  assert.match(header, /data-cmdk-open/);
});
