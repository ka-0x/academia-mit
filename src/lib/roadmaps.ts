import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Career roadmap data. The two roadmaps are generated from the author's source
 * Markdown files by scripts/generate-roadmaps.py. Every block is kept in the
 * original order.
 */

export type RoadmapLevel = 'E' | 'C' | 'A' | 'S' | 'O';

export interface RoadmapBlock {
  type: 'p' | 'h2' | 'h3' | 'labeled' | 'labeled-list' | 'ul' | 'topics' | 'prereq' | 'why' | 'note' | string;
  label?: string;
  text?: string;
  items?: string[];
}

export interface RoadmapEntry {
  number: string;
  code: string | null;
  codeText: string | null;
  title: string;
  level: RoadmapLevel | null;
  kind: 'course' | 'area' | 'note';
  slug: string | null;
  group?: string;
  body: RoadmapBlock[];
}

export interface RoadmapStage {
  id: number;
  label: string;
  title: string;
  prose: RoadmapBlock[];
  entries: RoadmapEntry[];
}

export interface RoadmapTierItem {
  number: string;
  text: string;
  code: string | null;
  codeText: string | null;
  label: string;
  slug: string | null;
}

export interface RoadmapTier {
  heading: string;
  number: number;
  items: RoadmapTierItem[];
}

export interface RoadmapLegendItem {
  tag: RoadmapLevel;
  name: string;
  text: string;
}

export interface Roadmap {
  id: string;
  label: string;
  shortLabel: string;
  name: string;
  tagline: string;
  accent: string;
  title: string;
  subtitle: string;
  front: RoadmapBlock[];
  legend: RoadmapLegendItem[];
  stages: RoadmapStage[];
  final: {
    title: string;
    intro: RoadmapBlock[];
    tiers: RoadmapTier[];
    outro: RoadmapBlock[];
  };
}

export interface RoadmapAppearance {
  roadmapId: string;
  roadmapLabel: string;
  stageId: number;
  stageTitle: string;
  number: string;
  entry: RoadmapEntry;
}

export interface RoadmapSubject {
  slug: string;
  code: string;
  title: string;
  level: RoadmapLevel | null;
  roadmapId: string;
  roadmapLabel: string;
  primary: RoadmapAppearance;
  appearances: RoadmapAppearance[];
  prev: { slug: string; code: string; title: string } | null;
  next: { slug: string; code: string; title: string } | null;
}

export const LEVEL_NAMES: Record<RoadmapLevel, string> = {
  E: 'Essential',
  C: 'Core',
  A: 'Advanced',
  S: 'Specialization',
  O: 'Optional',
};

// Use a project-root path so the same code works from src/lib (dev) and from
// the bundled chunks in dist/ (build), the same way src/lib/site.ts does.
const DATA_FILE = fileURLToPath(new URL('../../src/data/roadmaps.json', import.meta.url));

let cache: Roadmap[] | null = null;

export function getRoadmaps(): Roadmap[] {
  if (!cache) {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as { roadmaps: Roadmap[] };
    cache = raw.roadmaps;
  }
  return cache;
}

export function getRoadmap(id: string): Roadmap | undefined {
  return getRoadmaps().find((roadmap) => roadmap.id === id);
}

export function roadmapEntries(roadmap: Roadmap): RoadmapEntry[] {
  return roadmap.stages.flatMap((stage) => stage.entries);
}

export function roadmapStats(roadmap: Roadmap) {
  const entries = roadmapEntries(roadmap);
  const codes = new Set(entries.filter((entry) => entry.kind === 'course' && entry.code).map((entry) => entry.code as string));
  return {
    stages: roadmap.stages.length,
    entries: entries.length,
    subjects: codes.size,
    areas: entries.filter((entry) => entry.kind === 'area').length,
    notes: entries.filter((entry) => entry.kind === 'note').length,
    tierItems: roadmap.final.tiers.reduce((total, tier) => total + tier.items.length, 0),
  };
}

/** Map of slug -> subject, built from every roadmap entry that has a single MIT code. */
export function getRoadmapSubjects(): Map<string, RoadmapSubject> {
  const map = new Map<string, RoadmapSubject>();
  const order: string[] = [];

  for (const roadmap of getRoadmaps()) {
    for (const stage of roadmap.stages) {
      for (const entry of stage.entries) {
        if (entry.kind !== 'course' || !entry.code || !entry.slug) continue;
        const appearance: RoadmapAppearance = {
          roadmapId: roadmap.id,
          roadmapLabel: roadmap.label,
          stageId: stage.id,
          stageTitle: stage.title,
          number: entry.number,
          entry,
        };
        const existing = map.get(entry.slug);
        if (existing) {
          existing.appearances.push(appearance);
          continue;
        }
        map.set(entry.slug, {
          slug: entry.slug,
          code: entry.code,
          title: entry.title,
          level: entry.level,
          roadmapId: roadmap.id,
          roadmapLabel: roadmap.label,
          primary: appearance,
          appearances: [appearance],
          prev: null,
          next: null,
        });
        order.push(entry.slug);
      }
    }
  }

  // Previous / next subject links follow roadmap order (first appearance only).
  const positions = order.map((slug) => map.get(slug) as RoadmapSubject);
  for (let index = 0; index < positions.length; index += 1) {
    const prev = positions[index - 1];
    const next = positions[index + 1];
    positions[index].prev = prev ? { slug: prev.slug, code: prev.code, title: prev.title } : null;
    positions[index].next = next ? { slug: next.slug, code: next.code, title: next.title } : null;
  }

  return map;
}

export function roadmapSubjectPath(slug: string): string {
  return `/roadmap/${slug}`;
}

export function stageAnchor(roadmapId: string, stageId: number): string {
  return `roadmap-${roadmapId}-stage-${stageId}`;
}

/** Escape HTML entities and render **bold** markers. Used with set:html on authored roadmap text. */
export function inline(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

export function isLegendItem(text: string): boolean {
  return /^\[[ECASO]\]\s+.+?\s+—\s+.+$/.test(text);
}

export function firstBlock(entry: RoadmapEntry, type: string): RoadmapBlock | undefined {
  return entry.body.find((block) => block.type === type);
}

export function entryTopics(entry: RoadmapEntry): string[] {
  return entry.body.filter((block) => block.type === 'topics' || block.type === 'ul').flatMap((block) => block.items ?? []);
}

export function entrySummary(entry: RoadmapEntry, max = 220): string {
  const why = firstBlock(entry, 'why')?.text;
  if (why) return why.length > max ? `${why.slice(0, max - 1).trimEnd()}…` : why;
  const p = firstBlock(entry, 'p')?.text;
  if (p) return p.length > max ? `${p.slice(0, max - 1).trimEnd()}…` : p;
  const topics = entryTopics(entry);
  if (topics.length) return topics.slice(0, 4).join(', ');
  return entry.title;
}
