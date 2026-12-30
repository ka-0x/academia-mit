import { useEffect, useMemo, useState } from 'react';
import AcademicEditor from './AcademicEditor';
import {
  ACTIVITY_STATUSES,
  STATUS_LABELS,
  VISIBILITY_LABELS,
  addGap,
  addOutcome,
  courseProgress,
  createDocument,
  deleteDocument,
  documentsForActivity,
  githubPathFor,
  loadWorkspace,
  portfolioFileName,
  portfolioFrontmatter,
  restoreVersion,
  saveDocumentContent,
  saveWorkspace,
  setActivityStatus,
  setVisibility,
  snapshotVersion,
  statusOf,
  toggleEvidence,
  toggleFeatured,
  updateDocument,
  upsertReflection,
  type ActivityInfo,
  type ActivityStatus,
  type DocumentKind,
  type GitHubSettings,
  type WorkspaceDocument,
  type WorkspaceState,
} from '../lib/workspace';
import {
  GitHubError,
  createRepo,
  deleteFile,
  getFile,
  getViewer,
  listRepos,
  recentCommits,
  saveFile,
} from '../lib/github';

interface Props {
  courseSlug: string;
  courseCode: string;
  courseTitle: string;
  term: string;
  description: string;
  overview?: string;
  officialUrl: string;
  activities: ActivityInfo[];
  seedOutcomes?: string[];
}

const KIND_LABEL: Record<string, string> = {
  lecture: 'Lecture',
  recitation: 'Recitation',
  exam: 'Exam',
  pset: 'Problem set',
  note: 'Note',
  project: 'Project',
  research: 'Research',
  other: 'Activity',
};

const GAP_KINDS = [
  ['concept', 'Concept I do not understand'],
  ['question', 'Question to answer'],
  ['error', 'Repeated error'],
  ['revision', 'Needs revision'],
  ['prerequisite', 'Prerequisite to revisit'],
] as const;

const REFLECTION_FIELDS = [
  ['learned', 'What I learned'],
  ['struggled', 'What I struggled with'],
  ['resolved', 'How I resolved it'],
  ['unclear', 'What remains unclear'],
  ['next', 'What to investigate next'],
] as const;

