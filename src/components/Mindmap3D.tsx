import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { MindmapGraph, MindmapNode } from '../lib/mindmap';
import { MINDMAP_LEVELS, MINDMAP_LEVEL_NAMES } from '../lib/mindmap';
import { createLayout, settleLayout, stepLayout, type LayoutState } from '../lib/mindmap-layout';

interface Props {
  graph: MindmapGraph;
  /** Site base path (for links to the roadmap subject pages). */
  base: string;
}

interface Projection {
  index: number;
  node: MindmapNode;
  sx: number;
  sy: number;
  r: number;
  zc: number;
  fade: number;
}

interface Camera {
  yaw: number;
  pitch: number;
  distance: number;
  panX: number;
  panY: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  goalDistance: number;
  goalX: number;
  goalY: number;
  goalZ: number;
}

interface Palette {
  text: string;
  muted: string;
  bg: string;
  white: string;
  gold: string;
  blue: string;
  levels: Record<string, string>;
}

interface DragState {
  pointers: Map<number, { x: number; y: number }>;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
  pan: boolean;
  pinch: number | null;
}

type RoadmapFilter = 'all' | 'course-6' | 'course-18';

const TAU = Math.PI * 2;
const HOME = { yaw: 0.62, pitch: 0.3, distance: 262 };
const MIN_DISTANCE = 70;
const MAX_DISTANCE = 640;
const LEVEL_LABEL: Record<string, string> = MINDMAP_LEVEL_NAMES;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function joinBase(base: string, path: string): string {
  return `${base}${path}` || '/';
}

function hexToRgba(color: string, alpha: number): string {
  const hex = color.trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const raw = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1];
  const num = Number.parseInt(raw, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    text: pick('--text', '#f0eee8'),
    muted: pick('--muted', '#b3b0a7'),
    bg: pick('--bg', '#0b0b0c'),
    white: pick('--heading', '#f7f5ef'),
    gold: pick('--gold', '#f2c230'),
    blue: pick('--level-c', '#7fb5e6'),
    levels: {
      E: pick('--level-e', '#f2c230'),
      C: pick('--level-c', '#7fb5e6'),
      A: pick('--level-a', '#d4a3ef'),
      S: pick('--level-s', '#7bcb98'),
      O: pick('--level-o', '#aaa79f'),
    },
  };
}

function defaultCamera(): Camera {
  return {
    yaw: HOME.yaw,
    pitch: HOME.pitch,
    distance: HOME.distance,
    panX: 0,
    panY: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    goalDistance: HOME.distance,
    goalX: 0,
    goalY: 0,
    goalZ: 0,
  };
}

