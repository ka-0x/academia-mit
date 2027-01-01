import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseIcs } from '../src/lib/ics.ts';
import { objectiveOf } from '../src/lib/notifications.ts';

test('objective extraction reads an explicit Objective line', () => {
  const description = 'Objective: Complete 2 hours of course material.\nResearch discipline: Security Research';
  assert.equal(objectiveOf(description), 'Complete 2 hours of course material.');
});

test('objective extraction falls back to the first line', () => {
  const description = 'First line becomes the objective.\nSecond line.';
  assert.equal(objectiveOf(description), 'First line becomes the objective.');
});

test('objective extraction handles missing descriptions', () => {
  assert.equal(objectiveOf(''), null);
});

test('OST2 descriptions contain extractable objectives', () => {
  const ics = fs.readFileSync(new URL('../content/calendar/ost2-cybersecurity.ics', import.meta.url), 'utf8');
  const events = parseIcs(ics, {
    expandFrom: Date.UTC(2027, 0, 1),
    expandTo: Date.UTC(2027, 11, 31),
    maxPerEvent: 1000,
  }).events;
  assert.ok(events.length > 0);
  assert.ok(
    events.every(
      (event) => typeof objectiveOf(event.description) === 'string' && objectiveOf(event.description).length > 0,
    ),
  );
});

test('NotificationBell renders objectives when present', () => {
  const source = fs.readFileSync(new URL('../src/components/NotificationBell.astro', import.meta.url), 'utf8');
  assert.match(source, /if \(item\.objective\)/);
  assert.match(source, /objective\.textContent = item\.objective/);
});
