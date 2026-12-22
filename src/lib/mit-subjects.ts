/**
 * Shared helpers for live MIT subject data. This file is imported by both the
 * build and the browser script on the roadmap subject pages, so it must stay
 * free of Node-only imports.
 */

export interface FireRoadSubject {
  subject_id?: string;
  title?: string;
  description?: string;
  instructors?: string[];
  lecture_units?: number;
  lab_units?: number;
  preparation_units?: number;
  design_units?: number;
  total_units?: number;
  offered_fall?: boolean;
  offered_spring?: boolean;
  offered_IAP?: boolean;
  offered_summer?: boolean;
  rating?: number;
  in_class_hours?: number;
  out_of_class_hours?: number;
  level?: string;
  url?: string;
  schedule?: string;
  gir_attribute?: string;
  hass_attribute?: string;
  communication_requirement?: string;
  equivalent_subjects?: string[];
  related_subjects?: string[];
  old_id?: string;
  has_final?: boolean;
  is_variable_units?: boolean;
  /** FireRoad prerequisite expression, e.g. "GIR:CAL2, (18.03/18.032)" or "6.100A". */
  prerequisites?: string;
}

export interface HydrantSubject {
  number?: string;
  name?: string;
  description?: string;
  inCharge?: string;
  prereqs?: string;
  terms?: string[];
  lectureUnits?: number;
  labUnits?: number;
  preparationUnits?: number;
  level?: string;
  rating?: number;
  hours?: number;
  url?: string;
  lectureRawSections?: string[];
  recitationRawSections?: string[];
  labRawSections?: string[];
  sectionKinds?: string[];
  same?: string;
  oldNumber?: string;
  final?: boolean;
  virtualStatus?: boolean;
  gir?: string;
  hass?: string;
  comms?: string;
  meets?: string;
}

export interface HydrantTerm {
  urlName?: string;
  startDate?: string;
  endDate?: string;
}

export interface MitSnapshot {
  generatedAt: string | null;
  fireroad: {
    source?: string;
    fetchedAt?: string;
    subjects: Record<string, FireRoadSubject>;
  };
  hydrant: {
    source?: string;
    updated?: string | null;
    term?: HydrantTerm | null;
    fetchedAt?: string;
    classes: Record<string, HydrantSubject>;
  };
}

/** Candidate keys for a roadmap code: the code itself, then the code without a trailing J. */
export function candidateCodes(code: string): string[] {
  return code.endsWith('J') ? [code, code.slice(0, -1)] : [code];
}

export function fireRoadFor(snapshot: MitSnapshot, code: string): FireRoadSubject | null {
  for (const key of candidateCodes(code)) {
    const hit = snapshot.fireroad?.subjects?.[key];
    if (hit) return hit;
  }
  return null;
}

export function hydrantFor(snapshot: MitSnapshot, code: string): HydrantSubject | null {
  for (const key of candidateCodes(code)) {
    const hit = snapshot.hydrant?.classes?.[key];
    if (hit) return hit;
  }
  return null;
}

export function fireRoadLookupUrl(code: string): string {
  return `https://fireroad.mit.edu/courses/lookup/${encodeURIComponent(code)}`;
}

export function catalogUrl(code: string, fallback?: string): string {
  if (fallback) return fallback;
  return `https://catalog.mit.edu/search/?P=${encodeURIComponent(code)}`;
}

const TERM_PREFIX = /^(Fall|Spring|Summer|IAP)\s*:\s*/i;

/** Normalise FireRoad ("Fall: P. Seidel") and Hydrant ("Fall: A. Bell,Spring: A. Bell") instructor strings. */
export function instructorNames(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : [raw];
  const names: string[] = [];
  for (const chunk of list) {
    for (const piece of chunk.split(/,(?=\s*(?:Fall|Spring|Summer|IAP)\s*:)|;|\n/i)) {
      for (const part of piece.split(/,(?=\s*[A-Z]\.)|\s+and\s+/)) {
        const name = part.replace(TERM_PREFIX, '').trim();
        if (name && !names.includes(name)) names.push(name);
      }
    }
  }
  return names;
}

export function unitString(lecture?: number, lab?: number, preparation?: number): string {
  return `${lecture ?? 0}-${lab ?? 0}-${preparation ?? 0}`;
}

