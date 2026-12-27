/**
 * iCalendar export helpers for the academic calendar.
 *
 * Google Calendar only imports .ics files of 1 MB or smaller. The full academic
 * calendar is larger than that once the study plan is included, so a single
 * export could be refused or truncated. These helpers fold lines to the RFC
 * 5545 limit, keep UIDs unique, and split a large export into valid calendars
 * under the import limit.
 */
import type { IcsEvent } from './ics.ts';

export interface IcsExportEvent {
  uid: string;
  sourceLabel: string;
  summary: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
  xProps?: Record<string, string>;
}

export interface SplitIcsOptions {
  calendarName?: string;
  fileNamePrefix?: string;
  /** Maximum bytes per file. Google Calendar accepts up to 1 MB. */
  maxBytes?: number;
}

export interface IcsExportFile {
  name: string;
  content: string;
  eventCount: number;
  bytes: number;
}

const DEFAULT_MAX_BYTES = 900_000;
const encoder = new TextEncoder();

const RESEARCH_KINDS: Record<string, { label: string; category: string }> = {
  'quant-research': { label: 'Quantitative Research', category: 'Quantitative Research' },
  'security-research': { label: 'Security Research', category: 'Security Research' },
  'research-review': { label: 'Research Review', category: 'Research Review' },
};

/** Escape a text value for an iCalendar content line. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Fold a content line at 75 UTF-8 octets, with CRLF + space on each continuation. */
export function foldIcsLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (bytes + charBytes > limit && current.length > 0) {
      parts.push(current);
      current = ` ${char}`;
      bytes = 1 + charBytes;
      limit = 75;
    } else {
      current += char;
      bytes += charBytes;
    }
  }
  parts.push(current);
  return parts.join('\r\n');
}

/** Build export events from one parsed source, with unique UIDs per occurrence. */
export function buildExportEvents(sourceId: string, sourceLabel: string, events: IcsEvent[]): IcsExportEvent[] {
  const seen = new Set<string>();
  return events.map((event) => {
    let uid = `${sourceId}-${event.uid}`;
    if (seen.has(uid)) {
      // Expanded recurring events share a UID; add the occurrence start so each
      // imported event stays separate.
      const compactStart = event.start.replace(/[^0-9A-Za-z]/g, '');
      uid = `${uid}-${compactStart}`;
    }
    seen.add(uid);
    return {
      uid,
      sourceLabel,
      summary: event.summary,
      description: event.description,
      location: event.location,
      start: event.start,
      end: event.end,
      allDay: event.allDay,
      ...(event.xProps ? { xProps: event.xProps } : {}),
    };
  });
}

/** True for the research programme sessions, reviews and their calendar kinds. */
export function isResearchEvent(event: Pick<IcsExportEvent, 'xProps'>): boolean {
  return Boolean(event.xProps?.['X-STUDY-KIND'] && RESEARCH_KINDS[event.xProps['X-STUDY-KIND']]);
}

function formatIcsDate(iso: string, allDay: boolean): string {
  const date = new Date(iso);
  if (allDay) {
    return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(date.getUTCDate()).padStart(2, '0')}`;
  }
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(date.getUTCDate()).padStart(2, '0')}T${String(date.getUTCHours()).padStart(2, '0')}${String(date.getUTCMinutes()).padStart(2, '0')}${String(date.getUTCSeconds()).padStart(2, '0')}Z`;
}

function formatEventBlock(event: IcsExportEvent, stamp: string): string {
  const research = event.xProps?.['X-STUDY-KIND'] ? RESEARCH_KINDS[event.xProps['X-STUDY-KIND']] : undefined;
  const lines = ['BEGIN:VEVENT', `UID:${escapeIcsText(event.uid)}`, `DTSTAMP:${stamp}`];
  if (event.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(event.start, true)}`);
    lines.push(`DTEND;VALUE=DATE:${formatIcsDate(event.end, true)}`);
  } else {
    lines.push(`DTSTART:${formatIcsDate(event.start, false)}`);
    lines.push(`DTEND:${formatIcsDate(event.end, false)}`);
  }
  lines.push(`SUMMARY:${escapeIcsText(event.summary)}`);
  if (event.description) lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  if (event.location) lines.push(`LOCATION:${escapeIcsText(event.location)}`);
  if (research) lines.push(`CATEGORIES:${escapeIcsText(research.category)}`);
  for (const [key, value] of Object.entries(event.xProps ?? {})) {
    if (/^X-[A-Z0-9-]+$/i.test(key) && key.toUpperCase() !== 'X-WR-CALNAME') {
      lines.push(`${key}:${escapeIcsText(value)}`);
    }
  }
  lines.push(`X-SOURCE:${escapeIcsText(event.sourceLabel)}`);
  lines.push('END:VEVENT');
  return lines.map(foldIcsLine).join('\r\n');
}

/** Split events into complete .ics calendars, each under the byte limit. */
export function splitIcsCalendar(events: IcsExportEvent[], options: SplitIcsOptions = {}): IcsExportFile[] {
  const calendarName = options.calendarName ?? 'Academic calendar';
  const fileNamePrefix = options.fileNamePrefix ?? 'academic-calendar';
  const maxBytes = Math.max(4096, options.maxBytes ?? DEFAULT_MAX_BYTES);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const headerLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Francis Nyoro//Academic Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];
  const header = `${headerLines.map(foldIcsLine).join('\r\n')}\r\n`;
  const footer = 'END:VCALENDAR\r\n';
  const headerBytes = encoder.encode(header).length;
  const footerBytes = encoder.encode(footer).length;

  const groups: string[][] = [];
  let current: string[] = [];
  let currentBytes = 0;
  const flush = () => {
    if (current.length > 0) {
      groups.push(current);
      current = [];
      currentBytes = 0;
    }
  };

  for (const event of events) {
    const block = formatEventBlock(event, stamp);
    const blockBytes = encoder.encode(`${block}\r\n`).length;
    if (current.length > 0 && headerBytes + currentBytes + blockBytes + footerBytes > maxBytes) flush();
    current.push(block);
    currentBytes += blockBytes;
  }
  flush();

  if (groups.length === 0) groups.push([]);

  return groups.map((blocks, index) => {
    const content = `${header}${blocks.length > 0 ? `${blocks.join('\r\n')}\r\n` : ''}${footer}`;
    return {
      name: groups.length === 1 ? `${fileNamePrefix}.ics` : `${fileNamePrefix}-${index + 1}.ics`,
      content,
      eventCount: blocks.length,
      bytes: encoder.encode(content).length,
    };
  });
}
