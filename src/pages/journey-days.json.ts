import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseIcs } from '../lib/ics.ts';
import {
  classifyEvent,
  courseOf,
  dayTitleFor,
  dedupeEvents,
  nairobiDateOf,
  objectiveOf,
  themeForDay,
  timeLabelOf,
  type CalendarEventLike,
  type JourneyDay,
  type JourneyMilestone,
} from '../lib/journey.ts';

const CONTENT_ROOT = fileURLToPath(new URL('../../content', import.meta.url));
const ICS_PATH = path.join(CONTENT_ROOT, 'calendar', 'early-spring-2027-study-plan.ics');

export async function GET() {
  const text = fs.readFileSync(ICS_PATH, 'utf8');
  const parsed = parseIcs(text, {
    expandFrom: Date.parse('2027-01-01T00:00:00Z'),
    expandTo: Date.parse('2027-05-01T00:00:00Z'),
    maxPerEvent: 1000,
  });

  const events: CalendarEventLike[] = parsed.events.map((e) => ({
    uid: e.uid,
    summary: e.summary,
    description: e.description,
    start: e.start,
    end: e.end,
    allDay: e.allDay,
  }));

  const deduped = dedupeEvents(events);

  // group by Nairobi date
  const map = new Map<string, { allDay: CalendarEventLike[]; timed: CalendarEventLike[] }>();
  for (const ev of deduped) {
    const date = nairobiDateOf(ev.start);
    if (!map.has(date)) map.set(date, { allDay: [], timed: [] });
    const b = map.get(date)!;
    if (ev.allDay) b.allDay.push(ev);
    else b.timed.push(ev);
  }

  const days: JourneyDay[] = [];
  let dayNumber = 0;
  const sortedDates = Array.from(map.keys()).sort();
  for (const date of sortedDates) {
    const bucket = map.get(date)!;
    // skip days with no timed academic events? Keep if has weekly objectives or timed events
    if (bucket.timed.length === 0 && bucket.allDay.length === 0) continue;
    // weekly objective from all-day events
    const weekly = bucket.allDay.find((e) => /Weekly Objectives/i.test(e.summary));
    const weeklyText = weekly ? weekly.description || weekly.summary : undefined;
    const milestones: JourneyMilestone[] = bucket.timed
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((e) => ({
        id: `${e.uid}::${e.start}`,
        uid: e.uid,
        title: e.summary,
        course: courseOf(e.summary),
        category: classifyEvent(e.summary),
        start: e.start,
        end: e.end,
        timeLabel: timeLabelOf(e.start, e.end, false),
        description: objectiveOf(e.description) || undefined,
        url: undefined,
        websiteUrl: undefined,
      }));
    if (milestones.length === 0 && !weekly) continue;
    dayNumber += 1;
    const courses = Array.from(new Set(milestones.map((m) => m.course).filter(Boolean))) as string[];
    days.push({
      date,
      dayNumber,
      title: dayTitleFor(dayNumber, date, weeklyText),
      theme: themeForDay(dayNumber, courses),
      weeklyObjective: weeklyText,
      milestones,
    });
  }

  const body = {
    semester: 'Early Spring 2027',
    timeZone: 'Africa/Nairobi',
    days,
  };

  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}
