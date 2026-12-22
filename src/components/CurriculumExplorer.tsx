import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import GraphView from './GraphView';
import { buildGraph } from '../lib/curriculum-graph';
import type { CourseStatus, ExplorerCourse, GraphEdge, LevelTag, TrackFilter, TrackPriorities, TrackSlug, ViewData } from '../lib/curriculum';

interface StudyLogEntry {
  date: string;
  subject: string;
  minutes: number;
  note: string;
}

interface Props {
  view: ViewData;
  base: string;
  studyLog: StudyLogEntry[];
  tabCounts: Record<string, number>;
}

type ViewTab = 'roadmap' | 'graph' | 'priorities' | 'analytics';

const TRACK_ORDER: TrackSlug[] = ['6-3', '6-5', '17', '18'];
const STATUS_ORDER: CourseStatus[] = ['in-progress', 'completed', 'paused', 'not-started'];
const STATUS_LABELS: Record<CourseStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
  paused: 'Paused',
};
const LEVELS: LevelTag[] = ['E', 'C', 'A', 'S', 'O'];
const LEVEL_NAMES: Record<LevelTag, string> = {
  E: 'Essential',
  C: 'Core',
  A: 'Advanced',
  S: 'Specialization',
  O: 'Optional',
};
const VIEW_TABS: { id: ViewTab; label: string }[] = [
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'graph', label: 'Prerequisite graph' },
  { id: 'priorities', label: 'Priorities' },
  { id: 'analytics', label: 'Analytics' },
];

function joinBase(base: string, path: string): string {
  return `${base}${path}` || '/';
}

function courseHref(base: string, track: TrackSlug, course: ExplorerCourse): string {
  return joinBase(base, `/curriculum/${track}/${course.id}`);
}

function matchesQuery(course: ExplorerCourse, query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = [
    course.code,
    course.title,
    course.why,
    course.prerequisiteText,
    course.corequisiteText,
    course.topics.join(' '),
    course.aliases.map((alias) => `${alias.code} ${alias.title} ${alias.note ?? ''}`).join(' '),
  ]
    .join(' ')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

function Ring({ percent, label, size = 92 }: { percent: number; label: string; size?: number }) {
  const safe = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      className="ring"
      style={{ '--ring-size': `${size}px` } as CSSProperties}
      role="img"
      aria-label={`${safe}% complete: ${label}`}
    >
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="ring-track" cx="18" cy="18" r="15.9155" />
        <circle className="ring-value" cx="18" cy="18" r="15.9155" data-progress style={{ '--value': safe } as CSSProperties} />
      </svg>
      <span className="ring-label" aria-hidden="true">
        {safe}%<small>{label}</small>
      </span>
    </div>
  );
}

