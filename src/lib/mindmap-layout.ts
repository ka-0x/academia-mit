/**
 * Lightweight 3D force layout for the prerequisite mindmap. No dependencies:
 * ~150 nodes settle in a few milliseconds per step. The component runs the
 * first ~70 steps live (the graph gently settles on screen) and, for reduced
 * motion, settles everything before the first paint.
 */
import type { MindmapEdge, MindmapNode } from './mindmap';

export interface LayoutNode {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Preferred distance from the centre, set by the subject's earliest stage. */
  targetR: number;
  /** Draw radius in world units, larger for hub subjects. */
  size: number;
  degree: number;
}

interface Link {
  a: number;
  b: number;
}

export interface LayoutState {
  nodes: LayoutNode[];
  index: Record<string, number>;
  links: Link[];
  alpha: number;
}

const REPULSION = 190;
const SPRING = 0.055;
const SPRING_LENGTH = 17;
const RADIAL_PULL = 0.028;
const DAMPING = 0.84;
const MIN_DISTANCE_SQ = 6;

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createLayout(nodes: MindmapNode[], edges: MindmapEdge[]): LayoutState {
  const random = mulberry32(0x5eed2026);
  const index: Record<string, number> = {};
  const degree = new Map<string, number>();
  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
  }

  const layoutNodes: LayoutNode[] = nodes.map((node, i) => {
    index[node.id] = i;
    const inSix = node.roadmaps.some((item) => item.id === 'course-6');
    const inEighteen = node.roadmaps.some((item) => item.id === 'course-18');
    const shared = inSix && inEighteen;
    const targetR = 15 + node.depth * 4.4;
    // Course 6 subjects start on the east side, Course 18 on the west; shared ones anywhere.
    const baseAngle = shared ? random() * Math.PI * 2 : inSix ? 0 : Math.PI;
    const angle = baseAngle + (random() - 0.5) * 2.4;
    const spread = 10 + node.depth * 1.9;
    const y = (random() - 0.5) * spread;
    const ring = Math.sqrt(Math.max(4, targetR * targetR - y * y * 0.6));
    const deg = degree.get(node.id) ?? 0;
    return {
      id: node.id,
      x: Math.cos(angle) * ring,
      y,
      z: Math.sin(angle) * ring,
      vx: 0,
      vy: 0,
      vz: 0,
      targetR,
      size: 2 + Math.sqrt(deg) * 0.5,
      degree: deg,
    };
  });

  const links: Link[] = [];
  for (const edge of edges) {
    const a = index[edge.source];
    const b = index[edge.target];
    if (a === undefined || b === undefined) continue;
    links.push({ a, b });
  }

  return { nodes: layoutNodes, index, links, alpha: 1 };
}

/** One simulation step. `alpha` scales every force, so the layout cools down smoothly. */
export function stepLayout(state: LayoutState): void {
  const { nodes, links } = state;
  const n = nodes.length;
  const alpha = state.alpha;

  // Pairwise repulsion keeps subjects apart in all three dimensions.
  for (let i = 0; i < n; i += 1) {
    const a = nodes[i];
    for (let j = i + 1; j < n; j += 1) {
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dz = b.z - a.z;
      let distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < 0.01) {
        dx = (i % 2 === 0 ? 1 : -1) * 0.5;
        dy = 0.4;
        dz = 0.3;
        distSq = dx * dx + dy * dy + dz * dz;
      }
      const clamped = Math.max(distSq, MIN_DISTANCE_SQ);
      const force = (REPULSION * alpha) / clamped;
      const f = force / Math.sqrt(distSq);
      a.vx -= dx * f;
      a.vy -= dy * f;
      a.vz -= dz * f;
      b.vx += dx * f;
      b.vy += dy * f;
      b.vz += dz * f;
    }
  }

  // Springs pull prerequisite pairs toward a comfortable reading distance.
  for (const { a: ia, b: ib } of links) {
    const a = nodes[ia];
    const b = nodes[ib];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
    const force = ((dist - SPRING_LENGTH) / dist) * SPRING * alpha;
    a.vx += dx * force;
    a.vy += dy * force;
    a.vz += dz * force;
    b.vx -= dx * force;
    b.vy -= dy * force;
    b.vz -= dz * force;
  }

  // Stage shells: earlier subjects sit nearer the centre, later ones further out.
  for (const node of nodes) {
    const dist = Math.sqrt(node.x * node.x + node.y * node.y + node.z * node.z) || 0.001;
    const pull = ((node.targetR - dist) / dist) * RADIAL_PULL * alpha;
    node.vx += node.x * pull;
    node.vy += node.y * pull;
    node.vz += node.z * pull;
    // Keep the cloud loosely centred and slightly flattened vertically.
    node.vy -= node.y * 0.012 * alpha;
    node.vx -= node.x * 0.004 * alpha;
    node.vz -= node.z * 0.004 * alpha;
  }

  for (const node of nodes) {
    node.vx *= DAMPING;
    node.vy *= DAMPING;
    node.vz *= DAMPING;
    node.x += node.vx;
    node.y += node.vy;
    node.z += node.vz;
  }
}

/** Run the layout to rest before drawing (used when motion is reduced, and in tests). */
export function settleLayout(state: LayoutState, steps = 240): void {
  for (let i = 0; i < steps; i += 1) {
    state.alpha = Math.max(0.02, state.alpha * 0.985);
    stepLayout(state);
  }
  state.alpha = 0;
}
