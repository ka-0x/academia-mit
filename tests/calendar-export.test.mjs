import test from 'node:test';
import assert from 'node:assert/strict';
import { getCalendarSources } from '../src/lib/calendar.ts';
import { parseIcs } from '../src/lib/ics.ts';
import { buildExportEvents, isResearchEvent, splitIcsCalendar } from '../src/lib/ics-export.ts';

const from = Date.UTC(2025, 0, 1);
const to = Date.UTC(2028, 11, 31, 23, 59, 59);
const sources = getCalendarSources();
const parsed = sources.map((source) => ({
  ...source,
  events: parseIcs(source.ics, { expandFrom: from, expandTo: to, maxPerEvent: 1000 }).events,
}));
const exportEvents = parsed.flatMap((source) => buildExportEvents(source.id, source.label, source.events));
const researchEvents = exportEvents.filter(isResearchEvent);

test('research sessions export in one valid calendar under Google Calendar 1 MB limit', () => {
  assert.equal(researchEvents.length, 195);
  const files = splitIcsCalendar(researchEvents, {
    calendarName: 'Research programme',
    fileNamePrefix: 'research-sessions',
  });
  assert.equal(files.length, 1);
  assert.equal(files[0].name, 'research-sessions.ics');
  assert.ok(files[0].bytes <= 1_000_000, `research export is ${files[0].bytes} bytes`);
  assert.equal(files[0].eventCount, 195);

  const reparsed = parseIcs(files[0].content, { expandFrom: from, expandTo: to });
  assert.equal(reparsed.events.length, 195);
  assert.equal(reparsed.events.filter(isResearchEvent).length, 195);
  assert.equal(new Set(reparsed.events.map((event) => event.uid)).size, 195);
});

test('full academic calendar export splits into files under 1 MB, folded and reparsable', () => {
  const files = splitIcsCalendar(exportEvents);
  assert.ok(files.length > 1, 'the full calendar is split for Google Calendar');
  assert.equal(files.reduce((sum, file) => sum + file.eventCount, 0), exportEvents.length);
  for (const file of files) {
    assert.ok(file.bytes <= 1_000_000, `${file.name} is ${file.bytes} bytes`);
    for (const line of file.content.split('\r\n')) {
      assert.ok(new TextEncoder().encode(line).length <= 75, `unfolded line in ${file.name}`);
    }
    const reparsed = parseIcs(file.content, { expandFrom: from, expandTo: to, maxPerEvent: 1000 });
    assert.equal(reparsed.events.length, file.eventCount, `${file.name} event count`);
  }

  const allReparsed = files.flatMap((file) => parseIcs(file.content, { expandFrom: from, expandTo: to, maxPerEvent: 1000 }).events);
  assert.equal(allReparsed.length, exportEvents.length);
  assert.equal(new Set(allReparsed.map((event) => event.uid)).size, allReparsed.length, 'every exported event has a unique UID');
  assert.equal(allReparsed.filter(isResearchEvent).length, 195);
});
