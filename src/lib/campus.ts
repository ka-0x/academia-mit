import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';

export interface CampusSubject {
  code: string;
  title: string;
  school: string;
  units: number | null;
  track: string | null;
  subjectId: string | null;
  classPage: string | null;
  status: string | null;
  note: string | null;
  department: string | null;
  grading: string | null;
  crossListed: string | null;
  prerequisite: string | null;
  recommended: string | null;
  description: string | null;
  purpose: string | null;
  preparation: string | null;
  warning: string | null;
}

export interface AcademicDateRow {
  session: string;
  level: string;
  start: string;
  end: string;
  duration: string;
}

export interface CampusTerm {
  label: string;
  kind: string | null;
  level: string | null;
  title: string | null;
  dates: string | null;
  duration: string | null;
  summary: string | null;
  status: 'current' | 'past';
  note: string | null;
  subjects: CampusSubject[];
}

export interface CampusData {
  academicDates: AcademicDateRow[];
  terms: CampusTerm[];
}

let cache: CampusData | null = null;

export async function getCampus(): Promise<CampusData> {
  if (cache) return cache;
  const url = new URL('../../content/campus.yaml', import.meta.url);
  const raw = await readFile(url, 'utf8');
  const parsed = parse(raw) as { academicDates?: any[]; terms?: any[] };
  const academicDates: AcademicDateRow[] = (parsed?.academicDates ?? []).map((row: any) => ({
    session: String(row.session ?? ''),
    level: String(row.level ?? ''),
    start: String(row.start ?? ''),
    end: String(row.end ?? ''),
    duration: String(row.duration ?? ''),
  }));
  const opt = (value: any): string | null => (value ? String(value) : null);
  const terms: CampusTerm[] = (parsed?.terms ?? []).map((term) => ({
    label: String(term.label ?? ''),
    kind: opt(term.kind),
    level: opt(term.level),
    title: opt(term.title),
    dates: opt(term.dates),
    duration: opt(term.duration),
    summary: opt(term.summary),
    status: term.status === 'past' ? 'past' : 'current',
    note: opt(term.note),
    subjects: (term.subjects ?? []).map((subject: any) => ({
      code: String(subject.code ?? ''),
      title: String(subject.title ?? ''),
      school: String(subject.school ?? ''),
      units: subject.units == null ? null : Number(subject.units),
      track: opt(subject.track),
      subjectId: opt(subject.subjectId),
      classPage: opt(subject.classPage),
      status: opt(subject.status),
      note: opt(subject.note),
      department: opt(subject.department),
      grading: opt(subject.grading),
      crossListed: opt(subject.crossListed),
      prerequisite: opt(subject.prerequisite),
      recommended: opt(subject.recommended),
      description: opt(subject.description),
      purpose: opt(subject.purpose),
      preparation: opt(subject.preparation),
      warning: opt(subject.warning),
    })),
  }));
  cache = { academicDates, terms };
  return cache;
}