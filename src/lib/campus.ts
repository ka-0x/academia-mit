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
  level: string | null;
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
  const terms: CampusTerm[] = (parsed?.terms ?? []).map((term) => ({
    label: String(term.label ?? ''),
    level: term.level ? String(term.level) : null,
    status: term.status === 'past' ? 'past' : 'current',
    note: term.note ? String(term.note) : null,
    subjects: (term.subjects ?? []).map((subject: any) => ({
      code: String(subject.code ?? ''),
      title: String(subject.title ?? ''),
      school: String(subject.school ?? ''),
      units: subject.units == null ? null : Number(subject.units),
      track: subject.track ? String(subject.track) : null,
      subjectId: subject.subjectId ? String(subject.subjectId) : null,
      classPage: subject.classPage ? String(subject.classPage) : null,
      status: subject.status ? String(subject.status) : null,
      note: subject.note ? String(subject.note) : null,
    })),
  }));
  cache = { academicDates, terms };
  return cache;
}