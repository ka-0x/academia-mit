import { getRoadmaps } from './roadmaps';
import { getMitSnapshot } from './mit-snapshot';
import { fireRoadFor, formatRating, unitString } from './mit-subjects';
import type { MindmapEdge, MindmapGraph, MindmapLevel, MindmapNode, MindmapRoadmapRef } from './mindmap';

/**
 * Builds the 3D prerequisite graph for the Career Roadmaps (Course 6 + Course 18).
 *
 * Nodes: every coded subject in the two roadmaps (154 at the time of writing).
 * Edges: two public sources, merged per pair:
 *   - roadmap  the subject's "Prerequisite" note names another roadmap subject
 *   - catalog  the MIT catalog (FireRoad `prerequisites`) lists another roadmap subject
 * GIR tokens (CAL1, CAL2, PHY1, PHY2) map to the roadmap subjects that cover them.
 */

const GIR_TO_CODE: Record<string, string> = {
  'GIR:CAL1': '18.01',
  'GIR:CAL2': '18.02',
  'GIR:PHY1': '8.01',
  'GIR:PHY2': '8.02',
};

const TOKEN_PATTERN = /GIR:[A-Z0-9]+|(?<![0-9A-Za-z.])\d{1,2}\.[0-9A-Z]{1,6}J?(?![0-9A-Za-z])/g;

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** Roadmap subject codes mentioned in a piece of text (roadmap note or catalog prereq string). */
export function codesInText(text: string, known: Map<string, string>): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const token = match[0];
    const mapped = GIR_TO_CODE[token.toUpperCase()] ?? token;
    const canonical = known.get(mapped.toUpperCase());
    if (canonical) found.add(canonical);
  }
  return [...found];
}

let cache: MindmapGraph | null = null;

export function getRoadmapGraph(): MindmapGraph {
  if (cache) return cache;

  const roadmaps = getRoadmaps();
  const snapshot = getMitSnapshot();

  interface Appearance {
    roadmap: { id: string; label: string };
    stage: { id: number; title: string };
    entry: { title: string; slug: string | null; level: string | null; body: { type: string; text?: string; items?: string[] }[] };
  }

  const appearances = new Map<string, Appearance[]>();
  for (const roadmap of roadmaps) {
    for (const stage of roadmap.stages) {
      for (const entry of stage.entries) {
        if (entry.kind !== 'course' || !entry.code || !entry.slug) continue;
        const list = appearances.get(entry.code) ?? [];
        list.push({
          roadmap: { id: roadmap.id, label: roadmap.label },
          stage: { id: stage.id, title: stage.title },
          entry: { title: entry.title, slug: entry.slug, level: entry.level, body: entry.body },
        });
        appearances.set(entry.code, list);
      }
    }
  }

  const known = new Map<string, string>();
  for (const code of appearances.keys()) known.set(code.toUpperCase(), code);

  const nodes: MindmapNode[] = [];
  for (const [code, list] of appearances) {
    const first = list[0];
    const roadmapRefs: MindmapRoadmapRef[] = [];
    const seenRoadmaps = new Set<string>();
    let depth = 99;
    let why = '';
    let prereqNote = '';
    const topics = new Set<string>();

    for (const item of list) {
      depth = Math.min(depth, item.stage.id);
      if (!seenRoadmaps.has(item.roadmap.id)) {
        seenRoadmaps.add(item.roadmap.id);
        roadmapRefs.push({
          id: item.roadmap.id,
          label: item.roadmap.label,
          stage: item.stage.id,
          stageTitle: item.stage.title,
        });
      }
      for (const block of item.entry.body) {
        if (block.type === 'why' && block.text && block.text.length > why.length) why = block.text;
        if (block.type === 'prereq' && block.text && block.text.length > prereqNote.length) prereqNote = block.text;
        if ((block.type === 'topics' || block.type === 'ul') && block.items) {
          for (const topic of block.items) topics.add(topic);
        }
      }
    }

    const fr = fireRoadFor(snapshot, code);
    nodes.push({
      id: code,
      code,
      title: first.entry.title,
      slug: first.entry.slug as string,
      level: (first.entry.level ?? 'O') as MindmapLevel,
      roadmaps: roadmapRefs,
      why: clip(why, 280),
      prereqNote: clip(prereqNote, 260),
      topics: [...topics].slice(0, 8),
      units: fr ? unitString(fr.lecture_units, fr.lab_units, fr.preparation_units) : null,
      rating: fr?.rating ?? null,
      instructors: Array.isArray(fr?.instructors) ? fr.instructors.slice(0, 4) : [],
      depth: depth === 99 ? 0 : depth,
    });
  }
  nodes.sort((a, b) => a.depth - b.depth || a.code.localeCompare(b.code, undefined, { numeric: true }));

  const edgeMap = new Map<string, MindmapEdge>();
  const addEdge = (source: string, target: string, kind: 'roadmap' | 'catalog') => {
    if (source === target) return;
    const key = `${source}->${target}`;
    const edge = edgeMap.get(key) ?? { source, target, roadmap: false, catalog: false };
    edge[kind] = true;
    edgeMap.set(key, edge);
  };

  for (const [code, list] of appearances) {
    for (const item of list) {
      const note = item.entry.body
        .filter((block) => block.type === 'prereq')
        .map((block) => block.text ?? '')
        .join(' ');
      for (const prereq of codesInText(note, known)) addEdge(prereq, code, 'roadmap');
    }
  }

  for (const code of appearances.keys()) {
    const fr = fireRoadFor(snapshot, code);
    if (fr?.prerequisites) {
      for (const prereq of codesInText(fr.prerequisites, known)) addEdge(prereq, code, 'catalog');
    }
  }

  const edges = [...edgeMap.values()].sort(
    (a, b) => a.source.localeCompare(b.source, undefined, { numeric: true }) || a.target.localeCompare(b.target, undefined, { numeric: true }),
  );

  cache = {
    nodes,
    edges,
    stats: {
      subjects: nodes.length,
      edges: edges.length,
      roadmapEdges: edges.filter((edge) => edge.roadmap).length,
      catalogEdges: edges.filter((edge) => edge.catalog).length,
      bothEdges: edges.filter((edge) => edge.roadmap && edge.catalog).length,
    },
  };
  return cache;
}

/** Small helpers for the panel facts, kept next to the graph builder. */
export { formatRating };
