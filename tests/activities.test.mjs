import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REMINDER_HOURS,
  buildManualEvent,
  dueReminders,
  findDuplicate,
  formatCountdown,
  isDuplicate,
  mergeEvents,
  parseInvite,
  pickActivities,
  reminderTriggers,
  applicableReminders,
  validateManualEvent,
  zonedDateTimeToUtc,
} from '../src/lib/activities.ts';

const ev = (id, start, end, extra = {}) => ({
  id,
  uid: id,
  title: id,
  category: 'hackathon',
  start: new Date(start).toISOString(),
  end: new Date(end).toISOString(),
  allDay: false,
  source: 'manual',
  createdAt: 0,
  status: 'confirmed',
  ...extra,
});

test('pickActivities uses actual times, gaps and overlaps', () => {
  const base = Date.UTC(2027, 0, 10, 9, 0);
  const events = [
    ev('a', base, base + 3600000),
    ev('b', base + 3600000 + 900000, base + 2 * 3600000),
    ev('c', base + 3 * 3600000, base + 4 * 3600000),
  ];
  const at930 = pickActivities(events, base + 1800000);
  assert.equal(at930.now[0].id, 'a');
  assert.equal(at930.upNext.id, 'b');
  assert.equal(at930.comingUp.id, 'c');

  // Gap: nothing is active, next is still found (no invented activity).
  const inGap = pickActivities(events, base + 3600000 + 60000);
  assert.equal(inGap.now.length, 0);
  assert.equal(inGap.upNext.id, 'b');
  assert.equal(inGap.comingUp.id, 'c');

  // Overlapping events are both current, none discarded.
  const overlaps = [ev('x', base, base + 7200000), ev('y', base + 1800000, base + 5400000)];
  const at = pickActivities(overlaps, base + 2400000);
  assert.deepEqual(at.now.map((e) => e.id).sort(), ['x', 'y']);
  assert.equal(at.upNext, null);
});

test('formatCountdown gives days, hours and minutes', () => {
  assert.equal(formatCountdown(0), '0m');
  assert.equal(formatCountdown(90 * 60000), '1h 30m');
  assert.equal(formatCountdown((26 * 60 + 5) * 60000), '1d 2h');
});

test('time zone conversion respects DST and offsets', () => {
  assert.equal(zonedDateTimeToUtc('2027-01-15', '14:00', 'Africa/Nairobi'), Date.UTC(2027, 0, 15, 11, 0));
  // January in New York is EST (UTC-5); July is EDT (UTC-4).
  assert.equal(zonedDateTimeToUtc('2027-01-15', '14:00', 'America/New_York'), Date.UTC(2027, 0, 15, 19, 0));
  assert.equal(zonedDateTimeToUtc('2027-07-15', '14:00', 'America/New_York'), Date.UTC(2027, 6, 15, 18, 0));
  assert.equal(zonedDateTimeToUtc('2027-01-15', '14:00', 'Not/AZone'), null);
});

test('manual event validation and creation', () => {
  const good = {
    title: 'GDG Nairobi meetup',
    organizer: 'Google Developer Group',
    category: 'workshop',
    date: '2027-02-01',
    startTime: '18:00',
    endTime: '20:00',
    timezone: 'Africa/Nairobi',
    location: 'Nairobi',
    meetingUrl: '',
    description: '<b>Hello</b> there',
    registrationUrl: 'https://example.com/register',
    websiteUrl: '',
    notes: '',
  };
  assert.deepEqual(validateManualEvent(good), {});
  assert.ok(validateManualEvent({ ...good, title: '' }).title);
  assert.ok(validateManualEvent({ ...good, endTime: '17:00' }).endTime);
  assert.ok(validateManualEvent({ ...good, registrationUrl: 'javascript:alert(1)' }).registrationUrl);
  assert.ok(validateManualEvent({ ...good, timezone: 'Mars/Base' }).timezone);
  const event = buildManualEvent(good, 1000);
  assert.equal(event.start, '2027-02-01T15:00:00.000Z');
  assert.equal(event.description, 'Hello there');
  assert.equal(event.createdAt, 1000);
});

