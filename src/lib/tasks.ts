/**
 * Unified academic task, assessment and accountability engine.
 *
 * Tasks are derived from existing sources (class YAML + research programme
 * records). Runtime state (status, submissions, logs, exemptions) lives in the
 * browser because this site has no backend. A task never becomes Completed
 * from opening it or from an empty document: completion requires a submission
 * that passes the explicit rubric checks.
 *
 * Assessment here is a deterministic rule check over the submitted text. It is
 * NOT an AI review, NOT code execution and NOT a human review. Reports say so.
 */
import { makeActivityId } from './workspace.ts';

export type TaskKind = 'lecture' | 'recitation' | 'exercise' | 'pset' | 'project' | 'research' | 'review' | 'exam' | 'other';
export type TaskStatus =
  | 'upcoming'
  | 'available'
  | 'in-progress'
  | 'submitted'
  | 'under-assessment'
  | 'revision-required'
  | 'awaiting-review'
  | 'completed'
  | 'overdue'
  | 'excused'
  | 'cancelled';
export type VerificationMethod = 'self-reported' | 'evidence-submitted' | 'automated-rule-check' | 'awaiting-human-review';

export interface RubricCheck {
  kind: 'minLength' | 'containsAny' | 'containsAll' | 'codeBlock' | 'url';
  value: string | number | string[];
}

export interface RubricCriterion {
  id: string;
  label: string;
  weight: number;
  mandatory: boolean;
  check: RubricCheck;
  feedback: string;
}

export interface Rubric {
  id: string;
  activityType: TaskKind;
  criteria: RubricCriterion[];
  passThreshold: number;
  verificationNote: string;
}

export interface AcademicTask {
  id: string;
  title: string;
  course: string | null;
  courseSlug: string | null;
  kind: TaskKind;
  description: string;
  scheduledDate: string;
  start: string;
  end: string;
  deadline: string;
  durationMin: number;
  objectives: string[];
  prerequisites: string;
  deliverables: string;
  completionCriteria: string;
  rubricId: string;
  workspaceUrl: string;
  resources: { label: string; url: string }[];
  priority: 'normal' | 'high';
  source: 'class-yaml' | 'research-programme';
  sourceId: string;
}

export interface CriterionResult {
  id: string;
  label: string;
  weight: number;
  mandatory: boolean;
  satisfied: boolean;
  feedback: string;
}

export interface AssessmentReport {
  submissionId: string;
  taskId: string;
  taskTitle: string;
  submittedAt: string;
  rubricId: string;
  criteria: CriterionResult[];
  score: number;
  threshold: number;
  mandatorySatisfied: boolean;
  passed: boolean;
  verificationMethod: VerificationMethod;
  limitations: string;
  feedback: string[];
  resubmissionAllowed: boolean;
}

export interface Submission {
  id: string;
  taskId: string;
  attempt: number;
  title: string;
  body: string;
  submittedAt: string;
  report: AssessmentReport;
}

export interface LogEntry {
  id: string;
  at: string;
  type: string;
  taskId?: string;
  message: string;
  meta?: Record<string, string>;
}

export interface Exemption {
  taskId: string;
  reason: string;
  at: string;
  newDeadline?: string;
}

export interface TaskEngineState {
  version: 1;
  statuses: Record<string, TaskStatus>;
  submissions: Submission[];
  logs: LogEntry[];
  exemptions: Record<string, Exemption>;
}

export const TASK_STATE_KEY = 'fn-academic-tasks-v1';
export const TASK_NOTIFICATION_READ_KEY = 'fn-academic-task-read-v1';
export const TASK_NOTIFICATION_SENT_KEY = 'fn-academic-task-sent-v1';

const HOUR = 3600000;
const DAY = 86400000;
const EAT_OFFSET = '+03:00';

export function emptyTaskState(): TaskEngineState {
  return { version: 1, statuses: {}, submissions: [], logs: [], exemptions: {} };
}

export function normalizeTaskState(raw: unknown): TaskEngineState {
  const base = emptyTaskState();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<TaskEngineState>;
  return {
    version: 1,
    statuses: data.statuses && typeof data.statuses === 'object' ? data.statuses : {},
    submissions: Array.isArray(data.submissions) ? data.submissions : [],
    logs: Array.isArray(data.logs) ? data.logs : [],
    exemptions: data.exemptions && typeof data.exemptions === 'object' ? data.exemptions : {},
  };
}

export function loadTaskState(): TaskEngineState {
  if (typeof localStorage === 'undefined') return emptyTaskState();
  try {
    const raw = localStorage.getItem(TASK_STATE_KEY);
    return raw ? normalizeTaskState(JSON.parse(raw)) : emptyTaskState();
  } catch {
    return emptyTaskState();
  }
}

export function saveTaskState(state: TaskEngineState): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(TASK_STATE_KEY, JSON.stringify(state));
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tasks-changed'));
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/* -------------------------------------------------------------------------- */
/* Rubrics                                                                    */
/* -------------------------------------------------------------------------- */

