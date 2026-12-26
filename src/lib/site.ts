import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';

const CONTENT_ROOT = fileURLToPath(new URL('../../content', import.meta.url));

function readFile(relativePath: string): string {
  return fs.readFileSync(path.join(CONTENT_ROOT, relativePath), 'utf8');
}

function loadYaml<S extends z.ZodTypeAny>(relativePath: string, schema: S): z.output<S> {
  let raw: unknown;
  try {
    raw = YAML.parse(readFile(relativePath));
  } catch (error) {
    throw new Error(`[content] Could not parse content/${relativePath}: ${(error as Error).message}`);
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`[content] content/${relativePath} is invalid:\n${issues}`);
  }
  return result.data;
}

function loadJson<S extends z.ZodTypeAny>(relativePath: string, schema: S): z.output<S> {
  let raw: unknown;
  try {
    raw = JSON.parse(readFile(relativePath));
  } catch (error) {
    throw new Error(`[content] Could not parse content/${relativePath}: ${(error as Error).message}`);
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`[content] content/${relativePath} is invalid:\n${issues}`);
  }
  return result.data;
}

const nullableUrl = z.string().url().nullable().default(null);
const nullableText = z.string().min(1).nullable().default(null);
const nullableDate = z.coerce.date().nullable().default(null);
const nullableEmail = z.string().email().nullable().default(null);

const siteSchema = z.object({
  name: z.string().min(1),
  shortName: z.string().min(1),
  role: z.string().min(1),
  tagline: z.string().min(1),
  description: z.string().min(1),
  url: z.string().url(),
  location: z.string().min(1),
  githubUsername: nullableText,
  githubRepo: nullableText,
  contactEmail: nullableEmail,
  analytics: z
    .object({
      enabled: z.boolean().default(false),
      provider: z.enum(['plausible', 'umami']).default('plausible'),
      domain: nullableText,
    })
    .default({ enabled: false, provider: 'plausible', domain: null }),
  notices: z.object({
    mit: z.string().min(1),
    khaos: z.string().min(1),
    security: z.string().min(1),
    credits: z.string().min(1),
  }),
});

const linksSchema = z.object({
  socials: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      icon: z.string().min(1),
      handle: nullableText,
      url: nullableUrl,
    }),
  ),
  contact: z.object({
    email: nullableEmail,
    location: z.string().min(1),
  }),
});

const nowSchema = z.object({
  updated: nullableDate,
  focus: nullableText,
  currentSubjects: z.array(z.string()).default([]),
  currentProject: nullableText,
  latestLog: nullableText,
  reading: z.array(z.string()).default([]),
  location: z.string().min(1),
});

const semesterSchema = z.object({
  term: nullableText,
  academicNote: z.string().default('Self-study of the MIT curriculum'),
  hoursTarget: z.number().min(0).nullable().optional().default(null),
  subjects: z
    .array(
      z.object({
        code: nullableText,
        title: z.string().min(1),
        goal: nullableText,
        /** School or institution, for example "MIT" or "UC Irvine". */
        school: nullableText,
        /** Units for the term, for example 12. Null hides the number. */
        units: z.number().min(0).nullable().default(null),
        note: nullableText,
      }),
    )
    .default([]),
  weeklyPlan: z
    .array(
      z.object({
        day: z.string().min(1),
        focus: z.string().min(1),
        hours: z.number().min(0).nullable().optional().default(null),
      }),
    )
    .default([]),
  goals: z
    .array(
      z.object({
        text: z.string().min(1),
        done: z.boolean().default(false),
      }),
    )
    .default([]),
});

const journeySchema = z.object({
  milestones: z.array(
    z.object({
      id: z.string().min(1),
      date: nullableDate,
      category: z.enum(['learning', 'venture', 'research', 'event']),
      title: z.string().min(1),
      summary: z.string().min(1),
      details: z.array(z.string()).default([]),
      link: nullableText,
    }),
  ),
});

const khaosSchema = z.object({
  name: z.string().min(1),
  status: z.string().min(1),
  tagline: z.string().min(1),
  founder: z.object({
    name: z.string().min(1),
    title: z.string().min(1),
    line: z.string().min(1),
  }),
  summary: z.string().min(1),
  timeframeNote: z.string().min(1),
  layers: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1),
        subtitle: z.string().min(1),
        businesses: z.array(
          z.object({
            name: z.string().min(1),
            description: nullableText,
            /** Public-safe timing, for example "Phase 0 simulation and paper trading; live trading in Phase 1". */
            timing: nullableText,
          }),
        ),
      }),
    )
    .min(1),
  phases: z
    .array(
      z.object({
        id: z.number().int().min(0),
        name: z.string().min(1),
        title: z.string().min(1),
        /** Planning target, for example "Months 0–12" or "Year 7 onward". */
        timeframe: z.string().min(1),
        status: z.enum(['in-progress', 'not-started', 'complete']),
        outline: z.enum(['solid', 'dashed']),
        summary: z.string().min(1),
        gates: z.array(z.string()).default([]),
        activities: z.array(z.string()).default([]),
      }),
    )
    .min(1),
  principles: z.array(z.string()).default([]),
  updatesTag: z.string().default('khaos'),
});

const studyLogSchema = z.array(
  z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
    subject: z.string().min(1),
    minutes: z.number().int().min(1).max(1440),
    note: z.string().default(''),
  }),
);

export type SiteConfig = z.infer<typeof siteSchema>;
export type LinksConfig = z.infer<typeof linksSchema>;
export type NowConfig = z.infer<typeof nowSchema>;
export type SemesterConfig = z.infer<typeof semesterSchema>;
export type JourneyConfig = z.infer<typeof journeySchema>;
export type KhaosConfig = z.infer<typeof khaosSchema>;
export type StudyLogEntry = z.infer<typeof studyLogSchema>[number];

const cache: {
  site?: SiteConfig;
  links?: LinksConfig;
  now?: NowConfig;
  semester?: SemesterConfig;
  journey?: JourneyConfig;
  khaos?: KhaosConfig;
  studyLog?: StudyLogEntry[];
} = {};

export function getSite(): SiteConfig {
  cache.site ??= loadYaml('site.yaml', siteSchema);
  return cache.site;
}

export function getLinks(): LinksConfig {
  cache.links ??= loadYaml('links.yaml', linksSchema);
  return cache.links;
}

export function getNow(): NowConfig {
  cache.now ??= loadYaml('now.yaml', nowSchema);
  return cache.now;
}

export function getSemester(): SemesterConfig {
  cache.semester ??= loadYaml('semester.yaml', semesterSchema);
  return cache.semester;
}

export function getJourney(): JourneyConfig {
  cache.journey ??= loadYaml('journey.yaml', journeySchema);
  return cache.journey;
}

export function getKhaos(): KhaosConfig {
  cache.khaos ??= loadYaml('khaos.yaml', khaosSchema);
  return cache.khaos;
}

export function getStudyLog(): StudyLogEntry[] {
  cache.studyLog ??= loadJson('log/study-log.json', studyLogSchema);
  return cache.studyLog;
}

/** Convert Date objects to ISO strings so data can pass safely to client islands. */
export function serialize<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
