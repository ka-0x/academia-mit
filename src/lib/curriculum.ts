import { getCollection } from 'astro:content';
import { buildGraph, courseLookup, identityOf } from './curriculum-graph';

// Re-exported for server code. Client islands import from curriculum-graph directly.
export { buildGraph, courseLookup, identityOf };

export const TRACK_ORDER = ['6-3', '6-5', '17', '18'] as const;
export type TrackSlug = (typeof TRACK_ORDER)[number];
export type TrackFilter = 'all' | TrackSlug;
export type CourseStatus = 'not-started' | 'in-progress' | 'completed' | 'paused';
export type LevelTag = 'E' | 'C' | 'A' | 'S' | 'O';

export const LEVELS: LevelTag[] = ['E', 'C', 'A', 'S', 'O'];
export const LEVEL_NAMES: Record<LevelTag, string> = {
  E: 'Essential',
  C: 'Core',
  A: 'Advanced',
  S: 'Specialization',
  O: 'Optional',
};
export const STATUSES: CourseStatus[] = ['in-progress', 'completed', 'paused', 'not-started'];
export const STATUS_LABELS: Record<CourseStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
  paused: 'Paused',
};

export interface Alias {
  code: string;
  title: string;
  note?: string;
}

export interface Resource {
  type: string;
  url: string;
  label?: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  kind: 'course' | 'area';
  level: LevelTag;
  status: CourseStatus;
  startedOn?: string | null;
  completedOn?: string | null;
  hoursLogged: number;
  tier: number | null;
  stageId: number;
  stages: number[];
  prerequisites: string[];
  prerequisiteText: string;
  corequisiteText: string;
  aliases: Alias[];
  topics: string[];
  why: string;
  notes?: string;
  resources?: Resource[];
  problemSets?: { label: string; status: 'not-started' | 'in-progress' | 'completed'; date: string | null; link: string | null }[];
  reflections?: { date: string; text: string }[];
}

export interface ExplorerCourse extends Course {
  tracks: TrackSlug[];
  primaryStageByTrack: Partial<Record<TrackSlug, number>>;
  sourceId: string;
}

export interface Stage {
  id: number;
  title: string;
  summary: string;
  reviewCourses: string[];
  courses: Course[];
}

export interface TierItem {
  code: string;
  label: string;
  course: string | null;
  external: boolean;
}

export interface Tier {
  id: number;
  title: string;
  items: TierItem[];
}

export interface PrioritySelection {
  field: string;
  code: string;
  course: string | null;
  label: string;
  reason: string;
}

export interface PriorityRequired {
  code: string;
  label: string;
  course: string | null;
}

/** Field-based selection shown instead of tiers for tracks without a tier list (Course 17). */
export interface TrackPriorities {
  note: string;
  selectionTitle: string;
  selection: PrioritySelection[];
  required: PriorityRequired[];
  footnote: string;
}

export interface TrackData {
  track: TrackSlug;
  title: string;
  shortTitle: string;
  department: string;
  summary: string;
  mission: string;
  sourceNote: string;
  stages: Stage[];
  tiers: Record<string, Tier>;
  priorities: TrackPriorities | null;
}

export interface SourceTrackMeta {
  track: TrackSlug;
  title: string;
  shortTitle: string;
  department: string;
  summary: string;
  sourceNote: string;
  stages: { id: number; title: string; summary: string; reviewCourses: string[] }[];
  priorities: TrackPriorities | null;
}

export interface TierGroup {
  track: TrackSlug;
  title: string;
  tiers: Tier[];
}

export interface ViewData {
  track: TrackFilter;
  title: string;
  shortTitle: string;
  summary: string;
  sourceNote: string;
  courses: ExplorerCourse[];
  sourceTracks: SourceTrackMeta[];
  tierGroups: TierGroup[];
  /** Course IDs grouped by canonical identity for cross-track de-duplication. */
  counts: { total: number; completed: number; inProgress: number; paused: number; notStarted: number; hours: number };
}

