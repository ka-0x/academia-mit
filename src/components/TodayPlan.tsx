import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { parseIcs, type IcsEvent } from '../lib/ics';

export interface TodayPlanSource {
  id: string;
  label: string;
  ics: string;
}

interface Props {
  /** Calendars baked into the site from content/calendar/*.ics. */
  initialSources: TodayPlanSource[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = [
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
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type Tone = 'gold' | 'green' | 'blue' | 'purple' | 'orange' | 'muted';

const KINDS: Record<string, { label: string; tone: Tone }> = {
  prep: { label: 'Pre-class prep', tone: 'blue' },
  consolidate: { label: 'Consolidate', tone: 'purple' },
  planning: { label: 'Planning', tone: 'blue' },
  objectives: { label: 'Weekly objectives', tone: 'blue' },
  study: { label: 'Deep study', tone: 'gold' },
  practice: { label: 'Practice', tone: 'gold' },
  problemset: { label: 'Problem set', tone: 'gold' },
  error: { label: 'Error review', tone: 'purple' },
  spaced: { label: 'Spaced review', tone: 'purple' },
  research: { label: 'Research', tone: 'gold' },
  supplementary: { label: 'Supplementary', tone: 'gold' },
  leetcode: { label: 'LeetCode', tone: 'gold' },
  project: { label: 'Project', tone: 'gold' },
  lecture: { label: 'Lecture', tone: 'green' },
  recitation: { label: 'Recitation', tone: 'green' },
  lab: { label: 'Lab', tone: 'green' },
  assessment: { label: 'Assessment', tone: 'orange' },
  event: { label: 'Event', tone: 'muted' },
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function hhmm(ms: number): string {
  const date = new Date(ms);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function longDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function shortDate(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, (month || 1) - 1, day || 1);
  return `${WEEKDAYS[date.getDay()].slice(0, 3)} ${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)));
}

/** Plain text from a calendar description that may hold simple HTML. */
function plainText(value: string): string {
  const text = decodeEntities(
    value
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  );
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function courseFromSummary(summary: string): string | null {
  if (summary.includes(' — ')) {
    const left = summary.split(' — ')[0].trim();
    return left && !/^weekly\b/i.test(left) ? left : null;
  }
  const match = /^(\d{1,2}\.[0-9A-Z]+|[A-Z]{2,}\s*\d[0-9A-Z]*|Math\s[0-9A-Za-z/]+)/.exec(summary.trim());
  return match ? match[1].trim() : null;
}

function kindFromActivity(activity: string): string {
  const text = activity.toLowerCase();
  if (text.includes('pre-class')) return 'prep';
  if (text.includes('post-class')) return 'consolidate';
  if (text.includes('weekly planning')) return 'planning';
  if (text.includes('weekly objectives')) return 'objectives';
  if (text.includes('deep study')) return 'study';
  if (text.includes('practice')) return 'practice';
  if (text.includes('problem set')) return 'problemset';
  if (text.includes('error')) return 'error';
  if (text.includes('spaced')) return 'spaced';
  if (text.includes('research')) return 'research';
  if (text.includes('supplementary')) return 'supplementary';
  if (text.includes('leetcode')) return 'leetcode';
  if (text.includes('project')) return 'project';
  return 'study';
}

function kindFromFixed(summary: string): string {
  const text = summary.toLowerCase();
  if (/\b(lec|lecture)\b/.test(text)) return 'lecture';
  if (/\b(rec|recitation|tutorial)\b/.test(text)) return 'recitation';
  if (/\blab\b/.test(text)) return 'lab';
  if (/\b(exam|midterm|quiz|microquiz|final)\b/.test(text)) return 'assessment';
  if (/\bdue\b|\bproblem set\b|\bpset\b/.test(text)) return 'assessment';
  return 'event';
}

interface ParsedText {
  objective: string | null;
  activities: string[];
  deliverable: string | null;
  criteria: string | null;
  body: string;
}

function parseDescription(description: string, isStudy: boolean): ParsedText {
  const text = description.trim();
  const result: ParsedText = { objective: null, activities: [], deliverable: null, criteria: null, body: '' };
  if (!text) return result;

  if (!isStudy) {
    result.body = plainText(text);
    return result;
  }

  let section = '';
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const objective = /^Objective:\s*(.*)$/i.exec(line);
    if (objective) {
      result.objective = objective[1].trim() || null;
      section = '';
      continue;
    }
    if (/^Activities:\s*$/i.test(line)) {
      section = 'activities';
      continue;
    }
    if (/^Resources:\s*$/i.test(line)) {
      section = 'resources';
      continue;
    }
    if (/^Deliverable:\s*(.*)$/i.test(line)) {
      result.deliverable = line.replace(/^Deliverable:\s*/i, '').trim() || null;
      section = '';
      continue;
    }
    if (/^Completion criteria:\s*(.*)$/i.test(line)) {
      result.criteria = line.replace(/^Completion criteria:\s*/i, '').trim() || null;
      section = '';
      continue;
    }
    if (section === 'activities') {
      result.activities.push(line.replace(/^[-•]\s*/, ''));
    }
  }
  return result;
}

interface DayItem {
  key: string;
  startMs: number;
  endMs: number;
  allDay: boolean;
  summary: string;
  course: string | null;
  activity: string;
  title: string;
  kind: string;
  label: string;
  tone: Tone;
  isStudy: boolean;
  objective: string | null;
  details: ParsedText;
}

function toDayItem(event: IcsEvent, index: number): DayItem {
  const summary = event.summary.trim();
  const isStudy = summary.includes(' — ');
  const startMs = new Date(event.start).getTime();
  const endMs = new Date(event.end).getTime();
  const course = courseFromSummary(summary);

  let activity = '';
  let title = summary;
  let kind: string;

  if (isStudy) {
    const right = summary.split(' — ').slice(1).join(' — ').trim();
    const colon = right.indexOf(':');
    if (colon > 0) {
      activity = right.slice(0, colon).trim();
      title = right.slice(colon + 1).trim() || activity;
    } else {
      activity = right;
      title = right;
    }
    title = title.replace(/\s*\(cont\.\)\s*$/i, '');
    kind = kindFromActivity(activity);
  } else {
    activity = '';
    kind = kindFromFixed(summary);
    title = course ? summary.slice(summary.indexOf(course) + course.length).trim() || summary : summary;
  }

  const meta = KINDS[kind] ?? KINDS.event;
  const details = parseDescription(event.description, isStudy);
  const objective = details.objective ?? (isStudy ? details.activities[0] ?? null : null);

  return {
    key: `${event.uid}-${index}`,
    startMs,
    endMs,
    allDay: event.allDay,
    summary,
    course,
    activity: activity || meta.label,
    title,
    kind,
    label: meta.label,
    tone: meta.tone,
    isStudy,
    objective,
    details,
  };
}

interface DayData {
  key: string;
  date: Date;
  allDay: DayItem[];
  timed: DayItem[];
  totalMinutes: number;
  weekLabel: string | null;
  nextPlannedKey: string | null;
}

function ActivityRow({ item, compact, nowMs, status }: { item: DayItem; compact: boolean; nowMs: number; status?: string }) {
  const isCurrent = !item.allDay && item.startMs <= nowMs && nowMs < item.endMs;
  const hasDetails = Boolean(item.objective || item.details.activities.length > 0 || item.details.deliverable || item.details.criteria || item.details.body);
  const body: ReactNode = (
    <>
      {item.objective && <span className="tp-objective">{item.objective}</span>}
      {item.details.activities.length > 0 && (
        <span className="tp-detail-block">
          <span className="tp-detail-label">Activities</span>
          <ul className="tp-detail-list">
            {item.details.activities.map((activity, index) => (
              <li key={index}>{activity}</li>
            ))}
          </ul>
        </span>
      )}
      {item.details.deliverable && (
        <span className="tp-detail-block">
          <span className="tp-detail-label">Deliverable</span>
          <span className="tp-detail-text">{item.details.deliverable}</span>
        </span>
      )}
      {item.details.criteria && (
        <span className="tp-detail-block">
          <span className="tp-detail-label">Done when</span>
          <span className="tp-detail-text">{item.details.criteria}</span>
        </span>
      )}
      {item.details.body && <span className="tp-detail-text">{item.details.body}</span>}
    </>
  );

  const head = (
    <>
      <span className="tp-time">
        <strong>{hhmm(item.startMs)}</strong>
        <span>{hhmm(item.endMs)}</span>
      </span>
      <span className="tp-row-main">
        <span className="tp-row-top">
          {item.course && <span className="tp-course">{item.course}</span>}
          <span className="tp-kind">{item.label}</span>
          {isCurrent && <span className="tp-flag tp-flag-now">Now</span>}
          {status && <span className="tp-flag tp-flag-next">{status}</span>}
        </span>
        <span className="tp-title">{item.title}</span>
        {!compact && item.objective && <span className="tp-objective">{item.objective}</span>}
      </span>
    </>
  );

  if (!hasDetails) {
    return (
      <div className={`tp-item tp-item-plain${isCurrent ? ' is-now' : ''}`} data-tone={item.tone}>
        <div className="tp-row">{head}</div>
      </div>
    );
  }

  return (
    <details className={`tp-item${isCurrent ? ' is-now' : ''}`} data-tone={item.tone}>
      <summary className="tp-row">
        {head}
        <span className="tp-chevron" aria-hidden="true">
          ▾
        </span>
      </summary>
      <div className="tp-details">{body}</div>
    </details>
  );
}

function DayList({
  data,
  tomorrow,
  nowMs,
  compact,
}: {
  data: DayData;
  tomorrow: boolean;
  nowMs: number;
  compact: boolean;
}) {
  if (data.allDay.length === 0 && data.timed.length === 0) {
    return (
      <div className="tp-empty">
        <p className="tp-empty-title">{tomorrow ? 'Nothing scheduled for tomorrow.' : 'Nothing scheduled today.'}</p>
        {!tomorrow && data.nextPlannedKey && (
          <p className="tp-empty-text">Next planned activities: {shortDate(data.nextPlannedKey)}.</p>
        )}
        {!tomorrow && !data.nextPlannedKey && (
          <p className="tp-empty-text">No study-plan activities are in the next week.</p>
        )}
      </div>
    );
  }

  const nextIndex = tomorrow ? -1 : data.timed.findIndex((item) => item.startMs > nowMs);

  return (
    <>
      {data.allDay.length > 0 && (
        <ul className="tp-allday">
          {data.allDay.map((item) => (
            <li key={item.key}>
              <span className="tp-kind">{item.label}</span>
              <span className="tp-allday-text">{item.title}</span>
            </li>
          ))}
        </ul>
      )}
      <ol className="tp-list">
        {data.timed.map((item, index) => (
          <li key={item.key}>
            <ActivityRow
              item={item}
              compact={compact}
              nowMs={nowMs}
              status={index === nextIndex ? 'Next' : undefined}
            />
          </li>
        ))}
      </ol>
    </>
  );
}

export default function TodayPlan({ initialSources }: Props) {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setMounted(true);
    setNow(new Date());
    // Refresh the date and time regularly, so the card rolls over at local midnight
    // even when the page stays open.
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const todayKey = mounted ? localDateKey(now) : '';
  const tomorrowKey = useMemo(() => {
    if (!mounted) return '';
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return localDateKey(tomorrow);
  }, [mounted, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const dayData = useMemo(() => {
    if (!mounted || !todayKey) return null;
    const [year, month, day] = todayKey.split('-').map(Number);
    const todayStart = new Date(year, month - 1, day).getTime();
    const todayEnd = new Date(year, month - 1, day + 1).getTime();
    const tomorrowStart = new Date(year, month - 1, day + 1).getTime();
    const tomorrowEnd = new Date(year, month - 1, day + 2).getTime();
    const expandFrom = todayStart - 7 * DAY_MS;
    const expandTo = todayStart + 8 * DAY_MS;

    const items: DayItem[] = [];
    let counter = 0;
    for (const source of initialSources) {
      try {
        const parsed = parseIcs(source.ics, { expandFrom, expandTo });
        for (const event of parsed.events) {
          items.push(toDayItem(event, counter));
          counter += 1;
        }
      } catch {
        // A broken calendar is skipped; the other sources still fill the card.
      }
    }

    // All-day dates are stored as 00:00 UTC on their date, so match on the UTC date part.
    const allDayItems = (key: string) =>
      items.filter((item) => item.allDay && new Date(item.startMs).toISOString().slice(0, 10) === key);

    const timedItems = (start: number, end: number, key: string) =>
      items
        .filter((item) => !item.allDay && item.startMs >= start && item.startMs < end && localDateKey(new Date(item.startMs)) === key)
        .sort((a, b) => a.startMs - b.startMs || a.title.localeCompare(b.title));

    const week = items
      .filter((item) => item.allDay && /^Weekly Objectives\s+—\s+Week \d+/i.test(item.summary) && item.startMs <= todayEnd)
      .sort((a, b) => b.startMs - a.startMs)[0];
    const weekLabel = week ? week.summary.replace(/^Weekly Objectives\s+—\s+/i, '') : null;

    const plannedKeys = new Set<string>();
    for (const item of items) {
      if (item.startMs > todayStart && item.startMs <= expandTo) {
        plannedKeys.add(item.allDay ? new Date(item.startMs).toISOString().slice(0, 10) : localDateKey(new Date(item.startMs)));
      }
    }
    const nextPlannedKey =
      [...plannedKeys]
        .filter((key) => key > todayKey)
        .sort()[0] ?? null;

    const makeDay = (key: string, start: number, end: number): DayData => {
      const [y, m, d] = key.split('-').map(Number);
      const timed = timedItems(start, end, key);
      const totalMinutes = timed.reduce((sum, item) => sum + Math.max(0, item.endMs - item.startMs), 0) / 60000;
      return {
        key,
        date: new Date(y, m - 1, d),
        allDay: allDayItems(key),
        timed,
        totalMinutes,
        weekLabel,
        nextPlannedKey: key === todayKey ? nextPlannedKey : null,
      };
    };

    return {
      today: makeDay(todayKey, todayStart, todayEnd),
      tomorrow: makeDay(tomorrowKey, tomorrowStart, tomorrowEnd),
    };
  }, [mounted, todayKey, tomorrowKey, initialSources]);

  if (!mounted || !dayData) {
    return (
      <section className="tp" aria-busy="true">
        <div className="tp-card tp-loading">
          <p className="tiny faint">Loading today’s plan…</p>
        </div>
      </section>
    );
  }

  const nowMs = now.getTime();
  const { today, tomorrow } = dayData;
  const timedMinutes = today.timed.reduce((sum, item) => sum + Math.max(0, item.endMs - item.startMs), 0) / 60000;
  const doneMinutes =
    today.timed.reduce((sum, item) => sum + Math.max(0, Math.min(item.endMs, nowMs) - item.startMs), 0) / 60000;
  const percent = timedMinutes > 0 ? Math.min(100, Math.round((doneMinutes / timedMinutes) * 100)) : 0;
  const current = today.timed.find((item) => item.startMs <= nowMs && nowMs < item.endMs) ?? null;
  const next = today.timed.find((item) => item.startMs > nowMs) ?? null;
  const hours = (minutes: number) => `${(minutes / 60).toFixed(1)} h`;
  const tomorrowHours = tomorrow.totalMinutes / 60;

  return (
    <section className="tp" aria-labelledby="today-plan-title">
      <div className="tp-grid">
        <article className="tp-card tp-today">
          <header className="tp-head">
            <div className="tp-head-main">
              <p className="tp-eyebrow">
                <span className="tp-pulse" aria-hidden="true" />
                Today
                {today.weekLabel && <span className="tp-week">{today.weekLabel}</span>}
              </p>
              <h2 id="today-plan-title" className="tp-date">
                {WEEKDAYS[today.date.getDay()]}
                <span>
                  {today.date.getDate()} {MONTHS[today.date.getMonth()]} {today.date.getFullYear()}
                </span>
              </h2>
            </div>
            <dl className="tp-stats">
              <div>
                <dt>Planned</dt>
                <dd>{hours(timedMinutes)}</dd>
              </div>
              <div>
                <dt>Blocks</dt>
                <dd>{today.timed.length}</dd>
              </div>
              <div>
                <dt>Done</dt>
                <dd>{hours(doneMinutes)}</dd>
              </div>
            </dl>
          </header>

          <div className="tp-progress-wrap">
            <div
              className="tp-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label={`Today’s planned study time completed: ${percent}%`}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className="tp-status tiny">
              {current ? (
                <>
                  <strong>Now:</strong> {current.course ? `${current.course} · ` : ''}
                  {current.title} · ends {hhmm(current.endMs)}
                </>
              ) : next ? (
                <>
                  <strong>Next:</strong> {hhmm(next.startMs)} · {next.course ? `${next.course} · ` : ''}
                  {next.title}
                </>
              ) : today.timed.length > 0 ? (
                'All of today’s planned blocks have ended.'
              ) : (
                'No timed blocks today.'
              )}
            </p>
          </div>

          <DayList data={today} tomorrow={false} nowMs={nowMs} compact={false} />
        </article>

        <aside className="tp-card tp-tomorrow" aria-labelledby="tomorrow-plan-title">
          <header className="tp-head tp-head-tomorrow">
            <div className="tp-head-main">
              <p className="tp-eyebrow">
                Tomorrow
                <span className="tp-week">Prepare now</span>
              </p>
              <h2 id="tomorrow-plan-title" className="tp-date">
                {WEEKDAYS[tomorrow.date.getDay()]}
                <span>
                  {tomorrow.date.getDate()} {MONTHS[tomorrow.date.getMonth()]} {tomorrow.date.getFullYear()}
                </span>
              </h2>
            </div>
            <p className="tp-tomorrow-count tiny">
              {tomorrow.timed.length > 0
                ? `${tomorrow.timed.length} blocks · ${tomorrowHours.toFixed(1)} h planned`
                : 'No blocks planned'}
            </p>
          </header>
          <DayList data={tomorrow} tomorrow nowMs={nowMs} compact />
        </aside>
      </div>
      <p className="tp-foot tiny">
        Today is {longDate(today.date)} in your local time. The card rolls over at midnight.
      </p>
    </section>
  );
}
