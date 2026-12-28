/**
 * Client-safe registry of academic capstone projects.
 *
 * The full specifications live in the Astro content collection
 * (content/projects/*.mdx); this module only carries the stable slugs and
 * titles needed to route calendar activities and notifications to the
 * correct project detail page without fragile free-text matching.
 */
export interface ProjectRef {
  slug: string;
  title: string;
}

export const CAPSTONE_PROJECTS: ProjectRef[] = [
  { slug: 'number-system-toolkit', title: 'Number-System and Numerical-Diagnostics Toolkit' },
  { slug: 'small-interpreter', title: 'Small Interpreter with a Documented Memory Model' },
  { slug: 'cache-aware-matrix-kernel', title: 'Cache-Aware Matrix Kernel Benchmark with Roofline Model' },
  { slug: 'authorized-timing-measurement-framework', title: 'Authorized Timing-Measurement and Analysis Framework' },
];

/** Resolve a project slug from an explicit id or from a calendar summary/title. */
export function projectSlugFromId(id: string | null | undefined): string | null {
  if (!id) return null;
  const clean = String(id).trim().toLowerCase();
  return CAPSTONE_PROJECTS.find((p) => p.slug === clean)?.slug ?? null;
}

/** Resolve a project slug from a calendar event summary, using the registered titles. */
export function projectSlugFromSummary(summary: string | null | undefined): string | null {
  const s = String(summary || '').trim().toLowerCase();
  if (!s) return null;
  for (const p of CAPSTONE_PROJECTS) {
    const title = p.title.toLowerCase();
    if (s === title || s.startsWith(`${title} `) || s.startsWith(`${title} —`) || s.startsWith(`${title} -`)) {
      return p.slug;
    }
  }
  return null;
}
