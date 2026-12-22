import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';

/**
 * Academic calendar sources for the Calendar section on /curriculum.
 *
 * `content/calendar.yaml` lists public .ics URLs. `npm run data:calendar`
 * downloads each URL into `content/calendar/<id>.ics`. Every .ics file in
 * `content/calendar/` is then embedded in the page at build time.
 */

const CONTENT_ROOT = fileURLToPath(new URL('../../content', import.meta.url));
const FEEDS_FILE = 'calendar.yaml';
const CALENDAR_DIR = 'calendar';

const feedSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/i, 'Use letters, numbers and dashes'),
  label: z.string().min(1),
  url: z.string().url(),
});

const configSchema = z.object({
  sources: z.array(feedSchema).default([]),
});

export interface CalendarFeed {
  id: string;
  label: string;
  url: string;
}

export interface CalendarSource {
  id: string;
  label: string;
  /** Raw iCalendar text, embedded in the page and parsed in the browser. */
  ics: string;
}

export function getCalendarFeeds(): CalendarFeed[] {
  const file = path.join(CONTENT_ROOT, FEEDS_FILE);
  if (!fs.existsSync(file)) return [];
  let raw: unknown;
  try {
    raw = YAML.parse(fs.readFileSync(file, 'utf8')) ?? {};
  } catch (error) {
    throw new Error(`[content] Could not parse content/${FEEDS_FILE}: ${(error as Error).message}`);
  }
  const result = configSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`[content] content/${FEEDS_FILE} is invalid:\n${issues}`);
  }
  return result.data.sources;
}

function humanise(id: string): string {
  return id
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** Every .ics file in content/calendar/, ordered by content/calendar.yaml, then by file name. */
export function getCalendarSources(): CalendarSource[] {
  const dir = path.join(CONTENT_ROOT, CALENDAR_DIR);
  const feeds = getCalendarFeeds();
  const feedOrder = new Map(feeds.map((feed, index) => [feed.id, index]));
  const labels = new Map(feeds.map((feed) => [feed.id, feed.label]));

  const files = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((file) => file.toLowerCase().endsWith('.ics'))
        .sort((a, b) => {
          const idA = a.replace(/\.ics$/i, '');
          const idB = b.replace(/\.ics$/i, '');
          const orderA = feedOrder.get(idA) ?? Number.MAX_SAFE_INTEGER;
          const orderB = feedOrder.get(idB) ?? Number.MAX_SAFE_INTEGER;
          return orderA - orderB || a.localeCompare(b);
        })
    : [];

  const sources: CalendarSource[] = [];
  for (const file of files) {
    const ics = fs.readFileSync(path.join(dir, file), 'utf8');
    if (!/BEGIN:VCALENDAR/i.test(ics)) continue;
    const id = file.replace(/\.ics$/i, '');
    const nameMatch = /^X-WR-CALNAME[^:]*:(.*)$/im.exec(ics);
    const icsName = nameMatch ? nameMatch[1].trim() : '';
    sources.push({ id, label: labels.get(id) ?? icsName ?? humanise(id), ics });
  }
  return sources;
}