export const RUBRICS: Record<string, Rubric> = {
  'philosophy-notes': {
    id: 'philosophy-notes',
    activityType: 'lecture',
    passThreshold: 80,
    verificationNote: 'Rule check on submitted text only. It checks that notes reconstruct arguments and analyse concepts. It does not judge philosophical truth or argument validity. Human review is recommended.',
    criteria: [
      { id: 'notes', label: 'Substantive notes present', weight: 30, mandatory: true, check: { kind: 'minLength', value: 200 }, feedback: 'Write substantive notes of at least 200 characters for this session.' },
      { id: 'reconstruction', label: 'Argument reconstructed (premises and conclusion)', weight: 25, mandatory: true, check: { kind: 'containsAny', value: ['premise', 'conclusion', 'argument', 'reconstruct', 'therefore', 'thus'] }, feedback: 'Reconstruct at least one argument in standard form: premises and conclusion.' },
      { id: 'concepts', label: 'Concepts analysed, not just listed', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['concept', 'definition', 'means', 'distinction', 'clarify', 'analyse', 'analyze'] }, feedback: 'Analyse key concepts with definitions and distinctions, not just list them.' },
      { id: 'critical', label: 'Critical evaluation or objection considered', weight: 15, mandatory: false, check: { kind: 'containsAny', value: ['objection', 'reply', 'counter', 'however', 'critic', 'evaluate', 'assess'] }, feedback: 'Consider at least one objection or critical evaluation, with a reply.' },
      { id: 'open', label: 'Open question recorded', weight: 10, mandatory: false, check: { kind: 'containsAny', value: ['?', 'unclear', 'question', 'to investigate'] }, feedback: 'Record at least one open question to investigate.' },
    ],
  },
  'philosophy-seminar': {
    id: 'philosophy-seminar',
    activityType: 'recitation',
    passThreshold: 80,
    verificationNote: 'Rule check on submitted text only. It checks discussion preparation and argument analysis. It does not judge philosophical truth. Human review is recommended.',
    criteria: [
      { id: 'preparation', label: 'Seminar preparation present', weight: 30, mandatory: true, check: { kind: 'minLength', value: 150 }, feedback: 'Write preparation notes of at least 150 characters for this seminar.' },
      { id: 'reconstruction', label: 'Argument reconstructed', weight: 25, mandatory: true, check: { kind: 'containsAny', value: ['premise', 'conclusion', 'argument', 'reconstruct', 'therefore'] }, feedback: 'Reconstruct the argument discussed, with premises and conclusion.' },
      { id: 'analysis', label: 'Critical analysis of the argument', weight: 25, mandatory: false, check: { kind: 'containsAny', value: ['because', 'however', 'objection', 'reply', 'weakness', 'strength', 'evaluate', 'critic'] }, feedback: 'Analyse strengths and weaknesses, with reasons.' },
      { id: 'concepts', label: 'Concepts clarified', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['concept', 'definition', 'means', 'distinction', 'clarify'] }, feedback: 'Clarify at least one key concept.' },
    ],
  },
  'philosophy-essay': {
    id: 'philosophy-essay',
    activityType: 'pset',
    passThreshold: 85,
    verificationNote: 'Rule check on submitted text only. It checks structure and argumentation. It does not judge philosophical truth, validity or writing quality. Human review is required for a grade.',
    criteria: [
      { id: 'thesis', label: 'Clear thesis or position stated', weight: 20, mandatory: true, check: { kind: 'containsAny', value: ['thesis', 'I argue', 'I claim', 'my position', 'I defend', 'the claim'] }, feedback: 'State your thesis or position explicitly.' },
      { id: 'argument', label: 'Arguments with reasons given', weight: 25, mandatory: true, check: { kind: 'containsAny', value: ['because', 'therefore', 'premise', 'conclusion', 'reason', 'thus', 'since'] }, feedback: 'Give reasons and show how they support your thesis.' },
      { id: 'objections', label: 'Objection considered and replied to', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['objection', 'reply', 'counter', 'however', 'critic', 'opponent', 'response'] }, feedback: 'Consider at least one objection and reply to it.' },
      { id: 'concepts', label: 'Concepts analysed', weight: 15, mandatory: false, check: { kind: 'containsAny', value: ['concept', 'definition', 'distinction', 'means', 'clarify', 'analyse', 'analyze'] }, feedback: 'Analyse key concepts with definitions.' },
      { id: 'substance', label: 'Substantive written work', weight: 20, mandatory: false, check: { kind: 'minLength', value: 500 }, feedback: 'Write a substantive essay of at least 500 characters.' },
    ],
  },
  'philosophy-mastery': {
    id: 'philosophy-mastery',
    activityType: 'exam',
    passThreshold: 90,
    verificationNote: 'Rule check on submitted text only. A mastery result here is self-study evidence, not an MIT grade or a proctored assessment.',
    criteria: [
      { id: 'work', label: 'Comprehensive written work', weight: 40, mandatory: true, check: { kind: 'minLength', value: 600 }, feedback: 'Write out comprehensive answers with reasoning.' },
      { id: 'reasoning', label: 'Philosophical reasoning shown', weight: 30, mandatory: false, check: { kind: 'containsAny', value: ['because', 'therefore', 'argument', 'conclusion', 'premise', 'thus'] }, feedback: 'Show philosophical reasoning and arguments.' },
      { id: 'critical', label: 'Critical analysis included', weight: 30, mandatory: false, check: { kind: 'containsAny', value: ['objection', 'evaluate', 'assess', 'critique', 'compare', 'however'] }, feedback: 'Include critical analysis of positions.' },
    ],
  },

  'lecture-notes': {
    id: 'lecture-notes',
    activityType: 'lecture',
    passThreshold: 80,
    verificationNote: 'Rule check: checks structure and completeness of text only. It does not judge mathematical or conceptual truth. A human review is recommended.',
    criteria: [
      { id: 'notes', label: 'Lecture notes present', weight: 40, mandatory: true, check: { kind: 'minLength', value: 200 }, feedback: 'Write substantive notes of at least 200 characters for this lecture.' },
      { id: 'structure', label: 'Organised with headings or lists', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['#', '- ', '1. '] }, feedback: 'Use headings or lists to organise the main ideas.' },
      { id: 'explanation', label: 'Explains ideas in your own words', weight: 25, mandatory: false, check: { kind: 'containsAny', value: ['because', 'means', 'example', 'for example', 'so that', 'therefore'] }, feedback: 'Add explanations and examples in your own words, not copied slides.' },
      { id: 'open', label: 'Open question or check recorded', weight: 15, mandatory: false, check: { kind: 'containsAny', value: ['?', 'check', 'verify', 'unclear'] }, feedback: 'Record at least one question to verify.' },
    ],
  },
  'exercise-code': {
    id: 'exercise-code',
    activityType: 'exercise',
    passThreshold: 80,
    verificationNote: 'Rule check: code was NOT executed in a sandbox. It checks that code, checks/tests and reasoning are present. Functional correctness is not verified here.',
    criteria: [
      { id: 'deliverable', label: 'Required work submitted', weight: 20, mandatory: true, check: { kind: 'minLength', value: 80 }, feedback: 'Submit the actual solution or a detailed description with code.' },
      { id: 'code', label: 'Program code included', weight: 30, mandatory: true, check: { kind: 'codeBlock', value: '```' }, feedback: 'Include your code in a fenced code block.' },
      { id: 'tests', label: 'Tests, assertions or checks shown', weight: 25, mandatory: false, check: { kind: 'containsAny', value: ['assert', 'test', 'check', 'edge case', 'expected'] }, feedback: 'Show tests or checks, including edge cases.' },
      { id: 'reasoning', label: 'Reasoning and decisions explained', weight: 25, mandatory: false, check: { kind: 'containsAny', value: ['because', 'approach', 'design', 'complexity', 'reason'] }, feedback: 'Explain your approach, edge cases and any trade-offs.' },
    ],
  },
  'problem-set': {
    id: 'problem-set',
    activityType: 'pset',
    passThreshold: 85,
    verificationNote: 'Rule check on submitted text only. No code execution and no independent mathematical verification. Treat a pass as necessary, not sufficient.',
    criteria: [
      { id: 'work', label: 'Written solution with work shown', weight: 30, mandatory: true, check: { kind: 'minLength', value: 250 }, feedback: 'Show your full solution and working, not just final answers.' },
      { id: 'justification', label: 'Steps justified', weight: 30, mandatory: false, check: { kind: 'containsAny', value: ['because', 'therefore', 'thus', 'since', 'implies', 'by '] }, feedback: 'Justify the intermediate steps.' },
      { id: 'verification', label: 'Answer checked or tested', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['check', 'verify', 'test', 'assert', 'edge case', 'limit'] }, feedback: 'Check the result with a test, limiting case or independent method.' },
      { id: 'questions', label: 'All required parts covered', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['part', 'problem', 'question', '1.', '2.'] }, feedback: 'Label each problem or part so missing work is visible.' },
    ],
  },
  'mathematics': {
    id: 'mathematics',
    activityType: 'other',
    passThreshold: 80,
    verificationNote: 'Rule check on text only. It does not verify a proof. Correct final answers do not prove correct reasoning. Request human review for proofs.',
    criteria: [
      { id: 'derivation', label: 'Derivation or proof steps shown', weight: 35, mandatory: true, check: { kind: 'containsAny', value: ['=', '⇒', '\\frac', '\\int', 'proof', 'therefore'] }, feedback: 'Show each step of the derivation or proof.' },
      { id: 'length', label: 'Substantive written work', weight: 20, mandatory: false, check: { kind: 'minLength', value: 250 }, feedback: 'Explain the steps; do not leave only a final answer.' },
      { id: 'assumptions', label: 'Assumptions and definitions stated', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['assume', 'let ', 'given', 'definition', 'for all', 'prerequisite'] }, feedback: 'State the assumptions and definitions you use.' },
      { id: 'conclusion', label: 'Conclusion or checked case', weight: 25, mandatory: false, check: { kind: 'containsAny', value: ['check', 'verify', 'limit', 'example', 'conclude', 'hence', 'qed'] }, feedback: 'Check a limiting case or state the conclusion clearly.' },
    ],
  },
  'research-deliverable': {
    id: 'research-deliverable',
    activityType: 'research',
    passThreshold: 85,
    verificationNote: 'Rule check: checks that the required sections, references and length are present. It does not judge research quality or truth. Human review is required for publication claims.',
    criteria: [
      { id: 'question', label: 'Question addressed with substance', weight: 20, mandatory: true, check: { kind: 'minLength', value: 500 }, feedback: 'Write a substantive response of at least 500 characters addressing the research question.' },
      { id: 'findings', label: 'Findings or results recorded', weight: 25, mandatory: true, check: { kind: 'containsAny', value: ['finding', 'result', 'conclusion', 'found', 'observed'] }, feedback: 'Record findings, observations or results from your work.' },
      { id: 'evidence', label: 'Evidence, derivation or experiment shown', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['```', '=', 'table', 'data', 'experiment', 'output', 'sample'] }, feedback: 'Include derivation, code, data or an experiment record as evidence.' },
      { id: 'limitations', label: 'Limitations and assumptions stated', weight: 20, mandatory: false, check: { kind: 'containsAny', value: ['limitation', 'assumption', 'weakness', 'scope', 'not covered', 'uncertain'] }, feedback: 'State assumptions, limitations and open questions.' },
      { id: 'references', label: 'References or sources included', weight: 15, mandatory: false, check: { kind: 'url', value: 'https://' }, feedback: 'Add at least one reference link or citation.' },
    ],
  },
  'exam-mastery': {
    id: 'exam-mastery',
    activityType: 'exam',
    passThreshold: 90,
    verificationNote: 'Rule check on text only. A mastery result here is self-study evidence, not an MIT grade or a proctored assessment.',
    criteria: [
      { id: 'work', label: 'Complete written work', weight: 40, mandatory: true, check: { kind: 'minLength', value: 400 }, feedback: 'Write out your full solutions with reasoning.' },
      { id: 'justification', label: 'Arguments justified', weight: 30, mandatory: false, check: { kind: 'containsAny', value: ['because', 'therefore', 'thus', 'since', 'implies', 'proof'] }, feedback: 'Justify your answers and show why each step follows.' },
      { id: 'checks', label: 'Answers verified', weight: 30, mandatory: false, check: { kind: 'containsAny', value: ['check', 'verify', 'test', 'limit', 'example', 'assert'] }, feedback: 'Check each answer with a test or limiting case.' },
    ],
  },
};

