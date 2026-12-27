/**
 * Shared academic workspace model.
 *
 * One model covers every subject, activity type, document, learning outcome,
 * gap and reflection. The site is static, so draft work lives in browser
 * localStorage. Published work is committed as Markdown under
 * content/portfolio/ (via GitHub) and becomes part of the built public site.
 */

export type ActivityKind = 'lecture' | 'recitation' | 'exam' | 'pset' | 'note' | 'project' | 'research' | 'other';
export type ActivityStatus = 'not-started' | 'in-progress' | 'completed' | 'reviewed' | 'mastered';
export type Visibility = 'private' | 'published' | 'archived';
export type DocumentKind = 'notes' | 'solution' | 'code' | 'derivation' | 'writeup' | 'reflection' | 'other';

export const ACTIVITY_STATUSES: ActivityStatus[] = ['not-started', 'in-progress', 'completed', 'reviewed', 'mastered'];
export const STATUS_LABELS: Record<ActivityStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
  reviewed: 'Reviewed',
  mastered: 'Mastered',
};
export const DOCUMENT_KINDS: DocumentKind[] = ['notes', 'solution', 'code', 'derivation', 'writeup', 'reflection', 'other'];
export const VISIBILITY_LABELS: Record<Visibility, string> = {
  private: 'Private draft',
  published: 'Published',
  archived: 'Archived',
};

export interface ActivityInfo {
  id: string;
  week: number;
  kind: ActivityKind;
  date: string;
  number?: number | null;
  title: string;
  readings?: string | null;
  links?: Record<string, string | null | undefined> | null;
}

export interface DocVersion {
  savedAt: string;
  markdown: string;
}

export interface WorkspaceDocument {
  id: string;
  courseSlug: string;
  activityId: string;
  title: string;
  kind: DocumentKind;
  markdown: string;
  visibility: Visibility;
  attribution: string;
  sourceUrl?: string;
  githubPath?: string;
  githubSha?: string;
  syncState: 'local' | 'pending' | 'synced' | 'error';
  syncMessage?: string;
  attachments?: { name: string; type: string; size: number; dataUrl: string }[];
  createdAt: string;
  updatedAt: string;
  versions: DocVersion[];
}

export interface LearningOutcome {
  id: string;
  courseSlug: string;
  text: string;
  status: ActivityStatus;
  evidenceDocIds: string[];
  createdAt: string;
}

export interface KnowledgeGap {
  id: string;
  courseSlug: string;
  activityId?: string;
  kind: 'concept' | 'question' | 'error' | 'revision' | 'prerequisite';
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface Reflection {
  id: string;
  courseSlug: string;
  activityId: string;
  learned: string;
  struggled: string;
  resolved: string;
  unclear: string;
  next: string;
  createdAt: string;
}

export interface GitHubSettings {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  basePath: string;
}

export interface WorkspaceState {
  version: 1;
  documents: WorkspaceDocument[];
  activityStatus: Record<string, ActivityStatus>;
  outcomes: LearningOutcome[];
  gaps: KnowledgeGap[];
  reflections: Reflection[];
  featuredDocIds: string[];
  git: GitHubSettings;
}

export const WORKSPACE_KEY = 'fn-academic-workspace-v1';
export const MAX_VERSIONS = 25;

export function emptyState(): WorkspaceState {
  return {
    version: 1,
    documents: [],
    activityStatus: {},
    outcomes: [],
    gaps: [],
    reflections: [],
    featuredDocIds: [],
    git: { token: '', owner: 'ka-0x', repo: '', branch: 'main', basePath: 'content/portfolio' },
  };
}

export function loadWorkspace(): WorkspaceState {
  if (typeof localStorage === 'undefined') return emptyState();
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (!raw) return emptyState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return emptyState();
  }
}

export function normalizeState(raw: unknown): WorkspaceState {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<WorkspaceState>;
  return {
    ...base,
    ...data,
    version: 1,
    documents: Array.isArray(data.documents) ? data.documents.filter((d) => d && typeof d.id === 'string') : [],
    activityStatus: data.activityStatus && typeof data.activityStatus === 'object' ? data.activityStatus : {},
    outcomes: Array.isArray(data.outcomes) ? data.outcomes : [],
    gaps: Array.isArray(data.gaps) ? data.gaps : [],
    reflections: Array.isArray(data.reflections) ? data.reflections : [],
    featuredDocIds: Array.isArray(data.featuredDocIds) ? data.featuredDocIds : [],
    git: { ...base.git, ...(data.git ?? {}) },
  };
}

export function saveWorkspace(state: WorkspaceState): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('workspace-changed'));
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/* -------------------------------------------------------------------------- */
/* Activities                                                                 */
/* -------------------------------------------------------------------------- */

