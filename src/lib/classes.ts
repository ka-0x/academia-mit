import { parse } from 'yaml';

export interface ClassLinkSet {
  preLectureCode?: string | null;
  slides?: string | null;
  code?: string | null;
  fingerExercise?: string | null;
  questions?: string | null;
  solutions?: string | null;
  [key: string]: string | null | undefined;
}

export interface ClassEntry {
  date: string;
  kind: 'lecture' | 'recitation' | 'exam' | 'pset' | 'note';
  number?: number | null;
  title?: string | null;
  readings?: string | null;
  coverage?: string | null;
  label?: string | null;
  link?: string | null;
  note?: string | null;
  links?: ClassLinkSet | null;
  readingLinks?: { label: string; url: string }[] | null;
}

export interface ClassWeek {
  number: number;
  entries: ClassEntry[];
}

export interface ClassResource {
  label: string;
  url: string;
  type: string;
}

export interface ClassReadingMaterial { label: string; url: string; note: string; }
export interface ClassContact { label: string; value: string; }
export interface ClassTextbook { title: string; author: string; year: number | null; publisher: string; url: string | null; driveUrl: string | null; note: string; }
export interface ClassSchedule { lectures: string; recitations: string; officeHours: string; instructorOH: string; }
export interface ClassAssignments { grading: string; fingerExercises: string; problemSets: string; exams: string; }
export interface ClassPolicies { screens: string; collaboration: string; extensions: string; }
export interface ClassExamPractice { label: string; url: string; }
export interface ClassReference { label: string; title: string; url: string; note: string; }
export interface ClassProblemSetItem { label: string; url: string; codeUrl: string | null; }
export interface ClassProblemSetGroup { source: string; url: string | null; items: ClassProblemSetItem[]; }
export interface ClassData {
  slug: string;
  code: string;
  title: string;
  term: string;
  school: string;
  units: number | null;
  officialUrl: string;
  canvasUrl: string | null;
  announcementsUrl: string | null;
  description: string;
  overview: string;
  variants: string;
  contact: ClassContact[];
  textbook: ClassTextbook | null;
  textbooks: ClassTextbook[];
  readingMaterials: ClassReadingMaterial[];
  readingsNote: string;
  schedule: ClassSchedule | null;
  assignments: ClassAssignments | null;
  policies: ClassPolicies | null;
  examPractice: ClassExamPractice[];
  problemSets: ClassProblemSetGroup[];
  references: ClassReference[];
  papers: { label: string; url: string; note: string }[];
  learningOutcomes: string[];
  weeks: ClassWeek[];
  resources: ClassResource[];
}

