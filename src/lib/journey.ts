/**
 * Academic Journey domain model and pure helpers.
 */
export const JOURNEY_STORAGE_KEY = 'fn-academic-journey-v1';
export const JOURNEY_STATE_VERSION = 1;

export type MilestoneStatus = 'not-started' | 'in-progress' | 'completed-awaiting' | 'mastered';
export type DailyStatus = 'Incomplete' | 'Completed' | 'Proficient' | 'Mastered' | 'Exceptional';

export interface JourneyMilestone {
  id: string;
  uid: string;
  title: string;
  course?: string;
  category: string;
  start: string;
  end: string;
  timeLabel: string;
  description?: string;
  url?: string;
  websiteUrl?: string;
}

export interface JourneyDay {
  date: string;
  dayNumber: number;
  title: string;
  theme: string;
  weeklyObjective?: string;
  milestones: JourneyMilestone[];
}

export interface MilestoneProgress {
  status: MilestoneStatus;
  requirements: Record<string, boolean>;
  masteryChecks: Record<string, boolean>;
  reflection: string;
  evidence: string;
  masteredAt?: string;
  reopened: boolean;
}

export interface JourneyState {
  version: number;
  milestones: Record<string, MilestoneProgress>;
  dailyExceptional: Record<string, string>;
}

export const MILESTONE_REQUIREMENTS: { id: string; label: string }[] = [
  { id: 'attend', label: 'Complete the scheduled session or activity.' },
  { id: 'materials', label: 'Work through the assigned readings and materials.' },
  { id: 'exercises', label: 'Complete the exercises, problems or assignments.' },
  { id: 'notes', label: 'Record notes, derivations and any errors found.' },
];

export const MASTERY_CRITERIA: { id: string; label: string }[] = [
  { id: 'explain', label: 'Explain the core concept without relying on notes.' },
  { id: 'solve', label: 'Solve a representative problem independently.' },
  { id: 'derive', label: 'Derive the result rather than reproduce it.' },
  { id: 'limits', label: 'Identify limitations and failure cases.' },
];

export function defaultMilestoneProgress(): MilestoneProgress {
  const requirements: Record<string, boolean> = {};
  const masteryChecks: Record<string, boolean> = {};
  for (const r of MILESTONE_REQUIREMENTS) requirements[r.id] = false;
  for (const c of MASTERY_CRITERIA) masteryChecks[c.id] = false;
  return { status: 'not-started', requirements, masteryChecks, reflection: '', evidence: '', reopened: false };
}

export function normalizeState(raw: unknown): JourneyState {
  const base: JourneyState = { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.version !== 'number') return base;
  const milestones: Record<string, MilestoneProgress> = {};
  const rawMs = (obj.milestones && typeof obj.milestones === 'object') ? (obj.milestones as Record<string, unknown>) : {};
  for (const [id, v] of Object.entries(rawMs)) {
    if (!v || typeof v !== 'object') continue;
    const p = v as Record<string, unknown>;
    const req: Record<string, boolean> = {};
    const mc: Record<string, boolean> = {};
    for (const r of MILESTONE_REQUIREMENTS) req[r.id] = Boolean((p.requirements as Record<string, unknown>)?.[r.id]);
    for (const c of MASTERY_CRITERIA) mc[c.id] = Boolean((p.masteryChecks as Record<string, unknown>)?.[c.id]);
    const status = (['not-started','in-progress','completed-awaiting','mastered'] as const).includes(p.status as MilestoneStatus)
      ? (p.status as MilestoneStatus) : 'not-started';
    milestones[id] = {
      status,
      requirements: req,
      masteryChecks: mc,
      reflection: typeof p.reflection === 'string' ? p.reflection : '',
      evidence: typeof p.evidence === 'string' ? p.evidence : '',
      masteredAt: typeof p.masteredAt === 'string' ? p.masteredAt : undefined,
      reopened: Boolean(p.reopened),
    };
  }
  const de: Record<string, string> = {};
  const rawDe = (obj.dailyExceptional && typeof obj.dailyExceptional === 'object') ? (obj.dailyExceptional as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(rawDe)) if (typeof v === 'string') de[k] = v;
  return { version: JOURNEY_STATE_VERSION, milestones, dailyExceptional: de };
}

