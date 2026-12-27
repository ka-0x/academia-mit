/**
 * Small iCalendar (RFC 5545) reader for the academic calendar on /curriculum.
 *
 * It covers what Hydrant, Google Calendar and the MIT Registrar export:
 * folded lines, all-day and timed events, TZID / UTC dates, escaped text,
 * EXDATE / RDATE and simple RRULE recurrences (DAILY, WEEKLY, MONTHLY,
 * YEARLY). It runs in the browser and at build time, so it has no Node imports.
 */

export interface IcsEvent {
  uid: string;
  summary: string;
  description: string;
  location: string;
  /** Start instant, ISO 8601 UTC. All-day events start at 00:00 UTC on the date. */
  start: string;
  /** End instant, ISO 8601 UTC, exclusive. */
  end: string;
  allDay: boolean;
  /** Custom X- properties (for example X-STUDY-KIND, X-RESEARCH-PROJECT). */
  xProps?: Record<string, string>;
}

export interface ParsedCalendar {
  name: string;
  events: IcsEvent[];
}

export interface ParseIcsOptions {
  /** Earliest occurrence to keep, in UTC ms. Defaults to two years before now. */
  expandFrom?: number;
  /** Latest occurrence to keep, in UTC ms. Defaults to three years after now. */
  expandTo?: number;
  /** Safety cap for one recurring event. */
  maxPerEvent?: number;
}

/* -------------------------------------------------------------------------- */
/* Content lines                                                              */
/* -------------------------------------------------------------------------- */

interface ContentLine {
  name: string;
  params: Record<string, string>;
  value: string;
}

function unfoldLines(text: string): string[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  const out: string[] = [];
  for (const line of lines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
      out[out.length - 1] += line.slice(1);
    } else {
      out.push(line);
    }
  }
  return out;
}

function parseContentLine(line: string): ContentLine | null {
  // The property name and parameters end at the first ':' outside quotes.
  let inQuotes = false;
  let colon = -1;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ':' && !inQuotes) {
      colon = i;
      break;
    }
  }
  if (colon < 0) return null;

  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);

  const parts: string[] = [];
  let current = '';
  inQuotes = false;
  for (const ch of head) {
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
    } else if (ch === ';' && !inQuotes) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);

  const name = (parts[0] ?? '').trim().toUpperCase();
  if (!name) return null;

  const params: Record<string, string> = {};
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim().toUpperCase();
    let paramValue = part.slice(eq + 1).trim();
    if (paramValue.startsWith('"') && paramValue.endsWith('"')) paramValue = paramValue.slice(1, -1);
    params[key] = paramValue;
  }

  return { name, params, value };
}

function unescapeText(value: string): string {
  return value.replace(/\\([\\;,nN])/g, (_, ch: string) => (ch === 'n' || ch === 'N' ? '\n' : ch));
}

/* -------------------------------------------------------------------------- */
/* Dates and time zones                                                       */
/* -------------------------------------------------------------------------- */

interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

interface DateValue {
  wall: WallTime;
  tzid: string | null;
  allDay: boolean;
}

function parseDateValue(value: string, params: Record<string, string>): DateValue | null {
  const raw = value.trim().replace(/^"|"$/g, '');
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(raw);
  if (dateOnly) {
    return {
      wall: { year: Number(dateOnly[1]), month: Number(dateOnly[2]), day: Number(dateOnly[3]), hour: 0, minute: 0, second: 0 },
      tzid: null,
      allDay: true,
    };
  }
  const dateTime = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(raw);
  if (!dateTime) return null;
  const isUtc = Boolean(dateTime[7]);
  return {
    wall: {
      year: Number(dateTime[1]),
      month: Number(dateTime[2]),
      day: Number(dateTime[3]),
      hour: Number(dateTime[4]),
      minute: Number(dateTime[5]),
      second: dateTime[6] ? Number(dateTime[6]) : 0,
    },
    // UTC values already carry their zone; only a TZID needs conversion.
    tzid: isUtc ? null : (params.TZID ?? null),
    allDay: false,
  };
}

const WINDOWS_ZONES: Record<string, string> = {
  'Eastern Standard Time': 'America/New_York',
  'Central Standard Time': 'America/Chicago',
  'Mountain Standard Time': 'America/Denver',
  'Pacific Standard Time': 'America/Los_Angeles',
  UTC: 'UTC',
};