export function rubricForTask(task: Pick<AcademicTask, 'kind' | 'rubricId'>): Rubric {
  return RUBRICS[task.rubricId] ?? RUBRICS['lecture-notes'];
}

function rubricIdFor(kind: TaskKind, courseSlug: string | null, title: string): string {
  if (courseSlug === '24-00') {
    if (kind === 'lecture') return 'philosophy-notes';
    if (kind === 'recitation') return 'philosophy-seminar';
    if (kind === 'pset' || kind === 'project') return 'philosophy-essay';
    if (kind === 'exam') return 'philosophy-mastery';
    return 'philosophy-notes';
  }
  const math = /math|8-012|physics/i.test(`${courseSlug ?? ''} ${title}`);
  if (kind === 'lecture' || kind === 'recitation') return 'lecture-notes';
  if (kind === 'exam') return 'exam-mastery';
  if (kind === 'research' || kind === 'review') return 'research-deliverable';
  if (kind === 'project') return 'problem-set';
  if (kind === 'pset') return math ? 'mathematics' : 'problem-set';
  if (kind === 'exercise') return 'exercise-code';
  return math ? 'mathematics' : 'exercise-code';
}

function thresholdFor(kind: TaskKind): number {
  if (kind === 'exam') return 90;
  if (kind === 'pset' || kind === 'project' || kind === 'research' || kind === 'review') return 85;
  return 80;
}

