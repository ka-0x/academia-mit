/*
 * Client-safe curriculum helpers. This module must not import `astro:content`,
 * because client islands (CurriculumExplorer, GraphView) bundle it.
 */
import type { Course, ExplorerCourse, GraphData, GraphEdge } from './curriculum';

/** Canonical identity key: cross-listed codes such as "18.06" and "18.C06" compare equal. */
export function identityOf(code: string): string {
  return code.replace('[J]', '').trim().toUpperCase();
}

/** Look up a course by its own code or by any alias. */
export function courseLookup(courses: Course[]): Map<string, Course> {
  const map = new Map<string, Course>();
  for (const course of courses) {
    map.set(identityOf(course.code), course);
    for (const alias of course.aliases) map.set(identityOf(alias.code), course);
  }
  return map;
}

/** Build prerequisite edges and lookups from the prerequisite codes on each course. */
export function buildGraph(courses: ExplorerCourse[] | Course[]): GraphData {
  const lookup = courseLookup(courses);
  const nodes = courses as ExplorerCourse[];
  const prerequisitesOf: Record<string, string[]> = {};
  const unlocksOf: Record<string, string[]> = {};
  const edges: GraphEdge[] = [];
  const seenEdges = new Set<string>();
  for (const course of nodes) {
    prerequisitesOf[course.id] = [];
    unlocksOf[course.id] = [];
  }
  for (const course of nodes) {
    const ownIdentity = identityOf(course.code);
    for (const code of course.prerequisites) {
      const prereq = lookup.get(identityOf(code));
      if (!prereq || prereq.id === course.id) continue;
      if (identityOf(prereq.code) === ownIdentity) continue;
      const key = `${prereq.id}->${course.id}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      edges.push({ source: prereq.id, target: course.id });
      prerequisitesOf[course.id].push(prereq.id);
      unlocksOf[prereq.id].push(course.id);
    }
  }
  return { nodes, edges, prerequisitesOf, unlocksOf };
}
