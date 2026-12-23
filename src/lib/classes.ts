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
