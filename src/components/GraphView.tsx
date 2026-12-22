import { useEffect, useMemo, useRef, useState } from 'react';
import type { ExplorerCourse, GraphEdge, TrackFilter } from '../lib/curriculum';

interface Props {
  courses: ExplorerCourse[];
  edges: GraphEdge[];
  base: string;
  track: TrackFilter;
  /** IDs that match the active filters, or null when nothing is filtered out. */
  matchedIds: string[] | null;
}

interface HoverInfo {
  id: string;
  x: number;
  y: number;
}

const STATUS_LABEL: Record<string, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
  paused: 'Paused',
};

const STATUS_FILL: Record<string, string> = {
  'not-started': 'var(--surface-3)',
  'in-progress': 'var(--status-progress)',
  completed: 'var(--status-complete)',
  paused: 'var(--status-paused)',
};

const LEVEL_STROKE: Record<string, string> = {
  E: 'var(--level-e)',
  C: 'var(--level-c)',
  A: 'var(--level-a)',
  S: 'var(--level-s)',
  O: 'var(--level-o)',
};

function normalizeId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'id' in value) return String((value as { id: unknown }).id);
  return '';
}

export default function GraphView({ courses, edges, base, track, matchedIds }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const controlsRef = useRef<{ fit: () => void; zoomIn: () => void; zoomOut: () => void } | null>(null);
  const refreshRef = useRef<(() => void) | null>(null);
  const tooltipRef = useRef<HoverInfo | null>(null);
  const matchedSetRef = useRef<Set<string> | null>(matchedIds ? new Set(matchedIds) : null);

  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(620);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [focusMode, setFocusMode] = useState<'all' | 'focus'>('all');
  const [focusId, setFocusId] = useState('');

  const matchedKey = matchedIds ? matchedIds.join('|') : '__all__';
  const hasFilter = matchedIds !== null;

  const prerequisitesOf = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const edge of edges) {
      (map[edge.target] ??= []).push(edge.source);
    }
    return map;
  }, [edges]);

  const unlocksOf = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const edge of edges) {
      (map[edge.source] ??= []).push(edge.target);
    }
    return map;
  }, [edges]);

  const courseById = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses]);

  const sortedCourses = useMemo(
    () => [...courses].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
    [courses],
  );

  /* Narrow screens start with a focused sub-graph: one subject plus its direct prerequisites and unlocks. */
  useEffect(() => {
    if (courses.length === 0) return;
    const pick =
      courses.find((course) => course.kind === 'course' && course.status === 'in-progress') ??
      courses.find((course) => course.kind === 'course' && (prerequisitesOf[course.id]?.length ?? 0) > 0) ??
      courses[0];
    setFocusId((current) => (current && courseById.has(current) ? current : pick.id));
    if (window.matchMedia('(max-width: 700px)').matches) setFocusMode('focus');
  }, [courses, courseById, prerequisitesOf]);

  const focused = useMemo(() => {
    if (focusMode !== 'focus' || !focusId || !courseById.has(focusId)) return null;
    const ids = new Set<string>([focusId, ...(prerequisitesOf[focusId] ?? []), ...(unlocksOf[focusId] ?? [])]);
    return {
      ids,
      nodes: courses.filter((course) => ids.has(course.id)),
      links: edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
      prerequisites: (prerequisitesOf[focusId] ?? []).length,
      unlocks: (unlocksOf[focusId] ?? []).length,
    };
  }, [focusMode, focusId, courses, edges, prerequisitesOf, unlocksOf, courseById]);

  const activeCourses = focused ? focused.nodes : courses;
  const activeEdges = focused ? focused.links : edges;

  /* Track the available width so the graph reflows on resize. */
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let raf = 0;
    const update = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => {
        const nextWidth = Math.max(280, Math.round(frame.clientWidth));
        const nextHeight = window.innerWidth < 700 ? 480 : 620;
        setWidth((current) => (Math.abs(current - nextWidth) > 24 ? nextWidth : current || nextWidth));
        setHeight((current) => (current === nextHeight ? current : nextHeight));
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  /* Build the D3 graph when size, subjects or edges change. */
  useEffect(() => {
    const svgElement = svgRef.current;
    if (!svgElement || width === 0) return;
    let cancelled = false;
    let simulation: any = null;
    let svgSelection: any = null;

    (async () => {
      const d3 = await import('d3');
      if (cancelled || !svgRef.current) return;
      const svg: any = d3.select(svgRef.current);
      svgSelection = svg;
      svg.selectAll('*').remove();
      svg.on('.zoom', null);
      tooltipRef.current = null;
      setHover(null);
      svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const nodes = activeCourses.map((course, index) => {
        const angle = index * 2.399963229728653;
        const radius = 17 * Math.sqrt(index + 1);
        return {
          id: course.id,
          course,
          x: width / 2 + Math.cos(angle) * radius * 1.12,
          y: height / 2 + Math.sin(angle) * radius * 0.72,
        };
      });
      const nodeById = new Map(nodes.map((node) => [node.id, node]));
      const links = activeEdges
        .filter((edge) => nodeById.has(edge.source) && nodeById.has(edge.target))
        .map((edge) => ({ source: edge.source, target: edge.target }));

      const root = svg.append('g').attr('class', 'graph-root');
      const linkLayer = root.append('g').attr('class', 'graph-links');
      const nodeLayer = root.append('g').attr('class', 'graph-nodes');

      const link = linkLayer.selectAll('line').data(links).join('line').attr('class', 'graph-link');

      const node = nodeLayer
        .selectAll('g')
        .data(nodes)
        .join('g')
        .attr('class', 'graph-node')
        .attr('data-id', (d: any) => d.id)
        .attr('data-status', (d: any) => d.course.status)
        .style('cursor', 'pointer');

      node
        .append('circle')
        .attr('r', (d: any) => (d.course.kind === 'area' ? 4.5 : d.course.status === 'completed' ? 8.5 : 7))
        .attr('fill', (d: any) => (d.course.kind === 'area' ? 'var(--surface-2)' : STATUS_FILL[d.course.status] ?? 'var(--surface-3)'))
        .attr('stroke', (d: any) => (d.course.kind === 'area' ? 'var(--line-strong)' : LEVEL_STROKE[d.course.level] ?? 'var(--line-strong)'))
        .attr('stroke-dasharray', (d: any) => (d.course.level === 'O' ? '2 2' : null))
        .attr('stroke-width', (d: any) => (d.course.kind === 'area' ? 1.2 : 2));

      node
        .filter((d: any) => d.course.kind === 'course')
        .append('text')
        .attr('x', 11)
        .attr('y', 3)
        .text((d: any) => d.course.code);

      const LABEL_MIN_SCALE = 0.62;
      const zoomBehaviorLocal = d3
        .zoom()
        .scaleExtent([0.3, 4])
        .on('zoom', (event: any) => {
          root.attr('transform', event.transform);
          // Labels are unreadable when zoomed far out and cost the most to paint, so hide them there.
          nodeLayer.classed('labels-hidden', event.transform.k < LABEL_MIN_SCALE);
        });
      svg.call(zoomBehaviorLocal).on('dblclick.zoom', null);

      let userMoved = false;
      zoomBehaviorLocal.on('start', (event: any) => {
        if (event.sourceEvent) userMoved = true;
      });

      const applyTransform = (transform: any, animate = true) => {
        if (animate && !reduceMotion) {
          svg.transition().duration(420).call(zoomBehaviorLocal.transform, transform);
        } else {
          svg.call(zoomBehaviorLocal.transform, transform);
        }
      };

      const fit = (animate = true) => {
        if (nodes.length === 0) return;
        const xs = nodes.map((item) => item.x ?? width / 2);
        const ys = nodes.map((item) => item.y ?? height / 2);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        const contentWidth = Math.max(maxX - minX + 80, 1);
        const contentHeight = Math.max(maxY - minY + 60, 1);
        const scale = Math.max(0.3, Math.min(1.35, 0.9 * Math.min(width / contentWidth, height / contentHeight)));
        const tx = width / 2 - scale * ((minX + maxX) / 2);
        const ty = height / 2 - scale * ((minY + maxY) / 2);
        applyTransform(d3.zoomIdentity.translate(tx, ty).scale(scale), animate);
      };

      controlsRef.current = {
        fit: () => fit(true),
        zoomIn: () => {
          if (!reduceMotion) svg.transition().duration(180).call(zoomBehaviorLocal.scaleBy, 1.35);
          else svg.call(zoomBehaviorLocal.scaleBy, 1.35);
        },
        zoomOut: () => {
          if (!reduceMotion) svg.transition().duration(180).call(zoomBehaviorLocal.scaleBy, 0.74);
          else svg.call(zoomBehaviorLocal.scaleBy, 0.74);
        },
      };

      function setHoverInfo(event: any, d: any) {
        const frame = frameRef.current;
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        let x = event.clientX - rect.left + 14;
        let y = event.clientY - rect.top + 14;
        if (x + 290 > rect.width) x = Math.max(8, x - 304);
        if (y + 130 > rect.height) y = Math.max(8, y - 140);
        const info: HoverInfo = { id: d.id, x, y };
        tooltipRef.current = info;
        setHover(info);
      }

      function highlight(focusId: string | null) {
        const matched = matchedSetRef.current;
        const related = new Set<string>();
        if (focusId) {
          related.add(focusId);
          for (const id of prerequisitesOf[focusId] ?? []) related.add(id);
          for (const id of unlocksOf[focusId] ?? []) related.add(id);
        }

        node
          .classed('is-focus', (d: any) => focusId !== null && d.id === focusId)
          .classed('is-dim', (d: any) => {
            if (focusId) return !related.has(d.id);
            if (matched) return !matched.has(d.id);
            return false;
          });

        link
          .classed('is-prereq', (l: any) => focusId !== null && normalizeId(l.target) === focusId)
          .classed('is-unlock', (l: any) => focusId !== null && normalizeId(l.source) === focusId)
          .classed('is-dim', (l: any) => {
            const source = normalizeId(l.source);
            const target = normalizeId(l.target);
            if (focusId) return !(source === focusId || target === focusId);
            if (matched) return !(matched.has(source) && matched.has(target));
            return false;
          });
      }

      const currentFocus = (): string | null => (tooltipRef.current as HoverInfo | null)?.id ?? null;
      refreshRef.current = () => highlight(currentFocus());
      highlight(currentFocus());

      node
        .on('mouseenter', (event: any, d: any) => {
          setHoverInfo(event, d);
          highlight(d.id);
        })
        .on('mousemove', (event: any, d: any) => {
          setHoverInfo(event, d);
        })
        .on('mouseleave', () => {
          tooltipRef.current = null;
          setHover(null);
          highlight(null);
        })
        .on('click', (event: any, d: any) => {
          if (event.defaultPrevented) return;
          const courseTrack = track === 'all' ? d.course.tracks[0] ?? '6-3' : track;
          window.location.assign(`${base}/curriculum/${courseTrack}/${d.course.id}`);
        });

      if (!reduceMotion) {
        node.call(
          d3
            .drag()
            .on('start', (event: any, d: any) => {
              if (!event.active) simulation.alphaTarget(0.22).restart();
              d.fx = d.x;
              d.fy = d.y;
            })
            .on('drag', (event: any, d: any) => {
              d.fx = event.x;
              d.fy = event.y;
            })
            .on('end', (event: any, d: any) => {
              if (!event.active) simulation.alphaTarget(0);
              d.fx = null;
              d.fy = null;
            }) as any,
        );
      }

      simulation = d3
        .forceSimulation(nodes as any)
        .force(
          'link',
          d3
            .forceLink(links as any)
            .id((d: any) => d.id)
            .distance(42)
            .strength(0.35),
        )
        .force('charge', d3.forceManyBody().strength(-150).distanceMax(520))
        .force('collide', d3.forceCollide().radius((d: any) => (d.course.kind === 'area' ? 11 : 18)).iterations(2))
        .force('x', d3.forceX(width / 2).strength(0.045))
        .force('y', d3.forceY(height / 2).strength(0.065))
        .alphaDecay(0.04);

      function ticked() {
        link
          .attr('x1', (l: any) => l.source.x)
          .attr('y1', (l: any) => l.source.y)
          .attr('x2', (l: any) => l.target.x)
          .attr('y2', (l: any) => l.target.y);
        node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
      }

      if (reduceMotion) {
        simulation.stop();
        simulation.tick(260);
        ticked();
        fit(false);
      } else {
        simulation.on('tick', ticked);
        fit(false);
        simulation.on('end', () => {
          if (!userMoved) fit(true);
        });
      }
    })();

    return () => {
      cancelled = true;
      if (simulation) simulation.stop();
      if (svgSelection) svgSelection.on('.zoom', null);
      refreshRef.current = null;
      controlsRef.current = null;
    };
  }, [width, height, activeCourses, activeEdges, track, base, prerequisitesOf, unlocksOf]);

  /* Apply the current filter highlight without rebuilding the simulation. */
  useEffect(() => {
    matchedSetRef.current = matchedIds ? new Set(matchedIds) : null;
    refreshRef.current?.();
  }, [matchedKey]);

  const hoverCourse = hover ? courseById.get(hover.id) : undefined;

  const tableCourses = useMemo(() => {
    const filtered = matchedIds ? sortedCourses.filter((course) => matchedIds.includes(course.id)) : sortedCourses;
    return filtered;
  }, [sortedCourses, matchedIds, matchedKey]);

  if (courses.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state-title">No subjects to graph yet</p>
        <p>Add subjects to the curriculum data file, then rebuild.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="graph-toolbar">
        <div className="graph-toolbar-group" role="group" aria-label="Graph controls">
          <button className="chip" type="button" aria-pressed={!showTable} onClick={() => setShowTable(false)}>
            Graph
          </button>
          <button className="chip" type="button" aria-pressed={showTable} onClick={() => setShowTable(true)}>
            Table view
          </button>
        </div>
        {!showTable && (
          <div className="graph-toolbar-group" role="group" aria-label="Graph scope">
            <button className="chip" type="button" aria-pressed={focusMode === 'all'} onClick={() => setFocusMode('all')}>
              All subjects
            </button>
            <button
              className="chip"
              type="button"
              aria-pressed={focusMode === 'focus'}
              onClick={() => {
                if (!focusId) setFocusId(sortedCourses[0]?.id ?? '');
                setFocusMode('focus');
              }}
            >
              Focused
            </button>
            {focusMode === 'focus' && (
              <label className="graph-focus-label">
                <span className="sr-only">Focus subject</span>
                <select className="select" value={focusId} onChange={(event) => setFocusId(event.target.value)}>
                  {sortedCourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} — {course.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        {!showTable && (
          <div className="graph-toolbar-group" role="group" aria-label="Zoom controls">
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => controlsRef.current?.zoomOut()} aria-label="Zoom out">
              −
            </button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => controlsRef.current?.zoomIn()} aria-label="Zoom in">
              +
            </button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => controlsRef.current?.fit()}>
              Fit
            </button>
          </div>
        )}
        <div className="graph-legend" aria-label="Status colours">
          <span>
            <i className="legend-dot" data-status="completed" /> Completed
          </span>
          <span>
            <i className="legend-dot" data-status="in-progress" /> In progress
          </span>
          <span>
            <i className="legend-dot" data-status="paused" /> Paused
          </span>
          <span>
            <i className="legend-dot" data-status="not-started" /> Not started
          </span>
        </div>
      </div>

      {showTable ? (
        <div>
          {tableCourses.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state-title">No subjects match these filters</p>
              <p>Change or clear the filters to see rows in the table.</p>
            </div>
          ) : (
            <>
            <p className="tiny faint" style={{ marginBottom: '0.6rem' }}>
              Table alternative to the graph. {hasFilter ? `Showing ${tableCourses.length} matching subject${tableCourses.length === 1 ? '' : 's'}.` : `All ${tableCourses.length} subjects.`} The table always lists the full filtered view, not only the focused sub-graph. Edges come from the prerequisite text in the source roadmap.
            </p>
            <div className="graph-table-wrap">
              <table className="graph-table">
                <caption className="sr-only">Prerequisite graph as a table</caption>
                <thead>
                  <tr>
                    <th scope="col">Subject</th>
                    <th scope="col">Status</th>
                    <th scope="col">Level</th>
                    <th scope="col">Requires</th>
                    <th scope="col">Unlocks</th>
                  </tr>
                </thead>
                <tbody>
                  {tableCourses.map((course) => {
                    const requires = (prerequisitesOf[course.id] ?? [])
                      .map((id) => courseById.get(id))
                      .filter((item): item is ExplorerCourse => Boolean(item));
                    const unlocks = (unlocksOf[course.id] ?? [])
                      .map((id) => courseById.get(id))
                      .filter((item): item is ExplorerCourse => Boolean(item));
                    const courseTrack = track === 'all' ? course.tracks[0] ?? '6-3' : track;
                    return (
                      <tr key={course.id}>
                        <td>
                          <a href={`${base}/curriculum/${courseTrack}/${course.id}`}>
                            <span className="mono gold">{course.code}</span> {course.title}
                          </a>
                        </td>
                        <td>{STATUS_LABEL[course.status] ?? course.status}</td>
                        <td>
                          <span className="level-badge" data-level={course.level} title={course.level}>
                            {course.level}
                          </span>
                        </td>
                        <td>
                          {requires.length > 0 ? requires.map((item) => `${item.code} ${item.title}`).join('; ') : course.prerequisiteText && course.prerequisiteText.toLowerCase() !== 'none.' ? `${course.prerequisiteText} (no linked subject)` : '—'}
                        </td>
                        <td>{unlocks.length > 0 ? unlocks.map((item) => `${item.code} ${item.title}`).join('; ') : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      ) : (
        <div>
          {focused && (
            <p className="graph-scope-note" role="status">
              Focused on <strong>{courseById.get(focusId)?.code}</strong>: {focused.nodes.length} subject{focused.nodes.length === 1 ? '' : 's'} shown ({focused.prerequisites} prerequisite{focused.prerequisites === 1 ? '' : 's'}, {focused.unlocks} unlock{focused.unlocks === 1 ? '' : 's'}). Choose “All subjects” for the full graph, or “Table view” for a list.
            </p>
          )}
          <div className="graph-frame" ref={frameRef}>
            <svg
              ref={svgRef}
              role="img"
              aria-label={`Interactive prerequisite graph with ${activeCourses.length} subjects${focused ? ' in the focused sub-graph' : ''}. Use the table view for a keyboard-readable list.`}
            >
              <title>Prerequisite graph</title>
            </svg>
            {hover && hoverCourse && (
              <div className="graph-tooltip" style={{ left: hover.x, top: hover.y }} role="status">
                <strong>
                  <span className="mono gold">{hoverCourse.code}</span> {hoverCourse.title}
                </strong>
                <span>
                  {STATUS_LABEL[hoverCourse.status]} · Level {hoverCourse.level} · {(prerequisitesOf[hoverCourse.id] ?? []).length} prerequisite
                  {(prerequisitesOf[hoverCourse.id] ?? []).length === 1 ? '' : 's'} · {(unlocksOf[hoverCourse.id] ?? []).length} unlock
                  {(unlocksOf[hoverCourse.id] ?? []).length === 1 ? '' : 's'}
                </span>
                <span>Click to open the subject page. Drag to move a node.</span>
              </div>
            )}
            {width === 0 && <div className="graph-alert">Preparing the graph…</div>}
          </div>

          <div className="graph-help">
            <div>
              <strong>Read the nodes</strong>
              Fill colour is status. The ring colour is the level tag: <span className="mono">E</span> essential, <span className="mono">C</span> core, <span className="mono">A</span> advanced, <span className="mono">S</span> specialization, <span className="mono">O</span> optional. Small dots are knowledge areas or topics without a subject number.
            </div>
            <div>
              <strong>Explore</strong>
              Scroll or pinch to zoom. Drag the background to pan. Drag a node to move it. Hover or tap a node to see its direct prerequisites in gold and what it unlocks in blue. Click to open it. On a narrow screen the graph starts in <strong>Focused</strong> mode, which shows one subject with its direct prerequisites and unlocks.
            </div>
            <div>
              <strong>Prerequisite data</strong>
              Edges are extracted from the roadmap text. Topics such as “Calculus I” link to 18.01 when that subject exists in the view. Some requirements are prose only and have no edge. Use the table view for the full text.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