export interface ProgressSummary {
  total: number;
  completed: number;
  inProgress: number;
  paused: number;
  notStarted: number;
  percent: number;
  hours: number;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export interface GraphData {
  nodes: ExplorerCourse[];
  edges: GraphEdge[];
  prerequisitesOf: Record<string, string[]>;
  unlocksOf: Record<string, string[]>;
}

export function trackBySlug(tracks: TrackData[], slug: TrackFilter): TrackData | undefined {
  return slug === 'all' ? undefined : tracks.find((track) => track.track === slug);
}

export function flattenCourses(track: TrackData): Course[] {
  return track.stages.flatMap((stage) => stage.courses);
}

export async function getTracks(): Promise<TrackData[]> {
  const entries = await getCollection('curriculum');
  const tracks = entries.map((entry) => {
    // Content collection validation has already passed. Normalize Dates to ISO strings.
    const data = JSON.parse(JSON.stringify(entry.data)) as TrackData;
    return data;
  });
  return tracks.sort((a, b) => TRACK_ORDER.indexOf(a.track) - TRACK_ORDER.indexOf(b.track));
}

export function courseIdentity(course: Course): string {
  return identityOf(course.code);
}

function preferredStatus(current: CourseStatus, next: CourseStatus): CourseStatus {
  const rank: Record<CourseStatus, number> = { completed: 4, 'in-progress': 3, paused: 2, 'not-started': 1 };
  return rank[next] > rank[current] ? next : current;
}

export function buildViewData(tracks: TrackData[], filter: TrackFilter): ViewData {
  const selected = filter === 'all' ? tracks : tracks.filter((track) => track.track === filter);
  const byIdentity = new Map<string, ExplorerCourse>();
  const order: string[] = [];

  for (const track of selected) {
    const seenInTrack = new Set<string>();
    for (const stage of track.stages) {
      for (const course of stage.courses) {
        const identity = courseIdentity(course);
        if (seenInTrack.has(identity)) continue;
        seenInTrack.add(identity);
        const existing = byIdentity.get(identity);
        if (!existing) {
          const merged: ExplorerCourse = {
            ...course,
            tracks: [track.track],
            primaryStageByTrack: { [track.track]: stage.id },
            sourceId: course.id,
          };
          byIdentity.set(identity, merged);
          order.push(identity);
          continue;
        }
        if (!existing.tracks.includes(track.track)) existing.tracks.push(track.track);
        existing.primaryStageByTrack[track.track] = stage.id;
        existing.stages = Array.from(new Set([...existing.stages, ...course.stages])).sort((a, b) => a - b);
        existing.stageId = Math.min(existing.stageId, stage.id);
        existing.status = preferredStatus(existing.status, course.status);
        existing.hoursLogged = Math.max(existing.hoursLogged, course.hoursLogged);
        existing.startedOn = existing.startedOn ?? course.startedOn;
        existing.completedOn = existing.completedOn ?? course.completedOn;
        if (existing.tier === null || (course.tier !== null && course.tier < existing.tier)) existing.tier = course.tier;
        if (!existing.why && course.why) existing.why = course.why;
        if (!existing.prerequisiteText && course.prerequisiteText) existing.prerequisiteText = course.prerequisiteText;
        if (!existing.corequisiteText && course.corequisiteText) existing.corequisiteText = course.corequisiteText;
        for (const prereq of course.prerequisites) {
          if (!existing.prerequisites.includes(prereq)) existing.prerequisites.push(prereq);
        }
        for (const topic of course.topics) {
          if (!existing.topics.includes(topic)) existing.topics.push(topic);
        }
        for (const alias of course.aliases) {
          if (!existing.aliases.some((item) => identityOf(item.code) === identityOf(alias.code))) {
            existing.aliases.push(alias);
          }
        }
        for (const resource of course.resources ?? []) {
          if (!(existing.resources ?? []).some((item) => item.url === resource.url)) {
            if (!existing.resources) existing.resources = [];
            existing.resources.push(resource);
          }
        }
      }
    }
  }

  const courses = order.map((identity) => byIdentity.get(identity)!);

  // The explorer never reads these fields, so drop them from the client payload.
  for (const course of courses) {
    delete (course as { startedOn?: unknown }).startedOn;
    delete (course as { completedOn?: unknown }).completedOn;
    delete (course as { notes?: unknown }).notes;
    delete (course as { resources?: unknown }).resources;
    delete (course as { problemSets?: unknown }).problemSets;
    delete (course as { reflections?: unknown }).reflections;
  }

  const sourceTracks: SourceTrackMeta[] = selected.map((track) => ({
    track: track.track,
    title: track.title,
    shortTitle: track.shortTitle,
    department: track.department,
    summary: track.summary,
    sourceNote: track.sourceNote,
          stages: track.stages.map((stage) => ({
        id: stage.id,
        title: stage.title,
        summary: stage.summary,
        reviewCourses: stage.reviewCourses,
      })),
      priorities: track.priorities ?? null,
    }));

  const tierGroups: TierGroup[] = selected.map((track) => ({
    track: track.track,
    title: track.shortTitle,
    tiers: Object.values(track.tiers).sort((a, b) => a.id - b.id),
  }));

  const single = selected.length === 1 ? selected[0] : undefined;
  return {
    track: filter,
    title: single ? single.title : 'All four curricula',
    shortTitle: single ? single.shortTitle : 'All tracks',
    summary: single
      ? single.summary
      : 'One view of MIT Course 6-3, 6-5, 17 and 18. Shared and cross-listed subjects appear once and keep every alias.',
    sourceNote: single
      ? single.sourceNote
      : 'Combined view. The four source roadmaps are kept separate on their track pages; progress here counts each unique subject once.',
    courses,
    sourceTracks,
    tierGroups,
    counts: countCourses(courses),
  };
}

export function countCourses(courses: Course[]) {
  const completed = courses.filter((course) => course.status === 'completed').length;
  const inProgress = courses.filter((course) => course.status === 'in-progress').length;
  const paused = courses.filter((course) => course.status === 'paused').length;
  return {
    total: courses.length,
    completed,
    inProgress,
    paused,
    notStarted: courses.length - completed - inProgress - paused,
    hours: courses.reduce((sum, course) => sum + (course.hoursLogged || 0), 0),
  };
}

export function progressOf(courses: Course[]): ProgressSummary {
  const counts = countCourses(courses);
  return {
    ...counts,
    percent: counts.total === 0 ? 0 : Math.round((counts.completed / counts.total) * 100),
  };
}

/** Return prerequisite and unlock courses for a subject page. */
export function relationsFor(courseId: string, courses: Course[]) {
  const lookup = courseLookup(courses);
  const course = courses.find((item) => item.id === courseId);
  if (!course) return { prerequisites: [], unlocks: [], unresolved: [] as string[] };
  const prerequisites: Course[] = [];
  const unresolved: string[] = [];
  for (const code of course.prerequisites) {
    const found = lookup.get(identityOf(code));
    if (found && found.id !== course.id) {
      if (!prerequisites.some((item) => item.id === found.id)) prerequisites.push(found);
    } else if (!found) {
      unresolved.push(code);
    }
  }
  const unlocks = courses.filter((other) => other.id !== course.id && other.prerequisites.some((code) => identityOf(code) === identityOf(course.code)));
  return { prerequisites, unlocks, unresolved };
}

export function levelsBreakdown(courses: Course[]): { level: LevelTag; total: number; completed: number; inProgress: number }[] {
  return LEVELS.map((level) => {
    const subset = courses.filter((course) => course.level === level);
    return {
      level,
      total: subset.length,
      completed: subset.filter((course) => course.status === 'completed').length,
      inProgress: subset.filter((course) => course.status === 'in-progress').length,
    };
  });
}

export function countStatusesByStage(courses: ExplorerCourse[], track: TrackSlug, stageId: number): ProgressSummary {
  const subset = courses.filter((course) => course.tracks.includes(track) && course.primaryStageByTrack[track] === stageId);
  const counts = countCourses(subset);
  return { ...counts, percent: counts.total === 0 ? 0 : Math.round((counts.completed / counts.total) * 100) };
}

export function normalizeFilter(value: string | null): TrackFilter {
  return value === '6-3' || value === '6-5' || value === '17' || value === '18' ? value : 'all';
}