/* ------------------------------------------------------------------ */
/* Progress calculations                                                */
/* ------------------------------------------------------------------ */

export function getMilestoneProgress(state: JourneyState, milestoneId: string): MilestoneProgress {
  return state.milestones[milestoneId] ?? defaultMilestoneProgress();
}

export function milestoneCompletionPercent(p: MilestoneProgress): number {
  const vals = Object.values(p.requirements);
  if (vals.length === 0) return 0;
  const done = vals.filter(Boolean).length;
  return Math.round((done / vals.length) * 100);
}

export function allRequirementsChecked(p: MilestoneProgress): boolean {
  const vals = Object.values(p.requirements);
  return vals.length > 0 && vals.every(Boolean);
}

export function allMasteryChecked(p: MilestoneProgress): boolean {
  const vals = Object.values(p.masteryChecks);
  return vals.length > 0 && vals.every(Boolean);
}

export function canMarkCompleted(p: MilestoneProgress): boolean {
  return allRequirementsChecked(p);
}

export function canMarkMastered(p: MilestoneProgress): boolean {
  return p.status === 'completed-awaiting' && allMasteryChecked(p) && p.reflection.trim().length > 0;
}

export function transitionMilestone(
  state: JourneyState,
  milestoneId: string,
  next: MilestoneStatus,
  nowIso: string,
): JourneyState {
  const current = getMilestoneProgress(state, milestoneId);
  // enforce rules
  if (next === 'completed-awaiting' && !canMarkCompleted(current)) {
    throw new Error('Cannot mark completed: requirements remain.');
  }
  if (next === 'mastered' && !canMarkMastered(current)) {
    throw new Error('Cannot mark mastered: mastery criteria, reflection or prior completion missing.');
  }
  const updated: MilestoneProgress = { ...current, status: next, reopened: false };
  if (next === 'mastered') updated.masteredAt = nowIso;
  if (next === 'in-progress' && current.status === 'mastered') updated.reopened = true;
  return { ...state, milestones: { ...state.milestones, [milestoneId]: updated } };
}

export function updateMilestoneFields(
  state: JourneyState,
  milestoneId: string,
  patch: Partial<Pick<MilestoneProgress, 'requirements' | 'masteryChecks' | 'reflection' | 'evidence'>>,
): JourneyState {
  const current = getMilestoneProgress(state, milestoneId);
  const next: MilestoneProgress = {
    ...current,
    requirements: patch.requirements ? { ...current.requirements, ...patch.requirements } : current.requirements,
    masteryChecks: patch.masteryChecks ? { ...current.masteryChecks, ...patch.masteryChecks } : current.masteryChecks,
    reflection: patch.reflection !== undefined ? patch.reflection : current.reflection,
    evidence: patch.evidence !== undefined ? patch.evidence : current.evidence,
  };
  // auto-advance not-started -> in-progress when any requirement checked
  const anyReq = Object.values(next.requirements).some(Boolean);
  const anyMastery = Object.values(next.masteryChecks).some(Boolean);
  if (next.status === 'not-started' && (anyReq || anyMastery || next.reflection.trim() || next.evidence.trim())) {
    next.status = 'in-progress';
  }
  // if requirements no longer all checked, drop completed/mastered back? Keep status but mark reopened handled by caller.
  return { ...state, milestones: { ...state.milestones, [milestoneId]: next } };
}

export function reopenMilestone(state: JourneyState, milestoneId: string): JourneyState {
  const current = getMilestoneProgress(state, milestoneId);
  const updated: MilestoneProgress = { ...current, status: 'in-progress', reopened: true };
  return { ...state, milestones: { ...state.milestones, [milestoneId]: updated } };
}

/* ------------------------------------------------------------------ */
/* Daily status                                                        */
/* ------------------------------------------------------------------ */

