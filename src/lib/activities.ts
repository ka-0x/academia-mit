/**
 * Shared academic + extracurricular activity model.
 *
 * One internal event model feeds the global activity panel, the events
 * manager on /curriculum, and reminders. Browser events are stored in local
 * storage (the site has no server database), keyed independently of any
 * provider so Google Calendar sync can be added later.
 */
import { parseIcs } from './ics.ts';
import { researchIdFromUid } from './research.ts';
import { notificationKindFor, notificationUrlFor } from './notification-routes.ts';
import { projectSlugFromSummary, projectSlugFromId } from './project-registry.ts';

export type EventSource = 'academic' | 'manual' | 'ics';

export interface ActivityEvent {
  id: string;
  uid: string;
  title: string;
  category: string;
  /** ISO UTC instants. */
  start: string;
  end: string;
  allDay: boolean;
  organizer?: string;
  course?: string;
  description?: string;
  location?: string;
  meetingUrl?: string;
  registrationUrl?: string;
  websiteUrl?: string;
  notes?: string;
  /** Stable slug of an associated capstone project, when one exists. */
  projectId?: string;
  /** Resolved internal/external destination, when one exists. */
  url?: string;
  source: EventSource;
  sourceId?: string;
  /** ms timestamp when the event was created/imported locally. */
  createdAt: number;
  status: 'confirmed' | 'cancelled';
  recurrence?: string;
}

export const CATEGORY_LABELS: Record<string, string> = {
  lecture: 'Lectures',
  coursework: 'Coursework',
  programming: 'Programming',
  mathematics: 'Mathematics',
  research: 'Research',
  examination: 'Examinations',
  hackathon: 'Hackathons',
  competition: 'Competitions',
  cybersecurity: 'Cybersecurity',
  conference: 'Conferences',
  workshop: 'Workshops',
  webinar: 'Webinars',
  university: 'University events',
  professional: 'Professional development',
  other: 'Other',
};

export const EXTRACURRICULAR_CATEGORIES = [
  'hackathon',
  'competition',
  'cybersecurity',
  'conference',
  'workshop',
  'webinar',
  'university',
  'professional',
  'research',
  'programming',
  'mathematics',
  'other',
];

/** Required reminder lead times before an extracurricular event starts. */
export const REMINDER_HOURS = [72, 36, 24, 12, 6, 3, 1] as const;
const REMINDER_GRACE_MS = 15 * 60 * 1000; // fire only near the exact interval
export const CUSTOM_EVENTS_KEY = 'fn-extracurricular-events-v1';

const URL_RE = /^https?:\/\/[^\s<>"']+$/i;

export function clipText(text: string, max = 220): string {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export function stripHtml(text: string): string {
  return String(text || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\r/g, '')
    .trim();
}

/* -------------------------------------------------------------------------- */
/* Time zone helpers                                                          */
/* -------------------------------------------------------------------------- */

function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(new Date(utcMs));
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute'), read('second')) - utcMs;
}

export function isValidTimeZone(tz: string): boolean {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

/** Convert a local wall date (YYYY-MM-DD) and time (HH:MM) in an IANA zone to a UTC ms value. */
export function zonedDateTimeToUtc(dateStr: string, timeStr: string, timeZone: string): number | null {
  if (!isValidTimeZone(timeZone)) return null;
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const t = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!d || !t) return null;
  const guess = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]), 0);
  const first = zoneOffsetMs(guess, timeZone);
  let utc = guess - first;
  const second = zoneOffsetMs(utc, timeZone);
  if (second !== first) utc = guess - second;
  return utc;
}

/* -------------------------------------------------------------------------- */
/* Academic calendar mapping                                                  */
/* -------------------------------------------------------------------------- */