/* -------------------------------------------------------------------------- */
/* Task generation                                                            */
/* -------------------------------------------------------------------------- */

export interface ClassEntryLike {
  date: string;
  kind: string;
  number?: number | null;
  title?: string | null;
  label?: string | null;
  readings?: string | null;
  coverage?: string | null;
  note?: string | null;
  link?: string | null;
  links?: Record<string, string | null | undefined> | null;
}

export interface ClassLike {
  slug: string;
  code: string;
  title: string;
  term: string;
  weeks: { number: number; entries: ClassEntryLike[] }[];
}

export interface ResearchLike {
  id: string;
  uid: string;
  title: string;
  question: string;
  discipline: string;
  category: string;
  pathway: string;
  project: string;
  step: string;
  date: string;
  start: string;
  end: string;
  durationMin: number;
  objectives: string[];
  prerequisites: string;
  resources: { label: string; url: string }[];
  deliverables: string;
  criteria: string;
  url: string;
}

const RESOURCE_LABELS: Record<string, string> = {
  preLectureCode: 'Pre-lecture code',
  slides: 'Slides',
  code: 'Code',
  fingerExercise: 'Finger exercise',
  questions: 'Questions',
  solutions: 'Solutions',
  reference: 'Reference',
};

function atEat(date: string, time = '09:00:00'): string {
  return new Date(`${date}T${time}${EAT_OFFSET}`).toISOString();
}

function endOfDayEat(date: string): string {
  return new Date(`${date}T23:59:59${EAT_OFFSET}`).toISOString();
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function timeHint(text: string): string | null {
  const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(text);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toLowerCase() === 'pm') h += 12;
  return `${String(h).padStart(2, '0')}:${m[2] ?? '00'}:00`;
}

function taskKindFromEntry(entry: ClassEntryLike, text: string): TaskKind | null {
  if (entry.kind === 'lecture') return 'lecture';
  if (entry.kind === 'recitation') return 'recitation';
  if (entry.kind === 'exam') return 'exam';
  if (entry.kind === 'pset') return /due/i.test(text) ? 'pset' : 'pset';
  if (entry.kind === 'note') {
    if (!/\b(due|released|assignment|exercise|lab|project|quiz|problem set|pset)\b/i.test(text)) return null;
    if (/due/i.test(text)) return 'pset';
    if (/\bquiz|exam\b/i.test(text)) return 'exam';
    if (/\bproject\b/i.test(text)) return 'project';
    if (/\b(exercise|lab)\b/i.test(text)) return 'exercise';
    return 'pset';
  }
  return null;
}

/** Build tasks from class YAML weeks. Each activity keeps its class/week link. */
export function tasksFromClasses(classes: ClassLike[]): AcademicTask[] {
  const out: AcademicTask[] = [];
  for (const cls of classes) {
    for (const week of cls.weeks) {
      week.entries.forEach((entry, index) => {
        const text = (entry.label ?? entry.title ?? '').trim();
        if (!text || !entry.date) return;
        const taskKind = taskKindFromEntry(entry, text);
        if (!taskKind) return;
        const activityId = makeActivityId(week.number, index, entry.kind, entry.title || entry.label || entry.kind);
        const isDue = /\bdue\b/i.test(text);
        const isReleased = /\breleased\b/i.test(text) && !isDue;
        const hint = timeHint(text);
        const start = atEat(entry.date, hint && isDue ? hint : taskKind === 'exam' ? '09:00:00' : '09:00:00');
        // A release date is when work becomes available, not its deadline. If no
        // due date is published, use a clearly labelled default window instead.
        const deadline = isReleased
          ? endOfDayEat(addDays(entry.date, 14))
          : isDue || taskKind === 'pset' || taskKind === 'exam'
            ? atEat(entry.date, hint ?? (taskKind === 'exam' ? '09:00:00' : '23:59:59'))
            : endOfDayEat(entry.date);
        const resources = Object.entries(entry.links ?? {})
          .filter(([, url]) => Boolean(url))
          .map(([key, url]) => ({ label: RESOURCE_LABELS[key] ?? key, url: String(url) }));
        if (entry.link) resources.push({ label: 'Open resource', url: entry.link });
        const rubricId = rubricIdFor(taskKind, cls.slug, text);
        out.push({
          id: `class:${cls.slug}:w${week.number}:${index}:${taskKind}`,
          title: text,
          course: cls.code || cls.title,
          courseSlug: cls.slug,
          kind: taskKind,
          description: [entry.coverage, entry.note, entry.readings ? `Readings: ${entry.readings}` : '', isReleased ? 'No official deadline is published in the schedule; this task uses a default 14-day window after release.' : ''].filter(Boolean).join(' ') || text,
          scheduledDate: entry.date,
          start,
          end: endOfDayEat(entry.date),
          deadline,
          durationMin: taskKind === 'lecture' ? 80 : taskKind === 'recitation' ? 60 : taskKind === 'exam' ? 120 : 90,
          objectives: entry.coverage ? [entry.coverage] : [text],
          prerequisites: entry.readings ? `Readings: ${entry.readings}` : '',
          deliverables: taskKind === 'lecture' ? 'Lecture notes with explanation and open questions.' : taskKind === 'exercise' ? 'Solution with code, checks and reasoning.' : 'Written solution with full working and checks.',
          completionCriteria: `Pass the ${rubricId} rubric checks (${thresholdFor(taskKind)}%) with all mandatory criteria satisfied.`,
          rubricId,
          workspaceUrl: `/classes/${cls.slug}#activity-${activityId}`,
          resources,
          priority: taskKind === 'exam' || taskKind === 'pset' ? 'high' : 'normal',
          source: 'class-yaml',
          sourceId: entry.link ?? activityId,
        });

        // Finger exercises linked to a lecture get their own task and deadline.
        if (entry.kind === 'lecture' && entry.links?.fingerExercise) {
          const fxRubric = rubricIdFor('exercise', cls.slug, text);
          out.push({
            id: `class:${cls.slug}:w${week.number}:${index}:finger-exercise`,
            title: `Finger exercise — ${text}`,
            course: cls.code || cls.title,
            courseSlug: cls.slug,
            kind: 'exercise',
            description: `Finger exercise for lecture ${entry.number ?? ''}: ${text}`,
            scheduledDate: entry.date,
            start: atEat(entry.date, '10:00:00'),
            end: endOfDayEat(entry.date),
            deadline: endOfDayEat(entry.date),
            durationMin: 45,
            objectives: [`Apply ${text} to the assigned finger exercise.`],
            prerequisites: entry.readings ? `Readings: ${entry.readings}` : '',
            deliverables: 'Solution with code, checks or tests, and a short explanation.',
            completionCriteria: `Pass the ${fxRubric} rubric checks (${thresholdFor('exercise')}%) with all mandatory criteria satisfied.`,
            rubricId: fxRubric,
            workspaceUrl: `/classes/${cls.slug}#activity-${activityId}`,
            resources: [{ label: 'Finger exercise', url: entry.links.fingerExercise }],
            priority: 'normal',
            source: 'class-yaml',
            sourceId: `${activityId}:finger-exercise`,
          });
        }
      });
    }
  }
  return out;
}