export function dayStatus(day: JourneyDay, state: JourneyState, exceptionalEvidence?: string): DailyStatus {
  const total = day.milestones.length;
  if (total === 0) return 'Completed';
  const progresses = day.milestones.map((m) => getMilestoneProgress(state, m.id));
  const completedCount = progresses.filter((p) => p.status === 'completed-awaiting' || p.status === 'mastered').length;
  const masteredCount = progresses.filter((p) => p.status === 'mastered').length;
  if (completedCount < total) return 'Incomplete';
  if (masteredCount < total) return 'Completed';
  const allEvidence = progresses.every((p) => p.evidence.trim().length > 0);
  const exceptional = (exceptionalEvidence ?? state.dailyExceptional[day.date] ?? '').trim().length > 0;
  if (exceptional && allEvidence) return 'Exceptional';
  if (allEvidence) return 'Mastered';
  return 'Proficient';
}

export function dayCompletionPercent(day: JourneyDay, state: JourneyState): number {
  const total = day.milestones.length;
  if (total === 0) return 100;
  const progresses = day.milestones.map((m) => getMilestoneProgress(state, m.id));
  const reqTotal = progresses.reduce((s, p) => s + Object.keys(p.requirements).length, 0);
  const reqDone = progresses.reduce((s, p) => s + Object.values(p.requirements).filter(Boolean).length, 0);
  if (reqTotal === 0) {
    const done = progresses.filter((p) => p.status !== 'not-started').length;
    return Math.round((done / total) * 100);
  }
  return Math.round((reqDone / reqTotal) * 100);
}

