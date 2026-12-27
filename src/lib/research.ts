/**
 * Research programme records, derived from the generated study-plan calendar.
 *
 * The programme already lives in content/calendar/early-spring-2027-study-plan.ics
 * as events with X-RESEARCH-* properties and a structured description. This
 * module turns each research event into one research record with a stable ID.
 * The calendar event, the research card, the task and the workspace all use
 * the same UID, so they cannot drift apart.
 */
import { parseIcs, type IcsEvent } from './ics.ts';
import { PLAN_SEEDS, buildResearchPlan, type ResearchPlan } from './research-plans.ts';

export interface ResearchResource {
  label: string;
  url: string;
}

export interface ResearchRecord {
  id: string;
  uid: string;
  title: string;
  question: string;
  summary: string;
  discipline: 'quant' | 'security' | 'review';
  category: string;
  pathway: string;
  project: string;
  step: string;
  topic: string;
  date: string;
  start: string;
  end: string;
  durationMin: number;
  objectives: string[];
  prerequisites: string;
  connection: string;
  methodology: string;
  resources: ResearchResource[];
  hasReferences: boolean;
  deliverables: string;
  criteria: string;
  scopeEthics: string;
  continuation: string;
  allocation: string;
  week: number;
  plans: ResearchPlan[];
  url: string;
}

export function researchIdFromUid(uid: string): string {
  const clean = String(uid || '')
    .toLowerCase()
    .replace(/@.*$/, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return clean || 'research';
}

export function researchUrl(id: string): string {
  return `/research/programme/${id}`;
}

function fieldOf(description: string, label: string): string {
  const re = new RegExp(`^${label}:\\s*([\\s\\S]*?)(?=\\n[A-Z][^\\n:]{1,40}:|$)`, 'm');
  const m = re.exec(description);
  return m ? m[1].replace(/\n+/g, ' ').trim() : '';
}

function listBlock(description: string, label: string, nextLabel: string): string[] {
  const re = new RegExp(`^${label}:\\s*\\n([\\s\\S]*?)(?=^${nextLabel}:|^[A-Z][^\\n:]{1,40}:|$)`, 'm');
  const m = re.exec(description);
  if (!m) return [];
  return m[1]
    .split('\n')
    .map((line) => line.replace(/^-\s*/, '').trim())
    .filter(Boolean);
}

function parseResources(lines: string[]): ResearchResource[] {
  const out: ResearchResource[] = [];
  for (const line of lines) {
    const urlMatch = /(https?:\/\/\S+)/.exec(line);
    if (!urlMatch) continue;
    const url = urlMatch[1].replace(/[).,;]+$/, '');
    const label = line.replace(urlMatch[1], '').replace(/[\s:—-]+$/, '').trim() || url;
    out.push({ label, url });
  }
  return out;
}