export function classifyAcademic(summary: string, description = ''): string {
  const s = String(summary || '').trim();
  if (/^(Quant Research|Security Research|Weekly Research Review)\b/.test(s)) return 'research';
  if (/\b(exam|midterm|quiz|final)\b/i.test(s)) return 'examination';
  if (/\b(lec|lecture)\b/i.test(s)) return 'lecture';
  if (/\b(rec|recitation|tutorial)\b/i.test(s)) return 'lecture';
  if (/\blab\b/i.test(s)) return 'coursework';
  if (/\bdue\b|\bproblem set\b|\bpset\b/i.test(s) || /^(6\.\d|8\.012|3\.091|ENGR|CS106B|Math 1A)/i.test(s)) return 'coursework';
  if (/picoctf|ctf|pwn\.college/i.test(description || '')) return 'cybersecurity';
  return 'other';
}

export function objectiveOf(description: string): string | null {
  const text = String(description || '').trim();
  if (!text) return null;
  const match = /^Objective:\s*(.+)$/m.exec(text);
  const line = (match ? match[1] : text.split(/\r?\n/, 1)[0]).trim();
  return line ? clipText(line, 180) : null;
}

function firstUrl(description: string): string | undefined {
  const match = /(https?:\/\/[^\s)]+)/.exec(description || '');
  return match ? match[1] : undefined;
}

export function eventFromIcsCalendar(
  sourceId: string,
  summary: string,
  startIso: string,
  endIso: string,
  allDay: boolean,
  description: string,
  uid: string,
  courseSlugsByCode: Record<string, string> = {},
): ActivityEvent {
  const category = classifyAcademic(summary, description);
  const course = /^([^—]+?)\s+—\s+/.exec(summary.trim())?.[1]?.trim();
  // Resolve a destination using the same conventions as the notification bell.
  const codes = Object.keys(courseSlugsByCode).sort((a, b) => b.length - a.length);
  const lowerSummary = summary.trim().toLowerCase();
  let courseCode: string | null = null;
  for (const code of codes) {
    const prefix = code.toLowerCase();
    if (lowerSummary === prefix || lowerSummary.startsWith(`${prefix} `)) {
      courseCode = code;
      break;
    }
  }
  const isRegistrar = /registrar/i.test(sourceId);
  const explicitProject = /(?:^|\n)\s*projectId\s*:\s*([a-z0-9-]+)/i.exec(description || '')?.[1];
  const projectSlug =
    projectSlugFromSummary(summary.trim()) ??
    (explicitProject ? projectSlugFromId(explicitProject) ?? explicitProject : null);
  const kind = notificationKindFor(summary.trim(), courseCode, isRegistrar, projectSlug);
  const researchId =
    kind === 'quant' || kind === 'security' || kind === 'review' ? researchIdFromUid(uid) : null;
  const courseSlug = courseCode ? (courseSlugsByCode[courseCode] ?? null) : null;
  const url = notificationUrlFor(kind, { courseSlug, researchId, projectSlug });
  return {
    id: `academic:${sourceId}:${uid}:${startIso}`,
    uid: `${sourceId}:${uid}`,
    title: summary.trim() || '(No title)',
    category,
    start: startIso,
    end: endIso,
    allDay,
    course: course && course.length <= 24 ? course : undefined,
    description: objectiveOf(description) || undefined,
    websiteUrl: firstUrl(description),
    source: 'academic',
    sourceId,
    createdAt: 0,
    status: 'confirmed',
    projectId: projectSlug ?? undefined,
    url,
  };
}

export function academicEventsFromSources(
  sources: { id: string; ics: string }[],
  fromMs: number,
  toMs: number,
  courseSlugsByCode: Record<string, string> = {},
): ActivityEvent[] {
  const out: ActivityEvent[] = [];
  for (const source of sources) {
    let parsed;
    try {
      parsed = parseIcs(source.ics, { expandFrom: fromMs, expandTo: toMs });
    } catch {
      continue;
    }
    for (const ev of parsed.events) {
      if (ev.allDay) continue;
      out.push(
        eventFromIcsCalendar(source.id, ev.summary, ev.start, ev.end, false, ev.description, ev.uid, courseSlugsByCode),
      );
    }
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Local storage (extracurricular events)                                     */
/* -------------------------------------------------------------------------- */

function safeParseList(raw: string | null): ActivityEvent[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (e): e is ActivityEvent =>
        e && typeof e === 'object' && typeof e.id === 'string' && typeof e.title === 'string' && typeof e.start === 'string',
    );
  } catch {
    return [];
  }
}

