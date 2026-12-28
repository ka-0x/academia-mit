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
        markdown: `## Research question\n\n${record.question}\n\n## Purpose and significance\n\n${record.plans.map((p) => p.motivation).join('\n\n')}\n\n## Learning objectives\n\n${record.plans.flatMap((p) => p.objectives).map((o) => `- ${o}`).join('\n')}\n\n## Advanced project\n\n${record.plans.flatMap((p) => p.projects).map((p) => `### ${p.title}\n${p.objective}\n\nDeliverables:\n${p.deliverables.map((d) => `- ${d}`).join('\n')}`).join('\n\n')}\n\n## Notes and derivation\n\n\n\n## Findings\n\n\n\n## Limitations\n\n\n\n## References\n\n`,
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

      {record.plans.map((plan) => (
        <section key={`${plan.discipline}-${plan.week}`} className="panel" style={{ padding: '1.1rem 1.4rem', marginTop: '1rem' }}>
          <p className="card-kicker">Research learning plan · Week {plan.week} · {plan.discipline === "quant" ? "Quantitative Research" : "Security Research"}</p>
          <h3 style={{ margin: '0.25rem 0 0.5rem', fontSize: '1.1rem' }}>{plan.title}</h3>
          <p className="small" style={{ margin: '0 0 0.6rem' }}><strong>Research question:</strong> {plan.question}</p>

          <h4 className="ws-h3">Purpose and significance</h4>
          <p className="small muted">{plan.motivation}</p>

          <h4 className="ws-h3">Learning objectives</h4>
          <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
            {plan.objectives.map((o, i) => <li key={i}>{o}</li>)}
          </ul>

          <div className="ws-doc-cards" style={{ marginTop: '0.8rem' }}>
            <article className="ws-doc-card">
              <p className="card-kicker">Prerequisite knowledge</p>
              <p className="tiny faint"><strong>Essential:</strong> {plan.prerequisites.essential.join("; ") || "None recorded."}</p>
              <p className="tiny faint"><strong>Helpful background:</strong> {plan.prerequisites.helpful.join("; ")}</p>
              <p className="tiny faint"><strong>Advanced (learn during the investigation):</strong> {plan.prerequisites.advanced.join("; ")}</p>
            </article>
            <article className="ws-doc-card">
              <p className="card-kicker">Expected competencies</p>
              <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
                {plan.competencies.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </article>
            <article className="ws-doc-card">
              <p className="card-kicker">Research connections</p>
              <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
                {plan.connections.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </article>
            <article className="ws-doc-card">
              <p className="card-kicker">Required deliverables</p>
              <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
                {plan.deliverables.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            </article>
          </div>

          <h4 className="ws-h3" style={{ marginTop: '1rem' }}>Advanced project{plan.projects.length > 1 ? "s" : ""}</h4>
          {plan.projects.map((project) => (
            <article key={project.title} className="panel" style={{ padding: '0.9rem 1rem', marginTop: '0.5rem', background: 'rgba(127,127,127,0.06)' }}>
              <p className="card-kicker">Project specification</p>
              <h5 style={{ margin: '0.2rem 0 0.4rem', fontSize: '1rem' }}>{project.title}</h5>
              <p className="small"><strong>Research connection:</strong> {project.researchConnection}</p>
              <p className="small"><strong>Objective:</strong> {project.objective}</p>
              <p className="small"><strong>Expected complexity:</strong> {project.expectedComplexity}</p>
              <p className="small"><strong>Required knowledge:</strong> {project.requiredKnowledge.join(", ")}</p>
              <p className="tiny faint"><strong>Technical requirements:</strong></p>
              <ul className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.1rem' }}>
                {project.technicalRequirements.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
              <p className="tiny faint"><strong>Deliverables:</strong></p>
              <ul className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.1rem' }}>
                {project.deliverables.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
              <p className="tiny faint"><strong>Success criteria:</strong></p>
              <ul className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.1rem' }}>
                {project.successCriteria.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
              <p className="tiny faint"><strong>Progressive stages:</strong></p>
              <ol className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.2rem' }}>
                {project.stages.map((stage) => (
                  <li key={stage.name}><strong>{stage.name}:</strong> {stage.requirements.join(" ")}</li>
                ))}
              </ol>
              <p className="tiny faint"><strong>Extension opportunities:</strong> {project.extensions.join(" ")}</p>
            </article>
          ))}

          <h4 className="ws-h3" style={{ marginTop: '1rem' }}>Assessment rubric</h4>
          <div className="stack" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {plan.rubric.dimensions.map((d) => (
              <div key={d.dimension} className="small" style={{ borderLeft: '2px solid var(--gold, #d9a441)', paddingLeft: '0.6rem' }}>
                <strong>{d.dimension}:</strong> {d.criteria} <span className="faint">Evidence: {d.evidence} Standard: {d.standard}</span>
              </div>
            ))}
          </div>
          <dl className="detail-list" style={{ marginTop: '0.6rem' }}>
            <div><dt>Partial mastery</dt><dd>{plan.rubric.partialMastery}</dd></div>
            <div><dt>Mastery</dt><dd>{plan.rubric.mastery}</dd></div>
            <div><dt>Not yet</dt><dd>{plan.rubric.notYet}</dd></div>
            <div><dt>If mastery is not shown</dt><dd>{plan.rubric.nextSteps}</dd></div>
          </dl>
          <p className="tiny faint" style={{ marginTop: '0.4rem' }}><strong>Common mistakes:</strong> {plan.rubric.commonMistakes.join(" ")}</p>
          <p className="tiny faint" style={{ marginTop: '0.4rem' }}>{plan.sourceNote}</p>

          {plan.realWorldProjects && plan.realWorldProjects.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <h4 className="ws-h3">Real-world research and engineering applications</h4>
              {plan.realWorldProjects.map((p) => (
                <article key={p.title} className="panel" style={{ padding: '0.9rem 1rem', marginTop: '0.5rem', background: 'rgba(127,127,127,0.06)' }}>
                  <p className="card-kicker">{p.category} · {p.difficulty} · {p.readiness}</p>
                  <h5 style={{ margin: '0.2rem 0 0.4rem', fontSize: '1rem' }}>{p.title}</h5>
                  <p className="small"><strong>Real-world motivation:</strong> {p.motivation}</p>
                  <p className="small"><strong>Research or technical reference:</strong> {p.reference}</p>
                  <p className="small"><strong>Knowledge applied:</strong> {p.knowledgeApplied.join(', ')}</p>
                  <p className="tiny faint"><strong>Prerequisites:</strong> {p.prerequisites.join('; ')}</p>
                  <p className="tiny faint"><strong>Research objectives:</strong></p>
                  <ul className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.1rem' }}>
                    {p.objectives.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                  <p className="tiny faint"><strong>Implementation or investigation plan:</strong></p>
                  <ol className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.2rem' }}>
                    {p.plan.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                  <p className="tiny faint"><strong>Expected deliverables:</strong></p>
                  <ul className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.1rem' }}>
                    {p.deliverables.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                  <p className="tiny faint"><strong>Validation criteria:</strong></p>
                  <ul className="small" style={{ margin: '0.2rem 0 0.4rem', paddingLeft: '1.1rem' }}>
                    {p.validation.map((v, i) => <li key={i}>{v}</li>)}
                  </ul>
                  <p className="small"><strong>Research value:</strong> {p.researchValue}</p>
                  <p className="small"><strong>Portfolio value:</strong> {p.portfolioValue}</p>
                  <p className="tiny faint"><strong>Further research:</strong> {p.furtherResearch.join(' ')}</p>
                </article>
              ))}
            </div>
          )}

          {plan.resourceLibrary && plan.resourceLibrary.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <h4 className="ws-h3">Research and learning resources</h4>
              {(['Essential Foundations','Core Academic References','Peer-Reviewed Research','Practical Implementation','Research Case Studies','Advanced and Further Reading'] as const).map((group) => {
                const items = plan.resourceLibrary.filter((r) => r.group === group);
                if (items.length === 0) return null;
                return (
                  <div key={group} style={{ marginTop: '0.6rem' }}>
                    <p className="card-kicker">{group}</p>
                    {items.map((r) => (
                      <article key={`${r.title}-${r.url}`} className="panel" style={{ padding: '0.7rem 0.9rem', marginTop: '0.4rem', background: 'rgba(127,127,127,0.04)' }}>
                        <p className="small" style={{ margin: 0 }}>
                          <a className="text-link" href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>
                          {r.author && <span className="faint"> — {r.author}{r.year ? `, ${r.year}` : ''}</span>}
                        </p>
                        <p className="tiny faint" style={{ margin: '0.2rem 0' }}>{r.type}{r.venue ? ` · ${r.venue}` : ''} · <strong>{r.priority}</strong></p>
                        <p className="tiny" style={{ margin: '0.2rem 0' }}><strong>Teaches:</strong> {r.teaches}</p>
                        <p className="tiny" style={{ margin: '0.2rem 0' }}><strong>Relevance:</strong> {r.relevance}</p>
                        {r.chapters && r.chapters !== '—' && <p className="tiny faint" style={{ margin: '0.2rem 0' }}><strong>Chapters/sections:</strong> {r.chapters}</p>}
                        {r.objectives.length > 0 && <p className="tiny faint" style={{ margin: '0.2rem 0' }}><strong>Supports objectives:</strong> {r.objectives.join('; ')}</p>}
                        {r.connectionToProjects && <p className="tiny faint" style={{ margin: '0.2rem 0' }}><strong>Connection to projects:</strong> {r.connectionToProjects}</p>}
                      </article>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ))}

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
          <p className="card-kicker">Resources and references ({record.resources.length || record.plans[0]?.references.length || 0})</p>
          {(record.resources.length > 0 ? record.resources : record.plans[0]?.references ?? []).length === 0 ? (
            <p className="tiny faint">No resource links were recorded for this session.</p>
          ) : (
            <ul className="small" style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
              {(record.resources.length > 0 ? record.resources : record.plans[0]?.references ?? []).map((r) => (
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
