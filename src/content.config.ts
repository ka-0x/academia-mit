import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const LEVELS = ['E', 'C', 'A', 'S', 'O'] as const;
const STATUSES = ['not-started', 'in-progress', 'completed', 'paused'] as const;

const resourceSchema = z.object({
  title: z.string().min(1).optional(),
  author: z.string().min(1).optional(),
  type: z.string().min(1),
  url: z.string().url(),
  year: z.union([z.number().int(), z.string()]).optional(),
  venue: z.string().min(1).optional(),
  peerReviewed: z.boolean().optional(),
  access: z.enum(['free', 'paywalled', 'restricted', 'unknown']).default('unknown'),
  topics: z.array(z.string()).default([]),
  relevance: z.string().min(1).optional(),
  priority: z.enum(['start-here', 'foundations', 'implementation', 'research', 'advanced']).optional(),
  milestone: z.string().min(1).optional(),
  doi: z.string().min(1).optional(),
  citation: z.string().min(1).optional(),
  notes: z.string().min(1).optional(),
  label: z.string().min(1).optional(),
});

const aliasSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  note: z.string().min(1).optional(),
});

const courseSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  kind: z.enum(['course', 'area']).default('course'),
  level: z.enum(LEVELS),
  status: z.enum(STATUSES).default('not-started'),
  startedOn: z.coerce.date().nullable().default(null),
  completedOn: z.coerce.date().nullable().default(null),
  hoursLogged: z.number().min(0).default(0),
  tier: z.number().int().min(1).max(3).nullable().default(null),
  stageId: z.number().int().min(0),
  stages: z.array(z.number().int().min(0)).default([]),
  prerequisites: z.array(z.string()).default([]),
  prerequisiteText: z.string().default(''),
  corequisiteText: z.string().default(''),
  aliases: z.array(aliasSchema).default([]),
  topics: z.array(z.string()).default([]),
  why: z.string().default(''),
  notes: z.string().default(''),
  resources: z.array(resourceSchema).default([]),
  problemSets: z
    .array(
      z.object({
        label: z.string().min(1),
        status: z.enum(['not-started', 'in-progress', 'completed']).default('not-started'),
        date: z.coerce.date().nullable().default(null),
        link: z.string().url().nullable().default(null),
      }),
    )
    .default([]),
  reflections: z
    .array(
      z.object({
        date: z.coerce.date(),
        text: z.string().min(1),
      }),
    )
    .default([]),
});

const stageSchema = z.object({
  id: z.number().int().min(0),
  title: z.string().min(1),
  summary: z.string().default(''),
  reviewCourses: z.array(z.string()).default([]),
  courses: z.array(courseSchema).default([]),
});

const tierItemSchema = z.object({
  code: z.string().min(1),
  label: z.string().min(1),
  course: z.string().nullable().default(null),
  external: z.boolean().default(false),
});

const tierSchema = z.object({
  id: z.number().int().min(1).max(3),
  title: z.string().min(1),
  items: z.array(tierItemSchema).default([]),
});

const prioritySelectionSchema = z.object({
  field: z.string().min(1),
  code: z.string().min(1),
  course: z.string().min(1).nullable().default(null),
  label: z.string().min(1),
  reason: z.string().default(''),
});

/** Shown in the Priorities tab for tracks that use a field-based selection instead of tiers. */
const prioritiesSchema = z.object({
  note: z.string().min(1),
  selectionTitle: z.string().min(1),
  selection: z.array(prioritySelectionSchema).default([]),
  required: z
    .array(
      z.object({
        code: z.string().min(1),
        label: z.string().min(1),
        course: z.string().min(1).nullable().default(null),
      }),
    )
    .default([]),
  footnote: z.string().default(''),
});

const curriculum = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './content/curriculum' }),
  schema: z.object({
    track: z.enum(['6-3', '6-5', '18']),
    title: z.string().min(1),
    shortTitle: z.string().min(1),
    department: z.string().min(1),
    summary: z.string().min(1),
    mission: z.string().default(''),
    sourceNote: z.string().default(''),
    stages: z.array(stageSchema).min(1),
    tiers: z.record(z.string(), tierSchema).default({}),
    priorities: prioritiesSchema.nullable().default(null),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './content/notes' }),
  schema: z.object({
    title: z.string().min(1),
    course: z.string().min(1),
    date: z.coerce.date(),
    updated: z.coerce.date().nullable().optional(),
    summary: z.string().optional(),
    sample: z.boolean().default(false),
  }),
});

const lectures = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './content/lectures' }),
  schema: z.object({
    course: z.string().min(1),
    lecture: z.union([z.string(), z.number()]),
    title: z.string().min(1),
    date: z.coerce.date().nullable().default(null),
    link: z.string().url().nullable().default(null),
    notes: z.string().nullable().default(null),
    provider: z.string().optional(),
    sample: z.boolean().default(false),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './content/research' }),
  schema: z.object({
    title: z.string().min(1),
    abstract: z.string().min(1),
    status: z.enum(['draft', 'preprint', 'published']),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    pdf: z.string().nullable().default(null),
    arxiv: z.string().url().nullable().default(null),
    scholar: z.string().url().nullable().default(null),
    doi: z.string().nullable().default(null),
    bibtex: z.string().nullable().default(null),
    featured: z.boolean().default(false),
    sample: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './content/projects' }),
  schema: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    tags: z.array(z.string()).min(1),
    date: z.coerce.date(),
    status: z.enum(['planned', 'active', 'shipped', 'archived', 'Upcoming', 'Ready to Start', 'In Progress', 'Completed', 'Paused']),
    level: z.string().min(1).optional(),
    category: z.string().min(1).optional(),
    eecsSubjects: z.array(z.string()).default([]),
    mathSubjects: z.array(z.string()).default([]),
    duration: z.string().min(1).optional(),
    scheduledPeriod: z.string().min(1).optional(),
    deliverables: z.array(z.string()).default([]),
    realWorldRelevance: z.string().min(1).optional(),
    priority: z.enum(['core', 'recommended', 'optional', 'advanced', 'deferred', 'flagship']).optional(),
    academicPeriod: z.string().min(1).optional(),
    discipline: z.string().min(1).optional(),
    subdiscipline: z.string().min(1).optional(),
    researchQuestion: z.string().min(1).optional(),
    prerequisites: z.array(z.string()).default([]),
    relatedProjects: z.array(z.string()).default([]),
    resources: z.array(resourceSchema).default([]),
    progress: z.number().int().min(0).max(100).default(0),
    repo: z.string().url().nullable().default(null),
    demo: z.string().url().nullable().default(null),
    cover: z.string().nullable().default(null),
    tech: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    sample: z.boolean().default(false),
  }),
});

const events = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './content/events' }),
  schema: z.object({
    title: z.string().min(1),
    date: z.coerce.date().nullable().default(null),
    endDate: z.coerce.date().nullable().default(null),
    category: z.enum(['hackathon', 'ctf', 'conference', 'other']),
    format: z.enum(['online', 'in-person', 'hybrid']).default('online'),
    team: z.string().nullable().default(null),
    result: z.string().nullable().default(null),
    externalUrl: z.string().url().nullable().default(null),
    tags: z.array(z.string()).default([]),
    sample: z.boolean().default(false),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './content/blog' }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    date: z.coerce.date(),
    updated: z.coerce.date().nullable().optional(),
    tags: z.array(z.string()).default([]),
    format: z.enum(['text', 'vlog']).default('text'),
    video: z.string().url().nullable().default(null),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    sample: z.boolean().default(false),
  }),
});

export const collections = { curriculum, notes, lectures, research, projects, events, blog };