export default function Mindmap3D({ graph, base }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layoutRef = useRef<LayoutState | null>(null);
  if (!layoutRef.current) layoutRef.current = createLayout(graph.nodes, graph.edges);

  const cameraRef = useRef<Camera>(defaultCamera());
  const paletteRef = useRef<Palette | null>(null);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const projectionsRef = useRef<Projection[]>([]);
  const dirtyRef = useRef(true);
  const drawRef = useRef<() => void>(() => {});
  const simActiveRef = useRef(layoutRef.current.alpha > 0);
  const reducedRef = useRef(false);
  const hoverRef = useRef<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  const filterRef = useRef<RoadmapFilter>('all');
  const dragRef = useRef<DragState>({ pointers: new Map(), startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false, pan: false, pinch: null });

  const [hoverId, setHoverId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [roadmapFilter, setRoadmapFilter] = useState<RoadmapFilter>('all');
  const [settling, setSettling] = useState(!reducedRef.current && simActiveRef.current);

  const nodeById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);

  const { prereqsOf, unlocksOf } = useMemo(() => {
    const prereqs: Record<string, string[]> = {};
    const unlocks: Record<string, string[]> = {};
    for (const node of graph.nodes) {
      prereqs[node.id] = [];
      unlocks[node.id] = [];
    }
    for (const edge of graph.edges) {
      if (!prereqs[edge.target] || !unlocks[edge.source]) continue;
      prereqs[edge.target].push(edge.source);
      unlocks[edge.source].push(edge.target);
    }
    const byCode = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
    for (const list of Object.values(prereqs)) list.sort(byCode);
    for (const list of Object.values(unlocks)) list.sort(byCode);
    return { prereqsOf: prereqs, unlocksOf: unlocks };
  }, [graph]);

  // All downstream unlocks (direct + indirect) for every subject.
  const downstream = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const node of graph.nodes) {
      const seen = new Set<string>();
      const stack = [...(unlocksOf[node.id] ?? [])];
      while (stack.length > 0) {
        const next = stack.pop() as string;
        if (next === node.id || seen.has(next)) continue;
        seen.add(next);
        for (const more of unlocksOf[next] ?? []) if (more !== node.id && !seen.has(more)) stack.push(more);
      }
      counts[node.id] = seen.size;
    }
    return counts;
  }, [graph.nodes, unlocksOf]);

  const hubs = useMemo(() => {
    const degree = (id: string) => (prereqsOf[id]?.length ?? 0) + (unlocksOf[id]?.length ?? 0);
    return [...graph.nodes].sort((a, b) => degree(b.id) - degree(a.id) || a.code.localeCompare(b.code, undefined, { numeric: true })).slice(0, 6);
  }, [graph.nodes, prereqsOf, unlocksOf]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const terms = needle.split(/\s+/);
    return graph.nodes
      .filter((node) => {
        const haystack = `${node.code} ${node.title}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
      .slice(0, 8);
  }, [graph.nodes, query]);

  const activeId = hoverId ?? selectedId;
  const activeNode = activeId ? nodeById.get(activeId) : undefined;
  const activePrereqs = activeNode ? (prereqsOf[activeNode.id] ?? []).map((id) => nodeById.get(id)).filter((node): node is MindmapNode => Boolean(node)) : [];
  const activeUnlocks = activeNode ? (unlocksOf[activeNode.id] ?? []).map((id) => nodeById.get(id)).filter((node): node is MindmapNode => Boolean(node)) : [];
  const selectedNode = selectedId ? nodeById.get(selectedId) : undefined;

  const nodeMatchesFilter = (node: MindmapNode) => filterRef.current === 'all' || node.roadmaps.some((item) => item.id === filterRef.current);

  /* ---------------------------------------------------------------------- */
  /* Drawing                                                                */
  /* ---------------------------------------------------------------------- */
  const draw = () => {
    const canvas = canvasRef.current;
    const palette = paletteRef.current;
    const layout = layoutRef.current;
    if (!canvas || !palette || !layout) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const { width, height, dpr } = sizeRef.current;
    if (width === 0 || height === 0) return;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

    const cam = cameraRef.current;
    const focal = Math.min(width, height) * 0.95;
    const cx = width / 2 + cam.panX;
    const cy = height / 2 + cam.panY;
    const cosYaw = Math.cos(cam.yaw);
    const sinYaw = Math.sin(cam.yaw);
    const cosPitch = Math.cos(cam.pitch);
    const sinPitch = Math.sin(cam.pitch);

    const projections: Projection[] = [];
    const byId = new Map<string, Projection>();
    for (let i = 0; i < layout.nodes.length; i += 1) {
      const item = layout.nodes[i];
      const node = nodeById.get(item.id);
      if (!node) continue;
      const px = item.x - cam.targetX;
      const py = item.y - cam.targetY;
      const pz = item.z - cam.targetZ;
      const x1 = px * cosYaw - pz * sinYaw;
      const z1 = px * sinYaw + pz * cosYaw;
      const y2 = py * cosPitch - z1 * sinPitch;
      const z2 = py * sinPitch + z1 * cosPitch;
      const zc = z2 + cam.distance;
      if (zc <= 8) continue;
      const scale = focal / zc;
      const sx = cx + x1 * scale;
      const sy = cy - y2 * scale;
      const r = Math.max(1.8, item.size * scale);
      const fade = clamp(0.55 + (cam.distance - zc) / (cam.distance * 1.5), 0.35, 1);
      const projection: Projection = { index: i, node, sx, sy, r, zc, fade };
      projections.push(projection);
      byId.set(node.id, projection);
    }
    projectionsRef.current = projections;

    const hover = hoverRef.current;
    const selected = selectedRef.current;
    const currentId = hover ?? selected;
    const currentPrereqs = currentId ? new Set(prereqsOf[currentId] ?? []) : null;
    const currentUnlocks = currentId ? new Set(unlocksOf[currentId] ?? []) : null;
    const filter = filterRef.current;

    // Edges first, so nodes always sit on top.
    context.lineCap = 'round';
    for (const edge of graph.edges) {
      const a = byId.get(edge.source);
      const b = byId.get(edge.target);
      if (!a || !b) continue;
      let alpha = 0.2 * Math.min(a.fade, b.fade);
      let color = palette.muted;
      let lineWidth = 1;
      if (currentId) {
        const isPrereqEdge = edge.target === currentId && currentPrereqs?.has(edge.source);
        const isUnlockEdge = edge.source === currentId && currentUnlocks?.has(edge.target);
        if (isPrereqEdge) {
          color = palette.gold;
          alpha = 0.95;
          lineWidth = 1.8;
        } else if (isUnlockEdge) {
          color = palette.blue;
          alpha = 0.95;
          lineWidth = 1.8;
        } else {
          alpha = 0.045;
          lineWidth = 0.7;
        }
      } else if (filter !== 'all') {
        alpha *= nodeMatchesFilter(a.node) && nodeMatchesFilter(b.node) ? 1 : 0.22;
      }
      context.globalAlpha = alpha;
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.beginPath();
      context.moveTo(a.sx, a.sy);
      context.lineTo(b.sx, b.sy);
      context.stroke();
    }

    // Nodes far to near.
    const ordered = [...projections].sort((a, b) => b.zc - a.zc);
    for (const p of ordered) {
      const node = p.node;
      const filteredOut = filter !== 'all' && !nodeMatchesFilter(node);
      let kind: 'active' | 'prereq' | 'unlock' | 'normal' = 'normal';
      if (currentId) {
        if (node.id === currentId) kind = 'active';
        else if (currentPrereqs?.has(node.id)) kind = 'prereq';
        else if (currentUnlocks?.has(node.id)) kind = 'unlock';
      }
      let alpha = 0.94;
      if (currentId) alpha = kind === 'normal' ? 0.11 : 1;
      if (filteredOut) alpha *= currentId ? 0.3 : 0.13;
      const baseColor = palette.levels[node.level] ?? palette.muted;

      if (kind !== 'normal') {
        const glowColor = kind === 'prereq' ? palette.gold : kind === 'unlock' ? palette.blue : baseColor;
        context.globalAlpha = 1;
        context.fillStyle = hexToRgba(glowColor, 0.22);
        context.beginPath();
        context.arc(p.sx, p.sy, p.r * 2.2, 0, TAU);
        context.fill();
      }

      context.globalAlpha = alpha;
      context.fillStyle = baseColor;
      context.beginPath();
      context.arc(p.sx, p.sy, p.r, 0, TAU);
      context.fill();

      if (kind !== 'normal' || p.fade > 0.8) {
        context.globalAlpha = alpha * 0.55;
        context.strokeStyle = kind === 'prereq' ? palette.gold : kind === 'unlock' ? palette.blue : palette.white;
        context.lineWidth = kind === 'normal' ? 0.7 : 1.6;
        context.beginPath();
        context.arc(p.sx, p.sy, p.r + (kind === 'normal' ? 1.2 : 2.4), 0, TAU);
        context.stroke();
      }
    }

    // Labels on top. Candidates are drawn in priority order and a label is skipped
    // when it would overlap one already placed, so the cloud stays readable.
    const labelFont = '"JetBrains Mono Variable", ui-monospace, monospace';
    const compact = width < 560;
    type LabelKind = 'active' | 'prereq' | 'unlock' | 'normal';
    const candidates: { p: Projection; kind: LabelKind; degree: number; priority: number }[] = [];
    for (const p of projections) {
      const node = p.node;
      let kind: LabelKind = 'normal';
      if (currentId) {
        if (node.id === currentId) kind = 'active';
        else if (currentPrereqs?.has(node.id)) kind = 'prereq';
        else if (currentUnlocks?.has(node.id)) kind = 'unlock';
      }
      const related = kind !== 'normal';
      if (filter !== 'all' && !nodeMatchesFilter(node) && !related) continue;
      const layoutNode = layout.nodes[p.index];
      const degree = layoutNode?.degree ?? 0;
      const zoom = p.r / Math.max(0.1, layoutNode?.size ?? 1);
      const show = currentId
        ? related
        : p.fade > 0.6 && (degree >= 8 || (zoom > (compact ? 3.4 : 3.2) && degree >= (compact ? 4 : 2)) || zoom > 4.6);
      if (!show) continue;
      const priority = kind === 'active' ? 0 : kind === 'prereq' ? 1 : kind === 'unlock' ? 2 : 3;
      candidates.push({ p, kind, degree, priority });
    }
    candidates.sort((a, b) => a.priority - b.priority || b.degree - a.degree || a.p.zc - b.p.zc);
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    for (const { p, kind } of candidates) {
      const node = p.node;
      const related = kind !== 'normal';
      const fontSize = Math.round(clamp(p.r * 1.75 + 6.5, 9.5, 13));
      context.font = `${related ? 650 : 500} ${fontSize}px ${labelFont}`;
      const textWidth = context.measureText(node.code).width;
      const y = p.sy + p.r + 3.5;
      const box = { x0: p.sx - textWidth / 2 - 2, x1: p.sx + textWidth / 2 + 2, y0: y - 1, y1: y + fontSize + 1 };
      const overlaps = placed.some((other) => !(box.x1 < other.x0 || box.x0 > other.x1 || box.y1 < other.y0 || box.y0 > other.y1));
      if (overlaps) continue;
      placed.push(box);
      context.textAlign = 'center';
      context.textBaseline = 'top';
      context.globalAlpha = 0.95;
      context.lineWidth = 3;
      context.strokeStyle = hexToRgba(palette.bg, 0.82);
      context.strokeText(node.code, p.sx, y);
      context.fillStyle = kind === 'prereq' ? palette.gold : kind === 'unlock' ? palette.blue : related ? palette.white : palette.text;
      context.fillText(node.code, p.sx, y);
    }
    context.globalAlpha = 1;
  };
  drawRef.current = draw;

  /* ---------------------------------------------------------------------- */
  /* Mount: size, palette, simulation loop                                  */
  /* ---------------------------------------------------------------------- */
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedRef.current = reduced.matches;
    const layout = layoutRef.current as LayoutState;
    if (reduced.matches) {
      settleLayout(layout);
      simActiveRef.current = false;
      setSettling(false);
    }

    paletteRef.current = readPalette();
    dirtyRef.current = true;

    // Canvas text does not reflow by itself once the web fonts arrive.
    const onFontsDone = () => {
      dirtyRef.current = true;
    };
    document.fonts?.ready.then(onFontsDone).catch(() => undefined);
    document.fonts?.addEventListener?.('loadingdone', onFontsDone);

    const themeObserver = new MutationObserver(() => {
      paletteRef.current = readPalette();
      dirtyRef.current = true;
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });

    const onReducedChange = () => {
      reducedRef.current = reduced.matches;
    };
    reduced.addEventListener?.('change', onReducedChange);

    let alive = true;
    let raf = 0;
    const tick = () => {
      if (!alive) return;
      let need = dirtyRef.current;
      if (simActiveRef.current && layout.alpha > 0.045) {
        stepLayout(layout);
        layout.alpha *= 0.955;
        need = true;
        if (layout.alpha <= 0.045) {
          layout.alpha = 0;
          simActiveRef.current = false;
          setSettling(false);
        }
      }
      const cam = cameraRef.current;
      const ease = reducedRef.current ? 1 : 0.16;
      const approach = (current: number, goal: number) => {
        const diff = goal - current;
        if (Math.abs(diff) < 0.03) return goal;
        need = true;
        return current + diff * ease;
      };
      cam.distance = approach(cam.distance, cam.goalDistance);
      cam.targetX = approach(cam.targetX, cam.goalX);
      cam.targetY = approach(cam.targetY, cam.goalY);
      cam.targetZ = approach(cam.targetZ, cam.goalZ);
      if (need) {
        dirtyRef.current = false;
        drawRef.current();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      themeObserver.disconnect();
      document.fonts?.removeEventListener?.('loadingdone', onFontsDone);
      reduced.removeEventListener?.('change', onReducedChange);
    };
  }, []);

  /* Canvas size follows the stage element. */
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    let fitted = false;
    const apply = () => {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(200, Math.round(rect.width));
      const height = Math.max(240, Math.round(rect.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      sizeRef.current = { width, height, dpr };
      // Narrow screens get a slightly wider home view so the whole cloud fits.
      if (!fitted) {
        fitted = true;
        const cam = cameraRef.current;
        cam.goalDistance = width < 560 ? 300 : HOME.distance;
        cam.distance = cam.goalDistance;
      }
      dirtyRef.current = true;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  /* Wheel zoom needs a non-passive listener so the page does not scroll. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const cam = cameraRef.current;
      const factor = Math.exp(clamp(event.deltaY, -120, 120) * 0.0016);
      cam.goalDistance = clamp(cam.goalDistance * factor, MIN_DISTANCE, MAX_DISTANCE);
      if (reducedRef.current) cam.distance = cam.goalDistance;
      dirtyRef.current = true;
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  /* Keep the draw loop in step with state changes. */
  useEffect(() => {
    hoverRef.current = hoverId;
    dirtyRef.current = true;
  }, [hoverId]);
  useEffect(() => {
    selectedRef.current = selectedId;
    dirtyRef.current = true;
  }, [selectedId]);
  useEffect(() => {
    filterRef.current = roadmapFilter;
    dirtyRef.current = true;
  }, [roadmapFilter]);

  /* ---------------------------------------------------------------------- */
  /* Camera helpers and controls                                            */
  /* ---------------------------------------------------------------------- */
  const snapCamera = () => {
    if (!reducedRef.current) return;
    const cam = cameraRef.current;
    cam.distance = cam.goalDistance;
    cam.targetX = cam.goalX;
    cam.targetY = cam.goalY;
    cam.targetZ = cam.goalZ;
  };

  const setHover = (id: string | null) => {
    if (hoverRef.current === id) return;
    hoverRef.current = id;
    setHoverId(id);
    dirtyRef.current = true;
  };

  const setSelected = (id: string | null) => {
    selectedRef.current = id;
    setSelectedId(id);
    dirtyRef.current = true;
  };

  const flyTo = (id: string) => {
    const layout = layoutRef.current;
    const index = layout?.index[id];
    if (!layout || index === undefined) return;
    const node = layout.nodes[index];
    const cam = cameraRef.current;
    cam.goalX = node.x;
    cam.goalY = node.y;
    cam.goalZ = node.z;
    cam.goalDistance = Math.min(cam.goalDistance, 185);
    snapCamera();
    dirtyRef.current = true;
  };

  const focusNode = (id: string, fly = true) => {
    setSelected(id);
    if (fly) flyTo(id);
  };

  const clearSelection = () => {
    setSelected(null);
    setHover(null);
  };

  const zoomBy = (factor: number) => {
    const cam = cameraRef.current;
    cam.goalDistance = clamp(cam.goalDistance * factor, MIN_DISTANCE, MAX_DISTANCE);
    snapCamera();
    dirtyRef.current = true;
  };

  const resetView = () => {
    const cam = cameraRef.current;
    cam.yaw = HOME.yaw;
    cam.pitch = HOME.pitch;
    cam.panX = 0;
    cam.panY = 0;
    cam.goalDistance = HOME.distance;
    cam.goalX = 0;
    cam.goalY = 0;
    cam.goalZ = 0;
    snapCamera();
    dirtyRef.current = true;
  };

  /* ---------------------------------------------------------------------- */
  /* Pointer and keyboard interaction                                       */
  /* ---------------------------------------------------------------------- */
  const nodeAt = (x: number, y: number): string | null => {
    let best: Projection | null = null;
    let bestDist = Infinity;
    for (const p of projectionsRef.current) {
      const dist = Math.hypot(p.sx - x, p.sy - y);
      if (dist > Math.max(p.r + 8, 12)) continue;
      if (!best || p.zc < best.zc || (p.zc === best.zc && dist < bestDist)) {
        best = p;
        bestDist = dist;
      }
    }
    return best?.node.id ?? null;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === 'mouse' && event.button === 2) event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const drag = dragRef.current;
    drag.pointers.set(event.pointerId, { x, y });
    if (drag.pointers.size === 1) {
      drag.startX = x;
      drag.startY = y;
      drag.lastX = x;
      drag.lastY = y;
      drag.moved = false;
      drag.pan = event.shiftKey || event.button === 1 || event.button === 2;
      drag.pinch = null;
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (drag.pointers.has(event.pointerId)) drag.pointers.set(event.pointerId, { x, y });

    if (drag.pointers.size >= 2) {
      const [a, b] = [...drag.pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (drag.pinch && drag.pinch > 0 && distance > 0) {
        const cam = cameraRef.current;
        cam.goalDistance = clamp(cam.goalDistance * (drag.pinch / distance), MIN_DISTANCE, MAX_DISTANCE);
        snapCamera();
        dirtyRef.current = true;
      }
      drag.pinch = distance;
      drag.moved = true;
      return;
    }

    if (drag.pointers.size === 1 && drag.pointers.has(event.pointerId)) {
      const dx = x - drag.lastX;
      const dy = y - drag.lastY;
      if (Math.abs(x - drag.startX) + Math.abs(y - drag.startY) > 4) drag.moved = true;
      if (drag.moved) {
        const cam = cameraRef.current;
        if (drag.pan) {
          cam.panX += dx;
          cam.panY += dy;
        } else {
          cam.yaw += dx * 0.007;
          cam.pitch = clamp(cam.pitch + dy * 0.006, -1.45, 1.45);
        }
        drag.lastX = x;
        drag.lastY = y;
        setHover(null);
        dirtyRef.current = true;
        return;
      }
    }

    setHover(nodeAt(x, y));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const wasTracked = drag.pointers.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    drag.pinch = null;
    if (wasTracked && drag.pointers.size === 0 && !drag.moved) {
      const id = nodeAt(x, y);
      if (id) focusNode(id, false);
      else clearSelection();
    }
  };

  const onDoubleClick = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const id = nodeAt(event.clientX - rect.left, event.clientY - rect.top);
    if (id) focusNode(id, true);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const cam = cameraRef.current;
    const step = event.shiftKey ? 0.3 : 0.14;
    switch (event.key) {
      case 'ArrowLeft':
        cam.yaw -= step;
        break;
      case 'ArrowRight':
        cam.yaw += step;
        break;
      case 'ArrowUp':
        cam.pitch = clamp(cam.pitch - step * 0.8, -1.45, 1.45);
        break;
      case 'ArrowDown':
        cam.pitch = clamp(cam.pitch + step * 0.8, -1.45, 1.45);
        break;
      case '+':
      case '=':
        cam.goalDistance = clamp(cam.goalDistance * 0.85, MIN_DISTANCE, MAX_DISTANCE);
        snapCamera();
        break;
      case '-':
      case '_':
        cam.goalDistance = clamp(cam.goalDistance * 1.18, MIN_DISTANCE, MAX_DISTANCE);
        snapCamera();
        break;
      case '0':
        resetView();
        break;
      case 'Escape':
        clearSelection();
        setSuggestOpen(false);
        break;
      default:
        return;
    }
    event.preventDefault();
    dirtyRef.current = true;
  };

  const onPickSuggestion = (id: string) => {
    focusNode(id, true);
    setQuery('');
    setSuggestOpen(false);
  };

  const levelCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const node of graph.nodes) counts[node.level] = (counts[node.level] ?? 0) + 1;
    return counts;
  }, [graph.nodes]);

  const roadmapFilters: { id: RoadmapFilter; label: string }[] = [
    { id: 'all', label: 'Both roadmaps' },
    { id: 'course-6', label: 'Course 6' },
    { id: 'course-18', label: 'Course 18' },
  ];

  return (
    <div className="mm">
      <div className="mm-toolbar">
        <div className="mm-search">
          <label className="sr-only" htmlFor="mm-search-input">
            Find a subject in the 3D graph by code or title
          </label>
          <input
            id="mm-search-input"
            className="input"
            type="search"
            placeholder="Find a subject: code or title…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSuggestOpen(true);
            }}
            onFocus={() => setSuggestOpen(true)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && matches.length > 0) {
                event.preventDefault();
                onPickSuggestion(matches[0].id);
              } else if (event.key === 'Escape') {
                setSuggestOpen(false);
              }
            }}
            autoComplete="off"
            spellCheck={false}
          />
          {suggestOpen && query.trim() !== '' && (
            <ul className="mm-suggest" aria-label="Matching subjects">
              {matches.length === 0 && <li className="mm-suggest-empty tiny">No subject matches “{query.trim()}”.</li>}
              {matches.map((node) => (
                <li key={node.id}>
                  <button type="button" onClick={() => onPickSuggestion(node.id)}>
                    <span className="mm-suggest-code">{node.code}</span>
                    <span className="mm-suggest-title">{node.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mm-filters" role="group" aria-label="Filter the 3D graph by roadmap">
          {roadmapFilters.map((item) => (
            <button
              key={item.id}
              type="button"
              className="chip"
              aria-pressed={roadmapFilter === item.id}
              onClick={() => setRoadmapFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="mm-toolbar-count tiny" aria-live="polite">
          {graph.stats.subjects} subjects · {graph.stats.edges} links
          {settling ? ' · settling…' : ''}
        </p>
      </div>

      <div className="mm-layout">
        <div className="mm-stage-wrap">
          <div
            className="mm-stage"
            ref={stageRef}
            role="application"
            aria-roledescription="3D prerequisite graph"
            aria-label={`3D graph of ${graph.stats.subjects} subjects and ${graph.stats.edges} prerequisite links from the Course 6, Course 15-3 and Course 18 roadmaps. Drag or use the arrow keys to rotate. Plus and minus zoom. Zero resets the view. Columns of the list below give the same information.`}
            tabIndex={0}
            onKeyDown={onKeyDown}
          >
            <canvas
              ref={canvasRef}
              className="mm-canvas"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onPointerLeave={() => {
                if (dragRef.current.pointers.size === 0) setHover(null);
              }}
              onDoubleClick={onDoubleClick}
              onContextMenu={(event) => event.preventDefault()}
            />
            <div className="mm-zoom" role="group" aria-label="Graph view controls">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => zoomBy(0.82)} aria-label="Zoom in">
                +
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => zoomBy(1.22)} aria-label="Zoom out">
                −
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={resetView} aria-label="Reset view">
                ⟲
              </button>
            </div>
            <p className="mm-hint tiny">Drag to rotate · scroll or pinch to zoom · Shift-drag to pan</p>
          </div>
        </div>

        <aside className="panel mm-panel" aria-label="Subject details">
          {activeNode ? (
            <div className="mm-info">
              <div className="mm-info-top">
                <span className="level-badge" data-level={activeNode.level} title={`Level ${activeNode.level}: ${LEVEL_LABEL[activeNode.level]}`}>
                  {activeNode.level}
                </span>
                <span className="mm-info-level tiny">{LEVEL_LABEL[activeNode.level]}</span>
                {selectedNode?.id === activeNode.id && <span className="badge mm-pin">Pinned</span>}
                <button type="button" className="btn btn-ghost btn-sm mm-clear" onClick={clearSelection}>
                  Clear
                </button>
              </div>
              <h3 className="mm-info-title">
                <span className="mm-info-code">{activeNode.code}</span> {activeNode.title}
              </h3>
              <p className="mm-info-roadmaps tiny">
                {activeNode.roadmaps.map((item) => (
                  <span key={item.id}>
                    {item.label} · Stage {item.stage} — {item.stageTitle}
                  </span>
                ))}
              </p>
              {activeNode.why && <p className="mm-info-text">{activeNode.why}</p>}
              {activeNode.prereqNote && (
                <p className="mm-info-note tiny">
                  <strong>Roadmap prerequisite note:</strong> {activeNode.prereqNote}
                </p>
              )}

              <dl className="mm-facts">
                {activeNode.units && (
                  <>
                    <dt>Units</dt>
                    <dd>{activeNode.units}</dd>
                  </>
                )}
                {activeNode.rating !== null && activeNode.rating !== undefined && (
                  <>
                    <dt>Rating</dt>
                    <dd>{activeNode.rating.toFixed(1)} / 7</dd>
                  </>
                )}
                {activeNode.instructors.length > 0 && (
                  <>
                    <dt>Instructors</dt>
                    <dd>{activeNode.instructors.join(', ')}</dd>
                  </>
                )}
              </dl>

              <div className="mm-rel">
                <h4 className="mm-rel-title">
                  Requires <span>{activePrereqs.length}</span>
                </h4>
                {activePrereqs.length === 0 ? (
                  <p className="mm-rel-empty tiny">No roadmap prerequisite listed.</p>
                ) : (
                  <ul className="mm-rel-list">
                    {activePrereqs.map((node) => (
                      <li key={node.id}>
                        <button type="button" className="mm-rel-chip mm-rel-prereq" onClick={() => focusNode(node.id, true)}>
                          <span className="mm-rel-code">{node.code}</span>
                          <span className="mm-rel-name">{node.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mm-rel">
                <h4 className="mm-rel-title">
                  Unlocks <span>{activeUnlocks.length}</span>
                </h4>
                {activeUnlocks.length === 0 ? (
                  <p className="mm-rel-empty tiny">No subject in the two roadmaps lists this as a prerequisite.</p>
                ) : (
                  <ul className="mm-rel-list">
                    {activeUnlocks.map((node) => (
                      <li key={node.id}>
                        <button type="button" className="mm-rel-chip mm-rel-unlock" onClick={() => focusNode(node.id, true)}>
                          <span className="mm-rel-code">{node.code}</span>
                          <span className="mm-rel-name">{node.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="mm-downstream tiny">
                Mastering {activeNode.code} opens <strong>{downstream[activeNode.id] ?? 0}</strong>{' '}
                {(downstream[activeNode.id] ?? 0) === 1 ? 'subject' : 'subjects'} in total, counting indirect unlocks.
              </p>

              <a className="btn btn-secondary btn-sm mm-open" href={joinBase(base, `/roadmap/${activeNode.slug}`)}>
                Open live MIT data <span aria-hidden="true">→</span>
              </a>
            </div>
          ) : (
            <div className="mm-overview">
              <p className="eyebrow eyebrow-plain">3D roadmap · Course 6 + Course 18</p>
              <h3 className="mm-info-title">
                {graph.stats.subjects} subjects, {graph.stats.edges} links.
              </h3>
              <p className="mm-info-text">
                Every node is a subject from the two Career Roadmaps. Lines show which subject requires which:{' '}
                {graph.stats.roadmapEdges} links come from the roadmap notes, {graph.stats.catalogEdges} from the MIT catalog, and{' '}
                {graph.stats.bothEdges} are confirmed by both.
              </p>
              <ul className="mm-hints">
                <li>
                  <strong>Hover</strong> a node to light up its prerequisites (gold) and the subjects it unlocks (blue).
                </li>
                <li>
                  <strong>Click</strong> a node to pin it and read its details here. Click empty space or press Esc to clear.
                </li>
                <li>
                  <strong>Rotate</strong> by dragging. <strong>Zoom</strong> with the scroll wheel, pinch or the + / − buttons.{' '}
                  <strong>Pan</strong> with Shift-drag or a right-drag.
                </li>
                <li>
                  <strong>Search</strong> or pick a hub below to fly to a subject. Arrow keys rotate, + and − zoom, 0 resets.
                </li>
              </ul>
              <div className="mm-rel">
                <h4 className="mm-rel-title">Start with a hub</h4>
                <ul className="mm-rel-list">
                  {hubs.map((node) => (
                    <li key={node.id}>
                      <button type="button" className="mm-rel-chip" onClick={() => focusNode(node.id, true)}>
                        <span className="mm-rel-code">{node.code}</span>
                        <span className="mm-rel-name">{node.title}</span>
                        <span className="mm-rel-count">
                          {(prereqsOf[node.id]?.length ?? 0) + (unlocksOf[node.id]?.length ?? 0)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mm-legend">
                <p className="mm-legend-title">Node colour · level</p>
                <ul className="mm-legend-levels">
                  {MINDMAP_LEVELS.map((level) => (
                    <li key={level} data-level={level}>
                      <span className="mm-dot" aria-hidden="true" />
                      {level} · {MINDMAP_LEVEL_NAMES[level]} <span className="mm-legend-count">{levelCounts[level] ?? 0}</span>
                    </li>
                  ))}
                </ul>
                <p className="mm-legend-title">Line colour when a node is active</p>
                <ul className="mm-legend-lines">
                  <li data-line="prereq">
                    <span className="mm-line" aria-hidden="true" />
                    Prerequisite of the active subject
                  </li>
                  <li data-line="unlock">
                    <span className="mm-line" aria-hidden="true" />
                    Unlocked by the active subject
                  </li>
                  <li data-line="base">
                    <span className="mm-line" aria-hidden="true" />
                    Other prerequisite links
                  </li>
                </ul>
              </div>
            </div>
          )}
        </aside>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {selectedNode
          ? `${selectedNode.code} ${selectedNode.title}: requires ${(prereqsOf[selectedNode.id] ?? []).length} subjects, unlocks ${(unlocksOf[selectedNode.id] ?? []).length}.`
          : ''}
      </p>

      <details className="mm-list">
        <summary>Read all {graph.stats.subjects} subjects as a list</summary>
        <div className="mm-list-wrap">
          <table className="mm-table">
            <caption className="sr-only">Every subject from the Course 6, Course 15-3 and Course 18 roadmaps, with prerequisites and unlocks</caption>
            <thead>
              <tr>
                <th scope="col">Subject</th>
                <th scope="col">Level</th>
                <th scope="col">Roadmaps</th>
                <th scope="col">Requires</th>
                <th scope="col">Unlocks</th>
              </tr>
            </thead>
            <tbody>
              {graph.nodes.map((node) => (
                <tr key={node.id}>
                  <th scope="row">
                    <a className="text-link" href={joinBase(base, `/roadmap/${node.slug}`)}>
                      {node.code}
                    </a>{' '}
                    {node.title}
                  </th>
                  <td className="mono">{node.level}</td>
                  <td>{node.roadmaps.map((item) => item.label).join(' + ')}</td>
                  <td>{prereqsOf[node.id]?.length ? prereqsOf[node.id].join(', ') : '—'}</td>
                  <td>{unlocksOf[node.id]?.length ? unlocksOf[node.id].join(', ') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