export function slugify(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function activityKey(courseSlug: string, activityId: string): string {
  return `${courseSlug}#${activityId}`;
}

export function makeActivityId(week: number, index: number, kind: string, title: string): string {
  const label = slugify(title) || kind;
  return `w${String(week).padStart(2, '0')}-${kind}-${String(index + 1).padStart(2, '0')}-${label}`.slice(0, 80);
}

export function statusOf(state: WorkspaceState, courseSlug: string, activityId: string): ActivityStatus {
  return state.activityStatus[activityKey(courseSlug, activityId)] ?? 'not-started';
}

export function setActivityStatus(state: WorkspaceState, courseSlug: string, activityId: string, status: ActivityStatus): WorkspaceState {
  return { ...state, activityStatus: { ...state.activityStatus, [activityKey(courseSlug, activityId)]: status } };
}

export interface CourseProgress {
  total: number;
  started: number;
  completed: number;
  mastered: number;
  documents: number;
  published: number;
}

export function courseProgress(state: WorkspaceState, courseSlug: string, activities: ActivityInfo[]): CourseProgress {
  const statuses = activities.map((a) => statusOf(state, courseSlug, a.id));
  const docs = state.documents.filter((d) => d.courseSlug === courseSlug && d.visibility !== 'archived');
  return {
    total: activities.length,
    started: statuses.filter((s) => s !== 'not-started').length,
    completed: statuses.filter((s) => s === 'completed' || s === 'reviewed' || s === 'mastered').length,
    mastered: statuses.filter((s) => s === 'mastered').length,
    documents: docs.length,
    published: docs.filter((d) => d.visibility === 'published').length,
  };
}

export function documentsForActivity(state: WorkspaceState, courseSlug: string, activityId: string): WorkspaceDocument[] {
  return state.documents
    .filter((d) => d.courseSlug === courseSlug && d.activityId === activityId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/* -------------------------------------------------------------------------- */
/* Documents and versions                                                     */
/* -------------------------------------------------------------------------- */

export function createDocument(input: {
  courseSlug: string;
  activityId: string;
  title: string;
  kind?: DocumentKind;
  markdown?: string;
  attribution?: string;
  sourceUrl?: string;
}): WorkspaceDocument {
  const now = new Date().toISOString();
  return {
    id: uid('doc'),
    courseSlug: input.courseSlug,
    activityId: input.activityId,
    title: input.title.trim().slice(0, 140) || 'Untitled document',
    kind: input.kind ?? 'notes',
    markdown: input.markdown ?? '',
    visibility: 'private',
    attribution: input.attribution?.trim() || 'Original work by Francis Nyoro',
    sourceUrl: input.sourceUrl,
    syncState: 'local',
    createdAt: now,
    updatedAt: now,
    versions: [],
  };
}

export function updateDocument(state: WorkspaceState, docId: string, patch: Partial<WorkspaceDocument>): WorkspaceState {
  return {
    ...state,
    documents: state.documents.map((d) =>
      d.id === docId ? { ...d, ...patch, id: d.id, updatedAt: new Date().toISOString() } : d,
    ),
  };
}

export function snapshotVersion(doc: WorkspaceDocument, markdown: string): DocVersion[] {
  const versions = [{ savedAt: new Date().toISOString(), markdown }, ...doc.versions];
  return versions.slice(0, MAX_VERSIONS);
}

export function saveDocumentContent(
  state: WorkspaceState,
  docId: string,
  markdown: string,
  makeSnapshot: boolean,
): WorkspaceState {
  return {
    ...state,
    documents: state.documents.map((d) => {
      if (d.id !== docId) return d;
      const changed = d.markdown !== markdown;
      if (!changed) return d;
      return {
        ...d,
        markdown,
        updatedAt: new Date().toISOString(),
        syncState: d.syncState === 'synced' ? 'pending' : d.syncState,
        versions: makeSnapshot ? snapshotVersion(d, d.markdown) : d.versions,
      };
    }),
  };
}

export function restoreVersion(state: WorkspaceState, docId: string, savedAt: string): WorkspaceState {
  return {
    ...state,
    documents: state.documents.map((d) => {
      if (d.id !== docId) return d;
      const v = d.versions.find((x) => x.savedAt === savedAt);
      if (!v) return d;
      return { ...d, markdown: v.markdown, updatedAt: new Date().toISOString(), syncState: 'pending' };
    }),
  };
}

export function setVisibility(state: WorkspaceState, docId: string, visibility: Visibility): WorkspaceState {
  return {
    ...state,
    documents: state.documents.map((d) =>
      d.id === docId ? { ...d, visibility, updatedAt: new Date().toISOString() } : d,
    ),
  };
}

export function deleteDocument(state: WorkspaceState, docId: string): WorkspaceState {
  return {
    ...state,
    documents: state.documents.filter((d) => d.id !== docId),
    outcomes: state.outcomes.map((o) => ({ ...o, evidenceDocIds: o.evidenceDocIds.filter((id) => id !== docId) })),
    featuredDocIds: state.featuredDocIds.filter((id) => id !== docId),
  };
}

export function toggleFeatured(state: WorkspaceState, docId: string): WorkspaceState {
  const has = state.featuredDocIds.includes(docId);
  return { ...state, featuredDocIds: has ? state.featuredDocIds.filter((id) => id !== docId) : [...state.featuredDocIds, docId] };
}

/* -------------------------------------------------------------------------- */
/* Outcomes, gaps, reflections                                                */
/* -------------------------------------------------------------------------- */

export function addOutcome(state: WorkspaceState, courseSlug: string, text: string): WorkspaceState {
  const clean = text.trim().slice(0, 300);
  if (!clean) return state;
  const outcome: LearningOutcome = {
    id: uid('out'),
    courseSlug,
    text: clean,
    status: 'not-started',
    evidenceDocIds: [],
    createdAt: new Date().toISOString(),
  };
  return { ...state, outcomes: [...state.outcomes, outcome] };
}

export function toggleEvidence(state: WorkspaceState, outcomeId: string, docId: string): WorkspaceState {
  return {
    ...state,
    outcomes: state.outcomes.map((o) =>
      o.id === outcomeId
        ? { ...o, evidenceDocIds: o.evidenceDocIds.includes(docId) ? o.evidenceDocIds.filter((id) => id !== docId) : [...o.evidenceDocIds, docId] }
        : o,
    ),
  };
}

export function addGap(
  state: WorkspaceState,
  courseSlug: string,
  input: { text: string; kind?: KnowledgeGap['kind']; activityId?: string },
): WorkspaceState {
  const text = input.text.trim().slice(0, 500);
  if (!text) return state;
  const gap: KnowledgeGap = {
    id: uid('gap'),
    courseSlug,
    activityId: input.activityId,
    kind: input.kind ?? 'concept',
    text,
    resolved: false,
    createdAt: new Date().toISOString(),
  };
  return { ...state, gaps: [...state.gaps, gap] };
}

export function upsertReflection(
  state: WorkspaceState,
  courseSlug: string,
  activityId: string,
  fields: Pick<Reflection, 'learned' | 'struggled' | 'resolved' | 'unclear' | 'next'>,
): WorkspaceState {
  const existing = state.reflections.find((r) => r.courseSlug === courseSlug && r.activityId === activityId);
  if (existing) {
    return {
      ...state,
      reflections: state.reflections.map((r) => (r.id === existing.id ? { ...r, ...fields, createdAt: new Date().toISOString() } : r)),
    };
  }
  return {
    ...state,
    reflections: [
      ...state.reflections,
      { id: uid('ref'), courseSlug, activityId, ...fields, createdAt: new Date().toISOString() },
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Portfolio publication format                                               */
/* -------------------------------------------------------------------------- */

/**
 * Markdown file for a published document. Frontmatter is parsed at build time
 * by src/pages/portfolio/*.astro; body goes through the safe renderer.
 */
export function portfolioFileName(doc: WorkspaceDocument, slugBase?: string): string {
  return `${slugify(slugBase || `${doc.courseSlug}-${doc.activityId}-${doc.title}`)}.md`;
}

export function portfolioFrontmatter(doc: WorkspaceDocument, courseCode: string, activityTitle: string, publishedAt = new Date()): string {
  const esc = (v: string) => String(v || '').replace(/"/g, '\\"');
  return [
    '---',
    `title: "${esc(doc.title)}"`,
    `course: "${esc(courseCode)}"`,
    `courseSlug: "${esc(doc.courseSlug)}"`,
    `activityId: "${esc(doc.activityId)}"`,
    `activity: "${esc(activityTitle)}"`,
    `kind: "${esc(doc.kind)}"`,
    `publishedAt: "${publishedAt.toISOString()}"`,
    `attribution: "${esc(doc.attribution)}"`,
    `sourceUrl: "${esc(doc.sourceUrl || '')}"`,
    `githubPath: "${esc(doc.githubPath || '')}"`,
    '---',
    '',
    doc.markdown,
    '',
  ].join('\n');
}

export function parsePortfolioFile(raw: string): { meta: Record<string, string>; body: string } {
  const text = String(raw || '').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!match) return { meta: {}, body: text };
  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    meta[kv[1]] = kv[2].replace(/^"|"$/g, '').replace(/\\"/g, '"');
  }
  return { meta, body: match[2] };
}

/** A published portfolio item is public only when its file says so. */
export function isPublicPortfolio(meta: Record<string, string>): boolean {
  return Boolean(meta.title && meta.courseSlug && meta.publishedAt) && meta.visibility !== 'private';
}

/** GitHub path for a document: <basePath>/<course-slug>/<week>/<activity>/<file>.md */
export function githubPathFor(doc: WorkspaceDocument, basePath: string): string {
  const base = (basePath || 'content/portfolio').replace(/^\/+|\/+$/g, '');
  return `${base}/${doc.githubPath ? doc.githubPath : portfolioFileName(doc)}`.replace(/\/+/g, '/');
}
