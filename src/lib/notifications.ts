import { getCalendarSources } from './calendar.ts';
import type { ClassData } from './classes.ts';
import { parseIcs } from './ics.ts';
import { getSemester } from './site.ts';
import { makeActivityId } from './workspace.ts';
import { researchIdFromUid } from './research.ts';
import { notificationKindFor, notificationTitleFor, notificationUrlFor } from './notification-routes.ts';
import { projectSlugFromSummary, projectSlugFromId } from './project-registry.ts';

/**
 * Builds the reminder list for the notification bell in the header.
 *
 * Two sources feed it:
 * - the class files in content/classes/*.yaml (problem sets, labs and exams with a "due" or exam kind)
 * - the .ics calendars in content/calendar/ (class meetings, due dates, academic deadlines)
 *
 * The client adds "24 hours before" logic, because the site is static and the
 * browser knows the reader's current time.
 */

export type NotificationKind =
  'class' | 'due' | 'exam' | 'deadline' | 'study' | 'quant' | 'security' | 'review' | 'project' | 'cybersecurity';

export interface ReminderItem {
  id: string;
  kind: NotificationKind;
  title: string;
  course: string | null;
  /** "YYYY-MM-DDTHH:mm" (reader's local time) or a full ISO instant from a calendar. */
  start: string;
  /** Full ISO instant from a calendar, when the event has an end. */
  end?: string;
  /** True when the source gives a date without a time. */
  allDay: boolean;
  location?: string | null;
  /** First objective line of a generated study-plan event. */
  objective?: string | null;
  /** Stable slug of an associated capstone project, when present. */
  projectSlug?: string | null;
  /** Path without the site base, for example /classes/6-100a. */
  url: string;
}

