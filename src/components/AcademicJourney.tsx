import { useEffect, useMemo, useState } from 'react';
import { withBase } from '../lib/url';
import {
  JOURNEY_STORAGE_KEY,
  JOURNEY_STATE_VERSION,
  MASTERY_CRITERIA,
  MILESTONE_REQUIREMENTS,
  computeStats,
  dayCompletionPercent,
  dayMilestoneCounts,
  dayStatus,
  defaultMilestoneProgress,
  getMilestoneProgress,
  normalizeState,
  transitionMilestone,
  updateMilestoneFields,
  reopenMilestone,
  type DailyStatus,
  type JourneyDay,
  type JourneyState,
  type MilestoneStatus,
} from '../lib/journey';

interface JourneyData {
  semester: string;
  timeZone: string;
  days: JourneyDay[];
}

const STATUS_COLORS: Record<DailyStatus, string> = {
  Incomplete: 'ws-pill-gold',
  Completed: '',
  Proficient: 'ws-pill',
  Mastered: 'ws-pill-ok',
  Exceptional: 'ws-pill-ok',
};

function loadState(): JourneyState {
  if (typeof localStorage === 'undefined') return { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  try {
    const raw = localStorage.getItem(JOURNEY_STORAGE_KEY);
    if (!raw) return { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
    return normalizeState(JSON.parse(raw));
  } catch {
    return { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  }
}

function saveState(s: JourneyState) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(JOURNEY_STORAGE_KEY, JSON.stringify(s));
  window.dispatchEvent(new CustomEvent('journey-changed'));
}

function fmtDate(isoDate: string): string {
  // isoDate YYYY-MM-DD
  const d = new Date(`${isoDate}T00:00:00Z`);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export default function AcademicJourney() {
  const [data, setData] = useState<JourneyData | null>(null);
  const [state, setState] = useState<JourneyState>(() => loadState());
  const [error, setError] = useState('');
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [expandedMilestones, setExpandedMilestones] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setState(loadState());
    window.addEventListener('storage', refresh);
    window.addEventListener('journey-changed', refresh);
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    fetch(withBase('/journey-days.json'), { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Journey data failed (${r.status})`))))
      .then((d: JourneyData) => setData(d))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load journey data.'));
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('journey-changed', refresh);
      window.clearInterval(timer);
    };
  }, []);

  const update = (next: JourneyState) => {
    saveState(next);
    setState(next);
  };

  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const stats = useMemo(() => (data ? computeStats(data.days, state, data.semester, data.timeZone, todayIso) : null), [data, state, todayIso]);

  const toggleDay = (date: string) => {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date); else next.add(date);
      return next;
    });
  };

  const toggleMilestone = (id: string) => {
    setExpandedMilestones((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const setRequirement = (milestoneId: string, reqId: string, value: boolean) => {
    const p = getMilestoneProgress(state, milestoneId);
    update(updateMilestoneFields(state, milestoneId, { requirements: { [reqId]: value } }));
  };

  const setMasteryCheck = (milestoneId: string, critId: string, value: boolean) => {
    const p = getMilestoneProgress(state, milestoneId);
    update(updateMilestoneFields(state, milestoneId, { masteryChecks: { [critId]: value } }));
  };

  const setField = (milestoneId: string, field: 'reflection' | 'evidence', value: string) => {
    update(updateMilestoneFields(state, milestoneId, { [field]: value }));
  };

  const markCompleted = (milestoneId: string) => {
    try {
      update(transitionMilestone(state, milestoneId, 'completed-awaiting', new Date().toISOString()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    }
  };

  const markMastered = (milestoneId: string) => {
    try {
      update(transitionMilestone(state, milestoneId, 'mastered', new Date().toISOString()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    }
  };

  const revertToProgress = (milestoneId: string) => {
    try {
      update(transitionMilestone(state, milestoneId, 'in-progress', new Date().toISOString()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    }
  };

  const setExceptional = (date: string, value: string) => {
    const next = { ...state, dailyExceptional: { ...state.dailyExceptional, [date]: value } };
    update(next);
  };

  if (error && !data) return <div className="panel"><p className="ws-error">{error}</p></div>;
  if (!data) return <div className="panel"><p className="tiny faint">Loading academic journey…</p></div>;

  return (
    <div className="ws-root">
      {error && <p className="tiny ws-error" role="alert">{error}</p>}

      {/* Semester overview */}
      <section className="panel" style={{ padding: '1rem 1.2rem' }}>
        <p className="eyebrow">Semester overview</p>
        <h2 className="ws-title">{stats?.semester} · Academic Journey</h2>
        <div className="ws-stats" style={{ marginTop: '0.6rem' }}>
          <div className="ws-stat"><strong>{stats?.currentDayNumber}/{stats?.totalDays}</strong><span>current day</span></div>
          <div className="ws-stat"><strong>{stats?.daysCompleted}</strong><span>days completed</span></div>
          <div className="ws-stat"><strong>{stats?.daysMastered}</strong><span>days mastered</span></div>
          <div className="ws-stat"><strong>{stats?.daysExceptional}</strong><span>exceptional</span></div>
          <div className="ws-stat"><strong>{stats?.completedMilestones}/{stats?.totalMilestones}</strong><span>milestones</span></div>
          <div className="ws-stat"><strong>{stats?.masteredMilestones}</strong><span>mastered</span></div>
          <div className="ws-stat"><strong>{stats?.overallProgress}%</strong><span>overall progress</span></div>
          <div className="ws-stat"><strong>{stats?.streak}</strong><span>day streak</span></div>
        </div>
        <div style={{ marginTop: '0.8rem' }}>
          <div style={{ height: '8px', background: 'rgba(127,127,127,0.18)', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${stats?.overallProgress ?? 0}%`, height: '100%', background: 'var(--gold, #d9a441)' }} />
          </div>
          <p className="tiny faint" style={{ marginTop: '0.3rem' }}>Outstanding milestones: {stats?.outstandingMilestones}. Time zone: {data.timeZone}.</p>
        </div>
      </section>

      {/* Daily cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
        {data.days.map((day) => {
          const st = dayStatus(day, state);
          const pct = dayCompletionPercent(day, state);
          const counts = dayMilestoneCounts(day, state);
          const expanded = expandedDays.has(day.date);
          const isCurrent = day.dayNumber === stats?.currentDayNumber;
          return (
            <article key={day.date} className="panel" style={{ padding: '0.9rem 1.1rem', borderLeft: isCurrent ? '3px solid var(--gold, #d9a441)' : undefined }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div className="card-kicker">
                    <span>DAY {String(day.dayNumber).padStart(2, '0')} — {fmtDate(day.date).toUpperCase()}</span>
                    <span className={`ws-pill ${STATUS_COLORS[st]}`}>{st}</span>
                  </div>
                  <h3 style={{ margin: '0.35rem 0 0.25rem', fontSize: '1.1rem' }}>{day.title}</h3>
                  <p className="small" style={{ margin: '0.2rem 0', fontStyle: 'italic' }}>“{day.theme}”</p>
                  <p className="tiny faint" style={{ margin: '0.25rem 0 0' }}>
                    {counts.completed}/{counts.total} milestones completed · {counts.mastered} mastered · {pct}% progress
                  </p>
                  {day.weeklyObjective && (
                    <details style={{ marginTop: '0.4rem' }}>
                      <summary className="tiny faint" style={{ cursor: 'pointer' }}>Weekly objectives</summary>
                      <p className="tiny" style={{ margin: '0.3rem 0', whiteSpace: 'pre-wrap' }}>{day.weeklyObjective.slice(0, 1200)}</p>
                    </details>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-end', minWidth: '120px' }}>
                  <div style={{ width: '120px', height: '6px', background: 'rgba(127,127,127,0.18)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: 'var(--gold, #d9a441)' }} />
                  </div>
                  <button type="button" className="ws-btn btn-sm" onClick={() => toggleDay(day.date)}>{expanded ? 'Collapse' : 'Expand'}</button>
                </div>
              </div>

              {expanded && (
                <div style={{ marginTop: '0.8rem', borderTop: '1px solid var(--border, rgba(255,255,255,0.12))', paddingTop: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {day.milestones.length === 0 && <p className="tiny faint">No scheduled milestones for this day.</p>}
                  {day.milestones.map((m) => {
                    const p = getMilestoneProgress(state, m.id);
                    const mExpanded = expandedMilestones.has(m.id);
                    const reqPct = Math.round((Object.values(p.requirements).filter(Boolean).length / Math.max(1, Object.values(p.requirements).length)) * 100);
                    return (
                      <article key={m.id} className="ws-activity" style={{ padding: '0.7rem 0.85rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                          <div style={{ flex: 1, minWidth: '200px' }}>
                            <div className="ws-activity-meta">
                              <span className="ws-kind">{m.category}</span>
                              <span className={`ws-pill ${p.status === 'mastered' ? 'ws-pill-ok' : p.status === 'completed-awaiting' ? 'ws-pill' : p.status === 'in-progress' ? '' : 'ws-pill-gold'}`}>{p.status}</span>
                              <span className="tiny faint">{m.timeLabel}</span>
                              {m.course && <span className="tiny faint">{m.course}</span>}
                            </div>
                            <strong className="small">{m.title}</strong>
                            {m.description && <p className="tiny faint" style={{ margin: '0.2rem 0 0' }}>{m.description}</p>}
                          </div>
                          <div className="ws-doc-actions" style={{ marginTop: 0 }}>
                            <button type="button" className="ws-btn btn-sm" onClick={() => toggleMilestone(m.id)}>{mExpanded ? 'Hide details' : 'Details'}</button>
                          </div>
                        </div>

                        {mExpanded && (
                          <div style={{ marginTop: '0.6rem', borderTop: '1px solid var(--border, rgba(255,255,255,0.12))', paddingTop: '0.6rem' }}>
                            <p className="tiny faint"><strong>Learning objectives:</strong> Understand and apply the concepts in “{m.title}”; complete the scheduled work; record errors and open questions.</p>
                            <p className="tiny faint"><strong>Required work:</strong> {m.description || 'Scheduled session; complete assigned materials.'}</p>
                            <p className="tiny faint"><strong>Deliverables:</strong> Notes, solved problems, code/tests or derivations as applicable.</p>

                            <div style={{ marginTop: '0.5rem' }}>
                              <p className="card-kicker">Requirements ({reqPct}%)</p>
                              {MILESTONE_REQUIREMENTS.map((r) => (
                                <label key={r.id} className="tiny" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', margin: '0.25rem 0' }}>
                                  <input type="checkbox" checked={Boolean(p.requirements[r.id])} onChange={(e) => setRequirement(m.id, r.id, e.target.checked)} />
                                  {r.label}
                                </label>
                              ))}
                            </div>

                            <div style={{ marginTop: '0.5rem' }}>
                              <p className="card-kicker">Mastery criteria</p>
                              {MASTERY_CRITERIA.map((c) => (
                                <label key={c.id} className="tiny" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', margin: '0.25rem 0' }}>
                                  <input type="checkbox" checked={Boolean(p.masteryChecks[c.id])} onChange={(e) => setMasteryCheck(m.id, c.id, e.target.checked)} />
                                  {c.label}
                                </label>
                              ))}
                            </div>

                            <div style={{ marginTop: '0.5rem' }}>
                              <label className="tiny">Mastery reflection</label>
                              <textarea className="ws-input" rows={3} value={p.reflection} onChange={(e) => setField(m.id, 'reflection', e.target.value)} placeholder="What was learned, what was difficult, what remains unclear..." />
                            </div>
                            <div style={{ marginTop: '0.5rem' }}>
                              <label className="tiny">Supporting evidence (links or notes)</label>
                              <textarea className="ws-input" rows={2} value={p.evidence} onChange={(e) => setField(m.id, 'evidence', e.target.value)} placeholder="Links to code, derivations, notes..." />
                            </div>

                            <div className="ws-doc-actions" style={{ marginTop: '0.6rem' }}>
                              {p.status !== 'completed-awaiting' && p.status !== 'mastered' && (
                                <button type="button" className="ws-btn" disabled={! (Object.values(p.requirements).every(Boolean) && Object.values(p.requirements).length > 0)} onClick={() => markCompleted(m.id)}>Mark completed (awaiting mastery)</button>
                              )}
                              {p.status === 'completed-awaiting' && (
                                <button type="button" className="ws-btn ws-btn-gold" disabled={!(Object.values(p.masteryChecks).every(Boolean) && p.reflection.trim().length > 0)} onClick={() => markMastered(m.id)}>Submit mastery verification</button>
                              )}
                              {p.status === 'mastered' && (
                                <button type="button" className="ws-btn" onClick={() => revertToProgress(m.id)}>Reopen</button>
                              )}
                              {p.reopened && <span className="tiny ws-warn">Reopened — reassess mastery.</span>}
                            </div>
                            {p.masteredAt && <p className="tiny faint" style={{ marginTop: '0.3rem' }}>Mastered on {new Date(p.masteredAt).toLocaleString()}.</p>}
                            <p className="tiny faint" style={{ marginTop: '0.3rem' }}>
                              Completion and mastery are separate. Finishing requirements does not auto-mark mastery.
                            </p>
                          </div>
                        )}
                      </article>
                    );
                  })}

                  {/* Daily exceptional evidence */}
                  <div style={{ marginTop: '0.4rem' }}>
                    <label className="tiny">Exceptional achievement evidence (additional depth)</label>
                    <textarea className="ws-input" rows={2} value={state.dailyExceptional[day.date] || ''} onChange={(e) => setExceptional(day.date, e.target.value)} placeholder="Extensions, research or particularly strong work..." />
                    <p className="tiny faint" style={{ marginTop: '0.2rem' }}>Exceptional status requires all milestones mastered plus additional qualifying evidence. It is not awarded automatically.</p>
                  </div>

                  {/* Why classification */}
                  <details style={{ marginTop: '0.4rem' }}>
                    <summary className="tiny faint" style={{ cursor: 'pointer' }}>Why this classification?</summary>
                    <p className="tiny" style={{ margin: '0.3rem 0' }}>
                      Status is derived from milestone records: {counts.completed}/{counts.total} completed, {counts.mastered}/{counts.total} mastered. Incomplete if any milestone unfinished; Completed if all completed but not all mastered; Proficient if all mastered checks passed; Mastered if all mastered with evidence; Exceptional if mastered plus additional evidence.
                    </p>
                  </details>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
