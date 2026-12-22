/**
 * Shared types for the 3D prerequisite mindmap. No Node imports, so both the
 * build and the browser bundle can use it.
 */

export type MindmapLevel = 'E' | 'C' | 'A' | 'S' | 'O';

export interface MindmapRoadmapRef {
  id: string;
  label: string;
  stage: number;
  stageTitle: string;
}

export interface MindmapNode {
  id: string;
  code: string;
  title: string;
  slug: string;
  level: MindmapLevel;
  roadmaps: MindmapRoadmapRef[];
  why: string;
  prereqNote: string;
  topics: string[];
  /** MIT units such as "3-0-9", when the catalog snapshot has them. */
  units: string | null;
  rating: number | null;
  instructors: string[];
  /** Earliest stage across appearances (0-11). Controls the layout shell. */
  depth: number;
}

export interface MindmapEdge {
  source: string;
  target: string;
  /** Mentioned in the roadmap prerequisite notes. */
  roadmap: boolean;
  /** Listed in the MIT catalog (FireRoad prerequisites). */
  catalog: boolean;
}

export interface MindmapGraph {
  nodes: MindmapNode[];
  edges: MindmapEdge[];
  stats: {
    subjects: number;
    edges: number;
    roadmapEdges: number;
    catalogEdges: number;
    bothEdges: number;
  };
}

export const MINDMAP_LEVELS: MindmapLevel[] = ['E', 'C', 'A', 'S', 'O'];

export const MINDMAP_LEVEL_NAMES: Record<MindmapLevel, string> = {
  E: 'Essential',
  C: 'Core',
  A: 'Advanced',
  S: 'Specialization',
  O: 'Optional',
};