function CourseRow({ course, href }: { course: ExplorerCourse; href: string }) {
  return (
    <div className="course-row">
      <span className="level-badge" data-level={course.level} title={`Level ${course.level}: ${LEVEL_NAMES[course.level]}`}>
        {course.level}
      </span>
      <div className="course-row-main">
        <a className="course-row-title-link" href={href}>
          <span className="course-row-code">{course.code}</span>
          {course.title}
        </a>
        <div className="course-row-meta">
          {course.aliases.map((alias) => (
            <span key={alias.code}>also {alias.code}</span>
          ))}
          {course.tier !== null && <span>Tier {course.tier}</span>}
          {course.hoursLogged > 0 && <span>{course.hoursLogged} h logged</span>}
          {course.kind === 'area' && <span>Knowledge area</span>}
        </div>
      </div>
      <div className="course-row-side">
        <span className="status-badge" data-status={course.status}>
          {STATUS_LABELS[course.status]}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Analytics                                                                  */
/* -------------------------------------------------------------------------- */
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function utcString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateFromString(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

function addDays(value: string, days: number): string {
  return utcString(new Date(dateFromString(value).getTime() + days * DAY_MS));
}

function monthLabel(value: string): string {
  const date = dateFromString(value);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function formatHours(minutes: number): string {
  const hours = minutes / 60;
  if (hours === 0) return '0';
  if (hours < 10) return (Math.round(hours * 10) / 10).toString();
  return Math.round(hours).toString();
}

function ActivityHeatmap({ perDay }: { perDay: Map<string, number> }) {
  const today = utcString(new Date());
  const rawStart = addDays(today, -(26 * 7 - 1));
  const start = addDays(rawStart, -dateFromString(rawStart).getUTCDay());
  const cells: { date: string; minutes: number; future: boolean }[] = [];
  let cursor = start;
  while (cursor <= today) {
    cells.push({ date: cursor, minutes: perDay.get(cursor) ?? 0, future: false });
    cursor = addDays(cursor, 1);
  }
  const max = Math.max(1, ...cells.map((cell) => cell.minutes));
  const activeDays = cells.filter((cell) => cell.minutes > 0).length;
  const totalMinutes = cells.reduce((sum, cell) => sum + cell.minutes, 0);
  function level(minutes: number): number {
    if (minutes <= 0) return 0;
    const ratio = minutes / max;
    if (ratio > 0.78) return 4;
    if (ratio > 0.55) return 3;
    if (ratio > 0.3) return 2;
    return 1;
  }
  return (
    <div className="analytics-panel">
      <h3>Study activity</h3>
      <p className="hint">Last 26 weeks. Each square is one day; darker gold means more minutes.</p>
      <div
        className="heatmap-scroll"
        role="img"
        aria-label={`Study activity heatmap for the last 26 weeks: ${activeDays} active day${activeDays === 1 ? '' : 's'}, ${totalMinutes} minutes in total.`}
      >
        <div className="heatmap" aria-hidden="true">
          {cells.map((cell) => (
            <span
              key={cell.date}
              className="heat-cell"
              data-level={level(cell.minutes)}
              title={`${monthLabel(cell.date).slice(0, 3)} ${dateFromString(cell.date).getUTCDate()}: ${cell.minutes} min`}
            />
          ))}
        </div>
      </div>
      <div className="heat-legend" aria-hidden="true">
        <span>{monthLabel(start)}</span>
        <span style={{ marginLeft: 'auto' }}>Less</span>
        <i className="heat-cell" data-level="0" />
        <i className="heat-cell" data-level="1" />
        <i className="heat-cell" data-level="2" />
        <i className="heat-cell" data-level="3" />
        <i className="heat-cell" data-level="4" />
        <span>More</span>
      </div>
    </div>
  );
}

function WeeklyBars({ perDay }: { perDay: Map<string, number> }) {
  const today = utcString(new Date());
  const weeks: { start: string; end: string; minutes: number }[] = [];
  for (let index = 11; index >= 0; index -= 1) {
    const end = addDays(today, -index * 7);
    const start = addDays(end, -6);
    let minutes = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      minutes += perDay.get(addDays(start, offset)) ?? 0;
    }
    weeks.push({ start, end, minutes });
  }
  const max = Math.max(1, ...weeks.map((week) => week.minutes));
  return (
    <div className="analytics-panel">
      <h3>Weekly minutes</h3>
      <p className="hint">Last 12 weeks, ending today.</p>
      <div className="bars" role="img" aria-label={`Weekly study minutes for the last 12 weeks: ${weeks.map((week) => `${week.minutes} minutes`).join(', ')}.`}>
        {weeks.map((week, index) => {
          const height = week.minutes > 0 ? Math.max(5, Math.round((week.minutes / max) * 100)) : 2;
          return (
            <div className="bar-col" key={week.start} title={`Week of ${monthLabel(week.start)} ${dateFromString(week.start).getUTCDate()}: ${week.minutes} min`}>
              <div className={week.minutes > 0 ? 'bar' : 'bar bar-empty'} style={{ height: `${height}%` }} />
              {index === 0 && <span className="sr-only">{week.minutes} minutes</span>}
            </div>
          );
        })}
      </div>
      <div className="bar-labels" aria-hidden="true">
        <span>{monthLabel(weeks[0].start)}</span>
        <span>This week</span>
      </div>
    </div>
  );
}

function AnalyticsPanel({ studyLog }: { studyLog: StudyLogEntry[] }) {
  const perDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of studyLog) {
      map.set(entry.date, (map.get(entry.date) ?? 0) + entry.minutes);
    }
    return map;
  }, [studyLog]);

  const today = utcString(new Date());
  const totalMinutes = studyLog.reduce((sum, entry) => sum + entry.minutes, 0);

  let currentStreak = 0;
  let cursor = today;
  while ((perDay.get(cursor) ?? 0) > 0) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  const activeDays = Array.from(perDay.keys())
    .filter((day) => (perDay.get(day) ?? 0) > 0)
    .sort();
  let longestStreak = 0;
  let running = 0;
  let previous: string | null = null;
  for (const day of activeDays) {
    if (previous && addDays(previous, 1) === day) running += 1;
    else running = 1;
    longestStreak = Math.max(longestStreak, running);
    previous = day;
  }

  const badges = [
    { label: '3-day streak', earned: longestStreak >= 3 },
    { label: '7-day streak', earned: longestStreak >= 7 },
    { label: '30-day streak', earned: longestStreak >= 30 },
    { label: '10 hours', earned: totalMinutes >= 600 },
    { label: '50 hours', earned: totalMinutes >= 3000 },
    { label: '100 hours', earned: totalMinutes >= 6000 },
  ];
  const earnedCount = badges.filter((badge) => badge.earned).length;

  return (
    <div>
      {studyLog.length === 0 && (
        <div className="empty-state" style={{ marginBottom: '1rem' }}>
          <p className="empty-state-title">No study time logged yet</p>
          <p>
            Add entries to <code>content/log/study-log.json</code> with a date, subject, minutes and note. The heatmap, weekly chart, streak and badges will fill from that file.
          </p>
        </div>
      )}

      <div className="chip-row" style={{ marginBottom: '1rem' }} aria-label="Study log summary">
        <span className="badge badge-gold">Logged: {formatHours(totalMinutes)} h</span>
        <span className="badge">
          {studyLog.length} {studyLog.length === 1 ? 'session' : 'sessions'}
        </span>
        <span className="badge">Current streak: {currentStreak} d</span>
        <span className="badge">Longest streak: {longestStreak} d</span>
        <span className="badge">Badges: {earnedCount} of {badges.length}</span>
      </div>

      <div className="analytics-grid">
        <ActivityHeatmap perDay={perDay} />
        <WeeklyBars perDay={perDay} />
      </div>

      <div className="analytics-panel" style={{ marginTop: '1rem' }}>
        <h3>Milestones</h3>
        <p className="hint">Derived only from the study log. No badges appear until the work is logged.</p>
        {earnedCount === 0 ? (
          <p className="tiny faint">
            No badges yet. The next one is {badges[0].label}. A badge is a small record of consistency, not a claim about mastery.
          </p>
        ) : (
          <div className="badge-wall">
            {badges
              .filter((badge) => badge.earned)
              .map((badge) => (
                <span className="badge badge-gold" key={badge.label}>
                  {badge.label}
                </span>
              ))}
          </div>
        )}
        <p className="tiny faint" style={{ marginTop: '0.9rem' }}>
          The tracker also stores <code>hoursLogged</code> on each subject. The charts use the study log only and never add the two together.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Priority panel (field-based selection used instead of tiers)               */
/* -------------------------------------------------------------------------- */
function PriorityPanel({
  track,
  priorities,
  allById,
  base,
}: {
  track: TrackSlug;
  priorities: TrackPriorities;
  allById: Map<string, ExplorerCourse>;
  base: string;
}) {
  const linkFor = (courseId: string | null) => {
    if (!courseId) return null;
    const course = allById.get(courseId);
    return course ? courseHref(base, track, course) : null;
  };
  return (
    <div className="priority-panel">
      <div className="priority-head">
        <h3>{priorities.selectionTitle}</h3>
        <span className="badge">{priorities.selection.length} subjects</span>
      </div>
      <p className="priority-note">{priorities.note}</p>
      <ol className="priority-list">
        {priorities.selection.map((item) => {
          const course = item.course ? allById.get(item.course) : undefined;
          const href = linkFor(item.course);
          return (
            <li className="priority-item" key={item.code} data-status={course?.status ?? 'not-started'}>
              <span className="priority-field">{item.field}</span>
              <span className="priority-main">
                {href && course ? (
                  <a className="priority-link" href={href}>
                    <span className="mono gold">{item.code}</span> {item.label}
                  </a>
                ) : (
                  <span>
                    <span className="mono gold">{item.code}</span> {item.label}
                  </span>
                )}
                {item.reason && <span className="priority-reason">{item.reason}</span>}
              </span>
              <span className="status-badge" data-status={course?.status ?? 'not-started'}>
                {STATUS_LABELS[course?.status ?? 'not-started']}
              </span>
            </li>
          );
        })}
      </ol>
      {priorities.required.length > 0 && (
        <div className="priority-required">
          <span className="card-kicker">Required research subjects (not counted above)</span>
          <div className="chip-row" style={{ marginTop: '0.5rem' }}>
            {priorities.required.map((item) => {
              const href = linkFor(item.course);
              return href ? (
                <a className="tag" href={href} key={item.code}>
                  {item.code} — {item.label}
                </a>
              ) : (
                <span className="tag" key={item.code}>
                  {item.code} — {item.label}
                </span>
              );
            })}
          </div>
        </div>
      )}
      {priorities.footnote && <p className="tiny faint" style={{ marginTop: '1rem' }}>{priorities.footnote}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tier view                                                                  */
/* -------------------------------------------------------------------------- */
function TierView({
  view,
  base,
  filterActive,
  q,
  status,
  level,
  stage,
  tierFilter,
}: {
  view: ViewData;
  base: string;
  filterActive: boolean;
  q: string;
  status: string;
  level: string;
  stage: string;
  tierFilter: string;
}) {
  const allById = useMemo(() => new Map(view.courses.map((course) => [course.id, course])), [view.courses]);
  const terms = useMemo(() => q.trim().toLowerCase().split(/\s+/).filter(Boolean), [q]);

  if (view.tierGroups.every((group) => group.tiers.length === 0)) {
    const notes = view.sourceTracks.filter((track) => track.priorities);
    if (notes.length === 0) {
      return (
        <div className="empty-state">
          <p className="empty-state-title">This roadmap does not include tier lists</p>
          <p>
            The source document for this track has stage lists and level tags, but no “Must master / Strongly recommended / Advanced specialization” tiers. No tiers were invented. The stage roadmap and level filters still work.
          </p>
        </div>
      );
    }
    return (
      <div>
        {notes.map((track) => (
          <PriorityPanel key={track.track} track={track.track} priorities={track.priorities!} allById={allById} base={base} />
        ))}
      </div>
    );
  }

  return (
    <div>
      {view.tierGroups.map((group) => (
        <div className="tier-group" key={group.track}>
          {(view.tierGroups.length > 1 || group.tiers.length === 0) && (
            <div className="tier-group-head">
              <h3>{group.title}</h3>
              <span className="badge">{group.tiers.length} tier{group.tiers.length === 1 ? '' : 's'}</span>
            </div>
          )}
          {group.tiers.length === 0 && (() => {
            const priorities = view.sourceTracks.find((track) => track.track === group.track)?.priorities;
            return priorities ? (
              <PriorityPanel track={group.track} priorities={priorities} allById={allById} base={base} />
            ) : (
              <p className="review-note">
                The {group.title} roadmap has no tier list in its source document, so there is no priority checklist for this track.
              </p>
            );
          })()}
          {group.tiers.map((tier) => {
            const trackable = tier.items
              .map((item) => (item.course ? allById.get(item.course) : undefined))
              .filter((course): course is ExplorerCourse => Boolean(course));
            const completed = trackable.filter((course) => course.status === 'completed').length;
            const percent = trackable.length === 0 ? 0 : Math.round((completed / trackable.length) * 100);

            const visible = tier.items.filter((item) => {
              if (tierFilter !== 'all' && tier.id !== Number(tierFilter)) return false;
              const course = item.course ? allById.get(item.course) : undefined;
              if (filterActive && !course) return false;
              if (terms.length > 0) {
                const haystack = `${item.code} ${item.label} ${course?.title ?? ''} ${course?.topics.join(' ') ?? ''}`.toLowerCase();
                if (!terms.every((term) => haystack.includes(term))) return false;
              }
              if (status !== 'all' && course?.status !== status) return false;
              if (level !== 'all' && course?.level !== level) return false;
              if (stage !== 'all' && !(course?.stages.includes(Number(stage)) ?? false)) return false;
              return true;
            });

            const externalCount = tier.items.filter((item) => !item.course).length;

            return (
              <div className="tier-block" key={tier.id}>
                <div className="tier-head">
                  <h4>
                    <span>Tier {tier.id}</span>
                    {tier.title}
                  </h4>
                  <div className="tier-progress">
                    <div
                      className="progress-track"
                      role="progressbar"
                      aria-label={`${group.title} Tier ${tier.id} progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                    >
                      <div className="progress-bar" style={{ width: `${percent}%` }} />
                    </div>
                    <div className="progress-meta">
                      <span>
                        {completed} of {trackable.length} done
                      </span>
                      <span>{percent}%</span>
                    </div>
                  </div>
                </div>

                {visible.length === 0 ? (
                  <p className="tier-note">
                    {filterActive ? 'No items in this tier match the current filters.' : 'This tier list is empty in the source document.'}
                  </p>
                ) : (
                  <div className="tier-items">
                    {visible.map((item, index) => {
                      const course = item.course ? allById.get(item.course) : undefined;
                      if (!course) {
                        return (
                          <div
                            className="tier-item is-external"
                            key={`${item.code}-${index}`}
                            title="Reference item from the combined tier list. It is not part of this track's sequence and is not counted in progress."
                          >
                            <span className="tier-check" aria-hidden="true" />
                            <span className="tier-item-code">{item.code}</span>
                            <span className="tier-item-title">{item.label} · reference only</span>
                          </div>
                        );
                      }
                      const href = courseHref(base, group.track, course);
                      return (
                        <a className="tier-item" data-status={course.status} href={href} key={`${item.code}-${index}`}>
                          <span className="tier-check" aria-hidden="true">
                            {course.status === 'completed' ? '✓' : course.status === 'in-progress' ? '•' : course.status === 'paused' ? '–' : ''}
                          </span>
                          <span className="tier-item-code">{item.code}</span>
                          <span className="tier-item-title">{item.label}</span>
                          <span className="sr-only"> — {STATUS_LABELS[course.status]}</span>
                        </a>
                      );
                    })}
                  </div>
                )}
                {(externalCount > 0 || tier.id === 1) && (
                  <p className="tier-note">
                    {externalCount > 0 && `${externalCount} reference item${externalCount === 1 ? '' : 's'} from the combined Course 6 tier list ${externalCount === 1 ? 'is' : 'are'} not part of this track and ${externalCount === 1 ? 'is' : 'are'} not counted. `}
                    {tier.id === 1 && 'The source notes that some subjects appear in more than one tier. Each subject is counted once per track.'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main explorer                                                              */
/* -------------------------------------------------------------------------- */
export default function CurriculumExplorer({ view, base, studyLog, tabCounts }: Props) {
  const [viewTab, setViewTab] = useState<ViewTab>('roadmap');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [level, setLevel] = useState('all');
  const [stage, setStage] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [ready, setReady] = useState(false);

  /* Read deep-linked filter state after hydration so SSR markup stays stable. */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nextView = params.get('view');
    if (nextView && VIEW_TABS.some((item) => item.id === nextView)) setViewTab(nextView as ViewTab);
    setQ(params.get('q') ?? '');
    const nextStatus = params.get('status');
    if (nextStatus && STATUS_ORDER.includes(nextStatus as CourseStatus)) setStatus(nextStatus);
    const nextLevel = params.get('level');
    if (nextLevel && LEVELS.includes(nextLevel as LevelTag)) setLevel(nextLevel);
    const nextStage = params.get('stage');
    if (nextStage && /^\d+$/.test(nextStage)) setStage(nextStage);
    const nextTier = params.get('tier');
    if (nextTier && ['1', '2', '3'].includes(nextTier)) setTierFilter(nextTier);
    setReady(true);
  }, []);

  /* Keep every filter state in the URL. */
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams();
    if (viewTab !== 'roadmap') params.set('view', viewTab);
    if (q.trim()) params.set('q', q.trim());
    if (status !== 'all') params.set('status', status);
    if (level !== 'all') params.set('level', level);
    if (stage !== 'all') params.set('stage', stage);
    if (tierFilter !== 'all') params.set('tier', tierFilter);
    const query = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
  }, [ready, viewTab, q, status, level, stage, tierFilter]);

  const filterActive = q.trim() !== '' || status !== 'all' || level !== 'all' || stage !== 'all' || tierFilter !== 'all';

  const filteredCourses = useMemo(() => {
    return view.courses.filter((course) => {
      if (!matchesQuery(course, q)) return false;
      if (status !== 'all' && course.status !== status) return false;
      if (level !== 'all' && course.level !== level) return false;
      if (stage !== 'all' && !course.stages.includes(Number(stage))) return false;
      if (tierFilter !== 'all' && course.tier !== Number(tierFilter)) return false;
      return true;
    });
  }, [view.courses, q, status, level, stage, tierFilter]);

  const edges = useMemo<GraphEdge[]>(() => buildGraph(view.courses).edges, [view.courses]);

  const overall = view.counts;
  const percent = overall.total === 0 ? 0 : Math.round((overall.completed / overall.total) * 100);

  const trackStats = useMemo(() => {
    const stats: Record<string, { total: number; completed: number; inProgress: number; percent: number }> = {};
    for (const track of view.sourceTracks) {
      const pool = view.courses.filter((course) => course.tracks.includes(track.track));
      const completed = pool.filter((course) => course.status === 'completed').length;
      stats[track.track] = {
        total: pool.length,
        completed,
        inProgress: pool.filter((course) => course.status === 'in-progress').length,
        percent: pool.length === 0 ? 0 : Math.round((completed / pool.length) * 100),
      };
    }
    return stats;
  }, [view.courses, view.sourceTracks]);

  const levelStats = useMemo(() => {
    return LEVELS.map((tag) => {
      const pool = view.courses.filter((course) => course.level === tag);
      return {
        level: tag,
        name: LEVEL_NAMES[tag],
        total: pool.length,
        completed: pool.filter((course) => course.status === 'completed').length,
        inProgress: pool.filter((course) => course.status === 'in-progress').length,
      };
    });
  }, [view.courses]);

  const stageOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const track of view.sourceTracks) {
      for (const item of track.stages) {
        if (!map.has(item.id)) map.set(item.id, `Stage ${item.id}`);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [view.sourceTracks]);

  const tierOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const group of view.tierGroups) {
      for (const tier of group.tiers) {
        if (!map.has(tier.id)) map.set(tier.id, `Tier ${tier.id} · ${tier.title}`);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [view.tierGroups]);

  const trackHref = (track: TrackFilter) => {
    const params = new URLSearchParams();
    if (viewTab !== 'roadmap') params.set('view', viewTab);
    if (q.trim()) params.set('q', q.trim());
    if (status !== 'all') params.set('status', status);
    if (level !== 'all') params.set('level', level);
    if (stage !== 'all') params.set('stage', stage);
    if (tierFilter !== 'all') params.set('tier', tierFilter);
    const query = params.toString();
    const path = track === 'all' ? '/curriculum' : `/curriculum/${track}`;
    return `${joinBase(base, path)}${query ? `?${query}` : ''}`;
  };

  function clearFilters() {
    setQ('');
    setStatus('all');
    setLevel('all');
    setStage('all');
    setTierFilter('all');
  }

  const filterCountLabel =
    viewTab === 'roadmap' || viewTab === 'graph'
      ? `${filteredCourses.length} of ${view.courses.length} subject${view.courses.length === 1 ? '' : 's'}`
      : viewTab === 'priorities'
        ? filterActive
          ? 'Filters applied'
          : `${view.courses.length} subjects`
        : `${studyLog.length} log ${studyLog.length === 1 ? 'entry' : 'entries'}`;

  const activeStageNumber = stage === 'all' ? null : Number(stage);
  const hasTiers = view.tierGroups.some((group) => group.tiers.length > 0);

  return (
    <section className="explorer" aria-labelledby="explorer-title">
      <div className="explorer-head">
        <div>
          <p className="eyebrow">Interactive tracker</p>
          <h2 id="explorer-title" className="section-title" style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.9rem)' }}>
            {view.track === 'all' ? 'One graph, four roadmaps' : 'Track overview'}
          </h2>
          <span className="title-bar" aria-hidden="true" />
          <p className="explorer-summary" style={{ marginTop: '1.2rem' }}>
            {view.summary}
          </p>
        </div>
        <div className="explorer-overall">
          <Ring percent={percent} label="complete" size={104} />
          <div className="explorer-overall-copy">
            <p className="explorer-overall-number">
              {overall.completed} / {overall.total}
            </p>
            <p className="explorer-overall-label">
              subjects completed
              <br />
              {overall.inProgress} in progress · {overall.notStarted} not started
              <br />
              {overall.hours} hours logged
            </p>
          </div>
        </div>
      </div>

      <nav className="track-tabs" aria-label="Curriculum tracks">
        <a className="track-tab" href={trackHref('all')} aria-current={view.track === 'all' ? 'page' : undefined}>
          All <span className="track-tab-count">{tabCounts.all ?? overall.total}</span>
        </a>
        {TRACK_ORDER.map((track) => (
          <a className="track-tab" key={track} href={trackHref(track)} aria-current={view.track === track ? 'page' : undefined}>
            {track} <span className="track-tab-count">{tabCounts[track] ?? 0}</span>
          </a>
        ))}
      </nav>

      <div className="explorer-view-tabs" role="tablist" aria-label="Curriculum views">
        {VIEW_TABS.map((tab) => (
          <button
            key={tab.id}
            id={`view-tab-${tab.id}`}
            className="view-tab"
            type="button"
            role="tab"
            aria-selected={viewTab === tab.id}
            aria-controls={`view-panel-${tab.id}`}
            tabIndex={viewTab === tab.id ? 0 : -1}
            onClick={() => setViewTab(tab.id)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
              event.preventDefault();
              const index = VIEW_TABS.findIndex((item) => item.id === viewTab);
              const nextIndex = event.key === 'ArrowRight' ? (index + 1) % VIEW_TABS.length : (index - 1 + VIEW_TABS.length) % VIEW_TABS.length;
              setViewTab(VIEW_TABS[nextIndex].id);
              document.getElementById(`view-tab-${VIEW_TABS[nextIndex].id}`)?.focus();
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="explorer-filters" role="search" aria-label="Filter curriculum">
        <div className="search-field">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <label className="sr-only" htmlFor="explorer-search">
            Search subjects, codes, topics and aliases
          </label>
          <input
            id="explorer-search"
            className="input"
            type="search"
            placeholder="Search code, title, topic or alias…"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <label className="sr-only" htmlFor="filter-status">
          Filter by status
        </label>
        <select id="filter-status" className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">Status: all</option>
          {STATUS_ORDER.map((item) => (
            <option key={item} value={item}>
              {STATUS_LABELS[item]}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="filter-level">
          Filter by level tag
        </label>
        <select id="filter-level" className="select" value={level} onChange={(event) => setLevel(event.target.value)}>
          <option value="all">Level: all</option>
          {LEVELS.map((item) => (
            <option key={item} value={item}>
              {item} · {LEVEL_NAMES[item]}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="filter-stage">
          Filter by stage
        </label>
        <select id="filter-stage" className="select" value={stage} onChange={(event) => setStage(event.target.value)}>
          <option value="all">Stage: all</option>
          {stageOptions.map(([id, label]) => (
            <option key={id} value={String(id)}>
              {label}
            </option>
          ))}
        </select>

        {hasTiers && (
          <>
            <label className="sr-only" htmlFor="filter-tier">
              Filter by priority tier
            </label>
            <select id="filter-tier" className="select" value={tierFilter} onChange={(event) => setTierFilter(event.target.value)}>
              <option value="all">Tier: all</option>
              {tierOptions.map(([id, label]) => (
                <option key={id} value={String(id)}>
                  {label}
                </option>
              ))}
            </select>
          </>
        )}

        {filterActive && (
          <button className="filter-clear" type="button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
        <span className="filter-count" aria-live="polite">
          {filterCountLabel}
        </span>
      </div>

      <div className="explorer-body" id={`view-panel-${viewTab}`} role="tabpanel" aria-labelledby={`view-tab-${viewTab}`}>
        {viewTab === 'roadmap' && (
          <div>
            {filteredCourses.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state-title">No subjects match these filters</p>
                <p>Try a different search term, or clear the filters to see the full roadmap.</p>
                <button className="btn btn-secondary btn-sm" type="button" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div className="level-strip" aria-label="Progress by level tag for the whole track, before filters">
                  {levelStats.map((item) => (
                    <div className="level-card" key={item.level}>
                      <span className="level-badge" data-level={item.level} aria-hidden="true">
                        {item.level}
                      </span>
                      <span className="level-card-copy">
                        <span className="level-card-name">{item.name}</span>
                        <span className="level-card-meta">
                          {item.completed}/{item.total} done{item.inProgress > 0 ? ` · ${item.inProgress} active` : ''}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>

                {view.sourceTracks.map((track) => {
                  const trackPool = filteredCourses.filter((course) => course.tracks.includes(track.track));
                  const stagesToShow = activeStageNumber === null ? track.stages : track.stages.filter((item) => item.id === activeStageNumber);
                  const stats = trackStats[track.track];

                  return (
                    <div className="roadmap-track" key={track.track} style={view.sourceTracks.length === 1 ? { marginTop: 0 } : undefined}>
                      {view.sourceTracks.length > 1 && (
                        <div className="roadmap-track-head">
                          <div>
                            <p className="eyebrow">{track.shortTitle}</p>
                            <h3 style={{ marginTop: '0.35rem' }}>{track.title}</h3>
                          </div>
                          <div className="chip-row">
                            <span className="badge">
                              {stats.completed}/{stats.total} done · {stats.percent}%
                            </span>
                            <span className="badge">{trackPool.length} shown</span>
                          </div>
                        </div>
                      )}

                      {stagesToShow.length === 0 && (
                        <p className="review-note">This track has no stage {activeStageNumber}. Choose another stage.</p>
                      )}

                      {stagesToShow.map((stageMeta) => {
                        const pool = trackPool.filter((course) =>
                          activeStageNumber !== null
                            ? course.stages.includes(stageMeta.id)
                            : course.primaryStageByTrack[track.track] === stageMeta.id,
                        );
                        const stageTotal = view.courses.filter(
                          (course) => course.tracks.includes(track.track) && course.primaryStageByTrack[track.track] === stageMeta.id,
                        ).length;
                        const stageCompleted = view.courses.filter(
                          (course) =>
                            course.tracks.includes(track.track) &&
                            course.primaryStageByTrack[track.track] === stageMeta.id &&
                            course.status === 'completed',
                        ).length;

                        const reviewCourses = stageMeta.reviewCourses
                          .map((id) => view.courses.find((course) => course.id === id || course.sourceId === id))
                          .filter((course): course is ExplorerCourse => Boolean(course));

                        return (
                          <div className="roadmap-stage" key={`${track.track}-${stageMeta.id}`} id={`stage-${track.track}-${stageMeta.id}`}>
                            <div className="roadmap-stage-rail">
                              <span className="roadmap-stage-node" aria-hidden="true" />
                              <span className="roadmap-stage-id">Stage {stageMeta.id}</span>
                              <span className="roadmap-stage-title">{stageMeta.title}</span>
                              <span className="roadmap-stage-meta">
                                {stageTotal > 0 ? `${stageCompleted}/${stageTotal} done` : 'No new subjects'}
                              </span>
                            </div>
                            <div className="roadmap-stage-courses">
                              {stageMeta.summary && <p className="roadmap-stage-summary">{stageMeta.summary}</p>}
                              {pool.map((course) => (
                                <CourseRow key={course.id} course={course} href={courseHref(base, track.track, course)} />
                              ))}
                              {pool.length === 0 && activeStageNumber === null && reviewCourses.length > 0 && (
                                <p className="review-note">
                                  This stage revisits subjects from earlier stages:{' '}
                                  {reviewCourses.map((course, index) => (
                                    <span key={course.id}>
                                      {index > 0 && ', '}
                                      <a href={courseHref(base, track.track, course)}>{course.code}</a>
                                    </span>
                                  ))}
                                  . They are not counted twice and are not repeated here by default.
                                </p>
                              )}
                              {pool.length === 0 && (activeStageNumber !== null || reviewCourses.length === 0) && (
                                <p className="review-note">No subjects match the current filters in this stage.</p>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {activeStageNumber === null && trackPool.length === 0 && (
                        <p className="review-note">No subjects in this track match the current filters.</p>
                      )}
                      {view.sourceTracks.length > 1 && stats.total > 0 && <span className="sr-only">End of {track.title}</span>}
                    </div>
                  );
                })}
              </>
            )}
            <p className="explorer-note" style={{ marginTop: '1.5rem' }}>
              Progress counts completed subjects. In the all-tracks view, a subject shared by two tracks is counted once. Hours come from <code>hoursLogged</code> on each subject. Level tags and stages follow the source roadmaps.
            </p>
          </div>
        )}

        {viewTab === 'graph' && (
          <div>
            <p className="explorer-note">
              The graph shows {view.courses.length} unique subjects and {edges.length} prerequisite links. Filters highlight matching subjects and dim the rest. Click a node to open its subject page, or use the table view for a keyboard-readable list.
            </p>
            {filteredCourses.length === 0 && filterActive && (
              <div className="empty-state" style={{ marginBottom: '1rem' }}>
                <p className="empty-state-title">No subjects match these filters</p>
                <p>The graph is dimmed because no subject matches. Clear or change the filters to highlight subjects.</p>
              </div>
            )}
            <GraphView
              courses={view.courses}
              edges={edges}
              base={base}
              track={view.track}
              matchedIds={filterActive ? filteredCourses.map((course) => course.id) : null}
            />
          </div>
        )}

        {viewTab === 'priorities' && (
          <TierView
            view={view}
            base={base}
            filterActive={filterActive}
            q={q}
            status={status}
            level={level}
            stage={stage}
            tierFilter={tierFilter}
          />
        )}

        {viewTab === 'analytics' && <AnalyticsPanel studyLog={studyLog} />}
      </div>

      <p className="explorer-note" style={{ marginTop: '2rem' }}>
        {view.sourceNote}
      </p>
    </section>
  );
}
