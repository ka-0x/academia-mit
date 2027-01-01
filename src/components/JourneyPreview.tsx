import { useEffect, useMemo, useState } from 'react';
import { withBase } from '../lib/url';
import { JOURNEY_STORAGE_KEY, normalizeState, computeStats, dayStatus, dayMilestoneCounts } from '../lib/journey';

interface JourneyData { semester: string; timeZone: string; days: any[]; }

export default function JourneyPreview() {
  const [data, setData] = useState<JourneyData | null>(null);
  const [state, setState] = useState(() => {
    if (typeof localStorage === 'undefined') return { version: 1, milestones: {}, dailyExceptional: {} } as any;
    try {
      const raw = localStorage.getItem(JOURNEY_STORAGE_KEY);
      return raw ? normalizeState(JSON.parse(raw)) : { version: 1, milestones: {}, dailyExceptional: {} };
    } catch {
      return { version: 1, milestones: {}, dailyExceptional: {} };
    }
  });

  useEffect(() => {
    fetch(withBase('/journey-days.json'), { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, []);

  const todayIso = new Date().toISOString().slice(0, 10);
  const stats = useMemo(() => (data ? computeStats(data.days, state as any, data.semester, data.timeZone, todayIso) : null), [data, state, todayIso]);

  const upcoming = useMemo(() => {
    if (!data) return [];
    const today = todayIso;
    return data.days.filter((d: any) => d.date >= today).slice(0, 3);
  }, [data, todayIso]);

  if (!data || !stats) {
    return (
      <div className="panel" style={{ padding: '1rem 1.2rem' }}>
        <p className="tiny faint">Loading academic journey preview…</p>
      </div>
    );
  }

  return (
    <div className="panel" style={{ padding: '1rem 1.2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <p className="eyebrow">Academic Journey</p>
          <h3 style={{ margin: '0.3rem 0 0.2rem', fontSize: '1.25rem' }}>{stats.semester}</h3>
          <p className="tiny faint">Day {stats.currentDayNumber} of {stats.totalDays} · {stats.overallProgress}% complete</p>
        </div>
        <a className="ws-btn ws-btn-gold" href={withBase('/journey')}>Explore Academic Journey →</a>
      </div>
      <div className="ws-stats" style={{ marginTop: '0.7rem' }}>
        <div className="ws-stat"><strong>{stats.daysCompleted}</strong><span>days completed</span></div>
        <div className="ws-stat"><strong>{stats.daysMastered}</strong><span>days mastered</span></div>
        <div className="ws-stat"><strong>{stats.completedMilestones}/{stats.totalMilestones}</strong><span>milestones</span></div>
        <div className="ws-stat"><strong>{stats.streak}</strong><span>day streak</span></div>
      </div>
      {upcoming.length > 0 && (
        <div style={{ marginTop: '0.7rem' }}>
          <p className="card-kicker">Upcoming days</p>
          <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
            {upcoming.map((d: any) => {
              const counts = dayMilestoneCounts(d, state as any);
              return (
                <li key={d.date}>
                  Day {String(d.dayNumber).padStart(2, '0')} · {d.date} — {counts.total} milestones · {dayStatus(d, state as any)}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