export interface NotificationsData {
  generatedAt: string;
  items: ReminderItem[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS = 90;

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

function to24(hour: number, minute: number, meridiem: string): string {
  let h = hour % 12;
  if (meridiem.toLowerCase() === 'pm') h += 12;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Reads a wall-clock time from a label like "due at 10 PM", "due (11:59 PM)" or "Quiz 1 (9:30-10:00 AM)". */
export function timeHint(text: string): string | null {
  const range = text.match(/(\d{1,2})(?::(\d{2}))?\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (range) {
    const hour = Number(range[1]);
    const minute = Number(range[2] ?? '0');
    if (hour >= 1 && hour <= 12 && minute < 60) return to24(hour, minute, range[5]);
  }
  const single = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (single) {
    const hour = Number(single[1]);
    const minute = Number(single[2] ?? '0');
    if (hour >= 1 && hour <= 12 && minute < 60) return to24(hour, minute, single[3]);
  }
  return null;
}

interface PendingYaml {
  item: ReminderItem;
  date: string;
}

function yamlReminders(classes: ClassData[]): PendingYaml[] {
  const out: PendingYaml[] = [];
  for (const klass of classes) {
    for (const week of klass.weeks) {
      for (const [entryIndex, entry] of week.entries.entries()) {
        const text = (entry.label ?? entry.title ?? '').trim();
        if (!text || !entry.date) continue;
        let kind: NotificationKind | null = null;
        if (entry.kind === 'exam') kind = 'exam';
        else if (/\bdue\b/i.test(text)) kind = 'due';
        if (!kind) continue;
        const hint = timeHint(text);
        const time = hint ?? (kind === 'exam' ? '09:00' : '23:59');
        const activityId = makeActivityId(
          week.number,
          entryIndex,
          entry.kind,
          entry.title || entry.label || entry.kind,
        );
        const item: ReminderItem = {
          id: `y-${hash(`${klass.slug}|${entry.date}|${text}`)}`,
          kind,
          title: text,
          course: klass.code || null,
          start: `${entry.date}T${time}:00`,
          allDay: hint === null,
          url: `/classes/${klass.slug}#activity-${activityId}`,
        };
        out.push({ item, date: entry.date });
      }
    }
  }
  return out;
}

function courseOf(summary: string, codes: string[]): { course: string | null; rest: string } {
  const lower = summary.toLowerCase();
  for (const code of codes) {
    const prefix = code.toLowerCase();
    if (lower === prefix) return { course: code, rest: '' };
    if (lower.startsWith(`${prefix} `)) return { course: code, rest: summary.slice(code.length).trim() };
  }
  return { course: null, rest: summary };
}

/** Reads the "Objective:" line from a generated study-plan description (or its first line). */
export function objectiveOf(description: string | null | undefined): string | null {
  const text = (description || '').trim();
  if (!text) return null;
  const match = /^Objective:\s*(.+)$/m.exec(text);
  const line = (match ? match[1] : text.split(/\r?\n/, 1)[0]).trim();
  if (!line) return null;
  return line.length > 180 ? `${line.slice(0, 179).trimEnd()}…` : line;
}

export async function getNotifications(): Promise<NotificationsData> {
  const nowMs = Date.now();
  const from = nowMs - DAY_MS;
  const to = nowMs + RANGE_DAYS * DAY_MS;

  const { getClasses } = await import('./classes.ts');
  const classes = await getClasses();
  const codes = [...new Set(classes.map((klass) => klass.code).filter(Boolean))].sort((a, b) => b.length - a.length);

  // Only remind for classes in the term shown on /semester (Early Spring right now).
  const currentTerm = (getSemester().term ?? '').toLowerCase();
  const currentClasses = currentTerm
    ? classes.filter((klass) => !klass.term || klass.term.toLowerCase().includes(currentTerm))
    : classes;

  const yaml = yamlReminders(currentClasses).filter(({ item }) => {
    const ms = new Date(item.start).getTime();
    return Number.isFinite(ms) && ms >= from && ms <= to;
  });
  const yamlDueKeys = new Set(
    yaml
      .filter(({ item }) => item.kind === 'due')
      .map(({ item, date }) => `${(item.course ?? '').toLowerCase()}|${date}`),
  );

  const items: ReminderItem[] = yaml.map(({ item }) => item);
  const slugByCode = new Map(classes.map((klass) => [(klass.code || '').toLowerCase(), klass.slug]));

  for (const source of getCalendarSources()) {
    let events;
    try {
      events = parseIcs(source.ics, { expandFrom: from, expandTo: to }).events;
    } catch {
      continue;
    }
    const isRegistrar = /registrar/i.test(source.id) || /registrar/i.test(source.label);
    for (const event of events) {
      const startMs = new Date(event.start).getTime();
      if (!Number.isFinite(startMs) || startMs < from || startMs > to) continue;
      const summary = event.summary.trim();
      if (!summary) continue;
      const { course } = courseOf(summary, codes);
      // Resolve an explicit project reference from the event summary or a
      // "projectId:" line in the description, falling back to the registered
      // capstone titles.
      const explicitProject = /(?:^|\n)\s*projectId\s*:\s*([a-z0-9-]+)/i.exec(event.description || '')?.[1];
      const projectSlug =
        projectSlugFromSummary(summary) ??
        (explicitProject ? (projectSlugFromId(explicitProject) ?? explicitProject) : null);
      const kind = notificationKindFor(summary, course, isRegistrar, projectSlug);
      const isResearchKind = kind === 'quant' || kind === 'security' || kind === 'review';
      const isStudyKind = kind === 'study';
      const objective =
        isResearchKind || isStudyKind || kind === 'cybersecurity' ? objectiveOf(event.description) : undefined;
      const title = kind === 'cybersecurity' ? (notificationTitleFor(summary) ?? summary) : summary;
      const date = event.start.slice(0, 10);
      // Skip an all-day calendar due date when the class file already lists the same due item that day.
      if (kind === 'due' && event.allDay && course && yamlDueKeys.has(`${course.toLowerCase()}|${date}`)) continue;

      // Research kinds open the exact research workspace. Class study blocks
      // and class reminders open the matching course page. Never route a class
      // study event to a research page that does not exist.
      const courseSlug = course ? (slugByCode.get(course.toLowerCase()) ?? null) : null;
      const url = notificationUrlFor(kind, { courseSlug, researchId: researchIdFromUid(event.uid), projectSlug });
      const item: ReminderItem = {
        id: `c-${hash(`${source.id}|${event.uid}|${event.start}|${summary}`)}`,
        kind,
        title,
        course,
        start: event.start,
        end: event.end,
        allDay: event.allDay,
        location: event.location || null,
        objective,
        projectSlug,
        url,
      };
      items.push(item);
    }
  }

  items.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

  return { generatedAt: new Date(nowMs).toISOString(), items };
}