const modules = import.meta.glob('../../content/classes/*.{yaml,yml}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function parseFile(raw: string, file: string): ClassData {
  const parsed = parse(raw) as any;
  return {
    slug: String(parsed.slug ?? file.replace(/^.*\//, '').replace(/\.(yaml|yml)$/, '')),
    code: String(parsed.code ?? ''),
    title: String(parsed.title ?? ''),
    term: String(parsed.term ?? ''),
    school: String(parsed.school ?? ''),
    units: parsed.units == null ? null : Number(parsed.units),
    officialUrl: String(parsed.officialUrl ?? ''),
    canvasUrl: parsed.canvasUrl ? String(parsed.canvasUrl) : null,
    announcementsUrl: parsed.announcementsUrl ? String(parsed.announcementsUrl) : null,
    description: String(parsed.description ?? ''),
    overview: String(parsed.overview ?? ''),
    variants: String(parsed.variants ?? ''),
    contact: (parsed.contact ?? []).map((c: any) => ({ label: String(c.label ?? ''), value: String(c.value ?? '') })),
    textbook: parsed.textbook ? {
      title: String(parsed.textbook.title ?? ''),
      author: String(parsed.textbook.author ?? ''),
      year: parsed.textbook.year == null ? null : Number(parsed.textbook.year),
      publisher: String(parsed.textbook.publisher ?? ''),
      url: parsed.textbook.url ? String(parsed.textbook.url) : null,
      driveUrl: parsed.textbook.driveUrl ? String(parsed.textbook.driveUrl) : null,
      note: String(parsed.textbook.note ?? ''),
    } : null,
    textbooks: (parsed.textbooks ?? []).map((t: any) => ({
      title: String(t.title ?? ''),
      author: String(t.author ?? ''),
      year: t.year == null ? null : Number(t.year),
      publisher: String(t.publisher ?? ''),
      url: t.url ? String(t.url) : null,
      driveUrl: t.driveUrl ? String(t.driveUrl) : null,
      note: String(t.note ?? ''),
    })),
    readingMaterials: (parsed.readingMaterials ?? []).map((r: any) => ({
      label: String(r.label ?? ''),
      url: String(r.url ?? ''),
      note: String(r.note ?? ''),
    })),
    readingsNote: String(parsed.readingsNote ?? ''),
    schedule: parsed.schedule ? {
      lectures: String(parsed.schedule.lectures ?? ''),
      recitations: String(parsed.schedule.recitations ?? ''),
      officeHours: String(parsed.schedule.officeHours ?? ''),
      instructorOH: String(parsed.schedule.instructorOH ?? ''),
    } : null,
    assignments: parsed.assignments ? {
      grading: String(parsed.assignments.grading ?? ''),
      fingerExercises: String(parsed.assignments.fingerExercises ?? ''),
      problemSets: String(parsed.assignments.problemSets ?? ''),
      exams: String(parsed.assignments.exams ?? ''),
    } : null,
    policies: parsed.policies ? {
      screens: String(parsed.policies.screens ?? ''),
      collaboration: String(parsed.policies.collaboration ?? ''),
      extensions: String(parsed.policies.extensions ?? ''),
    } : null,
    examPractice: (parsed.examPractice ?? []).map((e: any) => ({ label: String(e.label ?? ''), url: String(e.url ?? '') })),
    references: (parsed.references ?? []).map((r: any) => ({
      label: String(r.label ?? ''),
      title: String(r.title ?? ''),
      url: String(r.url ?? ''),
      note: String(r.note ?? ''),
    })),
    papers: (parsed.papers ?? []).map((p: any) => ({
      label: String(p.label ?? ''),
      url: String(p.url ?? ''),
      note: String(p.note ?? ''),
    })),
    learningOutcomes: (parsed.learningOutcomes ?? []).map((o: any) => String(o)),
    problemSets: (parsed.problemSets ?? []).map((g: any) => ({
      source: String(g.source ?? ''),
      url: g.url ? String(g.url) : null,
      items: (g.items ?? []).map((i: any) => ({
        label: String(i.label ?? ''),
        url: String(i.url ?? ''),
        codeUrl: i.codeUrl ? String(i.codeUrl) : null,
      })),
    })),
    weeks: (parsed.weeks ?? []).map((w: any) => ({
      number: Number(w.number ?? 0),
      entries: (w.entries ?? []).map((e: any) => ({
        date: String(e.date ?? ''),
        kind: (e.kind ?? 'note') as ClassEntry['kind'],
        number: e.number == null ? null : Number(e.number),
        title: e.title ? String(e.title) : null,
        readings: e.readings ? String(e.readings) : null,
        coverage: e.coverage ? String(e.coverage) : null,
        label: e.label ? String(e.label) : null,
        link: e.link ? String(e.link) : null,
        note: e.note ? String(e.note) : null,
        links: e.links ? (e.links as ClassLinkSet) : null,
        readingLinks: (e.readingLinks ?? []).map((r: any) => ({ label: String(r.label ?? ''), url: String(r.url ?? '') })),
      })),
    })),
    resources: (parsed.resources ?? []).map((r: any) => ({
      label: String(r.label ?? ''),
      url: String(r.url ?? ''),
      type: String(r.type ?? 'link'),
    })),
  };
}

const cache: ClassData[] = Object.entries(modules).map(([file, raw]) => parseFile(raw, file));

export async function getClasses(): Promise<ClassData[]> {
  return cache;
}

export async function getClass(slug: string): Promise<ClassData | null> {
  return cache.find((c) => c.slug === slug) ?? null;
}

export async function getClassSlugs(): Promise<string[]> {
  return cache.map((c) => c.slug);
}