test('duplicate detection handles UID and fallback, not recurring occurrences', () => {
  const start = Date.UTC(2027, 2, 1, 15, 0);
  const existing = ev('e1', start, start + 3600000, { title: 'Workshop', organizer: 'GDG', uid: 'uid-1' });
  assert.equal(isDuplicate({ ...existing, id: 'new' }, existing), true);
  assert.equal(isDuplicate({ ...existing, id: 'new', uid: 'other', title: 'Workshop' }, existing), true);
  assert.equal(isDuplicate({ ...existing, id: 'new', uid: 'other', title: 'Workshop', start: new Date(start + 86400000).toISOString() }, existing), false);
  assert.equal(isDuplicate({ ...existing, id: 'new', uid: 'other', title: 'Different' }, existing), false);
  assert.equal(findDuplicate({ ...existing, id: 'new' }, []), null);
});

test('ICS import parses timezone, fields, cancelled and invalid files', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Test//EN',
    'BEGIN:VEVENT',
    'UID:evt-100@example',
    'DTSTART;TZID=America/New_York:20270115T090000',
    'DTEND;TZID=America/New_York:20270115T110000',
    'SUMMARY:Spring Hackathon',
    'ORGANIZER;CN=MIT Hacker:mailto:hack@example.com',
    'LOCATION:Cambridge, MA',
    'DESCRIPTION:Build <b>things</b>\\nSecond line',
    'URL:https://example.org/hack',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const ok = parseInvite(ics, Date.UTC(2027, 0, 1));
  assert.equal(ok.error, null);
  assert.equal(ok.events.length, 1);
  const e = ok.events[0];
  assert.equal(e.title, 'Spring Hackathon');
  assert.equal(e.uid, 'evt-100@example');
  assert.equal(e.start, '2027-01-15T14:00:00.000Z'); // 09:00 EST = 14:00 UTC
  assert.equal(e.end, '2027-01-15T16:00:00.000Z');
  assert.equal(e.location, 'Cambridge, MA');
  assert.ok(e.description.includes('Second line'));
  assert.equal(e.websiteUrl, 'https://example.org/hack');

  assert.ok(parseInvite('not a calendar', 0).error);
  assert.ok(parseInvite('', 0).error);
  assert.ok(parseInvite(ics + 'x'.repeat(600 * 1024), 0).error);

  const cancelled = ics.replace('END:VEVENT', 'STATUS:CANCELLED\r\nEND:VEVENT');
  const c = parseInvite(cancelled, Date.UTC(2027, 0, 1));
  assert.ok(c.error);
  assert.ok(c.warnings.length > 0);
});

test('ICS recurring event expands and is not flagged as duplicate', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:weekly-1@example',
    'DTSTART:20270201T160000Z',
    'DTEND:20270201T170000Z',
    'RRULE:FREQ=WEEKLY;COUNT=3',
    'SUMMARY:Weekly seminar',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const r = parseInvite(ics, Date.UTC(2027, 0, 1));
  assert.equal(r.error, null);
  assert.equal(r.events.length, 3);
  assert.ok(r.warnings.some((w) => /recurring/i.test(w)));
  assert.equal(isDuplicate(r.events[1], r.events[0]), false);
});

test('reminders use the exact seven intervals and skip past/cancelled ones', () => {
  assert.deepEqual([...REMINDER_HOURS], [72, 36, 24, 12, 6, 3, 1]);
  const start = Date.UTC(2027, 3, 1, 12, 0);
  const created = start - 30 * 3600000;
  const e = ev('r1', start, start + 3600000, { createdAt: created });
  const triggers = reminderTriggers(e);
  assert.deepEqual(triggers.map((t) => t.hours), [72, 36, 24, 12, 6, 3, 1]);
  // Imported 30 h before start: 72 h and 36 h have passed, only remaining ones apply.
  const applicable = applicableReminders(e, created);
  assert.deepEqual(applicable.map((t) => t.hours), [24, 12, 6, 3, 1]);

  const at24 = start - 24 * 3600000;
  const due = dueReminders([e], at24 + 5 * 60000);
  assert.deepEqual(due.map((d) => d.hours), [24]);
  // Outside the grace window a stale reminder does not replay.
  assert.equal(dueReminders([e], at24 + 60 * 60000).length, 0);
  // Cancelled or already started events produce nothing.
  assert.equal(dueReminders([{ ...e, status: 'cancelled' }], at24 + 60000).length, 0);
  assert.equal(dueReminders([e], start + 60000).length, 0);
});

test('mergeEvents drops cancelled entries and exact duplicates', () => {
  const start = Date.UTC(2027, 4, 1, 10, 0);
  const a = ev('a', start, start + 3600000);
  const b = ev('b', start, start + 3600000, { status: 'cancelled' });
  const merged = mergeEvents([a], [a, b]);
  assert.equal(merged.length, 1);
});