export function dayMilestoneCounts(day: JourneyDay, state: JourneyState): { completed: number; total: number; mastered: number } {
  const progresses = day.milestones.map((m) => getMilestoneProgress(state, m.id));
  return {
    completed: progresses.filter((p) => p.status === 'completed-awaiting' || p.status === 'mastered').length,
    total: day.milestones.length,
    mastered: progresses.filter((p) => p.status === 'mastered').length,
  };
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

export interface JourneyStats {
  semester: string;
  timeZone: string;
  totalDays: number;
  currentDayNumber: number;
  daysCompleted: number;
  daysMastered: number;
  daysExceptional: number;
  totalMilestones: number;
  completedMilestones: number;
  masteredMilestones: number;
  outstandingMilestones: number;
  overallProgress: number;
  streak: number;
}

export function computeStats(days: JourneyDay[], state: JourneyState, semester: string, timeZone: string, todayIsoDate: string): JourneyStats {
  let daysCompleted = 0;
  let daysMastered = 0;
  let daysExceptional = 0;
  let totalMilestones = 0;
  let completedMilestones = 0;
  let masteredMilestones = 0;
  for (const day of days) {
    totalMilestones += day.milestones.length;
    const st = dayStatus(day, state);
    const counts = dayMilestoneCounts(day, state);
    completedMilestones += counts.completed;
    masteredMilestones += counts.mastered;
    if (st === 'Completed' || st === 'Proficient' || st === 'Mastered' || st === 'Exceptional') {
      // a day is "completed" only when all milestones completed
      if (counts.completed === counts.total && counts.total > 0) daysCompleted += 1;
    }
    if (st === 'Mastered' || st === 'Exceptional') daysMastered += 1;
    if (st === 'Exceptional') daysExceptional += 1;
  }
  // current day: first day with date >= today, clamped
  let currentDayNumber = 1;
  if (days.length > 0) {
    const idx = days.findIndex((d) => d.date >= todayIsoDate);
    currentDayNumber = idx >= 0 ? days[idx].dayNumber : days[days.length - 1].dayNumber;
    if (currentDayNumber < 1) currentDayNumber = 1;
  }
  const overallProgress = totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;
  // streak: consecutive days (ending at or before today) where all milestones completed
  let streak = 0;
  const pastDays = days.filter((d) => d.date <= todayIsoDate).sort((a, b) => a.date.localeCompare(b.date));
  for (let i = pastDays.length - 1; i >= 0; i -= 1) {
    const d = pastDays[i];
    const counts = dayMilestoneCounts(d, state);
    if (counts.total > 0 && counts.completed === counts.total) streak += 1;
    else break;
  }
  return {
    semester,
    timeZone,
    totalDays: days.length,
    currentDayNumber,
    daysCompleted,
    daysMastered,
    daysExceptional,
    totalMilestones,
    completedMilestones,
    masteredMilestones,
    outstandingMilestones: totalMilestones - completedMilestones,
    overallProgress,
    streak,
  };
}

/* ------------------------------------------------------------------ */
/* Grouping calendar events into days                                   */
/* ------------------------------------------------------------------ */

export interface CalendarEventLike {
  uid: string;
  summary: string;
  description: string;
  start: string;
  end: string;
  allDay: boolean;
}

export function nairobiDateOf(iso: string): string {
  try {
    const dtf = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' });
    return dtf.format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function timeLabelOf(startIso: string, endIso: string, allDay: boolean): string {
  if (allDay) return 'All day';
  try {
    const opts: Intl.DateTimeFormatOptions = { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', hour12: false };
    const s = new Intl.DateTimeFormat('en-GB', opts).format(new Date(startIso));
    const e = new Intl.DateTimeFormat('en-GB', opts).format(new Date(endIso));
    return `${s}–${e}`;
  } catch {
    return '';
  }
}

export function groupEventsByDate(events: CalendarEventLike[], timeZone: string): { date: string; allDayEvents: CalendarEventLike[]; timedEvents: CalendarEventLike[] }[] {
  const map = new Map<string, { allDayEvents: CalendarEventLike[]; timedEvents: CalendarEventLike[] }>();
  for (const ev of events) {
    const date = nairobiDateOf(ev.start);
    if (!map.has(date)) map.set(date, { allDayEvents: [], timedEvents: [] });
    const bucket = map.get(date)!;
    if (ev.allDay) bucket.allDayEvents.push(ev);
    else bucket.timedEvents.push(ev);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, ...v }));
}

export function classifyEvent(summary: string): string {
  const s = String(summary || '').trim();
  if (/^Quant Research\b/i.test(s)) return 'research';
  if (/^Security Research\b/i.test(s)) return 'research';
  if (/^Weekly Research Review\b/i.test(s)) return 'review';
  if (/Weekly Objectives/i.test(s)) return 'planning';
  if (/\b(exam|midterm|quiz|final)\b/i.test(s)) return 'examination';
  if (/\b(lec|lecture|recitation|tutorial)\b/i.test(s)) return 'lecture';
  if (/\b(lab)\b/i.test(s)) return 'coursework';
  if (/\b(due|problem set|pset)\b/i.test(s)) return 'deadline';
  return 'coursework';
}

export function courseOf(summary: string): string | undefined {
  const m = /^([^—]+?)\s+—\s+/.exec(summary.trim());
  const c = m?.[1]?.trim();
  return c && c.length <= 30 ? c : undefined;
}

export function objectiveOf(description: string): string | null {
  const text = String(description || '').trim();
  if (!text) return null;
  const match = /^Objective:\s*(.+)$/m.exec(text);
  const line = (match ? match[1] : text.split(/\r?\n/, 1)[0]).trim();
  return line ? line.slice(0, 240) : null;
}

export function dedupeEvents(events: CalendarEventLike[]): CalendarEventLike[] {
  const seen = new Set<string>();
  const out: CalendarEventLike[] = [];
  for (const ev of events) {
    const key = `${ev.uid}|${ev.start}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ev);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Daily intellectual identity                                         */
/* ------------------------------------------------------------------ */

const THEMES: string[] = [
  'Precision before complexity. Understanding before execution.',
  'Measure twice, derive once.',
  'A model is only as honest as its assumptions.',
  'Clarity is a form of rigor.',
  'Every result carries the shape of its method.',
  'Small errors compound; small checks compound too.',
  'Independent verification is the price of trust.',
  'Understanding deepens when it is tested against failure.',
  'Discipline turns curiosity into knowledge.',
  'The simplest correct explanation is the hardest to find.',
  'Evidence, not effort, earns mastery.',
  'Question the premise before solving the problem.',
];

export function themeForDay(dayNumber: number, courses: string[]): string {
  // blend course-based selection with day number for variety
  const base = THEMES[dayNumber % THEMES.length];
  return base;
}

export function dayTitleFor(dayNumber: number, date: string, weeklyObjective?: string): string {
  if (weeklyObjective) {
    const m = /Week\s+(\d+)/i.exec(weeklyObjective);
    if (m) return `Week ${m[1]} · Day ${String(dayNumber).padStart(2, '0')}`;
  }
  return `Study Day ${String(dayNumber).padStart(2, '0')}`;
}