const formatterCache = new Map<string, Intl.DateTimeFormat | null>();

function formatterFor(zone: string): Intl.DateTimeFormat | null {
  if (!formatterCache.has(zone)) {
    try {
      formatterCache.set(
        zone,
        new Intl.DateTimeFormat('en-US', {
          timeZone: zone,
          hourCycle: 'h23',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    } catch {
      formatterCache.set(zone, null);
    }
  }
  return formatterCache.get(zone) ?? null;
}

/** Pick a usable IANA zone from a TZID (handles "/mozilla.org/…/America/New_York" and Windows names). */
function resolveZone(tzid: string | null): string | null {
  if (!tzid) return null;
  const cleaned = tzid.replace(/^"|"$/g, '');
  const segments = cleaned.split('/').filter(Boolean);
  const candidates = [cleaned, segments.slice(-2).join('/'), segments[segments.length - 1] ?? '', WINDOWS_ZONES[cleaned] ?? ''];
  for (const candidate of candidates) {
    if (candidate && formatterFor(candidate)) return candidate;
  }
  return null;
}

/** Milliseconds the zone is ahead of UTC at a given instant (wall time minus UTC). */
function zoneOffsetMs(utcMs: number, zone: string): number {
  const formatter = formatterFor(zone);
  if (!formatter) return 0;
  const parts = formatter.formatToParts(new Date(utcMs));
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute'), read('second'));
  return asUtc - utcMs;
}

function wallToUtc(wall: WallTime, tzid: string | null): number {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  const zone = resolveZone(tzid);
  if (!zone) return guess;
  const first = zoneOffsetMs(guess, zone);
  let result = guess - first;
  const second = zoneOffsetMs(result, zone);
  if (second !== first) result = guess - second;
  return result;
}

/* -------------------------------------------------------------------------- */
/* Recurrence rules                                                           */
/* -------------------------------------------------------------------------- */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_CODES: Record<string, number> = { MO: 0, TU: 1, WE: 2, TH: 3, FR: 4, SA: 5, SU: 6 };

interface ByDay {
  weekday: number;
  ordinal: number | null;
}

interface Rule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval: number;
  count: number | null;
  until: number | null;
  byDay: ByDay[];
  byMonthDay: number[];
  byMonth: number[];
  wkst: number;
}

function parseRule(value: string, tzid: string | null): Rule | null {
  const text = value.replace(/^RRULE:/i, '').trim();
  const map: Record<string, string> = {};
  for (const part of text.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) map[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1);
  }

  const freq = (map.FREQ ?? '').toUpperCase();
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY' && freq !== 'YEARLY') return null;

  let until: number | null = null;
  if (map.UNTIL) {
    const parsed = parseDateValue(map.UNTIL, {});
    if (parsed) {
      until = parsed.allDay
        ? wallToUtc({ ...parsed.wall, hour: 23, minute: 59, second: 59 }, null)
        : wallToUtc(parsed.wall, parsed.tzid ?? tzid);
    }
  }

  const byDay: ByDay[] = [];
  for (const token of (map.BYDAY ?? '').split(',')) {
    const match = /^([+-]?\d+)?(MO|TU|WE|TH|FR|SA|SU)$/.exec(token.trim().toUpperCase());
    if (match) byDay.push({ weekday: WEEKDAY_CODES[match[2]], ordinal: match[1] ? Number(match[1]) : null });
  }

  const toInts = (raw: string | undefined) =>
    (raw ?? '')
      .split(',')
      .map((part) => Number.parseInt(part.trim(), 10))
      .filter((n) => Number.isFinite(n));

  const interval = Number.parseInt(map.INTERVAL ?? '1', 10);
  const count = map.COUNT ? Number.parseInt(map.COUNT, 10) : null;

  return {
    freq,
    interval: Number.isFinite(interval) && interval > 0 ? interval : 1,
    count: count !== null && Number.isFinite(count) && count > 0 ? count : null,
    until,
    byDay,
    byMonthDay: toInts(map.BYMONTHDAY),
    byMonth: toInts(map.BYMONTH).filter((month) => month >= 1 && month <= 12),
    wkst: WEEKDAY_CODES[(map.WKST ?? 'MO').toUpperCase()] ?? 0,
  };
}

function partsOf(dateMs: number): { year: number; month: number; day: number } {
  const date = new Date(dateMs);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Monday = 0 … Sunday = 6, read from a UTC-midnight date value. */
function weekdayOf(dateMs: number): number {
  return (new Date(dateMs).getUTCDay() + 6) % 7;
}

/** Dates in one month for a BYDAY entry such as MO (all Mondays) or 2TU, -1FR (nth). */
function monthlyByDay(year: number, month: number, byDay: ByDay): number[] {
  const total = daysInMonth(year, month);
  const matches: number[] = [];
  for (let day = 1; day <= total; day += 1) {
    const dateMs = Date.UTC(year, month - 1, day);
    if (weekdayOf(dateMs) === byDay.weekday) matches.push(dateMs);
  }
  if (byDay.ordinal === null) return matches;
  const index = byDay.ordinal > 0 ? byDay.ordinal - 1 : matches.length + byDay.ordinal;
  return index >= 0 && index < matches.length ? [matches[index]] : [];
}

/* -------------------------------------------------------------------------- */
/* Events                                                                     */
/* -------------------------------------------------------------------------- */

interface RawEvent {
  uid: string;
  summary: string;
  description: string;
  location: string;
  status: string;
  start: DateValue | null;
  end: DateValue | null;
  duration: string | null;
  rrule: string | null;
  rdates: DateValue[];
  exdates: Set<number>;
  recurrenceId: number | null;
  xProps: Record<string, string>;
}

function newRawEvent(): RawEvent {
  return {
    uid: '',
    summary: '',
    description: '',
    location: '',
    status: '',
    start: null,
    end: null,
    duration: null,
    rrule: null,
    rdates: [],
    exdates: new Set<number>(),
    recurrenceId: null,
    xProps: {},
  };
}

/** Parse a simple DURATION such as PT1H30M or P1D. */
function durationMs(value: string | null): number | null {
  if (!value) return null;
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value.trim().toUpperCase());
  if (!match) return null;
  const [, weeks, days, hours, minutes, seconds] = match;
  if (!weeks && !days && !hours && !minutes && !seconds) return null;
  return (
    (Number(weeks ?? 0) * 7 + Number(days ?? 0)) * DAY_MS +
    (Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0)) * 1000
  );
}

