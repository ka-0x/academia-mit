import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { parseIcs, type IcsEvent } from '../lib/ics';

export interface CalendarSourceInput {
  id: string;
  label: string;
  ics: string;
}

interface ImportedSource extends CalendarSourceInput {
  fileName: string;
  importedAt: number;
}

interface Props {
  /** Calendars baked into the site from content/calendar/*.ics. */
  initialSources: CalendarSourceInput[];
  /** Build day (YYYY-MM-DD), so the first client render matches the server. */
  initialDate: string;
  /** Public .ics URL of the MIT Registrar academic calendar, for the help text. */
  registrarUrl: string;
}

interface CalEvent extends IcsEvent {
  sourceLabel: string;
  color: string;
}

interface ParsedSource {
  id: string;
  label: string;
  color: string;
  imported: boolean;
  events: IcsEvent[];
}

const STORAGE_KEY = 'fn-calendar-imports-v1';
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PALETTE = ['gold', 'blue', 'green', 'purple', 'orange'];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local calendar date of an instant, as YYYY-MM-DD. */
function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function monthOf(key: string): { year: number; month: number } {
  const [year, month] = key.split('-').map(Number);
  return { year, month: (month || 1) - 1 };
}

function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function hhmm(value: string): string {
  const date = new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

interface Cell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Month grid, Monday first. */
function buildMonth(year: number, month: number): Cell[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  const cells: Cell[] = [];
  for (let i = 0; i < total; i += 1) {
    const date = new Date(year, month, i - offset + 1);
    cells.push({ key: localDateKey(date), day: date.getDate(), inMonth: date.getMonth() === month });
  }
  return cells;
}

function readImports(value: unknown): ImportedSource[] {
  if (!Array.isArray(value)) return [];
  const out: ImportedSource[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const source = item as Record<string, unknown>;
    if (typeof source.id !== 'string' || typeof source.ics !== 'string' || !/BEGIN:VCALENDAR/i.test(source.ics)) continue;
    out.push({
      id: source.id,
      label: typeof source.label === 'string' && source.label ? source.label : 'Imported calendar',
      ics: source.ics,
      fileName: typeof source.fileName === 'string' ? source.fileName : 'calendar.ics',
      importedAt: typeof source.importedAt === 'number' ? source.importedAt : 0,
    });
  }
  return out;
}

export default function AcademicCalendar({ initialSources, initialDate, registrarUrl }: Props) {
  const [mounted, setMounted] = useState(false);
  const [todayKey, setTodayKey] = useState(initialDate);
  const [cursor, setCursor] = useState(() => monthOf(initialDate));
  const [selected, setSelected] = useState(initialDate);
  const [imported, setImported] = useState<ImportedSource[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Everything date-dependent runs after mount, so server HTML and the first
  // client render match; the grid then uses the reader's own local time.
  useEffect(() => {
    setMounted(true);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = readImports(JSON.parse(raw));
        if (saved.length > 0) setImported(saved);
      }
    } catch {
      // Unreadable imports are ignored; the page still shows the site calendars.
    }
    const nowKey = localDateKey(new Date());
    setTodayKey(nowKey);
    setCursor(monthOf(nowKey));
    setSelected(nowKey);
  }, []);

  const anchorYear = Number(todayKey.slice(0, 4)) || new Date().getFullYear();
  const expandFrom = useMemo(() => Date.UTC(anchorYear - 1, 0, 1), [anchorYear]);
  const expandTo = useMemo(() => Date.UTC(anchorYear + 2, 11, 31, 23, 59, 59), [anchorYear]);

  const allSources = useMemo<CalendarSourceInput[]>(
    () => [...initialSources, ...imported.map((source) => ({ id: source.id, label: source.label, ics: source.ics }))],
    [initialSources, imported],
  );

  const parsedSources = useMemo<ParsedSource[]>(
    () =>
      allSources.map((source, index) => {
        const color = PALETTE[index % PALETTE.length];
        try {
          const parsed = parseIcs(source.ics, { expandFrom, expandTo });
          return { id: source.id, label: source.label || parsed.name || 'Calendar', color, imported: index >= initialSources.length, events: parsed.events };
        } catch {
          return { id: source.id, label: source.label || 'Calendar', color, imported: index >= initialSources.length, events: [] };
        }
      }),
    [allSources, expandFrom, expandTo, initialSources.length],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const source of parsedSources) {
      for (const event of source.events) {
        const key = event.allDay ? event.start.slice(0, 10) : localDateKey(new Date(event.start));
        const entry: CalEvent = { ...event, sourceLabel: source.label, color: source.color };
        const list = map.get(key);
        if (list) list.push(entry);
        else map.set(key, [entry]);
      }
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start) || a.summary.localeCompare(b.summary),
      );
    }
    return map;
  }, [parsedSources]);

  const cells = useMemo(() => buildMonth(cursor.year, cursor.month), [cursor]);
  const periodLabel = `${MONTH_NAMES[cursor.month]} ${cursor.year}`;
  const selectedDate = parseDateKey(selected);
  const selectedLabel = `${WEEKDAYS_LONG[(selectedDate.getDay() + 6) % 7]}, ${selectedDate.getDate()} ${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`;
  const dayEvents = eventsByDay.get(selected) ?? [];
  const totalEvents = parsedSources.reduce((sum, source) => sum + source.events.length, 0);
  const timeZone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'your local time zone';
    } catch {
      return 'your local time zone';
    }
  }, []);

  const goMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    const todayMonth = monthOf(todayKey);
    setSelected(next.getFullYear() === todayMonth.year && next.getMonth() === todayMonth.month ? todayKey : localDateKey(next));
  };

  const goToday = () => {
    const nowKey = localDateKey(new Date());
    setTodayKey(nowKey);
    setCursor(monthOf(nowKey));
    setSelected(nowKey);
  };

  const removeImported = (id: string) => {
    const next = imported.filter((source) => source.id !== id);
    setImported(next);
    try {
      if (next.length > 0) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // The removal still holds for this visit.
    }
    setError('');
    setStatus('Removed the imported calendar.');
  };

  const addFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setError('');
    setStatus('Reading the calendar file…');
    const added: ImportedSource[] = [];
    const problems: string[] = [];
    for (const file of files) {
      try {
        const text = await file.text();
        if (!/BEGIN:VCALENDAR/i.test(text)) {
          problems.push(`${file.name} is not an .ics calendar file`);
          continue;
        }
        const preview = parseIcs(text, { expandFrom, expandTo });
        if (preview.events.length === 0) {
          problems.push(`${file.name} has no events between ${anchorYear - 1} and ${anchorYear + 2}`);
          continue;
        }
        added.push({
          id: `imp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          label: preview.name || file.name.replace(/\.ics$/i, ''),
          ics: text,
          fileName: file.name,
          importedAt: Date.now(),
        });
      } catch (readError) {
        problems.push(`${file.name}: ${(readError as Error).message}`);
      }
    }
    if (added.length > 0) {
      const next = [...imported, ...added];
      setImported(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        setError('The calendar is shown, but this browser could not save it (storage is full).');
      }
      setStatus(`Imported ${added.map((source) => `${source.label} (${source.fileName})`).join(', ')}.`);
    } else {
      setStatus('');
    }
    if (problems.length > 0) setError(`${problems.join('. ')}.`);
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    void addFiles(files);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    void addFiles(Array.from(event.dataTransfer?.files ?? []));
  };

  const escapeIcsText = (value: string): string =>
    value
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');

  const formatIcsDate = (iso: string, allDay: boolean): string => {
    const date = new Date(iso);
    if (allDay) {
      const y = date.getUTCFullYear();
      const m = String(date.getUTCMonth() + 1).padStart(2, '0');
      const d = String(date.getUTCDate()).padStart(2, '0');
      return `${y}${m}${d}`;
    }
    return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(date.getUTCDate()).padStart(2, '0')}T${String(date.getUTCHours()).padStart(2, '0')}${String(date.getUTCMinutes()).padStart(2, '0')}${String(date.getUTCSeconds()).padStart(2, '0')}Z`;
  };

  const exportCalendar = () => {
    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Francis Nyoro//Academic Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Academic calendar',
    ];
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    let count = 0;
    for (const source of parsedSources) {
      for (const event of source.events) {
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${escapeIcsText(`${source.id}-${event.uid}`)}`);
        lines.push(`DTSTAMP:${stamp}`);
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
        lines.push(`X-SOURCE:${escapeIcsText(source.label)}`);
        lines.push('END:VEVENT');
        count += 1;
      }
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'academic-calendar.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatus(`Exported ${count} ${count === 1 ? 'event' : 'events'} to academic-calendar.ics.`);
    setError('');
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(true);
  };

  if (!mounted) {
    return (
      <div className="cal" aria-busy="true">
        <div className="cal-loading panel">
          <p className="tiny faint">Loading the academic calendar…</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`cal${dragOver ? ' is-dragging' : ''}`}
      onDragOver={onDragOver}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <div className="cal-sources">
        {parsedSources.map((source) => (
          <span key={source.id} className="cal-source" data-color={source.color}>
            <span className="cal-source-dot" aria-hidden="true" />
            <span className="cal-source-label">{source.label}</span>
            <span className="cal-source-count">{source.events.length}</span>
            {source.imported && (
              <button
                type="button"
                className="cal-source-remove"
                onClick={() => removeImported(source.id)}
                aria-label={`Remove imported calendar ${source.label}`}
              >
                ×
              </button>
            )}
          </span>
        ))}
        <label className="btn btn-secondary btn-sm cal-import-btn">
          <input ref={fileInput} className="sr-only" type="file" accept=".ics,text/calendar" multiple onChange={onPick} />
          Import .ics file
        </label>
        <button type="button" className="btn btn-secondary btn-sm" onClick={exportCalendar}>
          Export .ics
        </button>
        <span className="cal-drop-hint tiny">or drop .ics files anywhere on the calendar</span>
        <span className="cal-total tiny">
          {totalEvents} {totalEvents === 1 ? 'event' : 'events'}
        </span>
      </div>

      {status && (
        <p className="cal-msg tiny" role="status" aria-live="polite">
          {status}
        </p>
      )}
      {error && (
        <p className="cal-msg tiny is-error" role="alert">
          {error}
        </p>
      )}

      <div className="cal-body">
        <section className="panel cal-month" aria-label={`Month view: ${periodLabel}`}>
          <div className="cal-nav">
            <button type="button" className="btn btn-ghost btn-sm cal-nav-btn" onClick={() => goMonth(-1)} aria-label="Previous month">
              ←
            </button>
            <h3 className="cal-month-title" aria-live="polite">
              {periodLabel}
            </h3>
            <button type="button" className="btn btn-ghost btn-sm cal-nav-btn" onClick={() => goMonth(1)} aria-label="Next month">
              →
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={goToday}>
              Today
            </button>
          </div>

          <div className="cal-weekdays" aria-hidden="true">
            {WEEKDAYS_SHORT.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="cal-cells" role="group" aria-label={`${periodLabel} days`}>
            {cells.map((cell) => {
              const list = eventsByDay.get(cell.key) ?? [];
              const shown = list.slice(0, 2);
              const isToday = cell.key === todayKey;
              const isSelected = cell.key === selected;
              return (
                <button
                  key={cell.key}
                  type="button"
                  className={`cal-cell${cell.inMonth ? '' : ' is-out'}${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`}
                  onClick={() => setSelected(cell.key)}
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                >
                  <span className="cal-daynum">{cell.day}</span>
                  {list.length > 0 && (
                    <span className="cal-chips">
                      {shown.map((event, index) => (
                        <span key={`${event.uid}-${index}`} className="cal-chip" data-color={event.color}>
                          <span className="cal-chip-dot" aria-hidden="true" />
                          <span className="cal-chip-text">{event.allDay ? event.summary : `${hhmm(event.start)} ${event.summary}`}</span>
                        </span>
                      ))}
                      {list.length > shown.length && <span className="cal-more">+{list.length - shown.length} more</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="cal-legend" aria-hidden="true">
            {parsedSources.map((source) => (
              <span key={source.id} className="cal-legend-item" data-color={source.color}>
                <span className="cal-source-dot" />
                {source.label}
              </span>
            ))}
          </div>
        </section>

        <section className="panel cal-agenda" aria-label={`Events on ${selectedLabel}`}>
          <header className="cal-agenda-head">
            <p className="eyebrow eyebrow-plain">Selected day</p>
            <h3 className="cal-agenda-title">{selectedLabel}</h3>
            <p className="cal-agenda-count tiny">
              {dayEvents.length === 0 ? 'No events' : `${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'}`}
            </p>
          </header>
          {dayEvents.length === 0 ? (
            <p className="cal-empty tiny">No events on this day. Pick a highlighted day, or move to another month.</p>
          ) : (
            <ul className="cal-list">
              {dayEvents.map((event, index) => (
                <li key={`${event.uid}-${index}`} className="cal-item" data-color={event.color}>
                  <p className="cal-item-time">{event.allDay ? 'All day' : `${hhmm(event.start)} – ${hhmm(event.end)}`}</p>
                  <p className="cal-item-title">{event.summary}</p>
                  {event.location && <p className="cal-item-meta">{event.location}</p>}
                  {event.description && <p className="cal-item-desc">{event.description}</p>}
                  <p className="cal-item-source">
                    <span className="cal-source-dot" aria-hidden="true" />
                    {event.sourceLabel}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <details className="cal-help">
        <summary>Where do I get an .ics file?</summary>
        <ul className="cal-help-list">
          <li>
            <strong>Hydrant:</strong> open{' '}
            <a className="text-link" href="https://hydrant.mit.edu/" target="_blank" rel="noreferrer">
              hydrant.mit.edu
            </a>
            , add your classes, then click <em>Export calendar</em>. Import the downloaded <code>&lt;term&gt;.ics</code> here.
          </li>
          <li>
            <strong>Google Calendar:</strong> on a computer, open <em>Settings</em> → <em>Import &amp; export</em> → <em>Export</em> (a
            .zip that contains .ics files). For one calendar: <em>Settings and sharing</em> → <em>Export calendar</em>. Import the
            .ics file here.
          </li>
          <li>
            <strong>MIT Registrar:</strong> the official academic calendar is loaded from{' '}
            <a className="text-link" href={registrarUrl} target="_blank" rel="noreferrer">
              registrar.mit.edu
            </a>{' '}
            and refreshed each day with the site.
          </li>
          <li>
            <strong>Always on the site:</strong> drop a public <code>.ics</code> file into <code>content/calendar/</code>, or add
            its public URL to <code>content/calendar.yaml</code>; the deploy workflow downloads it daily.
          </li>
        </ul>
      </details>

      <p className="cal-foot tiny">
        Times follow your local time zone ({timeZone}). Imported calendars stay in this browser only. The month view covers{' '}
        {anchorYear - 1}–{anchorYear + 2}; recurring events are expanded for those years.
      </p>
    </div>
  );
}