export function termsList(fr: FireRoadSubject | null): string[] {
  if (!fr) return [];
  const out: string[] = [];
  if (fr.offered_fall) out.push('Fall');
  if (fr.offered_spring) out.push('Spring');
  if (fr.offered_IAP) out.push('IAP');
  if (fr.offered_summer) out.push('Summer');
  return out;
}

/** Turn a Hydrant term code such as "s27" or "f26" into "Spring 2027" / "Fall 2026". */
export function termLabel(urlName?: string | null): string {
  if (!urlName) return 'current term';
  const m = /^([fsi])(\d{2})$/i.exec(urlName);
  if (!m) return urlName;
  const name = m[1].toLowerCase() === 'f' ? 'Fall' : m[1].toLowerCase() === 's' ? 'Spring' : 'IAP';
  return `${name} 20${m[2]}`;
}

export function levelName(level?: string | null): string {
  if (!level) return '';
  return level.toUpperCase() === 'G' ? 'Graduate (G)' : 'Undergraduate (U)';
}

const DAY_NAMES: Record<string, string> = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri', S: 'Sat', U: 'Sun' };

/** MIT clock hours: 7–11 are morning, 12 is noon, 1–6 are afternoon/evening. */
function formatMitHour(token: string): string {
  const [hourText, minuteText] = token.split('.');
  const hour = Number(hourText);
  if (!Number.isFinite(hour) || hour < 1 || hour > 12) return token;
  const minutes = minuteText ? minuteText.padEnd(2, '0').slice(0, 2) : '00';
  const suffix = hour >= 7 && hour <= 11 ? 'am' : hour === 12 ? 'pm' : 'pm';
  return `${hour}:${minutes} ${suffix}`;
}

function formatMitTime(range: string): string {
  if (!range || range.toUpperCase() === 'TBA') return '';
  const [start, end] = range.split('-');
  const from = formatMitHour(start.trim());
  if (!end) return from;
  const to = formatMitHour(end.trim());
  return `${from}–${to}`;
}

export interface Meeting {
  kind: string;
  location: string;
  days: string;
  time: string;
}

/** Parse Hydrant raw section strings such as "2-135/TR/0/11-12.30" or "34-302/WF/0/10". */
export function parseMeetings(raw: string[] | undefined, kind: string): Meeting[] {
  if (!raw || raw.length === 0) return [];
  const out: Meeting[] = [];
  for (const section of raw) {
    const parts = section.split('/');
    if (parts.length < 4) {
      if (section.trim() && section.trim().toUpperCase() !== 'TBA') {
        out.push({ kind, location: section.trim(), days: '', time: '' });
      }
      continue;
    }
    const [location, dayCodes, , timeRange] = parts;
    const days = dayCodes
      .split('')
      .map((letter) => DAY_NAMES[letter])
      .filter(Boolean)
      .join(' ');
    const time = formatMitTime(timeRange);
    if (location || days || time) out.push({ kind, location: location.trim(), days, time });
  }
  return out;
}

/** Hydrant writes prerequisite alternatives as "/" and parenthetical notes as ''...''. */
export function prettifyPrereqs(raw?: string | null): string {
  if (!raw) return '';
  const text = raw.replace(/''([^']+)''/g, '$1').replace(/\s*\/\s*/g, ' or ').replace(/\s+/g, ' ').trim();
  if (!text || text.toLowerCase() === 'none') return 'None';
  return text;
}

export function formatRating(rating?: number | null): string {
  if (rating === undefined || rating === null || !Number.isFinite(rating)) return '';
  return `${rating.toFixed(1)} / 7`;
}

export function formatHours(hours?: number | null): string {
  if (hours === undefined || hours === null || !Number.isFinite(hours)) return '';
  return `${hours.toFixed(1)} h`;
}

export function formatSnapshotDate(iso?: string | null): string {
  if (!iso) return 'unknown date';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unknown date';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** Pick the best available short facts for a roadmap card. */
export function shortFacts(fr: FireRoadSubject | null, hy: HydrantSubject | null): string[] {
  const facts: string[] = [];
  const units = fr?.total_units;
  if (units !== undefined) facts.push(`${units} units`);
  const terms = termsList(fr);
  if (terms.length) facts.push(terms.join(' / '));
  const names = instructorNames(fr?.instructors ?? hy?.inCharge);
  if (names.length) facts.push(names.slice(0, 2).join(', ') + (names.length > 2 ? ' +' + (names.length - 2) : ''));
  return facts;
}