/** Build tasks from research programme records. Same UID as the calendar event. */
export function tasksFromResearch(records: ResearchLike[]): AcademicTask[] {
  return records.map((r) => {
    const kind: TaskKind = r.discipline === 'review' ? 'review' : 'research';
    return {
      id: `research:${r.uid}`,
      title: r.title,
      course: r.pathway || 'Research programme',
      courseSlug: 'research',
      kind,
      description: r.question,
      scheduledDate: r.date,
      start: r.start,
      end: r.end,
      deadline: new Date(new Date(r.end).getTime() + 24 * HOUR).toISOString(),
      durationMin: r.durationMin,
      objectives: r.objectives,
      prerequisites: r.prerequisites,
      deliverables: r.deliverables || 'Research record with evidence, findings and limitations.',
      completionCriteria: r.criteria,
      rubricId: 'research-deliverable',
      workspaceUrl: r.url,
      resources: r.resources,
      priority: r.discipline === 'review' ? 'normal' : 'high',
      source: 'research-programme',
      sourceId: r.uid,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Lifecycle                                                                  */
/* -------------------------------------------------------------------------- */

const TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  upcoming: ['available', 'excused', 'cancelled'],
  available: ['in-progress', 'submitted', 'excused', 'cancelled'],
  'in-progress': ['submitted', 'excused', 'cancelled'],
  submitted: ['under-assessment', 'excused'],
  'under-assessment': ['completed', 'revision-required', 'awaiting-review', 'excused'],
  'revision-required': ['in-progress', 'submitted', 'excused', 'cancelled'],
  'awaiting-review': ['completed', 'revision-required', 'excused'],
  completed: [],
  overdue: [],
  excused: ['in-progress'],
  cancelled: [],
};

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  return from === to || (TRANSITIONS[from]?.includes(to) ?? false);
}

export function transitionStatus(state: TaskEngineState, taskId: string, from: TaskStatus, to: TaskStatus, now = new Date()): TaskEngineState {
  if (!canTransition(from, to)) throw new Error(`Invalid task transition: ${from} → ${to}`);
  return logEvent({ ...state, statuses: { ...state.statuses, [taskId]: to } }, to === 'in-progress' ? 'task-started' : `task-${to}`, `Task status: ${from} → ${to}`, taskId, now);
}

export function rawStatus(state: TaskEngineState, taskId: string): TaskStatus {
  if (state.statuses[taskId]) return state.statuses[taskId];
  const exemption = state.exemptions[taskId];
  if (exemption) return 'excused';
  return 'upcoming';
}

/** Effective status includes time-derived states: available when the day starts, overdue after deadline. */
export function effectiveStatus(task: AcademicTask, state: TaskEngineState, now = new Date()): TaskStatus {
  const raw = rawStatus(state, task.id);
  if (['completed', 'excused', 'cancelled', 'revision-required', 'awaiting-review', 'submitted', 'under-assessment', 'in-progress'].includes(raw)) return raw;
  const nowMs = now.getTime();
  const deadline = new Date(task.deadline).getTime();
  if (nowMs > deadline) return 'overdue';
  const availableAt = new Date(new Date(task.scheduledDate + 'T00:00:00' + EAT_OFFSET).getTime()).getTime() - 12 * HOUR;
  if (nowMs >= availableAt) return 'available';
  return 'upcoming';
}

export function logEvent(state: TaskEngineState, type: string, message: string, taskId?: string, now = new Date(), meta?: Record<string, string>): TaskEngineState {
  return {
    ...state,
    logs: [...state.logs, { id: uid('log'), at: now.toISOString(), type, taskId, message, ...(meta ? { meta } : {}) }],
  };
}

export function exemptTask(state: TaskEngineState, task: AcademicTask, reason: string, now = new Date(), newDeadline?: string): TaskEngineState {
  const clean = reason.trim().slice(0, 300);
  if (!clean) throw new Error('A reason is required for an exemption or reschedule.');
  let next = { ...state, exemptions: { ...state.exemptions, [task.id]: { taskId: task.id, reason: clean, at: now.toISOString(), ...(newDeadline ? { newDeadline } : {}) } } };
  next = { ...next, statuses: { ...next.statuses, [task.id]: 'excused' } };
  return logEvent(next, newDeadline ? 'task-rescheduled' : 'task-exempted', `${newDeadline ? `Rescheduled to ${newDeadline}` : 'Exempted'}: ${clean}`, task.id, now, { reason: clean });
}

/* -------------------------------------------------------------------------- */
/* Assessment                                                                 */
/* -------------------------------------------------------------------------- */

function checkCriterion(check: RubricCheck, body: string): boolean {
  const text = body || '';
  switch (check.kind) {
    case 'minLength':
      return text.trim().length >= Number(check.value);
    case 'containsAny': {
      const values = Array.isArray(check.value) ? check.value : [String(check.value)];
      return values.some((v) => text.toLowerCase().includes(v.toLowerCase()));
    }
    case 'containsAll': {
      const values = Array.isArray(check.value) ? check.value : [String(check.value)];
      return values.every((v) => text.toLowerCase().includes(v.toLowerCase()));
    }
    case 'codeBlock':
      return /```[\s\S]*?```/.test(text);
    case 'url':
      return /https?:\/\/\S+/i.test(text);
    default:
      return false;
  }
}

/** Deterministic rule check against a task rubric. Never claims code execution or human review. */
export function assessText(task: AcademicTask, body: string, submittedAt = new Date()): AssessmentReport {
  const rubric = rubricForTask(task);
  const criteria: CriterionResult[] = rubric.criteria.map((c) => ({
    id: c.id,
    label: c.label,
    weight: c.weight,
    mandatory: c.mandatory,
    satisfied: checkCriterion(c.check, body),
    feedback: checkCriterion(c.check, body) ? '' : c.feedback,
  }));
  const totalWeight = criteria.reduce((n, c) => n + c.weight, 0) || 1;
  const earned = criteria.reduce((n, c) => n + (c.satisfied ? c.weight : 0), 0);
  const score = Math.round((earned / totalWeight) * 100);
  const mandatorySatisfied = criteria.filter((c) => c.mandatory).every((c) => c.satisfied);
  const passed = mandatorySatisfied && score >= rubric.passThreshold;
  const feedback = criteria.filter((c) => !c.satisfied).map((c) => c.feedback);
  if (!mandatorySatisfied && feedback.length === 0) feedback.push('A mandatory criterion is not satisfied.');
  return {
    submissionId: uid('sub'),
    taskId: task.id,
    taskTitle: task.title,
    submittedAt: submittedAt.toISOString(),
    rubricId: rubric.id,
    criteria,
    score,
    threshold: rubric.passThreshold,
    mandatorySatisfied,
    passed,
    verificationMethod: 'automated-rule-check',
    limitations: rubric.verificationNote,
    feedback,
    resubmissionAllowed: true,
  };
}

/**
 * Submit a task attempt. Every attempt is kept. A pass requires all mandatory
 * criteria plus the rubric threshold; otherwise the task goes to revision.
 */
export function submitTask(state: TaskEngineState, task: AcademicTask, body: string, now = new Date()): { state: TaskEngineState; report: AssessmentReport; attempt: number } {
  if (!body.trim()) throw new Error('Cannot submit empty work.');
  if (['completed', 'cancelled'].includes(rawStatus(state, task.id))) throw new Error('This task is closed.');
  const previous = state.submissions.filter((s) => s.taskId === task.id);
  const attempt = previous.length + 1;
  const report = assessText(task, body, now);
  const submission: Submission = {
    id: report.submissionId,
    taskId: task.id,
    attempt,
    title: `${task.title} — attempt ${attempt}`,
    body,
    submittedAt: now.toISOString(),
    report,
  };
  let next: TaskEngineState = { ...state, submissions: [...state.submissions, submission] };
  next = logEvent(next, 'task-submitted', `Submission attempt ${attempt} saved for "${task.title}".`, task.id, now);
  next = logEvent(next, 'assessment-started', `Rule check started against rubric ${report.rubricId}.`, task.id, now);
  const finalStatus: TaskStatus = report.passed ? 'completed' : 'revision-required';
  next = {
    ...next,
    statuses: { ...next.statuses, [task.id]: finalStatus },
  };
  next = logEvent(next, 'assessment-completed', `Rule check finished: ${report.score}% (threshold ${report.threshold}%).`, task.id, now, { submissionId: submission.id });
  if (report.passed) {
    next = logEvent(next, 'assessment-passed', `Passed rule checks for "${task.title}". This is not a human or AI review.`, task.id, now, { submissionId: submission.id });
    next = logEvent(next, 'task-completed', `Task completed: "${task.title}".`, task.id, now);
  } else {
    next = logEvent(next, 'assessment-failed', `Revision required for "${task.title}".`, task.id, now, { submissionId: submission.id });
    next = logEvent(next, 'revision-requested', `Revision requested for "${task.title}".`, task.id, now, { submissionId: submission.id });
  }
  return { state: next, report, attempt };
}

export function latestSubmission(state: TaskEngineState, taskId: string): Submission | null {
  const list = state.submissions.filter((s) => s.taskId === taskId);
  return list.length ? list[list.length - 1] : null;
}

/* -------------------------------------------------------------------------- */
/* Backlog, dashboard, streaks                                                */
/* -------------------------------------------------------------------------- */

export interface TaskView {
  task: AcademicTask;
  status: TaskStatus;
  overdueDays: number;
  overdueMs: number;
}

export function taskView(task: AcademicTask, state: TaskEngineState, now = new Date()): TaskView {
  const status = effectiveStatus(task, state, now);
  const overdueMs = ['overdue', 'revision-required', 'awaiting-review'].includes(status) ? Math.max(0, now.getTime() - new Date(task.deadline).getTime()) : 0;
  return { task, status, overdueMs, overdueDays: Math.floor(overdueMs / DAY) };
}

/** Tasks that still require action. Old obligations never disappear when new weeks start. */
export function outstandingTasks(tasks: AcademicTask[], state: TaskEngineState, now = new Date()): TaskView[] {
  return tasks
    .map((t) => taskView(t, state, now))
    .filter((v) => ['overdue', 'revision-required', 'awaiting-review', 'submitted', 'under-assessment'].includes(v.status))
    .sort((a, b) => b.overdueMs - a.overdueMs || new Date(a.task.deadline).getTime() - new Date(b.task.deadline).getTime());
}

export interface TaskFilters {
  course?: string;
  kind?: TaskKind;
  status?: TaskStatus | 'all';
  minOverdueDays?: number;
  priority?: 'normal' | 'high';
}

export function filterTaskViews(views: TaskView[], filters: TaskFilters): TaskView[] {
  return views.filter(
    (v) =>
      (!filters.course || v.task.courseSlug === filters.course || v.task.course === filters.course) &&
      (!filters.kind || v.task.kind === filters.kind) &&
      (!filters.status || filters.status === 'all' || v.status === filters.status) &&
      (filters.minOverdueDays === undefined || v.overdueDays >= filters.minOverdueDays) &&
      (!filters.priority || v.task.priority === filters.priority),
  );
}

export interface PerformanceStats {
  scheduled: number;
  completed: number;
  overdue: number;
  inProgress: number;
  awaitingAssessment: number;
  revision: number;
  passedAttempts: number;
  totalAttempts: number;
  passRate: number | null;
  onTimeCompletions: number;
  lateCompletions: number;
  onTimeRate: number | null;
}

/** All values come from real tasks/state; null means there is not enough data. */
export function performanceStats(tasks: AcademicTask[], state: TaskEngineState, now = new Date()): PerformanceStats {
  const views = tasks.map((t) => taskView(t, state, now));
  const completedIds = new Set(views.filter((v) => v.status === 'completed').map((v) => v.task.id));
  const submissions = state.submissions;
  const passedAttempts = submissions.filter((s) => s.report.passed).length;
  const attempts = submissions.length;
  let onTime = 0;
  let late = 0;
  for (const id of completedIds) {
    const task = tasks.find((t) => t.id === id);
    if (!task) continue;
    const doneLog = state.logs.find((l) => l.taskId === id && l.type === 'task-completed');
    if (doneLog && new Date(doneLog.at).getTime() <= new Date(task.deadline).getTime()) onTime += 1;
    else late += 1;
  }
  const completed = completedIds.size;
  return {
    scheduled: tasks.length,
    completed,
    overdue: views.filter((v) => v.status === 'overdue').length,
    inProgress: views.filter((v) => v.status === 'in-progress').length,
    awaitingAssessment: views.filter((v) => ['submitted', 'under-assessment', 'awaiting-review'].includes(v.status)).length,
    revision: views.filter((v) => v.status === 'revision-required').length,
    passedAttempts,
    totalAttempts: attempts,
    passRate: attempts ? Math.round((passedAttempts / attempts) * 100) : null,
    onTimeCompletions: onTime,
    lateCompletions: late,
    onTimeRate: completed ? Math.round((onTime / completed) * 100) : null,
  };
}

export type MasteryLevel = 'not-started' | 'in-progress' | 'submitted' | 'partial' | 'needs-improvement' | 'completed' | 'mastered';

/**
 * Evidence-based mastery indicator. It uses the existing task status and the
 * latest rule-check report. Opening a task never counts as mastery. Reading or
 * submitting an empty/incomplete attempt is not mastery; a high passing rule
 * check (>=90%) on a completed task is shown as mastered, with a clear caveat
 * that this is a deterministic rule check and not human review.
 */
export function masteryLevel(task: AcademicTask, state: TaskEngineState, now = new Date()): MasteryLevel {
  const status = effectiveStatus(task, state, now);
  if (status === 'completed') {
    const last = latestSubmission(state, task.id);
    return last && last.report.passed && last.report.score >= 90 ? 'mastered' : 'completed';
  }
  if (status === 'revision-required' || status === 'overdue') return 'needs-improvement';
  if (status === 'submitted' || status === 'under-assessment' || status === 'awaiting-review') return 'submitted';
  if (status === 'in-progress') return 'in-progress';
  if (status === 'excused' || status === 'cancelled') return 'not-started';
  return 'not-started';
}

export interface WeakArea {
  criterion: string;
  count: number;
}

export interface AcademicReview {
  masteryCounts: Record<MasteryLevel, number>;
  overdue: TaskView[];
  needsRevision: TaskView[];
  incompleteResearch: TaskView[];
  weakAreas: WeakArea[];
  recommendations: string[];
}

/** Weekly academic review built only from scheduled tasks and saved submissions. */
export function academicReview(tasks: AcademicTask[], state: TaskEngineState, now = new Date()): AcademicReview {
  const views = tasks.map((t) => taskView(t, state, now));
  const masteryCounts: Record<MasteryLevel, number> = {
    'not-started': 0, 'in-progress': 0, submitted: 0, partial: 0, 'needs-improvement': 0, completed: 0, mastered: 0,
  };
  for (const task of tasks) masteryCounts[masteryLevel(task, state, now)] += 1;
  const overdue = views.filter((v) => v.status === 'overdue').sort((a, b) => b.overdueMs - a.overdueMs);
  const needsRevision = views.filter((v) => v.status === 'revision-required').sort((a, b) => a.task.deadline.localeCompare(b.task.deadline));
  const incompleteResearch = views
    .filter((v) => v.task.source === 'research-programme' && v.task.kind === 'research' && !['completed', 'excused', 'cancelled'].includes(v.status))
    .sort((a, b) => a.task.start.localeCompare(b.task.start));
  const failed = new Map<string, number>();
  for (const sub of state.submissions) {
    if (sub.report.passed) continue;
    for (const c of sub.report.criteria) {
      if (!c.satisfied) failed.set(c.label, (failed.get(c.label) ?? 0) + 1);
    }
  }
  const weakAreas = [...failed.entries()].map(([criterion, count]) => ({ criterion, count })).sort((a, b) => b.count - a.count).slice(0, 6);
  const recommendations: string[] = [];
  if (needsRevision.length > 0) recommendations.push(`Revise ${needsRevision.length} submission(s) that failed rubric checks: start with “${needsRevision[0].task.title}”.`);
  if (overdue.length > 0) recommendations.push(`Resolve or formally reschedule ${overdue.length} overdue task(s); oldest is “${overdue[0].task.title}”.`);
  const researchTasks = tasks.filter((t) => t.source === 'research-programme').length;
  const researchDone = views.filter((v) => v.task.source === 'research-programme' && ['completed', 'excused', 'cancelled'].includes(v.status)).length;
  if (researchTasks > 0 && researchDone < researchTasks) recommendations.push(`Complete the next research deliverable; ${researchDone}/${researchTasks} research sessions are closed.`);
  if (weakAreas.length > 0) recommendations.push(`Weak rubric criterion: “${weakAreas[0].criterion}”. Add the missing evidence in the next submission.`);
  const unsubmitted = views.filter((v) => v.task.kind === 'lecture' && v.status === 'available').slice(0, 3);
  if (unsubmitted.length > 0) recommendations.push(`Start or submit notes for ${unsubmitted.length} available lecture task(s), beginning with “${unsubmitted[0].task.title}”.`);
  return { masteryCounts, overdue, needsRevision, incompleteResearch, weakAreas, recommendations };
}

export function dayKey(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A successful day has at least one passed assessment or task completion in the log. */
export function verifiedDays(state: TaskEngineState): Set<string> {
  const days = new Set<string>();
  for (const log of state.logs) {
    if (log.type === 'assessment-passed' || log.type === 'task-completed') days.add(dayKey(new Date(log.at)));
  }
  return days;
}

/** Consecutive verified days ending today (or yesterday if today has no work yet). */
export function currentStreak(state: TaskEngineState, now = new Date()): number {
  const days = verifiedDays(state);
  let count = 0;
  const cursor = new Date(now);
  cursor.setHours(0, 0, 0, 0);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dayKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

/** Heatmap cells for the last n days. Count is verified events per day. */
export function heatmap(state: TaskEngineState, now = new Date(), days = 84): { date: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const log of state.logs) {
    if (log.type !== 'assessment-passed' && log.type !== 'task-completed') continue;
    const key = dayKey(new Date(log.at));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const out: { date: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    out.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Notifications                                                              */
/* -------------------------------------------------------------------------- */

export interface TaskNotification {
  id: string;
  taskId: string;
  kind: 'available' | 'due-soon' | 'overdue' | 'revision' | 'awaiting-review';
  title: string;
  message: string;
  course: string | null;
  whenIso: string;
  url: string;
  priority: 'normal' | 'high';
}

/**
 * Generate actionable task notifications with stable daily IDs. Overdue tasks
 * produce one reminder per day until resolved. Completed, excused and cancelled
 * tasks produce none.
 */
export function taskNotifications(tasks: AcademicTask[], state: TaskEngineState, now = new Date()): TaskNotification[] {
  const today = dayKey(now);
  const out: TaskNotification[] = [];
  for (const task of tasks) {
    const status = effectiveStatus(task, state, now);
    if (['completed', 'excused', 'cancelled'].includes(status)) continue;
    const workspace = task.workspaceUrl;
    if (status === 'revision-required') {
      const last = latestSubmission(state, task.id);
      const report = last?.report;
      out.push({
        id: `task-revision:${task.id}:${last?.id ?? today}`,
        taskId: task.id,
        kind: 'revision',
        title: `Revision required: ${task.title}`,
        message: report ? `Attempt ${last?.attempt} scored ${report.score}% (needs ${report.threshold}%). ${report.feedback[0] ?? ''}`.trim() : 'Your submission did not satisfy all rubric criteria.',
        course: task.course,
        whenIso: task.deadline,
        url: workspace,
        priority: 'high',
      });
      continue;
    }
    if (status === 'awaiting-review' || status === 'submitted' || status === 'under-assessment') {
      const last = latestSubmission(state, task.id);
      out.push({
        id: `task-review:${task.id}:${last?.id ?? today}`,
        taskId: task.id,
        kind: 'awaiting-review',
        title: `Awaiting human review: ${task.title}`,
        message: 'Rule checks are complete or not sufficient for this task. A human reviewer must decide the final result.',
        course: task.course,
        whenIso: task.deadline,
        url: workspace,
        priority: 'normal',
      });
      continue;
    }
    if (status === 'overdue') {
      const days = Math.floor((now.getTime() - new Date(task.deadline).getTime()) / DAY);
      out.push({
        id: `task-overdue:${task.id}:${today}`,
        taskId: task.id,
        kind: 'overdue',
        title: `Overdue: ${task.title}`,
        message: `Deadline passed${days > 0 ? ` ${days} day${days === 1 ? '' : 's'} ago` : ''}. This remains outstanding until completed or excused.`,
        course: task.course,
        whenIso: task.deadline,
        url: workspace,
        priority: 'high',
      });
      continue;
    }
    if (status === 'available' || status === 'in-progress') {
      const startMs = new Date(task.start).getTime();
      const deadlineMs = new Date(task.deadline).getTime();
      const nowMs = now.getTime();
      if (nowMs <= deadlineMs && deadlineMs - nowMs <= DAY && nowMs >= startMs - DAY) {
        out.push({
          id: `task-due:${task.id}:${today}`,
          taskId: task.id,
          kind: 'due-soon',
          title: `Due soon: ${task.title}`,
          message: `Deadline ${new Date(task.deadline).toLocaleString()}.`,
          course: task.course,
          whenIso: task.deadline,
          url: workspace,
          priority: task.priority,
        });
      } else if (nowMs >= startMs - 12 * HOUR && nowMs <= startMs + DAY) {
        out.push({
          id: `task-available:${task.id}:${today}`,
          taskId: task.id,
          kind: 'available',
          title: `Ready: ${task.title}`,
          message: 'This scheduled activity is ready. Open its workspace to begin.',
          course: task.course,
          whenIso: task.start,
          url: workspace,
          priority: task.priority,
        });
      }
    }
  }
  return out.sort((a, b) => (a.priority === b.priority ? a.whenIso.localeCompare(b.whenIso) : a.priority === 'high' ? -1 : 1));
}

/** Weekly summary of unresolved obligations. */
export function weeklySummary(tasks: AcademicTask[], state: TaskEngineState, now = new Date()): { outstanding: number; overdue: number; revision: number; dueThisWeek: number; text: string } {
  const outstanding = outstandingTasks(tasks, state, now);
  const overdue = outstanding.filter((v) => v.status === 'overdue').length;
  const revision = outstanding.filter((v) => v.status === 'revision-required').length;
  const weekEnd = now.getTime() + 7 * DAY;
  const dueThisWeek = tasks.filter((t) => {
    const s = effectiveStatus(t, state, now);
    const d = new Date(t.deadline).getTime();
    return !['completed', 'excused', 'cancelled'].includes(s) && d >= now.getTime() && d <= weekEnd;
  }).length;
  const text = outstanding.length === 0
    ? 'No outstanding academic work this week. Keep to the schedule.'
    : `${outstanding.length} outstanding task${outstanding.length === 1 ? '' : 's'}: ${overdue} overdue, ${revision} need revision, ${dueThisWeek} due in the next 7 days.`;
  return { outstanding: outstanding.length, overdue, revision, dueThisWeek, text };
}

/** Submission-independent helper used by the workspace anchor: activity id from a class task URL. */
export function activityIdFromWorkspaceUrl(url: string): string | null {
  const m = /#activity-(.+)$/.exec(url || '');
  return m ? m[1] : null;
}