function eventSpan(raw: RawEvent): { startMs: number; duration: number } | null {
  if (!raw.start) return null;
  const startMs = wallToUtc(raw.start.wall, raw.start.tzid);
  let duration: number | null = null;
  if (raw.end) {
    duration = wallToUtc(raw.end.wall, raw.end.tzid ?? raw.start.tzid) - startMs;
  } else if (raw.duration) {
    duration = durationMs(raw.duration);
  }
  if (duration === null || duration < 0) duration = raw.start.allDay ? DAY_MS : 0;
  return { startMs, duration };
}

function makeEvent(raw: RawEvent, uid: string, startMs: number, duration: number): IcsEvent {
  return {
    uid,
    summary: raw.summary || '(No title)',
    description: raw.description,
    location: raw.location,
    start: new Date(startMs).toISOString(),
    end: new Date(startMs + duration).toISOString(),
    allDay: Boolean(raw.start?.allDay),
    ...(Object.keys(raw.xProps).length > 0 ? { xProps: raw.xProps } : {}),
  };
}

interface ExpandContext {
  expandFrom: number;
  expandTo: number;
  maxPerEvent: number;
}

function expandRawEvent(raw: RawEvent, uid: string, context: ExpandContext): IcsEvent[] {
  const span = eventSpan(raw);
  if (!span) return [];
  const { startMs, duration } = span;
  const { expandFrom, expandTo, maxPerEvent } = context;

  // Non-recurring: one event, plus any RDATE instances.
  if (!raw.rrule) {
    const events: IcsEvent[] = [];
    if (startMs >= expandFrom && startMs <= expandTo) events.push(makeEvent(raw, uid, startMs, duration));
    for (const rdate of raw.rdates) {
      const ms = wallToUtc(rdate.wall, rdate.tzid ?? raw.start?.tzid ?? null);
      if (ms >= expandFrom && ms <= expandTo && !raw.exdates.has(ms)) events.push(makeEvent(raw, uid, ms, duration));
    }
    return events;
  }

  const start = raw.start as DateValue;
  const rule = parseRule(raw.rrule, start.tzid);
  if (!rule) return startMs >= expandFrom && startMs <= expandTo ? [makeEvent(raw, uid, startMs, duration)] : [];

  const startDateMs = Date.UTC(start.wall.year, start.wall.month - 1, start.wall.day);
  const timeOfDay = { hour: start.wall.hour, minute: start.wall.minute, second: start.wall.second };
  const occurrences: number[] = [];
  let generated = 0;

  /** Returns false when the series ends (COUNT, UNTIL, range end or cap). */
  const visit = (dateMs: number): boolean => {
    if (dateMs > expandTo + 2 * DAY_MS) return false;
    const parts = partsOf(dateMs);
    const ms = wallToUtc({ ...parts, ...timeOfDay }, start.tzid);
    if (ms < startMs) return true;
    if (rule.until !== null && ms > rule.until) return false;
    generated += 1;
    if (ms >= expandFrom && !raw.exdates.has(ms)) {
      occurrences.push(ms);
      if (occurrences.length >= maxPerEvent) return false;
    }
    return rule.count === null || generated < rule.count;
  };

  if (rule.freq === 'DAILY') {
    for (let i = 0; i < 20000; i += 1) {
      if (!visit(startDateMs + i * rule.interval * DAY_MS)) break;
    }
  } else if (rule.freq === 'WEEKLY') {
    const startWeekday = weekdayOf(startDateMs);
    const weekStart = startDateMs - ((startWeekday - rule.wkst + 7) % 7) * DAY_MS;
    const offsets = (
      rule.byDay.length > 0 ? rule.byDay.map((day) => (day.weekday - rule.wkst + 7) % 7) : [(startWeekday - rule.wkst + 7) % 7]
    ).sort((a, b) => a - b);
    for (let week = 0; week < 20000; week += 1) {
      const base = weekStart + week * rule.interval * 7 * DAY_MS;
      let stop = false;
      for (const offset of offsets) {
        if (!visit(base + offset * DAY_MS)) {
          stop = true;
          break;
        }
      }
      if (stop) break;
    }
  } else if (rule.freq === 'MONTHLY') {
    const startMonthIndex = start.wall.year * 12 + (start.wall.month - 1);
    for (let i = 0; i < 4000; i += 1) {
      const monthIndex = startMonthIndex + i * rule.interval;
      const year = Math.floor(monthIndex / 12);
      const month = (monthIndex % 12) + 1;
      const dates: number[] = [];
      if (rule.byMonthDay.length > 0) {
        const total = daysInMonth(year, month);
        for (const day of rule.byMonthDay) {
          const realDay = day > 0 ? day : total + day + 1;
          if (realDay >= 1 && realDay <= total) dates.push(Date.UTC(year, month - 1, realDay));
        }
      } else if (rule.byDay.length > 0) {
        for (const day of rule.byDay) dates.push(...monthlyByDay(year, month, day));
      } else if (start.wall.day <= daysInMonth(year, month)) {
        dates.push(Date.UTC(year, month - 1, start.wall.day));
      }
      dates.sort((a, b) => a - b);
      let stop = false;
      for (const dateMs of dates) {
        if (!visit(dateMs)) {
          stop = true;
          break;
        }
      }
      if (stop || Date.UTC(year, month - 1, 1) > expandTo) break;
    }
  } else {
    // YEARLY
    for (let i = 0; i < 400; i += 1) {
      const year = start.wall.year + i * rule.interval;
      const months = rule.byMonth.length > 0 ? rule.byMonth : [start.wall.month];
      const dates: number[] = [];
      for (const month of months) {
        if (rule.byMonthDay.length > 0) {
          const total = daysInMonth(year, month);
          for (const day of rule.byMonthDay) {
            const realDay = day > 0 ? day : total + day + 1;
            if (realDay >= 1 && realDay <= total) dates.push(Date.UTC(year, month - 1, realDay));
          }
        } else if (rule.byDay.length > 0) {
          for (const day of rule.byDay) dates.push(...monthlyByDay(year, month, day));
        } else if (start.wall.day <= daysInMonth(year, month)) {
          dates.push(Date.UTC(year, month - 1, start.wall.day));
        }
      }
      dates.sort((a, b) => a - b);
      let stop = false;
      for (const dateMs of dates) {
        if (!visit(dateMs)) {
          stop = true;
          break;
        }
      }
      if (stop || Date.UTC(year, 0, 1) > expandTo) break;
    }
  }

  for (const rdate of raw.rdates) {
    const ms = wallToUtc(rdate.wall, rdate.tzid ?? start.tzid);
    if (ms >= expandFrom && ms <= expandTo && !raw.exdates.has(ms) && !occurrences.includes(ms)) occurrences.push(ms);
  }

  occurrences.sort((a, b) => a - b);
  return occurrences.map((ms) => makeEvent(raw, uid, ms, duration));
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export function parseIcs(text: string, options: ParseIcsOptions = {}): ParsedCalendar {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('Not an iCalendar (.ics) file');

  const now = Date.now();
  const context: ExpandContext = {
    expandFrom: options.expandFrom ?? now - 2 * 365 * DAY_MS,
    expandTo: options.expandTo ?? now + 3 * 365 * DAY_MS,
    maxPerEvent: options.maxPerEvent ?? 500,
  };

  let name = '';
  const rawEvents: RawEvent[] = [];
  let current: RawEvent | null = null;

  for (const line of unfoldLines(text)) {
    const parsed = parseContentLine(line);
    if (!parsed) continue;

    if (parsed.name === 'BEGIN' && parsed.value.trim().toUpperCase() === 'VEVENT') {
      current = newRawEvent();
      continue;
    }
    if (parsed.name === 'END' && parsed.value.trim().toUpperCase() === 'VEVENT') {
      if (current) rawEvents.push(current);
      current = null;
      continue;
    }
    if (!current) {
      if (parsed.name === 'X-WR-CALNAME') name = unescapeText(parsed.value).trim();
      continue;
    }

    switch (parsed.name) {
      case 'UID':
        current.uid = parsed.value.trim();
        break;
      case 'SUMMARY':
        current.summary = unescapeText(parsed.value).trim();
        break;
      case 'DESCRIPTION':
        current.description = unescapeText(parsed.value).trim();
        break;
      case 'LOCATION':
        current.location = unescapeText(parsed.value).trim();
        break;
      case 'STATUS':
        current.status = parsed.value.trim().toUpperCase();
        break;
      case 'DTSTART': {
        const value = parseDateValue(parsed.value, parsed.params);
        if (value) current.start = value;
        break;
      }
      case 'DTEND': {
        const value = parseDateValue(parsed.value, parsed.params);
        if (value) current.end = value;
        break;
      }
      case 'DURATION':
        current.duration = parsed.value.trim();
        break;
      case 'RRULE':
        current.rrule = parsed.value.trim();
        break;
      case 'RDATE': {
        for (const part of parsed.value.split(',')) {
          const value = parseDateValue(part, parsed.params);
          if (value) current.rdates.push(value);
        }
        break;
      }
      case 'EXDATE': {
        for (const part of parsed.value.split(',')) {
          const value = parseDateValue(part, parsed.params);
          if (value) current.exdates.add(wallToUtc(value.wall, value.tzid));
        }
        break;
      }
      case 'RECURRENCE-ID': {
        const value = parseDateValue(parsed.value, parsed.params);
        if (value) current.recurrenceId = wallToUtc(value.wall, value.tzid);
        break;
      }
      default:
        if (parsed.name.startsWith('X-') && parsed.name !== 'X-WR-CALNAME') {
          current.xProps[parsed.name] = unescapeText(parsed.value).trim();
        }
        break;
    }
  }

  // Recurrence overrides (RECURRENCE-ID) replace one instance of the series.
  const overrideTimes = new Map<string, Set<number>>();
  for (const raw of rawEvents) {
    if (raw.recurrenceId === null) continue;
    const set = overrideTimes.get(raw.uid) ?? new Set<number>();
    set.add(raw.recurrenceId);
    overrideTimes.set(raw.uid, set);
  }

  const events: IcsEvent[] = [];
  rawEvents.forEach((raw, index) => {
    if (!raw.start || raw.status === 'CANCELLED') return;
    const uid = raw.uid || `event-${index}`;

    if (raw.recurrenceId !== null) {
      // A moved or edited instance: stand alone, within the range.
      const span = eventSpan(raw);
      if (span && span.startMs >= context.expandFrom && span.startMs <= context.expandTo) {
        events.push(makeEvent(raw, uid, span.startMs, span.duration));
      }
      return;
    }

    const overrides = overrideTimes.get(raw.uid);
    if (overrides) {
      for (const time of overrides) raw.exdates.add(time);
    }
    events.push(...expandRawEvent(raw, uid, context));
  });

  events.sort((a, b) => a.start.localeCompare(b.start) || a.summary.localeCompare(b.summary));

  return { name, events };
}