export function loadCustomEvents(): ActivityEvent[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    return safeParseList(localStorage.getItem(CUSTOM_EVENTS_KEY));
  } catch {
    return [];
  }
}

export function saveCustomEvents(events: ActivityEvent[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(CUSTOM_EVENTS_KEY, JSON.stringify(events));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('activities-changed'));
  }
}

export function mergeEvents(academic: ActivityEvent[], custom: ActivityEvent[]): ActivityEvent[] {
  const seen = new Set<string>();
  const out: ActivityEvent[] = [];
  for (const ev of [...academic, ...custom]) {
    if (ev.status === 'cancelled') continue;
    const key = `${ev.id}|${ev.start}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ev);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Duplicate detection                                                        */
/* -------------------------------------------------------------------------- */

function norm(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function minuteKey(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? String(Math.floor(ms / 60000)) : iso;
}

/** True when candidate and existing describe the same event. Recurring events differ by start time. */
export function isDuplicate(candidate: ActivityEvent, existing: ActivityEvent): boolean {
  if (existing.status === 'cancelled') return false;
  if (candidate.uid && existing.uid && candidate.uid === existing.uid && minuteKey(candidate.start) === minuteKey(existing.start)) {
    return true;
  }
  if (norm(candidate.title) === norm(existing.title) && minuteKey(candidate.start) === minuteKey(existing.start)) {
    return true;
  }
  return false;
}

export function findDuplicate(candidate: ActivityEvent, existing: ActivityEvent[]): ActivityEvent | null {
  for (const ev of existing) {
    if (isDuplicate(candidate, ev)) return ev;
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Validation and manual creation                                             */
/* -------------------------------------------------------------------------- */

export interface ManualEventInput {
  title: string;
  organizer: string;
  category: string;
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  location: string;
  meetingUrl: string;
  description: string;
  registrationUrl: string;
  websiteUrl: string;
  notes: string;
}

export function validateManualEvent(input: Partial<ManualEventInput>): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = (input.title ?? '').trim();
  if (!title) errors.title = 'Enter an event title.';
  else if (title.length > 140) errors.title = 'Use 140 characters or fewer.';
  if ((input.organizer ?? '').length > 120) errors.organizer = 'Use 120 characters or fewer.';
  const category = input.category ?? '';
  if (!category || !(category in CATEGORY_LABELS)) errors.category = 'Choose a category.';
  const date = input.date ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    errors.date = 'Enter a valid date.';
  }
  if (!/^\d{2}:\d{2}$/.test(input.startTime ?? '')) errors.startTime = 'Enter a start time (HH:MM).';
  if (!/^\d{2}:\d{2}$/.test(input.endTime ?? '')) errors.endTime = 'Enter an end time (HH:MM).';
  const tz = input.timezone ?? '';
  if (!isValidTimeZone(tz)) {
    errors.timezone = 'Choose a valid time zone.';
  }
  if (!errors.date && !errors.startTime && !errors.endTime && !errors.timezone) {
    const start = zonedDateTimeToUtc(date, input.startTime ?? '', tz);
    const end = zonedDateTimeToUtc(date, input.endTime ?? '', tz);
    if (start === null || end === null) {
      errors.startTime = 'Could not read the date and time in that time zone.';
    } else if (end <= start) {
      errors.endTime = 'End time must be after the start time on the same date.';
    } else if (end - start > 7 * 24 * 3600 * 1000) {
      errors.endTime = 'Events longer than 7 days are not supported here.';
    }
  }
  for (const key of ['meetingUrl', 'registrationUrl', 'websiteUrl'] as const) {
    const value = (input[key] ?? '').trim();
    if (value && !URL_RE.test(value)) errors[key] = 'Enter a full http(s) link.';
  }
  const description = input.description ?? '';
  if (description.length > 4000) errors.description = 'Use 4000 characters or fewer.';
  if ((input.notes ?? '').length > 1000) errors.notes = 'Use 1000 characters or fewer.';
  return errors;
}

export function buildManualEvent(input: ManualEventInput, nowMs = Date.now()): ActivityEvent {
  const startMs = zonedDateTimeToUtc(input.date, input.startTime, input.timezone) as number;
  const endMs = zonedDateTimeToUtc(input.date, input.endTime, input.timezone) as number;
  const id = `manual:${nowMs.toString(36)}:${Math.random().toString(36).slice(2, 8)}`;
  const cleanUrl = (v: string) => (v.trim() ? v.trim() : undefined);
  return {
    id,
    uid: id,
    title: input.title.trim(),
    category: input.category,
    start: new Date(startMs).toISOString(),
    end: new Date(endMs).toISOString(),
    allDay: false,
    organizer: input.organizer.trim() || undefined,
    description: stripHtml(input.description).slice(0, 4000) || undefined,
    location: input.location.trim() || undefined,
    meetingUrl: cleanUrl(input.meetingUrl),
    registrationUrl: cleanUrl(input.registrationUrl),
    websiteUrl: cleanUrl(input.websiteUrl),
    notes: stripHtml(input.notes).slice(0, 1000) || undefined,
    source: 'manual',
    createdAt: nowMs,
    status: 'confirmed',
  };
}

/* -------------------------------------------------------------------------- */
/* ICS invitation import                                                      */
/* -------------------------------------------------------------------------- */

export interface InviteParseResult {
  events: ActivityEvent[];
  warnings: string[];
  error: string | null;
}

const MAX_ICS_BYTES = 512 * 1024;
const MAX_INVITE_EVENTS = 25;

function unescapeIcsParam(value: string): string {
  return value.replace(/^"|"$/g, '').replace(/\\,/g, ',').replace(/\\;/g, ';');
}

/** Parse an uploaded .ics file into previewable extracurricular events. */
export function parseInvite(text: string, nowMs = Date.now(), maxBytes = MAX_ICS_BYTES): InviteParseResult {
  const warnings: string[] = [];
  if (typeof text !== 'string' || !text.trim()) return { events: [], warnings, error: 'The file is empty.' };
  if (new Blob([text]).size > maxBytes) return { events: [], warnings, error: 'The file is larger than 512 KB.' };
  if (!/BEGIN:VCALENDAR/i.test(text) || !/END:VCALENDAR/i.test(text)) {
    return { events: [], warnings, error: 'This is not a valid .ics calendar file.' };
  }
  if (/^BEGIN:VEVENT/im.test(text) === false) return { events: [], warnings, error: 'The file contains no events.' };

  const blocks = text.split(/BEGIN:VEVENT/i).slice(1);
  const cancelledBlocks = blocks.filter((b) => /^STATUS:CANCELLED\s*$/m.test(b.split(/END:VEVENT/i)[0] || ''));
  if (cancelledBlocks.length > 0) warnings.push(`${cancelledBlocks.length} cancelled event(s) in the file were skipped.`);

  // Rebuild a calendar without cancelled VEVENTs so the shared parser never imports them.
  const filtered = blocks
    .filter((b) => !/^STATUS:CANCELLED\s*$/m.test(b.split(/END:VEVENT/i)[0] || ''))
    .map((b) => `BEGIN:VEVENT${b.split(/END:VEVENT/i)[0] || ''}END:VEVENT`)
    .join('\r\n');
  if (!filtered) return { events: [], warnings, error: 'All events in this file are cancelled.' };

  const headerEnd = text.search(/BEGIN:VEVENT/i);
  const header = text.slice(0, headerEnd >= 0 ? headerEnd : 0);
  const cleanIcs = `${header}\r\n${filtered}\r\nEND:VCALENDAR\r\n`;

  let parsed;
  try {
    parsed = parseIcs(cleanIcs, { expandFrom: nowMs - 10 * 365 * 86400000, expandTo: nowMs + 2 * 365 * 86400000, maxPerEvent: 300 });
  } catch (err) {
    return { events: [], warnings, error: `Could not read the calendar file: ${(err as Error).message}` };
  }
  if (parsed.events.length === 0) return { events: [], warnings, error: 'No valid events were found in this file.' };

  let recurringCount = 0;
  const events: ActivityEvent[] = [];
  const organizerFrom = (block: string): string | undefined => {
    const line = /^ORGANIZER[^\r\n]*/im.exec(block)?.[0];
    if (!line) return undefined;
    const cn = /CN=("[^"]+"|[^:;]+)/i.exec(line)?.[1];
    const raw = cn ?? line.split(':').slice(1).join(':').split(',').pop() ?? '';
    const clean = clipText(unescapeIcsParam(raw || ''), 120);
    return clean && !clean.includes('mailto:') ? clean : undefined;
  };
  const organizer = organizerFrom(text);
  const hasRrule = /^RRULE:/im.test(text);
  for (const ev of parsed.events.slice(0, MAX_INVITE_EVENTS)) {
    if (ev.allDay) continue;
    const startMs = Date.parse(ev.start);
    const endMs = Date.parse(ev.end);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
    const url = /^URL[^:]*:([^\r\n]+)/im.exec(text)?.[1]?.trim();
    const meeting = /^\s*https?:\/\/(?:meet\.google\.com|zoom\.(?:us|com)|teams\.microsoft\.com|[\w.-]*discord)[^\s]*/im.exec(ev.description || '')?.[0];
    if (hasRrule) recurringCount += 1;
    const block = blocks.find((b) => b.includes(`UID:${ev.uid}`) || b.includes(`UID;`)) || '';
    const orgName = organizerFrom(block.split(/END:VEVENT/i)[0] || '');
    const uidMatch = /^UID[^:]*:([^\r\n]+)/im.exec(block.split(/END:VEVENT/i)[0] || '');
    const uid = (uidMatch?.[1] || ev.uid || `invite-${startMs}`).trim();
    events.push({
      id: `ics:${uid}:${ev.start}`,
      uid,
      title: stripHtml(ev.summary) || '(No title)',
      category: 'other',
      start: new Date(startMs).toISOString(),
      end: new Date(endMs).toISOString(),
      allDay: false,
      organizer: orgName ?? organizer,
      description: stripHtml(ev.description).slice(0, 4000) || undefined,
      location: clipText(ev.location, 200) || undefined,
      meetingUrl: meeting,
      websiteUrl: url && URL_RE.test(url) ? url : undefined,
      source: 'ics',
      sourceId: 'upload',
      createdAt: nowMs,
      status: 'confirmed',
      recurrence: hasRrule ? 'Recurring event expanded from RRULE' : undefined,
    });
  }
  if (events.length === 0) return { events: [], warnings, error: 'No timed events could be read from this file. All-day events are not imported yet.' };
  if (parsed.events.length > events.length) warnings.push(`Only the first ${events.length} events were kept.`);
  if (recurringCount > 0) warnings.push('Recurring events were expanded into separate occurrences using the calendar rule. Check the dates before importing.');
  return { events, warnings, error: null };
}

/* -------------------------------------------------------------------------- */
/* Activity panel selection                                                   */
/* -------------------------------------------------------------------------- */

export interface ActivityState {
  now: ActivityEvent[];
  upNext: ActivityEvent | null;
  comingUp: ActivityEvent | null;
}

/** Pick current, next and following activities by actual start/end time. */
export function pickActivities(events: ActivityEvent[], nowMs: number): ActivityState {
  const valid = events
    .filter((e) => e.status !== 'cancelled' && !e.allDay)
    .map((e) => ({ e, s: Date.parse(e.start), n: Date.parse(e.end) }))
    .filter((x) => Number.isFinite(x.s) && Number.isFinite(x.n) && x.n > x.s)
    .sort((a, b) => a.s - b.s || a.e.title.localeCompare(b.e.title));
  const now = valid.filter((x) => x.s <= nowMs && nowMs < x.n).map((x) => x.e);
  const future = valid.filter((x) => x.s > nowMs).map((x) => x.e);
  return { now, upNext: future[0] ?? null, comingUp: future[1] ?? null };
}

/** Nearest upcoming activity when nothing is active now. */
export function nextActivity(events: ActivityEvent[], nowMs: number): ActivityEvent | null {
  return pickActivities(events, nowMs).upNext;
}

export function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  if (ms <= 0) return '0m';
  const totalMin = Math.ceil(ms / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

/* -------------------------------------------------------------------------- */
/* Reminders (extracurricular events)                                         */
/* -------------------------------------------------------------------------- */

export interface ReminderInstance {
  event: ActivityEvent;
  hours: number;
  triggerMs: number;
}

export function reminderKey(eventId: string, hours: number): string {
  return `${eventId}|${hours}h`;
}

/** All reminder triggers for an event, earliest first. */
export function reminderTriggers(event: ActivityEvent): ReminderInstance[] {
  const start = Date.parse(event.start);
  if (!Number.isFinite(start) || event.status === 'cancelled') return [];
  return REMINDER_HOURS.map((hours) => ({ event, hours, triggerMs: start - hours * 3600000 })).sort(
    (a, b) => a.triggerMs - b.triggerMs,
  );
}

/**
 * Reminders that are applicable to an event created at createdAt: only
 * intervals whose trigger time is after creation. This implements "imported
 * less than 72 h before start -> only remaining applicable reminders".
 */
export function applicableReminders(event: ActivityEvent, nowMs: number): ReminderInstance[] {
  if (event.status === 'cancelled') return [];
  const start = Date.parse(event.start);
  if (!Number.isFinite(start) || start <= nowMs) return [];
  return reminderTriggers(event).filter((r) => r.triggerMs > event.createdAt && r.triggerMs > nowMs);
}

/**
 * Reminders due at nowMs. A reminder fires when its exact trigger time has
 * passed, the event is still in the future, it was created before the
 * trigger (or has no local creation time), and it is within the short grace
 * window so reopening the tab later does not replay stale alerts.
 */
export function dueReminders(events: ActivityEvent[], nowMs: number, graceMs = REMINDER_GRACE_MS): ReminderInstance[] {
  const due: ReminderInstance[] = [];
  for (const event of events) {
    if (event.status === 'cancelled') continue;
    const start = Date.parse(event.start);
    if (!Number.isFinite(start) || start <= nowMs) continue;
    for (const r of reminderTriggers(event)) {
      if (r.triggerMs > nowMs || nowMs - r.triggerMs > graceMs) continue;
      if (event.source !== 'academic' && event.createdAt && r.triggerMs < event.createdAt) continue;
      due.push(r);
    }
  }
  return due.sort((a, b) => a.triggerMs - b.triggerMs);
}

/** The next reminder that will fire for an event (or null). */
export function nextReminder(event: ActivityEvent, nowMs: number): ReminderInstance | null {
  const candidates = reminderTriggers(event).filter(
    (r) => r.triggerMs > nowMs && Date.parse(event.start) > nowMs && (!event.createdAt || r.triggerMs > event.createdAt),
  );
  return candidates[0] ?? null;
}
