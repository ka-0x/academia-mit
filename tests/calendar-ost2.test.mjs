import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parseIcs } from '../src/lib/ics.ts';

const from = Date.UTC(2025, 0, 1);
const to = Date.UTC(2028, 11, 31, 23, 59, 59);

function readEvents(path) {
  const ics = fs.readFileSync(path, 'utf8');
  return parseIcs(ics, { expandFrom: from, expandTo: to, maxPerEvent: 1000 }).events;
}

const mainEvents = readEvents(new URL('../content/calendar/early-spring-2027-study-plan.ics', import.meta.url));
const ost2Events = readEvents(new URL('../content/calendar/ost2-cybersecurity.ics', import.meta.url));

const weeks = [
  { label: '2027-02-15', start: Date.UTC(2027, 1, 15), end: Date.UTC(2027, 1, 22) },
  { label: '2027-02-22', start: Date.UTC(2027, 1, 22), end: Date.UTC(2027, 2, 1) },
  { label: '2027-03-01', start: Date.UTC(2027, 2, 1), end: Date.UTC(2027, 2, 8) },
  { label: '2027-03-08', start: Date.UTC(2027, 2, 8), end: Date.UTC(2027, 2, 15) },
  { label: '2027-03-15', start: Date.UTC(2027, 2, 15), end: Date.UTC(2027, 2, 22) },
];

function inWeek(event, week) {
  const ms = new Date(event.start).getTime();
  return ms >= week.start && ms < week.end;
}

function minutes(event) {
  return (new Date(event.end).getTime() - new Date(event.start).getTime()) / 60000;
}

test('OST2 events have unique UIDs', () => {
  assert.equal(new Set(ost2Events.map((e) => e.uid)).size, ost2Events.length);
});

test('OST2 events do not overlap other calendar events', () => {
  for (const ost of ost2Events) {
    const ostStart = new Date(ost.start).getTime();
    const ostEnd = new Date(ost.end).getTime();
    for (const other of mainEvents) {
      if (other.allDay) continue;
      const otherStart = new Date(other.start).getTime();
      const otherEnd = new Date(other.end).getTime();
      const overlaps = ostStart < otherEnd && otherStart < ostEnd;
      assert.equal(overlaps, false, `overlap: ${ost.uid} and ${other.uid}`);
    }
  }
});

test('project-milestones.ics remains unchanged against HEAD', () => {
  const current = fs.readFileSync(new URL('../content/calendar/project-milestones.ics', import.meta.url));
  const original = execFileSync('git', ['show', 'HEAD:content/calendar/project-milestones.ics'], {
    cwd: process.cwd(),
  });
  assert.deepEqual(current, original);
});

for (const week of weeks) {
  test(`OST2 week ${week.label} has the required 420-minute allocation`, () => {
    const ostWeek = ost2Events.filter((e) => inWeek(e, week));
    const course = ostWeek.filter((e) => /Course material/i.test(e.summary));
    const practice = ostWeek.filter((e) => /Practical exercises/i.test(e.summary));
    assert.equal(course.length, 1, 'expected one course-material event');
    assert.equal(practice.length, 1, 'expected one practical-exercises event');
    assert.equal(
      course.reduce((sum, e) => sum + minutes(e), 0),
      120,
      'course material minutes',
    );
    assert.equal(
      practice.reduce((sum, e) => sum + minutes(e), 0),
      60,
      'practical exercise minutes',
    );

    const securityWeek = mainEvents.filter(
      (e) => inWeek(e, week) && e.xProps?.['X-STUDY-KIND'] === 'security-research',
    );
    assert.equal(
      securityWeek.reduce((sum, e) => sum + minutes(e), 0),
      180,
      'independent security research minutes',
    );

    const reviewWeek = mainEvents.filter(
      (e) => inWeek(e, week) && /^Weekly Research Review\b/i.test(e.summary) && /Security Portfolio/i.test(e.summary),
    );
    assert.equal(reviewWeek.length, 1, 'expected one security portfolio review');
    assert.equal(
      reviewWeek.reduce((sum, e) => sum + minutes(e), 0),
      60,
      'portfolio review minutes',
    );

    const total =
      course.reduce((sum, e) => sum + minutes(e), 0) +
      practice.reduce((sum, e) => sum + minutes(e), 0) +
      securityWeek.reduce((sum, e) => sum + minutes(e), 0) +
      reviewWeek.reduce((sum, e) => sum + minutes(e), 0);
    assert.equal(total, 420, 'total weekly security-development minutes');
  });
}
