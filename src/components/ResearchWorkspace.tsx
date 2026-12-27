import { useEffect, useState } from 'react';
import AcademicEditor from './AcademicEditor';
import type { ResearchRecord } from '../lib/research';
import {
  createDocument,
  documentsForActivity,
  loadWorkspace,
  restoreVersion,
  saveDocumentContent,
  saveWorkspace,
  setActivityStatus,
  setVisibility,
  snapshotVersion,
  updateDocument,
  type WorkspaceDocument,
  type WorkspaceState,
} from '../lib/workspace';
import {
  effectiveStatus,
  latestSubmission,
  loadTaskState,
  logEvent,
  rawStatus,
  rubricForTask,
  saveTaskState,
  submitTask,
  transitionStatus,
  type AcademicTask,
  type AssessmentReport,
  type TaskEngineState,
} from '../lib/tasks';

interface Props {
  record: ResearchRecord;
  task: AcademicTask;
}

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

export default function ResearchWorkspace({ record, task }: Props) {
  const [ws, setWs] = useState<WorkspaceState | null>(null);
  const [engine, setEngine] = useState<TaskEngineState | null>(null);
  const [report, setReport] = useState<AssessmentReport | null>(null);
  const [error, setError] = useState('');
  const activityId = `research-${record.id}`;

  useEffect(() => {
    setWs(loadWorkspace());
    const s = loadTaskState();
    setEngine(s);
    const last = latestSubmission(s, task.id);
    if (last) setReport(last.report);
  }, [task.id]);

  if (!ws || !engine) {
    return <div className="panel" style={{ padding: '1.2rem' }}><p className="tiny faint">Loading research workspace…</p></div>;
  }

  const docs = documentsForActivity(ws, 'research', activityId);
  const doc: WorkspaceDocument | null = docs[0] ?? null;
  const status = effectiveStatus(task, engine);
  const rubric = rubricForTask(task);
  const attempts = engine.submissions.filter((s) => s.taskId === task.id);
  const latest = latestSubmission(engine, task.id);

  const startWork = () => {
    let nextWs = ws;
    const existing = docs[0];
    if (!existing) {
      const created = createDocument({
        courseSlug: 'research',
        activityId,
        title: `${record.title} — research record`,
        kind: 'writeup',
        markdown: `## Research question\n\n${record.question}\n\n## Objectives\n\n${record.objectives.map((o) => `- ${o}`).join('\n')}\n\n## Notes and derivation\n\n\n\n## Findings\n\n\n\n## Limitations\n\n\n\n## References\n\n`,
        attribution: 'Original work by Francis Nyoro',
        sourceUrl: record.resources[0]?.url,
      });
      nextWs = { ...ws, documents: [created, ...ws.documents] };
      nextWs = setActivityStatus(nextWs, 'research', activityId, 'in-progress');
      saveWorkspace(nextWs);
      setWs(nextWs);
    }
    try {
      const raw = rawStatus(engine, task.id);
      let nextEngine = engine;
      if (raw === 'upcoming') {
        nextEngine = transitionStatus(nextEngine, task.id, 'upcoming', 'available');
        nextEngine = transitionStatus(nextEngine, task.id, 'available', 'in-progress');
      } else if (raw === 'available' || raw === 'revision-required') {
        nextEngine = transitionStatus(nextEngine, task.id, raw, 'in-progress');
      }
      if (['in-progress', 'submitted', 'under-assessment', 'completed'].includes(raw)) {
        nextEngine = logEvent(nextEngine, 'activity-started', `Research workspace opened for "${record.title}".`, task.id);
      }
      saveTaskState(nextEngine);
      setEngine(nextEngine);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start task.');
    }
  };

  const submit = () => {
    if (!doc) return;
    setError('');
    try {
      const res = submitTask(engine, task, doc.markdown);
      saveTaskState(res.state);
      setEngine(res.state);
      setReport(res.report);
      const nextWs = setActivityStatus(ws, 'research', activityId, res.report.passed ? 'mastered' : 'in-progress');
      saveWorkspace(nextWs);
      setWs(nextWs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit.');
    }
  };

  const editDoc = (patch: Partial<WorkspaceDocument>) => {
    if (!doc) return;
    const next = updateDocument(ws, doc.id, patch);
    saveWorkspace(next);
    setWs(next);
  };

  return (
    <div className="ws-root">
      <div className="panel" style={{ padding: '1.2rem 1.4rem' }}>
        <div className="chip-row" style={{ gap: '0.4rem' }}>
          <span className="badge">{record.category}</span>
          <span className="badge">{record.durationMin} min</span>
          <span className={`ws-sync ${status === 'completed' ? 'sync-synced' : status === 'revision-required' || status === 'overdue' ? 'sync-error' : 'sync-pending'}`}>{STATUS_LABEL[status] ?? status}</span>
        </div>
        <p className="tiny faint" style={{ marginTop: '0.5rem' }}>{record.pathway} · {record.project} · {new Date(record.start).toLocaleString()}</p>
        <p className="lede" style={{ marginTop: '0.7rem' }}><strong>Research question:</strong> {record.question}</p>
        <p className="small muted" style={{ marginTop: '0.5rem' }}>{task.completionCriteria}</p>
        {record.criteria && <p className="tiny faint" style={{ marginTop: '0.3rem' }}><strong>Programme completion criteria:</strong> {record.criteria}</p>}
      </div>

      <div className="ws-doc-cards" style={{ marginTop: '1rem' }}>
        <article className="ws-doc-card">
          <p className="card-kicker">Objectives</p>
          <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
            {record.objectives.length > 0 ? record.objectives.map((o, i) => <li key={i}>{o}</li>) : <li>Complete the scheduled research session.</li>}
          </ul>
          {record.prerequisites && <p className="tiny faint" style={{ marginTop: '0.5rem' }}><strong>Prerequisites:</strong> {record.prerequisites}</p>}
          {record.connection && <p className="tiny faint" style={{ marginTop: '0.4rem' }}><strong>Connection to coursework:</strong> {record.connection}</p>}
        </article>
        <article className="ws-doc-card">
          <p className="card-kicker">Methodology and deliverables</p>
          <p className="small"><strong>Method:</strong> {record.methodology}</p>
          <p className="small"><strong>Deliverable:</strong> {record.deliverables || task.deliverables}</p>
          {record.continuation && <p className="tiny faint"><strong>Next:</strong> {record.continuation}</p>}
          {record.scopeEthics && <p className="tiny faint"><strong>Scope and ethics:</strong> {record.scopeEthics}</p>}
          {record.allocation && <p className="tiny faint">{record.allocation}</p>}
        </article>
        <article className="ws-doc-card">
          <p className="card-kicker">Resources and references ({record.resources.length})</p>
          {record.resources.length === 0 ? (
            <p className="tiny faint">No resource links were recorded for this session.</p>
          ) : (
            <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
              {record.resources.map((r) => (
                <li key={`${r.label}-${r.url}`}>
                  <a className="text-link" href={r.url} target="_blank" rel="noopener noreferrer">{r.label}</a>
                </li>
              ))}
            </ul>
          )}
          <p className="tiny faint" style={{ marginTop: '0.4rem' }}>Stable calendar UID: <code>{record.uid}</code> · Task ID: <code>{task.id}</code></p>
        </article>
        <article className="ws-doc-card">
          <p className="card-kicker">Assessment rubric — {rubric.id}</p>
          <p className="tiny faint">Pass threshold {rubric.passThreshold}%. All mandatory criteria must pass. {rubric.verificationNote}</p>
          <ul className="small" style={{ margin: '0.4rem 0 0', paddingLeft: '1.1rem' }}>
            {rubric.criteria.map((c) => (
              <li key={c.id}>{c.label} ({c.weight}%{c.mandatory ? ', mandatory' : ''})</li>
            ))}
          </ul>
        </article>
      </div>

      <div className="panel" style={{ padding: '1rem 1.2rem', marginTop: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Research record</h3>
          <div className="chip-row">
            {!doc ? (
              <button type="button" className="ws-btn ws-btn-gold" onClick={startWork}>Start research record</button>
            ) : (
              <>
                <button type="button" className="ws-btn ws-btn-gold" onClick={submit}>
                  {status === 'revision-required' ? 'Resubmit for assessment' : 'Submit for assessment'}
                </button>
                {status !== 'completed' && record.resources[0]?.url && (
                  <a className="ws-btn" href={record.resources[0].url} target="_blank" rel="noopener noreferrer">Open primary resource</a>
                )}
              </>
            )}
          </div>
        </div>
        {error && <p className="tiny ws-error" role="alert">{error}</p>}
        {status === 'completed' && (
          <p className="ws-git-msg is-ok" role="status">Task completed by rule check. This does not claim human or AI verification of research quality.</p>
        )}
        {!doc && (
          <p className="small muted" style={{ marginTop: '0.6rem' }}>
            This record is private and saved in this browser. Starting creates a Markdown/LaTeX research record. Submitting runs the explicit rubric rule check. Every attempt is preserved. Nothing is public unless you explicitly publish it.
          </p>
        )}
        {doc && (
          <>
            {record.question && (
              <div className="ws-doc-actions" style={{ margin: '0.6rem 0' }}>
                <button type="button" className="ws-link" onClick={() => editDoc({ markdown: `## Research question\n\n${record.question}\n\n${doc.markdown}` })}>Insert exact question at top</button>
                <label className="tiny"><input type="checkbox" checked={doc.visibility === 'published'} onChange={(e) => { const next = setVisibility(ws, doc.id, e.target.checked ? 'published' : 'private'); saveWorkspace(next); setWs(next); }} /> Mark record as public in this browser (not published to the site)</label>
              </div>
            )}
            <AcademicEditor
              doc={doc}
              onSave={(md) => { const next = saveDocumentContent(ws, doc.id, md, false); saveWorkspace(next); setWs(next); }}
              onSaveSnapshot={() => editDoc({ versions: snapshotVersion(doc, doc.markdown) })}
              onRestore={(savedAt) => { const next = restoreVersion(ws, doc.id, savedAt); saveWorkspace(next); setWs(next); }}
              onKindChange={(kind) => editDoc({ kind })}
              onAttach={(attachments) => editDoc({ attachments })}
            />
          </>
        )}
      </div>

      {(report || attempts.length > 0) && (
        <div className="panel" style={{ padding: '1rem 1.2rem', marginTop: '1rem' }}>
          <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>Assessment report{latest ? ` — attempt ${latest.attempt}` : ''}</h3>
          {report && (
            <>
              <div className="chip-row" style={{ gap: '0.4rem' }}>
                <span className={`ws-pill ${report.passed ? 'ws-pill-ok' : ''}`}>{report.passed ? 'Passed rule check' : 'Revision required'}</span>
                <span className="ws-pill">{report.score}% / threshold {report.threshold}%</span>
                <span className="ws-pill">{report.verificationMethod}</span>
              </div>
              <ul className="small" style={{ margin: '0.6rem 0 0', paddingLeft: '1.1rem' }}>
                {report.criteria.map((c) => (
                  <li key={c.id}>{c.satisfied ? '✓' : '✗'} {c.label} ({c.weight}%{c.mandatory ? ', mandatory' : ''}) {c.feedback && <span className="faint">— {c.feedback}</span>}</li>
                ))}
              </ul>
              <p className="tiny ws-warn" style={{ marginTop: '0.6rem' }}>Limitations: {report.limitations}</p>
              {report.feedback.length > 0 && (
                <div className="small" style={{ marginTop: '0.5rem' }}>
                  <strong>Suggested corrections:</strong>
                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
                    {report.feedback.map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              )}
            </>
          )}
          {attempts.length > 0 && (
            <details style={{ marginTop: '0.7rem' }}>
              <summary className="small">Attempt history ({attempts.length})</summary>
              <ul className="small" style={{ margin: '0.4rem 0 0', paddingLeft: '1.1rem' }}>
                {attempts.map((a) => (
                  <li key={a.id}>Attempt {a.attempt} · {new Date(a.submittedAt).toLocaleString()} · {a.report.score}% · {a.report.passed ? 'Passed' : 'Revision required'} · {a.report.verificationMethod}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