/** Turn one research calendar event into a record. Returns null for non-research events. */
export function researchRecordFromEvent(event: IcsEvent): ResearchRecord | null {
  const x = event.xProps ?? {};
  const kind = x['X-STUDY-KIND'] || '';
  const summary = event.summary.trim();
  let discipline: ResearchRecord['discipline'] | null = null;
  if (kind === 'quant-research' || /^Quant Research\b/.test(summary)) discipline = 'quant';
  else if (kind === 'security-research' || /^Security Research\b/.test(summary)) discipline = 'security';
  else if (kind === 'research-review' || /^Weekly Research Review\b/.test(summary)) discipline = 'review';
  if (!discipline) return null;

  const description = event.description || '';
  const id = researchIdFromUid(event.uid);
  const title = summary.replace(/^(Quant Research|Security Research|Weekly Research Review)\s+—\s+/, '') || summary;
  const step = x['X-RESEARCH-STEP'] || '';
  const project = x['X-RESEARCH-PROJECT'] || fieldOf(description, 'Project') || (discipline === 'review' ? 'Weekly research review' : 'Research project');
  const question = fieldOf(description, 'Research question');
  const objectives = listBlock(description, 'Activities', 'Resources');
  const objectiveLine = fieldOf(description, 'Objective');
  if (objectiveLine) {
    const clean = objectiveLine.replace(/^(Quantitative|Security) research \([^)]*\)\s*—\s*/, '').replace(/^Weekly review[^—]*—\s*/, '');
    objectives.unshift(clean);
  }
  const resources = parseResources(listBlock(description, 'Resources', 'Deliverable'));
  const references = resources.filter((r) => /paper|textbook|course|article|book|reference/i.test(r.label));
  const date = event.start.slice(0, 10);
  const week = Math.min(15, Math.max(1, Math.floor((Date.parse(date) - Date.parse('2026-12-28')) / (7 * 86400000)) + 1));
  const planDisciplines: ('quant' | 'security')[] = discipline === 'review' ? ['quant', 'security'] : [discipline];
  const plans = planDisciplines
    .map((d) => PLAN_SEEDS.find((seed) => seed.discipline === d && seed.week === week))
    .filter((seed): seed is (typeof PLAN_SEEDS)[number] => Boolean(seed))
    .map((seed) => buildResearchPlan(seed, PLAN_SEEDS, resources));
  const durationMin = Math.max(1, Math.round((new Date(event.end).getTime() - new Date(event.start).getTime()) / 60000));
  const category = discipline === 'quant' ? 'Quantitative research' : discipline === 'security' ? 'Security research' : 'Research review';
  const pathway =
    discipline === 'quant'
      ? 'Quantitative Research pathway'
      : discipline === 'security'
        ? 'Security Research pathway'
        : 'Weekly research review';

  return {
    id,
    uid: event.uid,
    title,
    question: question || summary.replace(/^[^—]+—\s*/, ''),
    summary,
    discipline,
    category,
    pathway,
    project,
    step: step || title.split(': ').pop() || '',
    topic: fieldOf(description, 'Research topic'),
    date,
    start: event.start,
    end: event.end,
    durationMin,
    objectives,
    prerequisites: fieldOf(description, 'Prerequisites'),
    connection: fieldOf(description, 'Connection to coursework'),
    methodology: step || 'Follow the session activities in order; record evidence for each.',
    resources,
    hasReferences: references.length > 0,
    deliverables: fieldOf(description, 'Deliverable') || fieldOf(description, 'Deliverables'),
    criteria: fieldOf(description, 'Completion criteria') || 'Complete the scheduled activities and record evidence.',
    scopeEthics: fieldOf(description, 'Scope and ethics'),
    continuation: fieldOf(description, 'Continuation'),
    allocation: fieldOf(description, 'Allocation'),
    week,
    plans,
    url: researchUrl(id),
  };
}

/** Parse the research records from raw .ics sources. */
export function researchFromSources(
  sources: { id: string; ics: string }[],
  options: { expandFrom?: number; expandTo?: number } = {},
): ResearchRecord[] {
  const from = options.expandFrom ?? Date.parse('2026-11-01T00:00:00Z');
  const to = options.expandTo ?? Date.parse('2027-07-01T00:00:00Z');
  const seen = new Set<string>();
  const records: ResearchRecord[] = [];
  for (const source of sources) {
    let calendar;
    try {
      calendar = parseIcs(source.ics, { expandFrom: from, expandTo: to, maxPerEvent: 1000 });
    } catch {
      continue;
    }
    for (const event of calendar.events) {
      const record = researchRecordFromEvent(event);
      if (!record) continue;
      const key = `${record.uid}|${record.start}`;
      if (seen.has(key)) continue;
      seen.add(key);
      records.push(record);
    }
  }
  // Review sessions have no separate bibliography: attach the references of
  // the quantitative and security questions reviewed that week.
  for (const record of records) {
    if (record.discipline !== 'review') continue;
    const weekRefs = records
      .filter((r) => r.week === record.week && (r.discipline === 'quant' || r.discipline === 'security'))
      .flatMap((r) => r.resources);
    const seenUrls = new Set<string>();
    const refs = weekRefs.filter((r) => (seenUrls.has(r.url) ? false : (seenUrls.add(r.url), true)));
    if (refs.length > 0) {
      record.plans = record.plans.map((plan) => ({ ...plan, references: refs }));
    }
  }
  return records.sort((a, b) => a.start.localeCompare(b.start));
}

/** Group records by week project for the Research section. */
export function researchGroups(records: ResearchRecord[]): { key: string; label: string; discipline: string; records: ResearchRecord[] }[] {
  const map = new Map<string, { key: string; label: string; discipline: string; records: ResearchRecord[] }>();
  for (const r of records) {
    const key = `${r.discipline}|${r.project}`;
    const group = map.get(key) ?? {
      key,
      label: r.project,
      discipline: r.discipline === 'quant' ? 'Quantitative research' : r.discipline === 'security' ? 'Security research' : 'Weekly review',
      records: [],
    };
    group.records.push(r);
    map.set(key, group);
  }
  return [...map.values()];
}
