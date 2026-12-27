import { useEffect, useMemo, useState } from 'react';
import { withBase } from '../lib/url';
import {
  emptyTaskState,
  exemptTask,
  filterTaskViews,
  heatmap,
  latestSubmission,
  loadTaskState,
  logEvent,
  outstandingTasks,
  performanceStats,
  rawStatus,
  saveTaskState,
  submitTask,
  taskNotifications,
  taskView,
  transitionStatus,
  academicReview,
  verifiedDays,
  weeklySummary,
  currentStreak,
  type AcademicTask,
  type TaskEngineState,
  type TaskKind,
  type TaskStatus,
  type AssessmentReport,
} from '../lib/tasks';

const STATUS_LABEL: Record<string, string> = {
  upcoming: 'Upcoming',
  available: 'Available',
  'in-progress': 'In progress',
  submitted: 'Submitted',
  'under-assessment': 'Under assessment',
  'revision-required': 'Revision required',
  'awaiting-review': 'Awaiting human review',
  completed: 'Completed',
  overdue: 'Overdue',
  excused: 'Excused',
  cancelled: 'Cancelled',
};

function fmt(iso: string): string {
  return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function sameDay(iso: string, now: Date): boolean {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

export default function AcademicCommandCentre() {
  const [tasks, setTasks] = useState<AcademicTask[] | null>(null);
  const [engine, setEngine] = useState<TaskEngineState>(emptyTaskState());
  const [loadError, setLoadError] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [courseFilter, setCourseFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState<'all' | TaskKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [minOverdue, setMinOverdue] = useState(0);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [lastReport, setLastReport] = useState<AssessmentReport | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setEngine(loadTaskState());
    const refresh = () => setEngine(loadTaskState());
    window.addEventListener('storage', refresh);
    window.addEventListener('tasks-changed', refresh);
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    fetch(withBase('/academic-tasks.json'), { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Tasks request failed (${r.status})`))))
      .then((data: { tasks?: AcademicTask[] }) => setTasks(Array.isArray(data.tasks) ? data.tasks : []))
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Could not load tasks.'));
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('tasks-changed', refresh);
      window.clearInterval(timer);
    };
  }, []);

  const update = (next: TaskEngineState) => {
    saveTaskState(next);
    setEngine(next);
  };

  const stats = useMemo(() => (tasks ? performanceStats(tasks, engine, now) : null), [tasks, engine, now]);
  const outstanding = useMemo(() => (tasks ? outstandingTasks(tasks, engine, now) : []), [tasks, engine, now]);
  const filtered = useMemo(
    () => filterTaskViews(outstanding, { course: courseFilter === 'all' ? undefined : courseFilter, kind: kindFilter === 'all' ? undefined : kindFilter, status: statusFilter, minOverdueDays: minOverdue || undefined }),
    [outstanding, courseFilter, kindFilter, statusFilter, minOverdue],
  );
  const week = useMemo(() => (tasks ? weeklySummary(tasks, engine, now) : null), [tasks, engine, now]);
  const review = useMemo(() => (tasks ? academicReview(tasks, engine, now) : null), [tasks, engine, now]);

  if (loadError) return <div className="panel"><p className="ws-error">{loadError}</p></div>;
  if (!tasks || !stats) return <div className="panel"><p className="tiny faint">Loading academic tasks…</p></div>;

  const views = tasks.map((t) => taskView(t, engine, now));
  const todaySchedule = views.filter((v) => sameDay(v.task.start, now) || sameDay(v.task.deadline, now)).sort((a, b) => a.task.start.localeCompare(b.task.start));
  const inProgress = views.filter((v) => v.status === 'in-progress');
  const todayDone = views.filter((v) => v.status === 'completed' && engine.logs.some((l) => l.taskId === v.task.id && l.type === 'task-completed' && sameDay(l.at, now)));
  const upcomingDeadlines = views
    .filter((v) => !['completed', 'excused', 'cancelled', 'overdue'].includes(v.status) && new Date(v.task.deadline).getTime() >= now.getTime() && new Date(v.task.deadline).getTime() <= now.getTime() + 14 * 86400000)
    .sort((a, b) => a.task.deadline.localeCompare(b.task.deadline))
    .slice(0, 12);
  const courses = Array.from(new Map(tasks.map((t) => [t.courseSlug ?? t.course ?? 'other', t.course ?? 'Other'])).entries());
  const heat = heatmap(engine, now, 84);
  const streak = currentStreak(engine, now);
  const verified = verifiedDays(engine);
  const notes = taskNotifications(tasks, engine, now);
  const log = [...engine.logs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  const selected = openTask ? tasks.find((t) => t.id === openTask) ?? null : null;

  const startTask = (task: AcademicTask) => {
    const raw = rawStatus(engine, task.id);
    let next = engine;
    try {
      if (raw === 'revision-required') next = transitionStatus(next, task.id, raw, 'in-progress', now);
      else if (raw === 'upcoming') {
        next = transitionStatus(next, task.id, 'upcoming', 'available', now);
        next = transitionStatus(next, task.id, 'available', 'in-progress', now);
      } else if (raw === 'available') next = transitionStatus(next, task.id, 'available', 'in-progress', now);
      else if (raw === 'completed' || raw === 'excused' || raw === 'cancelled') return;
      else if (raw === 'in-progress') {
        next = logEvent(next, 'activity-started', `Opened workspace for "${task.title}".`, task.id, now);
      } else {
        next = transitionStatus(next, task.id, raw, 'in-progress', now);
      }
      update(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start task.');
    }
  };

  const exempt = (task: AcademicTask) => {
    const reason = window.prompt('Reason for exemption or reschedule (recorded in the academic history):');
    if (!reason) return;
    try {
      update(exemptTask(engine, task, reason, now));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not exempt task.');
    }
  };

  const submit = () => {
    if (!selected) return;
    setError('');
    try {
      const res = submitTask(engine, selected, draft, now);
      update(res.state);
      setLastReport(res.report);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  return (
    <div className="ws-root">
      <div className="ws-head panel">
        <div>
          <p className="eyebrow">Academic command centre</p>
          <h2 className="ws-title">Accountability overview</h2>
          <p className="small muted">{week?.text}</p>
          <p className="tiny faint">Every number below comes from scheduled tasks and your saved submissions and logs. Nothing is estimated.</p>
        </div>
        <div className="ws-stats">
          <div className="ws-stat"><strong>{stats.completed}/{stats.scheduled}</strong><span>completed</span></div>
          <div className="ws-stat"><strong>{stats.overdue}</strong><span>overdue</span></div>
          <div className="ws-stat"><strong>{stats.revision}</strong><span>need revision</span></div>
          <div className="ws-stat"><strong>{streak}</strong><span>day streak</span></div>
        </div>
      </div>

      {notes.length > 0 && (
        <div className="panel" style={{ padding: '0.9rem 1.2rem', marginTop: '1rem' }}>
          <p className="card-kicker">Current task notifications ({notes.length})</p>
          <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.1rem' }}>
            {notes.slice(0, 8).map((n) => (
              <li key={n.id} className="small" style={{ marginBottom: '0.3rem' }}>
                <a className="text-link" href={n.url}><strong>{n.title}</strong></a> — {n.course} · {n.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="ws-two-col" style={{ marginTop: '1rem' }}>
        <section className="panel" style={{ padding: '1rem 1.2rem' }}>
          <h3 className="ws-h3">Today — {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          {todaySchedule.length === 0 ? <p className="ws-empty">No tasks are scheduled or due today.</p> : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {todaySchedule.map((v) => (
                <li key={v.task.id} className="ws-gap-list" style={{ listStyle: 'none' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <strong className="small">{v.task.course} — {v.task.title}</strong>
                    <span className={`ws-pill ${v.status === 'completed' ? 'ws-pill-ok' : v.status === 'overdue' ? 'ws-pill-gold' : ''}`}>{STATUS_LABEL[v.status]}</span>
                  </div>
                  <p className="tiny faint" style={{ margin: '0.25rem 0' }}>{fmt(v.task.start)} → deadline {fmt(v.task.deadline)} · {v.task.kind}</p>
                  <a className="ws-btn btn-sm" href={withBase(v.task.workspaceUrl)}>Open workspace</a>
                </li>
              ))}
            </ul>
          )}

          <h3 className="ws-h3" style={{ marginTop: '1rem' }}>Completed today</h3>
          {todayDone.length === 0 ? <p className="tiny faint">No completed tasks recorded today.</p> : (
            <ul className="small" style={{ margin: 0, paddingLeft: '1.1rem' }}>
              {todayDone.map((v) => {
                const sub = latestSubmission(engine, v.task.id);
                return <li key={v.task.id}>{v.task.title} {sub && <>— attempt {sub.attempt}: {sub.report.score}% ({sub.report.passed ? 'passed rule check' : 'failed'})</>}</li>;
              })}
            </ul>
          )}

          <h3 className="ws-h3" style={{ marginTop: '1rem' }}>In progress</h3>
          {inProgress.length === 0 ? <p className="tiny faint">No tasks are marked in progress.</p> : (
            <ul className="small" style={{ margin: 0, paddingLeft: '1.1rem' }}>
              {inProgress.map((v) => <li key={v.task.id}><a className="text-link" href={withBase(v.task.workspaceUrl)}>{v.task.course} — {v.task.title}</a></li>)}
            </ul>
          )}
        </section>

        <section className="panel" style={{ padding: '1rem 1.2rem' }}>
          <h3 className="ws-h3">Academic performance (real records)</h3>
          <dl className="detail-list">
            <div><dt>Tasks scheduled</dt><dd>{stats.scheduled}</dd></div>
            <div><dt>Completed</dt><dd>{stats.completed}</dd></div>
            <div><dt>Overdue</dt><dd>{stats.overdue}</dd></div>
            <div><dt>Awaiting assessment / review</dt><dd>{stats.awaitingAssessment}</dd></div>
            <div><dt>Requiring revision</dt><dd>{stats.revision}</dd></div>
            <div><dt>Rule-check pass rate</dt><dd>{stats.passRate === null ? 'No submissions yet' : `${stats.passRate}% (${stats.passedAttempts}/${stats.totalAttempts} attempts)`}</dd></div>
            <div><dt>On-time completion rate</dt><dd>{stats.onTimeRate === null ? 'No completions yet' : `${stats.onTimeRate}% (${stats.onTimeCompletions} on time, ${stats.lateCompletions} late)`}</dd></div>
            <div><dt>Weekly consistency</dt><dd>{Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - (6 - i)); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return verified.has(key) ? '■' : '□'; }).join(' ')}</dd></div>
          </dl>
          <p className="card-kicker" style={{ marginTop: '0.7rem' }}>Verified-work heatmap (last 12 weeks)</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '2px', marginTop: '0.3rem' }} aria-label="Heatmap of verified work days">
            {heat.map((cell) => (
              <span key={cell.date} title={`${cell.date}: ${cell.count} verified event${cell.count === 1 ? '' : 's'}`} style={{ aspectRatio: '1', borderRadius: '2px', background: cell.count > 0 ? 'var(--gold, #d9a441)' : 'rgba(127,127,127,0.18)' }} />
            ))}
          </div>
          <p className="tiny faint" style={{ marginTop: '0.3rem' }}>A filled square means at least one passed rule check or completed task was logged that day. Logging in does not count.</p>

          <h3 className="ws-h3" style={{ marginTop: '1rem' }}>Upcoming deadlines (14 days)</h3>
          {upcomingDeadlines.length === 0 ? <p className="tiny faint">No deadlines in the next 14 days.</p> : (
            <ul className="small" style={{ margin: 0, paddingLeft: '1.1rem' }}>
              {upcomingDeadlines.map((v) => <li key={v.task.id}>{fmt(v.task.deadline)} — <a className="text-link" href={withBase(v.task.workspaceUrl)}>{v.task.course}: {v.task.title}</a></li>)}
            </ul>
          )}
        </section>
      </div>

      {review && (
        <section className="panel" style={{ padding: '1rem 1.2rem', marginTop: '1rem' }}>
          <h3 className="ws-h3">Mastery assessment and evidence</h3>
          <p className="tiny faint">Derived from the existing task status model and saved rubric reports. A task is mastered only after a passing rule-check score of at least 90%. This is deterministic evidence, not an AI or human academic review.</p>
          <div className="chip-row" style={{ gap: '0.4rem', marginTop: '0.5rem' }}>
            <span className="ws-pill">Not started: {review.masteryCounts['not-started']}</span>
            <span className="ws-pill">In progress: {review.masteryCounts['in-progress']}</span>
            <span className="ws-pill">Submitted / awaiting: {review.masteryCounts.submitted}</span>
            <span className="ws-pill ws-pill-gold">Needs improvement: {review.masteryCounts['needs-improvement']}</span>
            <span className="ws-pill ws-pill-ok">Completed: {review.masteryCounts.completed}</span>
            <span className="ws-pill ws-pill-ok">Mastered: {review.masteryCounts.mastered}</span>
          </div>
          <div className="ws-two-col" style={{ marginTop: '0.8rem' }}>
            <div>
              <h4 className="ws-h3">Research deliverables requiring work ({review.incompleteResearch.length})</h4>
              {review.incompleteResearch.length === 0 ? <p className="tiny faint">Every scheduled research session is completed or exempted.</p> : (
                <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
                  {review.incompleteResearch.slice(0, 10).map((v) => (
                    <li key={v.task.id}><a className="text-link" href={withBase(v.task.workspaceUrl)}>{v.task.title}</a> <span className="faint">— {STATUS_LABEL[v.status] ?? v.status}</span></li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h4 className="ws-h3">Weekly academic review</h4>
              <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
                {review.recommendations.length === 0 ? <li>No overdue work, failed checks or open research deliverables. Continue the next scheduled task.</li> : review.recommendations.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
              {review.weakAreas.length > 0 && (
                <p className="tiny faint" style={{ marginTop: '0.4rem' }}><strong>Weak areas:</strong> {review.weakAreas.map((w) => `${w.criterion} (${w.count})`).join('; ')}</p>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="panel" style={{ padding: '1rem 1.2rem', marginTop: '1rem' }}>
        <h3 className="ws-h3">Outstanding academic obligations ({outstanding.length})</h3>
        <p className="tiny faint">Incomplete and failed work stays here across weeks and months until it is completed or formally exempted. Old obligations are never cleared by starting new work.</p>
        <div className="ws-filters" style={{ marginTop: '0.6rem' }}>
          <select className="ws-input ws-input-sm" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="Filter by course">
            <option value="all">All courses</option>
            {courses.map(([slug, code]) => <option key={slug} value={slug}>{code}</option>)}
          </select>
          <select className="ws-input ws-input-sm" value={kindFilter} onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)} aria-label="Filter by type">
            <option value="all">All types</option>
            {['lecture', 'recitation', 'exercise', 'pset', 'project', 'research', 'review', 'exam', 'other'].map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <select className="ws-input ws-input-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter by status">
            <option value="all">All outstanding statuses</option>
            {['overdue', 'revision-required', 'awaiting-review', 'submitted', 'under-assessment'].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <label className="tiny">Overdue at least <input className="ws-input ws-input-sm" style={{ width: '4.5rem' }} type="number" min={0} value={minOverdue} onChange={(e) => setMinOverdue(Math.max(0, Number(e.target.value) || 0))} /> days</label>
        </div>
        {error && <p className="tiny ws-error" role="alert">{error}</p>}
        {filtered.length === 0 ? (
          <p className="ws-empty">{outstanding.length === 0 ? 'No outstanding obligations. Completed and exempted tasks produce no reminders.' : 'No outstanding tasks match these filters.'}</p>
        ) : (
          <div className="stack" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
            {filtered.slice(0, 60).map((v) => {
              const t = v.task;
              const last = latestSubmission(engine, t.id);
              const open = openTask === t.id;
              return (
                <article key={t.id} className="ws-activity" style={{ padding: '0.7rem 0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    <div>
                      <div className="ws-activity-meta">
                        <span className="ws-kind">{t.kind}</span>
                        <span className={`ws-pill ${v.status === 'overdue' || v.status === 'revision-required' ? 'ws-pill-gold' : ''}`}>{STATUS_LABEL[v.status]}</span>
                        {v.overdueDays > 0 && <span className="ws-pill ws-pill-gold">{v.overdueDays} day{v.overdueDays === 1 ? '' : 's'} overdue</span>}
                        <span className="tiny faint">Deadline {fmt(t.deadline)}</span>
                      </div>
                      <strong className="small">{t.course} — {t.title}</strong>
                      <p className="tiny faint" style={{ margin: '0.2rem 0 0' }}>Scheduled {fmt(t.start)} · {t.rubricId} rubric · {last ? `last attempt ${last.attempt}: ${last.report.score}% (${last.report.passed ? 'passed' : 'failed'})` : 'no submission yet'}</p>
                    </div>
                    <div className="ws-doc-actions" style={{ marginTop: 0 }}>
                      <a className="ws-btn" href={withBase(t.workspaceUrl)}>Open workspace</a>
                      <button type="button" className="ws-btn" onClick={() => startTask(t)}>{v.status === 'revision-required' ? 'Revise' : 'Start'}</button>
                      <button type="button" className="ws-btn" onClick={() => { setOpenTask(open ? null : t.id); setDraft(''); setLastReport(null); setError(''); }}>{open ? 'Close submit' : 'Submit evidence'}</button>
                      <button type="button" className="ws-btn" onClick={() => exempt(t)}>Exempt / reschedule</button>
                    </div>
                  </div>
                  {open && (
                    <div style={{ marginTop: '0.6rem', borderTop: '1px solid var(--border, rgba(255,255,255,0.12))', paddingTop: '0.6rem' }}>
                      <p className="tiny faint"><strong>Deliverables:</strong> {t.deliverables} <br /><strong>Completion criteria:</strong> {t.completionCriteria}</p>
                      {last && (
                        <div className="tiny" style={{ margin: '0.4rem 0' }}>
                          <strong>Attempt {last.attempt} feedback ({last.report.score}% / {last.report.threshold}%, {last.report.verificationMethod}):</strong>
                          <ul style={{ margin: '0.2rem 0', paddingLeft: '1.1rem' }}>
                            {last.report.criteria.map((c) => <li key={c.id}>{c.satisfied ? '✓' : '✗'} {c.label}{c.feedback ? ` — ${c.feedback}` : ''}</li>)}
                          </ul>
                          <span className="ws-warn" style={{ display: 'inline-block', padding: '0.3rem 0.5rem' }}>Limitations: {last.report.limitations}</span>
                        </div>
                      )}
                      <textarea className="ws-input ws-textarea-sm" rows={6} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste or write your evidence here. Markdown and LaTeX allowed. This runs a rule check on the text; code is not executed." aria-label={`Submission for ${t.title}`} />
                      <div className="ws-doc-actions">
                        <button type="button" className="ws-btn ws-btn-gold" onClick={submit}>Run rule check &amp; submit attempt</button>
                      </div>
                      {lastReport && (
                        <p className={`ws-git-msg ${lastReport.passed ? 'is-ok' : 'is-error'}`} role="status">
                          {lastReport.passed ? 'Passed' : 'Revision required'}: {lastReport.score}% (threshold {lastReport.threshold}%). {lastReport.feedback[0] ?? ''} Rule check only — not an AI or human academic review.
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {filtered.length > 60 && <p className="tiny faint">Showing the 60 most overdue or urgent items of {filtered.length}. Use the filters to narrow the list.</p>}
          </div>
        )}
      </section>

      <section className="panel" style={{ padding: '1rem 1.2rem', marginTop: '1rem' }}>
        <h3 className="ws-h3">Academic activity log (latest {log.length})</h3>
        {log.length === 0 ? <p className="tiny faint">No activity logged yet. Submissions, status changes and exemptions appear here. The log is append-only.</p> : (
          <ul className="small" style={{ margin: 0, paddingLeft: '1.1rem' }}>
            {log.map((l) => <li key={l.id}><span className="mono tiny faint">{new Date(l.at).toLocaleString()}</span> — {l.message}</li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