function errorText(err: unknown): string {
  if (err instanceof GitHubError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Unexpected error.';
}

export default function CourseWorkspace(props: Props) {
  const { courseSlug, courseCode, term, description, overview, activities, seedOutcomes } = props;
  const [ws, setWs] = useState<WorkspaceState | null>(null);
  const [tab, setTab] = useState<'work' | 'portfolio' | 'outcomes' | 'journal' | 'github'>('work');
  const [openActivity, setOpenActivity] = useState<string | null>(activities[0]?.id ?? null);
  const [activeDocByActivity, setActiveDocByActivity] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ActivityStatus>('all');
  const [newOutcome, setNewOutcome] = useState('');
  const [gapText, setGapText] = useState('');
  const [gapKind, setGapKind] = useState<(typeof GAP_KINDS)[number][0]>('concept');
  const [gapActivity, setGapActivity] = useState('');
  const [gitMsg, setGitMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [repos, setRepos] = useState<{ fullName: string; defaultBranch: string; private: boolean }[]>([]);
  const [commits, setCommits] = useState<{ sha: string; message: string; date: string }[]>([]);
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [showToken, setShowToken] = useState(false);

  useEffect(() => {
    const loaded = loadWorkspace();
    let next = loaded;
    const hasOutcomes = loaded.outcomes.some((o) => o.courseSlug === courseSlug);
    if (!hasOutcomes && seedOutcomes && seedOutcomes.length > 0) {
      for (const text of seedOutcomes) next = addOutcome(next, courseSlug, text);
      saveWorkspace(next);
    }
    setWs(next);
    const refresh = () => setWs(loadWorkspace());
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);

  // Deep links such as /classes/6-100a#activity-<id> open the exact activity.
  useEffect(() => {
    const openFromHash = () => {
      const match = /^#activity-(.+)$/.exec(window.location.hash || '');
      if (!match) return;
      const id = decodeURIComponent(match[1]);
      if (!activities.some((a) => a.id === id)) return;
      setOpenActivity(id);
      window.setTimeout(() => document.getElementById(`activity-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, [activities]);

  const commit = (next: WorkspaceState) => {
    setWs(next);
    saveWorkspace(next);
  };

  const courseDocs = useMemo(
    () => (ws ? ws.documents.filter((d) => d.courseSlug === courseSlug).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : []),
    [ws, courseSlug],
  );

  if (!ws) {
    return <div className="ws-root panel"><p className="tiny faint">Loading workspace…</p></div>;
  }

  const progress = courseProgress(ws, courseSlug, activities);
  const outcomes = ws.outcomes.filter((o) => o.courseSlug === courseSlug);
  const gaps = ws.gaps.filter((g) => g.courseSlug === courseSlug);
  const reflections = ws.reflections.filter((r) => r.courseSlug === courseSlug);
  const weeks = Array.from(new Set(activities.map((a) => a.week))).sort((a, b) => a - b);
  const activityById = new Map(activities.map((a) => [a.id, a]));
  const coursePublished = courseDocs.filter((d) => d.visibility === 'published');
  const pct = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0;

  const filtered = activities.filter((a) => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || a.title.toLowerCase().includes(q) || String(a.week).includes(q) || KIND_LABEL[a.kind].toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || statusOf(ws, courseSlug, a.id) === statusFilter;
    return matchSearch && matchStatus;
  });

  const docsFor = (activityId: string) => documentsForActivity(ws, courseSlug, activityId);
  const activeDocFor = (activityId: string): WorkspaceDocument | null => {
    const docs = docsFor(activityId);
    if (docs.length === 0) return null;
    return docs.find((d) => d.id === activeDocByActivity[activityId]) ?? docs[0];
  };

  const newDoc = (activity: ActivityInfo, kind: DocumentKind) => {
    const doc = createDocument({
      courseSlug,
      activityId: activity.id,
      title: `${KIND_LABEL[activity.kind] ?? 'Activity'}: ${activity.title} — ${kind}`,
      kind,
      sourceUrl: activity.links?.solutions ?? activity.links?.slides ?? undefined,
    });
    const next = { ...ws, documents: [doc, ...ws.documents] };
    commit(next);
    setActiveDocByActivity((prev) => ({ ...prev, [activity.id]: doc.id }));
    if (statusOf(next, courseSlug, activity.id) === 'not-started') {
      commit(setActivityStatus(next, courseSlug, activity.id, 'in-progress'));
    }
  };

  const setDoc = (docId: string, patch: Partial<WorkspaceDocument>) => commit(updateDocument(ws, docId, patch));

  const publishToGitHub = async (doc: WorkspaceDocument, publish: boolean): Promise<void> => {
    const g = ws.git;
    if (!g.token || !g.owner || !g.repo) {
      setGitMsg({ ok: false, text: 'GitHub is not connected. Save the token, owner and repository in the GitHub tab to publish.' });
      setTab('github');
      return;
    }
    setBusyDoc(doc.id);
    setGitMsg(null);
    try {
      const fileName = portfolioFileName(doc);
      const path = githubPathFor({ ...doc, githubPath: fileName }, g.basePath || 'content/portfolio');
      if (!publish) {
        if (doc.githubPath && doc.githubSha) {
          await deleteFile(g, doc.githubPath, `Unpublish: ${doc.title}`, doc.githubSha);
        }
        commit(updateDocument(ws, doc.id, { githubPath: undefined, githubSha: undefined, syncState: 'local', syncMessage: 'Removed from public portfolio on GitHub.' }));
        setGitMsg({ ok: true, text: `Removed ${doc.title} from the public portfolio path. The site updates after the next rebuild.` });
        return;
      }
      const activityTitle = activityById.get(doc.activityId)?.title ?? doc.activityId;
      const content = portfolioFrontmatter(doc, courseCode, activityTitle);
      const res = await saveFile(g, path, content, `Publish ${courseCode}: ${doc.title}`, doc.githubSha ?? null);
      commit({
        ...ws,
        documents: ws.documents.map((d) =>
          d.id === doc.id
            ? { ...d, visibility: 'published' as const, githubPath: path, githubSha: res.sha, syncState: 'synced' as const, syncMessage: undefined, updatedAt: new Date().toISOString() }
            : d,
        ),
      });
      setGitMsg({ ok: true, text: `Published ${path} to ${g.owner}/${g.repo}. Public page appears after the site rebuilds.` });
    } catch (err) {
      commit(updateDocument(ws, doc.id, { syncState: 'error', syncMessage: errorText(err) }));
      setGitMsg({ ok: false, text: `${errorText(err)} Your document is still saved locally as a draft.` });
    } finally {
      setBusyDoc(null);
    }
  };

  const saveDraftPending = (doc: WorkspaceDocument, publish: boolean) => {
    if (publish && (!ws.git.token || !ws.git.owner || !ws.git.repo)) {
      setGitMsg({ ok: false, text: 'GitHub is not connected. Save the token, owner and repository in the GitHub tab to publish. Your document stays a private local draft.' });
      setTab('github');
      return;
    }
    const next = updateDocument(ws, doc.id, { visibility: publish ? 'published' : 'private', syncState: 'pending' });
    commit(next);
    void publishToGitHub({ ...doc, visibility: publish ? 'published' : 'private', syncState: 'pending' }, publish);
  };

  const pullFromGitHub = async (doc: WorkspaceDocument) => {
    const g = ws.git;
    if (!g.token || !g.owner || !g.repo || !doc.githubPath) {
      setGitMsg({ ok: false, text: 'Connect GitHub and publish or link this document before pulling.' });
      return;
    }
    if (doc.markdown !== doc.versions[0]?.markdown && doc.markdown && !window.confirm('Pull the GitHub version and replace the local draft? A local snapshot is kept.')) return;
    setBusyDoc(doc.id);
    try {
      const file = await getFile(g, doc.githubPath);
      if (!file) {
        setGitMsg({ ok: false, text: 'File not found on GitHub.' });
        return;
      }
      const body = file.content.replace(/^---\n[\s\S]*?\n---\n?/, '');
      const next = {
        ...ws,
        documents: ws.documents.map((d) =>
          d.id === doc.id
            ? { ...d, markdown: body, githubSha: file.sha, syncState: 'synced' as const, versions: snapshotVersion(d, d.markdown), updatedAt: new Date().toISOString() }
            : d,
        ),
      };
      commit(next);
      const path = doc.githubPath;
      const c = await recentCommits(g, path, 5).catch(() => []);
      setCommits(c);
      setGitMsg({ ok: true, text: `Loaded ${path} from GitHub. Newer GitHub content is never overwritten without this pull.` });
    } catch (err) {
      setGitMsg({ ok: false, text: errorText(err) });
    } finally {
      setBusyDoc(null);
    }
  };

  const git = ws.git;
  const setGit = (patch: Partial<GitHubSettings>) => commit({ ...ws, git: { ...ws.git, ...patch } });

  const testGit = async () => {
    setGitMsg(null);
    try {
      const viewer = await getViewer(git.token);
      setGitMsg({ ok: true, text: `Connected as ${viewer.login}.` });
      const list = await listRepos(git.token);
      setRepos(list);
    } catch (err) {
      setGitMsg({ ok: false, text: errorText(err) });
    }
  };

  return (
    <section className="ws-root" id="academic-workspace" aria-label={`${courseCode} academic workspace`}>
      <div className="ws-head panel">
        <div>
          <p className="eyebrow">My workspace · {term}</p>
          <h2 className="ws-title">{courseCode} academic workspace</h2>
          <p className="small muted ws-desc">{description}</p>
          {overview && <p className="tiny faint ws-desc">{overview}</p>}
        </div>
        <div className="ws-stats" aria-label="Course progress from saved data">
          <div className="ws-stat"><strong>{progress.started}/{progress.total}</strong><span>activities started</span></div>
          <div className="ws-stat"><strong>{progress.completed}</strong><span>completed</span></div>
          <div className="ws-stat"><strong>{progress.mastered}</strong><span>mastered</span></div>
          <div className="ws-stat"><strong>{progress.documents}</strong><span>documents</span></div>
          <div className="ws-stat"><strong>{progress.published}</strong><span>published</span></div>
        </div>
      </div>
      <div className="ws-progress" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
      <p className="tiny faint ws-storage-note">Private drafts are saved in this browser only. Only documents you publish to GitHub become public after the site rebuilds.</p>

      <div className="ws-tabs" role="tablist" aria-label="Workspace sections">
        {([
          ['work', 'Activities'],
          ['portfolio', `Portfolio (${coursePublished.length})`],
          ['outcomes', `Learning outcomes (${outcomes.length})`],
          ['journal', `Gaps & journal (${gaps.filter((g) => !g.resolved).length}/${gaps.length})`],
          ['github', 'GitHub & publishing'],
        ] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`ws-tab ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'work' && (
        <div className="ws-panel" role="tabpanel">
          <div className="ws-filters">
            <input className="ws-input" type="search" placeholder="Search activities by title, week or type…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search activities" />
            <select className="ws-input ws-input-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              {ACTIVITY_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </div>
          {filtered.length === 0 && <p className="ws-empty">No activities match this search.</p>}
          {weeks.filter((w) => filtered.some((a) => a.week === w)).map((week) => {
            const weekActivities = filtered.filter((a) => a.week === week);
            const weekDone = activities.filter((a) => a.week === week && ['completed', 'reviewed', 'mastered'].includes(statusOf(ws, courseSlug, a.id))).length;
            const weekTotal = activities.filter((a) => a.week === week).length;
            const weekDocs = activities.filter((a) => a.week === week).reduce((n, a) => n + docsFor(a.id).length, 0);
            return (
              <div key={week} className="ws-week">
                <div className="ws-week-head">
                  <h3>Week {week}</h3>
                  <div className="ws-week-meta">
                    <span className="ws-pill">{weekDone}/{weekTotal} completed</span>
                    <span className="ws-pill">{weekDocs} document{weekDocs === 1 ? '' : 's'}</span>
                  </div>
                </div>
                {weekActivities.map((a) => {
                  const status = statusOf(ws, courseSlug, a.id);
                  const docs = docsFor(a.id);
                  const open = openActivity === a.id;
                  const activeDoc = activeDocFor(a.id);
                  const reflection = reflections.find((r) => r.activityId === a.id);
                  const links = Object.entries(a.links ?? {}).filter(([, url]) => Boolean(url)) as [string, string][];
                  return (
                    <article key={a.id} id={`activity-${a.id}`} className={`ws-activity ${open ? 'is-open' : ''} status-${status}`}>
                      <div className="ws-activity-head">
                        <div className="ws-activity-title">
                          <div className="ws-activity-meta">
                            <span className={`ws-kind kind-${a.kind}`}>{KIND_LABEL[a.kind] ?? a.kind}</span>
                            <span className="tiny faint mono">{a.date}</span>
                            {docs.length > 0 && <span className="ws-pill ws-pill-gold">{docs.length} doc{docs.length === 1 ? '' : 's'}</span>}
                            {docs.some((d) => d.visibility === 'published') && <span className="ws-pill ws-pill-ok">Published</span>}
                          </div>
                          <h4>{a.title}</h4>
                          {a.readings && <p className="tiny muted">Readings: {a.readings}</p>}
                        </div>
                        <div className="ws-activity-actions">
                          <select
                            className="ws-status-select"
                            value={status}
                            onChange={(e) => commit(setActivityStatus(ws, courseSlug, a.id, e.target.value as ActivityStatus))}
                            aria-label={`Status for ${a.title}`}
                          >
                            {ACTIVITY_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                          </select>
                          <button type="button" className="ws-btn" aria-expanded={open} onClick={() => setOpenActivity(open ? null : a.id)}>
                            {open ? 'Close' : docs.length ? 'Open workspace' : 'Start work'}
                          </button>
                        </div>
                      </div>

                      {open && (
                        <div className="ws-activity-body">
                          {links.length > 0 && (
                            <div className="ws-resources">
                              <span className="card-kicker">MIT resources</span>
                              <div className="chip-row">
                                {links.map(([key, url]) => (
                                  <a key={key} className="btn btn-secondary btn-sm" href={url} target="_blank" rel="noopener noreferrer">
                                    {key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                          <p className="tiny faint">MIT-provided material is linked above. Everything you write here is your own work unless you say otherwise.</p>

                          {docs.length === 0 ? (
                            <div className="ws-start">
                              <p className="small muted">No personal work yet for this activity. Begin with one of these:</p>
                              <div className="chip-row">
                                {(['notes', 'solution', 'code', 'derivation', 'writeup', 'reflection'] as DocumentKind[]).map((k) => (
                                  <button key={k} type="button" className="ws-btn ws-btn-gold" onClick={() => newDoc(a, k)}>+ {k}</button>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="ws-doc-layout">
                              <aside className="ws-doc-list" aria-label="Documents for this activity">
                                {docs.map((d) => (
                                  <button
                                    key={d.id}
                                    type="button"
                                    className={`ws-doc-item ${activeDoc?.id === d.id ? 'is-active' : ''}`}
                                    onClick={() => setActiveDocByActivity((prev) => ({ ...prev, [a.id]: d.id }))}
                                  >
                                    <span className="ws-doc-name">{d.title}</span>
                                    <span className={`ws-vis vis-${d.visibility}`}>{VISIBILITY_LABELS[d.visibility]}</span>
                                    <span className="tiny faint">{d.kind} · {new Date(d.updatedAt).toLocaleDateString()}</span>
                                  </button>
                                ))}
                                <div className="ws-doc-add">
                                  {(['notes', 'solution', 'code', 'writeup'] as DocumentKind[]).map((k) => (
                                    <button key={k} type="button" className="ws-link" onClick={() => newDoc(a, k)}>+ {k}</button>
                                  ))}
                                </div>
                              </aside>

                              {activeDoc && (
                                <div className="ws-doc-main">
                                  <div className="ws-doc-head">
                                    <input
                                      className="ws-input ws-doc-title"
                                      value={activeDoc.title}
                                      onChange={(e) => setDoc(activeDoc.id, { title: e.target.value })}
                                      aria-label="Document title"
                                    />
                                    <span className={`ws-sync sync-${activeDoc.syncState}`}>
                                      {activeDoc.syncState === 'synced' ? 'Committed to GitHub' : activeDoc.syncState === 'pending' ? 'Changes pending sync' : activeDoc.syncState === 'error' ? 'Sync error' : activeDoc.visibility === 'published' ? 'Published, not yet on GitHub' : 'Saved locally (not public)'}
                                    </span>
                                  </div>
                                  {activeDoc.syncMessage && <p className="tiny ws-error">{activeDoc.syncMessage}</p>}
                                  <div className="ws-attribution">
                                    <label className="tiny">Attribution
                                      <input className="ws-input ws-input-sm" value={activeDoc.attribution} onChange={(e) => setDoc(activeDoc.id, { attribution: e.target.value })} />
                                    </label>
                                    <label className="tiny">Source / reference URL
                                      <input className="ws-input ws-input-sm" value={activeDoc.sourceUrl ?? ''} onChange={(e) => setDoc(activeDoc.id, { sourceUrl: e.target.value })} placeholder="https://…" />
                                    </label>
                                    <label className="tiny">GitHub path
                                      <input className="ws-input ws-input-sm" value={activeDoc.githubPath ?? githubPathFor({ ...activeDoc, githubPath: portfolioFileName(activeDoc) }, git.basePath)} onChange={(e) => setDoc(activeDoc.id, { githubPath: e.target.value })} />
                                    </label>
                                  </div>
                                  <AcademicEditor
                                    doc={activeDoc}
                                    onSave={(md, snap) => commit(saveDocumentContent(ws, activeDoc.id, md, Boolean(snap)))}
                                    onSaveSnapshot={() => setDoc(activeDoc.id, { versions: snapshotVersion(activeDoc, activeDoc.markdown) })}
                                    onRestore={(savedAt) => commit(restoreVersion(ws, activeDoc.id, savedAt))}
                                    onKindChange={(kind) => setDoc(activeDoc.id, { kind })}
                                    onAttach={(attachments) => setDoc(activeDoc.id, { attachments })}
                                  />
                                  <div className="ws-doc-actions">
                                    {activeDoc.visibility !== 'published' ? (
                                      <>
                                        <button type="button" className="ws-btn ws-btn-gold" disabled={busyDoc === activeDoc.id} onClick={() => saveDraftPending(activeDoc, true)}>
                                          {busyDoc === activeDoc.id ? 'Publishing…' : 'Publish to public portfolio'}
                                        </button>
                                        <button type="button" className="ws-btn" onClick={() => setDoc(activeDoc.id, { visibility: 'private', syncMessage: 'Saved as private draft.' })}>Keep private</button>
                                      </>
                                    ) : (
                                      <>
                                        <button type="button" className="ws-btn" disabled={busyDoc === activeDoc.id} onClick={() => saveDraftPending(activeDoc, true)}>
                                          {activeDoc.syncState === 'pending' ? 'Push changes to GitHub' : 'Update public copy'}
                                        </button>
                                        <button type="button" className="ws-btn" disabled={busyDoc === activeDoc.id} onClick={() => void publishToGitHub(activeDoc, false)}>Unpublish</button>
                                      </>
                                    )}
                                    <button type="button" className="ws-btn" disabled={busyDoc === activeDoc.id || !activeDoc.githubPath} onClick={() => void pullFromGitHub(activeDoc)}>Pull from GitHub</button>
                                    <button type="button" className="ws-btn" onClick={() => commit(setVisibility(ws, activeDoc.id, 'archived'))}>Archive</button>
                                    <button
                                      type="button"
                                      className="ws-btn ws-btn-danger"
                                      onClick={() => {
                                        if (window.confirm(`Delete “${activeDoc.title}”? This cannot be undone.`)) {
                                          commit(deleteDocument(ws, activeDoc.id));
                                          setActiveDocByActivity((prev) => {
                                            const copy = { ...prev };
                                            delete copy[a.id];
                                            return copy;
                                          });
                                        }
                                      }}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          <details className="ws-reflect" open={Boolean(reflection?.learned || reflection?.unclear)}>
                            <summary>Reflection for this activity</summary>
                            <div className="ws-reflect-grid">
                              {REFLECTION_FIELDS.map(([field, label]) => (
                                <label key={field} className="tiny">
                                  {label}
                                  <textarea
                                    className="ws-input ws-textarea-sm"
                                    rows={2}
                                    value={reflection?.[field] ?? ''}
                                    onChange={(e) =>
                                      commit(
                                        upsertReflection(ws, courseSlug, a.id, {
                                          learned: reflection?.learned ?? '',
                                          struggled: reflection?.struggled ?? '',
                                          resolved: reflection?.resolved ?? '',
                                          unclear: reflection?.unclear ?? '',
                                          next: reflection?.next ?? '',
                                          [field]: e.target.value,
                                        }),
                                      )
                                    }
                                  />
                                </label>
                              ))}
                            </div>
                          </details>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'portfolio' && (
        <div className="ws-panel" role="tabpanel">
          <p className="small muted">A course portfolio collects everything you produce here. Public items are also committed to <code>content/portfolio/</code> on GitHub and appear on this page after a rebuild.</p>
          <div className="ws-filters" style={{ marginTop: '0.8rem' }}>
            <span className="ws-pill">{courseDocs.length} total documents</span>
            <span className="ws-pill ws-pill-ok">{coursePublished.length} published</span>
            <span className="ws-pill">{ws.featuredDocIds.filter((id) => courseDocs.some((d) => d.id === id)).length} featured for semester portfolio</span>
          </div>
          {courseDocs.length === 0 ? (
            <p className="ws-empty">No work yet. Open an activity and start writing. When a document is ready, publish it to show it here and on GitHub.</p>
          ) : (
            <div className="ws-doc-cards">
              {courseDocs.map((d) => (
                <article key={d.id} className="ws-doc-card">
                  <div className="ws-doc-card-head">
                    <div>
                      <span className={`ws-vis vis-${d.visibility}`}>{VISIBILITY_LABELS[d.visibility]}</span>
                      <h4>{d.title}</h4>
                      <p className="tiny faint">{KIND_LABEL[activityById.get(d.activityId)?.kind ?? ''] ?? 'Activity'} · {activityById.get(d.activityId)?.title ?? d.activityId}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={ws.featuredDocIds.includes(d.id)}
                      onChange={() => commit(toggleFeatured(ws, d.id))}
                      aria-label={`Feature ${d.title} on semester portfolio`}
                      title="Feature on semester portfolio"
                    />
                  </div>
                  <p className="tiny faint">{d.attribution} · updated {new Date(d.updatedAt).toLocaleString()}</p>
                  <div className="ws-doc-actions">
                    {d.visibility === 'published' ? (
                      <>
                        <a className="ws-btn" href={`/portfolio/${portfolioFileName(d).replace(/\.md$/, '')}`}>Open public page</a>
                        <button type="button" className="ws-btn" onClick={() => { commit(setVisibility(ws, d.id, 'private')); void publishToGitHub(d, false); }}>Unpublish</button>
                      </>
                    ) : d.visibility === 'archived' ? (
                      <button type="button" className="ws-btn" onClick={() => commit(setVisibility(ws, d.id, 'private'))}>Restore to drafts</button>
                    ) : (
                      <>
                        <button type="button" className="ws-btn ws-btn-gold" onClick={() => saveDraftPending(d, true)}>Publish</button>
                        <button type="button" className="ws-btn" onClick={() => commit(setVisibility(ws, d.id, 'archived'))}>Archive</button>
                      </>
                    )}
                    {d.githubPath && <span className="tiny faint">GitHub: {d.githubPath}</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'outcomes' && (
        <div className="ws-panel" role="tabpanel">
          <p className="small muted">Course learning outcomes. Link each outcome to documents that prove it. Progress is based on your own evidence, not attendance.</p>
          <form
            className="ws-form-row"
            onSubmit={(e) => {
              e.preventDefault();
              commit(addOutcome(ws, courseSlug, newOutcome));
              setNewOutcome('');
            }}
          >
            <input className="ws-input" placeholder="e.g. Explain branching and write conditional expressions" value={newOutcome} onChange={(e) => setNewOutcome(e.target.value)} aria-label="New learning outcome" />
            <button className="ws-btn ws-btn-gold" type="submit">Add outcome</button>
          </form>
          {outcomes.length === 0 ? (
            <p className="ws-empty">No learning outcomes yet. Add what you want to understand or be able to do in {courseCode}.</p>
          ) : (
            <div className="ws-outcomes">
              {outcomes.map((o) => (
                <article key={o.id} className="ws-outcome">
                  <div className="ws-outcome-head">
                    <h4>{o.text}</h4>
                    <select className="ws-status-select" value={o.status} onChange={(e) => commit({ ...ws, outcomes: ws.outcomes.map((x) => x.id === o.id ? { ...x, status: e.target.value as ActivityStatus } : x) })} aria-label={`Status for ${o.text}`}>
                      {ACTIVITY_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                    </select>
                  </div>
                  <p className="tiny faint">Evidence ({o.evidenceDocIds.length})</p>
                  {courseDocs.length === 0 ? (
                    <p className="tiny faint">Create documents in the Activities tab to attach evidence.</p>
                  ) : (
                    <div className="ws-evidence">
                      {courseDocs.map((d) => (
                        <label key={d.id} className="tiny ws-check">
                          <input type="checkbox" checked={o.evidenceDocIds.includes(d.id)} onChange={() => commit(toggleEvidence(ws, o.id, d.id))} />
                          {d.title} <span className={`ws-vis vis-${d.visibility}`}>{VISIBILITY_LABELS[d.visibility]}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'journal' && (
        <div className="ws-panel" role="tabpanel">
          <div className="ws-two-col">
            <div>
              <h3 className="ws-h3">Knowledge gaps & questions</h3>
              <form
                className="ws-gap-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  commit(addGap(ws, courseSlug, { text: gapText, kind: gapKind, activityId: gapActivity || undefined }));
                  setGapText('');
                }}
              >
                <select className="ws-input ws-input-sm" value={gapKind} onChange={(e) => setGapKind(e.target.value as typeof gapKind)} aria-label="Gap type">
                  {GAP_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <select className="ws-input ws-input-sm" value={gapActivity} onChange={(e) => setGapActivity(e.target.value)} aria-label="Related activity">
                  <option value="">No specific activity</option>
                  {activities.map((a) => <option key={a.id} value={a.id}>W{a.week} · {a.title}</option>)}
                </select>
                <textarea className="ws-input ws-textarea-sm" rows={2} placeholder="What is unclear? What error keeps coming back?" value={gapText} onChange={(e) => setGapText(e.target.value)} aria-label="Gap description" />
                <button className="ws-btn ws-btn-gold" type="submit">Record gap</button>
              </form>
              {gaps.length === 0 ? (
                <p className="ws-empty">No gaps recorded. Write down questions while they are fresh; link them to the activity where they came up.</p>
              ) : (
                <ul className="ws-gap-list">
                  {gaps.map((g) => (
                    <li key={g.id} className={g.resolved ? 'is-resolved' : ''}>
                      <label className="ws-check tiny">
                        <input type="checkbox" checked={g.resolved} onChange={() => commit({ ...ws, gaps: ws.gaps.map((x) => x.id === g.id ? { ...x, resolved: !x.resolved } : x) })} aria-label="Mark resolved" />
                        <span className="ws-gap-kind">{GAP_KINDS.find(([v]) => v === g.kind)?.[1] ?? g.kind}</span>
                      </label>
                      <p>{g.text}</p>
                      {g.activityId && <p className="tiny faint">Related: Week {activityById.get(g.activityId)?.week} · {activityById.get(g.activityId)?.title ?? g.activityId}</p>}
                      <button type="button" className="ws-link" onClick={() => commit({ ...ws, gaps: ws.gaps.filter((x) => x.id !== g.id) })}>Delete</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="ws-h3">Learning journal</h3>
              {reflections.length === 0 ? (
                <p className="ws-empty">No reflections yet. Open an activity and fill its reflection fields. They appear here as your course learning history.</p>
              ) : (
                <div className="ws-journal">
                  {reflections
                    .slice()
                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                    .map((r) => {
                      const act = activityById.get(r.activityId);
                      return (
                        <details key={r.id} className="ws-journal-item">
                          <summary>{act ? `W${act.week} · ${act.title}` : r.activityId} <span className="tiny faint">{new Date(r.createdAt).toLocaleDateString()}</span></summary>
                          {REFLECTION_FIELDS.map(([field, label]) =>
                            r[field] ? (
                              <p key={field} className="small"><strong>{label}:</strong> {r[field]}</p>
                            ) : null,
                          )}
                          <div className="ws-doc-actions">
                            {act && <button type="button" className="ws-link" onClick={() => { setTab('work'); setOpenActivity(act.id); window.setTimeout(() => document.getElementById('academic-workspace')?.scrollIntoView({ behavior: 'smooth' }), 50); }}>Open activity</button>}
                          </div>
                        </details>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'github' && (
        <div className="ws-panel" role="tabpanel">
          <p className="small muted">
            GitHub stores your work in version control. Publishing commits a Markdown file with frontmatter to <code>{git.basePath || 'content/portfolio'}/</code>. Pull before editing if the file changed on GitHub; conflicts are refused, not overwritten.
          </p>
          <p className="tiny ws-warn">
            Security note: this is a static site, so it has no server to hold secrets. The token is stored only in this browser’s local storage and sent directly to GitHub. Use a fine-grained token limited to this repository’s Contents permission, and never commit the token.
          </p>
          {gitMsg && <p className={`ws-git-msg ${gitMsg.ok ? 'is-ok' : 'is-error'}`} role="status">{gitMsg.text}</p>}
          <div className="ws-git-grid">
            <label className="tiny">Fine-grained GitHub token
              <div className="ws-token-row">
                <input className="ws-input" type={showToken ? 'text' : 'password'} value={git.token} onChange={(e) => setGit({ token: e.target.value })} placeholder="github_pat_…" autoComplete="off" />
                <button type="button" className="ws-btn" onClick={() => setShowToken(!showToken)}>{showToken ? 'Hide' : 'Show'}</button>
              </div>
            </label>
            <label className="tiny">Owner
              <input className="ws-input" value={git.owner} onChange={(e) => setGit({ owner: e.target.value.trim() })} />
            </label>
            <label className="tiny">Repository
              <input className="ws-input" value={git.repo} onChange={(e) => setGit({ repo: e.target.value.trim() })} placeholder="academic-work" />
            </label>
            <label className="tiny">Branch
              <input className="ws-input" value={git.branch} onChange={(e) => setGit({ branch: e.target.value.trim() || 'main' })} />
            </label>
            <label className="tiny">Portfolio path
              <input className="ws-input" value={git.basePath} onChange={(e) => setGit({ basePath: e.target.value.trim() })} placeholder="content/portfolio" />
            </label>
          </div>
          <div className="ws-doc-actions">
            <button type="button" className="ws-btn ws-btn-gold" onClick={() => void testGit()}>Test connection & load repositories</button>
            <button
              type="button"
              className="ws-btn"
              onClick={async () => {
                const name = window.prompt('New repository name (private by default):', 'academic-work');
                if (!name) return;
                try {
                  const repo = await createRepo(git.token, name, true);
                  const [owner, repoName] = repo.fullName.split('/');
                  setGit({ owner, repo: repoName, branch: repo.defaultBranch });
                  setGitMsg({ ok: true, text: `Created private repository ${repo.fullName} on branch ${repo.defaultBranch}.` });
                } catch (err) {
                  setGitMsg({ ok: false, text: errorText(err) });
                }
              }}
            >
              Create private repository
            </button>
            <button
              type="button"
              className="ws-btn"
              onClick={() => {
                const data = JSON.stringify({ ...ws, git: { ...ws.git, token: '' } }, null, 2);
                const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = `workspace-${courseSlug}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Export workspace backup (no token)
            </button>
          </div>
          {repos.length > 0 && (
            <div className="ws-repo-list">
              <p className="card-kicker">Your repositories</p>
              <ul>
                {repos.map((r) => (
                  <li key={r.fullName}>
                    <button
                      type="button"
                      className="ws-link"
                      onClick={() => {
                        const [owner, repo] = r.fullName.split('/');
                        setGit({ owner, repo, branch: r.defaultBranch });
                        setGitMsg({ ok: true, text: `Selected ${r.fullName} (${r.defaultBranch}).` });
                      }}
                    >
                      {r.fullName}
                    </button>
                    <span className="tiny faint"> {r.private ? 'private' : 'public'} · default {r.defaultBranch}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {commits.length > 0 && (
            <div className="ws-repo-list">
              <p className="card-kicker">Recent commits for the last pulled file</p>
              <ul>
                {commits.map((c) => <li key={c.sha} className="tiny"><span className="mono gold">{c.sha}</span> {c.message} · {new Date(c.date).toLocaleString()}</li>)}
              </ul>
            </div>
          )}
          <p className="tiny faint">
            Recommended repository layout: one private semester repository, one folder per course, then <code>week-NN/activity/notes.md</code>. Public portfolio files are separate under <code>content/portfolio/</code> so drafts stay private even if the work repository is private. Supported formats: Markdown notes and LaTeX here; upload repositories for code, PDFs, notebooks and images.
          </p>
        </div>
      )}
    </section>
  );
}
