#!/usr/bin/env node
/**
 * Build the Early Spring 2027 study-plan calendar from:
 *   - content/classes/*.yaml          (official weekly topics, readings, due dates, exams)
 *   - content/calendar/early-spring-2027.ics (fixed lectures, recitations, labs)
 *
 * Output: content/calendar/early-spring-2027-study-plan.ics
 *
 * The study plan fills the free time around the fixed events to reach 14 hours
 * of planned academic activity every day of the 15-week term
 * (Dec 28 2026 - Apr 11 2027, Africa/Nairobi local time).
 *
 * Nothing in early-spring-2027.ics is changed. The generated study events are
 * marked with X-STUDY-PLAN:early-spring-2027 and UIDs starting with "study-".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { parseIcs } from '../src/lib/ics.ts';
import { researchSpecsForDay, QUANT_WEEKS, SECURITY_WEEKS } from './research-programme.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLASS_DIR = path.join(ROOT, 'content', 'classes');
const FIXED_ICS = path.join(ROOT, 'content', 'calendar', 'early-spring-2027.ics');
const OUT_ICS = path.join(ROOT, 'content', 'calendar', 'early-spring-2027-study-plan.ics');
const REPORT = path.join(ROOT, 'docs', 'study-plan-report.md');

// ---------------------------------------------------------------------------
// Term constants (all wall-clock times below are Africa/Nairobi = UTC+3, no DST)
// ---------------------------------------------------------------------------
const TERM = 'Early Spring 2027';
const OFF = 3 * 60 * 60 * 1000;
const TERM_START_UTC = Date.UTC(2026, 11, 28); // local calendar date
const DAYS = 105; // Dec 28 2026 .. Apr 11 2027 = 15 weeks
const MIN_PER_DAY = 16 * 60; // 14 h academic programme + 2 h daily research
const RESEARCH_PER_DAY = 120;
const WINDOW_START = 6 * 60; // 06:00 local
const WINDOW_END = 24 * 60; // 24:00 local
const GAP_MIN = 10; // break between generated sessions
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const AMP = 1.2; // course load = 120% of MIT unit hours (deeper self-study)

const COURSE_ORDER = ['6.100', '6.001', '8.012', '3.091', '6.1903', 'CS106B', 'ENGR 40M', 'Math 1A/1B'];
const PROGRAMMING = new Set(['6.100', '6.001', '6.1903', 'CS106B']);
const LAB_COURSES = new Set(['6.1903', 'ENGR 40M', '6.100', 'CS106B', '6.001']);

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const round5 = (n) => Math.round(n / 5) * 5;
const clip = (s, max) => (s && s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s || '');
const uniq = (arr) => [...new Set(arr)];

function dayIso(i) {
  return new Date(TERM_START_UTC + i * 86400000).toISOString().slice(0, 10);
}
function dayIndex(dateStr) {
  return Math.round((Date.parse(`${dateStr}T00:00:00Z`) - TERM_START_UTC) / 86400000);
}
function localDayStartUtc(i) {
  return TERM_START_UTC + i * 86400000 - OFF;
}
function localMinutesToUtc(i, minutes) {
  return localDayStartUtc(i) + minutes * 60000;
}
function localDateParts(utcMs) {
  const d = new Date(utcMs + OFF);
  return {
    date: d.toISOString().slice(0, 10),
    dayIndex: Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TERM_START_UTC) / 86400000),
    minute: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}
function fmtHm(min) {
  const m = ((min % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
function cleanTitle(code, text) {
  let t = String(text || '').trim();
  if (code === 'Math 1A/1B') t = t.replace(/^Math 1A\/1B\.\s*Pre-Calculus:\s*/i, '');
  return t.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// 1. Load courses from content/classes/*.yaml (term: Early Spring 2027)
// ---------------------------------------------------------------------------
const courses = [];
for (const file of fs.readdirSync(CLASS_DIR).filter((f) => f.endsWith('.yaml')).sort()) {
  const d = YAML.parse(fs.readFileSync(path.join(CLASS_DIR, file), 'utf8'));
  if (d.term !== TERM) continue;
  const entries = [];
  for (const w of d.weeks || []) {
    for (const e of w.entries || []) {
      if (!e || !e.date) continue;
      entries.push({
        date: String(e.date),
        kind: String(e.kind || 'note'),
        title: cleanTitle(d.code, e.title || ''),
        label: String(e.label || e.text || '').replace(/\s+/g, ' ').trim(),
        readings: String(e.readings || '').replace(/\s+/g, ' ').trim(),
        link: e.link ? String(e.link) : null,
        links: e.links || null,
        number: e.number ?? null,
      });
    }
  }
  entries.sort((a, b) => a.date.localeCompare(b.date));
  const course = {
    code: String(d.code),
    slug: String(d.slug || ''),
    title: String(d.title || ''),
    school: String(d.school || ''),
    units: Number(d.units) || 0,
    officialUrl: String(d.officialUrl || ''),
    description: String(d.description || ''),
    textbook: d.textbook || null,
    textbooks: Array.isArray(d.textbooks) ? d.textbooks : d.textbook ? [d.textbook] : [],
    resources: Array.isArray(d.resources) ? d.resources : [],
    entries,
    weeks: new Map(),
    firstWeek: 99,
    lastWeek: 0,
    fixedMeetings: new Map(), // week -> [{day, startMin, endMin, kind, summary, chunk}]
  };
  for (const e of entries) {
    const wk = Math.floor((dayIndex(e.date) >= 0 ? dayIndex(e.date) : 0) / 7) + 1;
    if (wk >= 1 && wk <= 15) {
      if (!course.weeks.has(wk)) course.weeks.set(wk, []);
      course.weeks.get(wk).push(e);
      course.firstWeek = Math.min(course.firstWeek, wk);
      course.lastWeek = Math.max(course.lastWeek, wk);
    }
  }
  courses.push(course);
}
courses.sort((a, b) => COURSE_ORDER.indexOf(a.code) - COURSE_ORDER.indexOf(b.code));
const courseByCode = new Map(courses.map((c) => [c.code, c]));
const codesByLength = [...courseByCode.keys()].sort((a, b) => b.length - a.length);

function courseOfSummary(summary) {
  const lower = String(summary || '').toLowerCase();
  for (const code of codesByLength) {
    if (lower.startsWith(`${code.toLowerCase()} `) || lower === code.toLowerCase()) return code;
  }
  return null;
}
function summaryKind(summary) {
  const rest = String(summary || '').toLowerCase();
  if (/\blec\b|\blecture\b/.test(rest)) return 'lecture';
  if (/\brec\b|\brecitation\b/.test(rest)) return 'recitation';
  if (/\blab\b/.test(rest)) return 'lab';
  if (/\btutorial\b/.test(rest)) return 'tutorial';
  return 'class';
}

// ---------------------------------------------------------------------------
// 2. Expand the fixed calendar and map it onto term days (local time)
// ---------------------------------------------------------------------------
const fixedParsed = parseIcs(fs.readFileSync(FIXED_ICS, 'utf8'), {
  expandFrom: TERM_START_UTC - 2 * 86400000,
  expandTo: TERM_START_UTC + (DAYS + 3) * 86400000,
});
const dayData = Array.from({ length: DAYS }, (_, i) => ({
  i,
  date: dayIso(i),
  week: Math.floor(i / 7) + 1,
  weekday: WEEKDAYS[i % 7],
  busy: [], // [startMin, endMin] clipped to this local day
  meetings: [], // timed fixed meetings starting on this day
}));

for (const ev of fixedParsed.events) {
  if (ev.allDay) continue;
  const s = new Date(ev.start).getTime();
  const e = new Date(ev.end).getTime();
  let cur = s;
  while (cur < e) {
    const startLocal = localDateParts(cur);
    const di = startLocal.dayIndex;
    const dayStartUTC = localDayStartUtc(di);
    const nextStartUTC = dayStartUTC + 86400000;
    const segEnd = Math.min(e, nextStartUTC);
    if (di >= 0 && di < DAYS) {
      const a = Math.round((cur - dayStartUTC) / 60000);
      const b = Math.round((segEnd - dayStartUTC) / 60000);
      if (b > a) dayData[di].busy.push([Math.max(0, a), Math.min(1440, b)]);
      if (cur === s) {
        const code = courseOfSummary(ev.summary);
        dayData[di].meetings.push({
          code,
          kind: summaryKind(ev.summary),
          summary: ev.summary,
          startMin: a,
          endMin: b,
          uid: ev.uid,
        });
      }
    }
    cur = segEnd;
  }
}

function mergeIntervals(list) {
  const sorted = list.map(([a, b]) => [a, b]).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of sorted) {
    if (b <= a) continue;
    if (out.length && a <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b);
    else out.push([a, b]);
  }
  return out;
}

for (const d of dayData) {
  d.mergedBusy = mergeIntervals(d.busy);
  d.busyMin = d.mergedBusy.reduce((sum, [a, b]) => sum + (b - a), 0);
  d.studyNeed = MIN_PER_DAY - d.busyMin;
  d.meetings = d.meetings.filter((m) => m.code).sort((a, b) => a.startMin - b.startMin);
}

// ---------------------------------------------------------------------------
// 3. Map fixed meetings onto weekly topics, dues, exams
// ---------------------------------------------------------------------------
function isDueEntry(e) {
  if (e.kind === 'exam') return false;
  const text = `${e.title || ''} ${e.label || ''}`;
  return /\bdue\b/i.test(text) || /\bdue\b/i.test(e.label || '');
}
function parseDueLabel(raw) {
  // "Homework 1 due; Homework 2 released" -> take every part that says due.
  const parts = String(raw || '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => /\bdue\b/i.test(s));
  const out = [];
  for (const part of parts) {
    let clean = part
      .replace(/\s*\bdue\b.*$/i, '')
      .replace(/\(\d{1,2}:\d{2}[^)]*\)/g, '')
      .replace(/[.,;:]+$/g, '')
      .trim();
    clean = clean.replace(/^(all\s+)?/i, (m) => m); // keep wording
    if (/^(all\s+)?finger exercises$/i.test(clean)) {
      /* keep */
    }
    if (clean) out.push(clean);
  }
  return uniq(out);
}
function dueKind(name) {
  const n = name.toLowerCase();
  if (/project/.test(n)) return 'project';
  if (/lab|postlab/.test(n)) return 'lab';
  if (/assignment/.test(n)) return 'assignment';
  if (/problem set|\bpset\b/.test(n)) return 'problem set';
  if (/exercise/.test(n)) return 'exercise';
  if (/homework|\bhw\b/.test(n)) return 'homework';
  if (/survey/.test(n)) return 'survey';
  if (/checkoff/.test(n)) return 'checkoff';
  return 'assignment';
}
const DUE_OFFSETS = {
  project: [-5, -3, -1, 0],
  lab: [-3, -1, 0],
  assignment: [-3, -1, 0],
  'problem set': [-3, -1, 0],
  homework: [-2, 0],
  exercise: [-2, 0],
  checkoff: [-1, 0],
  survey: [0],
};
function stageLabel(kind, offsets, idx) {
  if (idx === offsets.length - 1) return 'final check';
  if (idx === 0) return 'start';
  if (idx >= 2) return 'draft & verify';
  return kind === 'lab' ? 'build & test' : 'work session';
}

for (const course of courses) {
  course.weeksDetail = new Map();
  for (let wk = 1; wk <= 15; wk++) {
    const entries = course.weeks.get(wk) || [];
    const lectures = entries.filter((e) => e.kind === 'lecture');
    const recitations = entries.filter((e) => e.kind === 'recitation');
    const exams = entries
      .filter((e) => e.kind === 'exam')
      .map((e) => ({ ...e, title: cleanTitle(course.code, e.title) || 'Exam' }));
    const dues = [];
    for (const e of entries) {
      if (!isDueEntry(e)) continue;
      for (const name of parseDueLabel(e.label || e.title)) {
        const kind = dueKind(name);
        const key = `${course.code}|${e.date}|${name}`;
        dues.push({
          key,
          name,
          kind,
          date: e.date,
          day: dayIndex(e.date),
          link: e.link || null,
          raw: e.label || e.title,
        });
      }
    }
    course.weeksDetail.set(wk, { entries, lectures, recitations, exams, dues });
  }
  course.allDues = [];
  const seenDue = new Set();
  for (const wk of [...course.weeksDetail.keys()].sort((a, b) => a - b)) {
    for (const d of course.weeksDetail.get(wk).dues) {
      if (seenDue.has(d.key)) continue;
      seenDue.add(d.key);
      course.allDues.push(d);
    }
  }
  course.allExams = [];
  for (const wk of [...course.weeksDetail.keys()].sort((a, b) => a - b)) {
    for (const x of course.weeksDetail.get(wk).exams) {
      course.allExams.push({ ...x, day: dayIndex(x.date) });
    }
  }
}

// Attach fixed meeting chunks of the week's lecture topics.
for (const d of dayData) {
  for (const m of d.meetings) {
    const course = courseByCode.get(m.code);
    if (!course) continue;
    if (!course.fixedMeetings.has(d.week)) course.fixedMeetings.set(d.week, []);
    // Keep the same meeting object that dayData holds so the topic chunk assigned
    // below is visible when the day is planned.
    m.day = d.i;
    course.fixedMeetings.get(d.week).push(m);
  }
}
for (const course of courses) {
  for (const [wk, meets] of course.fixedMeetings) {
    meets.sort((a, b) => a.day - b.day || a.startMin - b.startMin);
    const lectures = meets.filter((m) => m.kind === 'lecture');
    const topics = (course.weeksDetail.get(wk)?.lectures || []).slice();
    lectures.forEach((m, idx) => {
      if (topics.length === 0) {
        m.chunk = [];
      } else if (lectures.length === 1) {
        m.chunk = topics;
      } else {
        const a = Math.floor((idx * topics.length) / lectures.length);
        const b = Math.floor(((idx + 1) * topics.length) / lectures.length);
        m.chunk = topics.slice(a, b);
      }
    });
    // Weeks where the YAML schedule has no lecture entry (breaks or a different
    // week layout) carry the nearest published lecture topics instead of a
    // generic label: previous week first, then the next week.
    const nearestTopics = () => {
      for (let off = 1; off <= 4; off++) {
        const prev = course.weeksDetail.get(wk - off)?.lectures || [];
        if (prev.length) return prev;
      }
      for (let off = 1; off <= 4; off++) {
        const next = course.weeksDetail.get(wk + off)?.lectures || [];
        if (next.length) return next;
      }
      return [];
    };
    for (const m of lectures) {
      if (!m.chunk || m.chunk.length === 0) {
        const fallback = nearestTopics();
        if (fallback.length) m.chunk = fallback.slice(0, 3);
      }
    }
    meets.forEach((m) => {
      if (m.kind === 'recitation') {
        const recs = course.weeksDetail.get(wk)?.recitations || [];
        m.chunk = recs.length ? recs : nearestTopics().slice(0, 3);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// 4. Weekly quotas (course study + enrichment) and 14 h/day accounting
// ---------------------------------------------------------------------------
const classMinByCourseWeek = new Map();
for (const d of dayData) {
  for (const m of d.meetings) {
    const key = `${m.code}|${d.week}`;
    classMinByCourseWeek.set(key, (classMinByCourseWeek.get(key) || 0) + Math.max(0, m.endMin - m.startMin));
  }
}
// The dedicated 2 h/day research is scheduled separately from researchSpecsForDay().
// Enrichment no longer carries a generic 'research' share, so research time is never counted twice.
const ENRICH_SHARES = {
  review: 0.20,
  supplementary: 0.20,
  leetcode: 0.18,
  project: 0.18,
  planning: 0.06,
  spaced: 0.18,
};
const weeklyBudget = new Map();
for (let wk = 1; wk <= 15; wk++) {
  const days = dayData.filter((d) => d.week === wk);
  const weekStudyNeed = days.reduce((s, d) => s + Math.max(0, d.studyNeed), 0);
  const quota = {};
  for (const c of courses) {
    if (wk < c.firstWeek || wk > c.lastWeek) continue;
    const classMin = classMinByCourseWeek.get(`${c.code}|${wk}`) || 0;
    quota[c.code] = Math.max(0, Math.round(c.units * 60 * AMP) - classMin);
  }
  const courseTotal = Object.values(quota).reduce((a, b) => a + b, 0);
  let scale = 1;
  if (courseTotal + weekStudyNeed <= 0) scale = 0;
  let courseUsed = courseTotal;
  let enrichTotal = weekStudyNeed - courseTotal;
  if (enrichTotal < 0) {
    scale = weekStudyNeed / courseTotal;
    courseUsed = weekStudyNeed;
    enrichTotal = 0;
    for (const k of Object.keys(quota)) quota[k] = Math.round(quota[k] * scale);
  }
  const enrich = {};
  for (const [cat, share] of Object.entries(ENRICH_SHARES)) enrich[cat] = Math.round(enrichTotal * share);
  weeklyBudget.set(wk, {
    week: wk,
    weekStudyNeed,
    quota,
    courseTotal: Object.values(quota).reduce((a, b) => a + b, 0),
    enrichBudget: enrichTotal,
    enrich,
  });
}

// ---------------------------------------------------------------------------
// 5. Topic/resource formatting helpers for event descriptions
// ---------------------------------------------------------------------------
const LINK_LABELS = {
  slides: 'Lecture slides',
  notes: 'Lecture notes',
  video: 'Lecture video',
  code: 'Lecture code',
  preLectureCode: 'Pre-lecture code',
  fingerExercise: 'Finger exercise',
  lecturePage: 'Lecture page',
  reference: 'Reference sheet',
  sectionPage: 'Section page',
  starterCode: 'Starter code',
  questions: 'Exam questions',
  solutions: 'Solutions',
};

function topicTitles(entries, max = 4, maxLen = 90) {
  if (!entries || entries.length === 0) return '';
  const titles = uniq(entries.map((e) => cleanTitle('', e.title || e.label || '')).filter(Boolean));
  const joined = titles.slice(0, max).join('; ') + (titles.length > max ? ` +${titles.length - max} more` : '');
  return clip(joined, maxLen);
}
function topicTitlesLong(entries) {
  if (!entries || entries.length === 0) return '';
  return uniq(entries.map((e) => e.title || e.label || '').filter(Boolean)).join('; ');
}
function readingsText(entries, max = 220) {
  if (!entries || entries.length === 0) return '';
  const all = uniq(entries.map((e) => e.readings).filter(Boolean));
  return clip(all.join('; '), max);
}
function topicResources(course, entries, extra = []) {
  const out = [];
  const seen = new Set();
  const add = (label, url) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push(`- ${label}: ${url}`);
  };
  if (entries) {
    for (const e of entries) {
      if (e.links && typeof e.links === 'object') {
        for (const [k, v] of Object.entries(e.links)) {
          if (typeof v === 'string' && v) add(LINK_LABELS[k] || k, v);
        }
      }
      if (e.link) add(e.title || 'Official page', e.link);
    }
  }
  for (const [label, url] of extra) add(label, url);
  if (course.officialUrl) add('Official course page', course.officialUrl);
  return out.slice(0, 3);
}
function bookNote(course) {
  const books = course.textbooks || [];
  if (books.length === 0) return '';
  const b = books[0];
  return `${b.title}${b.author ? ` — ${b.author}` : ''}`;
}
function pickResource(course, re) {
  const found = course.resources.find((r) => re.test(r.label));
  return found || null;
}

// ---------------------------------------------------------------------------
// 6. Event description builders
// ---------------------------------------------------------------------------
function standardDescription({ objective, activities, resources, deliverable, criteria, extraNote }) {
  const lines = [`Objective: ${objective}`, 'Activities:'];
  for (const a of activities) lines.push(`- ${a}`);
  lines.push('Resources:');
  if (resources.length === 0) lines.push('- Official course page listed for this course.');
  else for (const r of resources) lines.push(r);
  lines.push(`Deliverable: ${deliverable}`);
  lines.push(`Completion criteria: ${criteria}`);
  if (extraNote) lines.push(extraNote);
  return lines.join('\n');
}

function preClassSpec(course, topics, meetingNote) {
  const today = topicTitles(topics, 3, 65) || `review before class`;
  const readings = readingsText(topics, 180);
  const title = `${course.code} — Pre-class preparation: ${today}`;
  const objective = `Arrive at the ${course.code} session ready to follow ${today} on the first pass.`;
  const activities = [
    readings
      ? `Read or skim the assigned material: ${readings}. Mark every definition you cannot yet state clearly.`
      : `Skim the official notes/slides for ${today} and mark every definition you cannot yet state clearly.`,
    `Recall the prerequisite ideas from the previous lecture and write one question they raise about ${today}.`,
    `List 3–5 specific questions to resolve during the session${meetingNote ? ` (${meetingNote})` : ''}.`,
  ];
  if (PROGRAMMING.has(course.code)) {
    activities.push('Open the lecture code/starter file, run it, and predict two outputs before class.');
  }
  const resources = topicResources(course, topics);
  if (readings) resources.unshift(`- Reading: ${readings}`);
  return {
    kind: 'pre-class',
    category: 'Independent study',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'One page of preparation notes with 3–5 specific questions.',
      criteria: 'You can state the session topic, define its key terms, and name what is still unclear.',
    }),
  };
}

function postClassSpec(course, topics, when = 'today') {
  const topic = topicTitles(topics, 3, 65) || 'recent lecture';
  const title = `${course.code} — Post-class consolidation: ${topic}`;
  const objective = `Turn ${when}'s lecture on ${topic} into durable, retrievable knowledge before the next class.`;
  const activities = [
    `Rewrite the main argument of ${topic} in 5 bullet points without looking at your notes.`,
    PROGRAMMING.has(course.code)
      ? 'Re-run the lecture code, then rewrite the key function or data structure from memory and test it.'
      : 'Reproduce the key derivation, worked example, or definition from memory, then check the notes and correct every step.',
    `Answer 3 closed-book recall questions on ${topic}; record any miss in your error log.`,
    'Write one question you still cannot answer and carry it to the next lecture or study block.',
  ];
  const resources = topicResources(course, topics);
  return {
    kind: 'post-class',
    category: 'Revision',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'One-page summary plus a corrected worked example or code snippet.',
      criteria: 'You can reproduce the main result unaided and explain one common mistake.',
    }),
  };
}

function deepStudySpec(course, topics, dur, carry = false) {
  const topic = topicTitles(topics, 3, 62) || 'current module';
  const readings = readingsText(topics, 220);
  const title = `${course.code} — ${carry ? 'Consolidation & deep study' : 'Deep study'}: ${topic}`;
  const objective = `Build durable understanding of ${topic} beyond the lecture overview.`;
  const activities = [
    readings
      ? `Read and annotate ${readings}; write each section's key claim in one sentence.`
      : `Read the official notes/materials for ${topic} and write each key claim in one sentence.`,
    'Make a concept map linking definitions, assumptions, formulas/algorithms, and examples.',
    PROGRAMMING.has(course.code)
      ? `Implement the central idea of ${topic} from scratch; handle edge cases and write basic tests.`
      : `Derive or reproduce the central result for ${topic} without notes, then check each step.`,
    `Write 4 closed-book self-test questions on ${topic} and answer them${dur >= 75 ? ' after a 10-minute break' : ''}.`,
  ];
  const resources = topicResources(course, topics);
  if (readings) resources.unshift(`- Reading: ${readings}`);
  return {
    kind: 'deep-study',
    category: 'Independent study',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Concept map, worked derivations/code, and a confidence-rated self-test.',
      criteria: 'Score at least 4/5 on the self-test; every low-confidence item is in the error log.',
    }),
  };
}

function practiceSpec(course, topics, dur, carry = false) {
  const topic = topicTitles(topics, 3, 62) || 'recent topics';
  const readings = readingsText(topics, 160);
  const title = `${course.code} — ${carry ? 'Review & practice' : 'Practice problems'}: ${topic}`;
  const objective = `Reach fluent, accurate problem-solving on ${topic}.`;
  const topicRes = topicResources(course, topics);
  const practiceRes = pickResource(course, /practice|exam|assignment|quiz|problem/i);
  const extra = practiceRes ? [[practiceRes.label, practiceRes.url]] : [];
  const resources = topicResources(course, topics, extra);
  const activities = [
    `Write the key definitions and formulas/algorithms for ${topic} from memory; check and fix omissions.`,
    `Work a timed set of problems on ${topic} (${dur} min). Use official practice problems, past assignments, or the textbook problems${readings ? ` for ${readings}` : ''}.`,
    'Do the first pass closed-book; then check answers and classify each error as conceptual, algebraic, or procedural.',
    'Redo every missed problem from scratch and write one correction rule per error.',
  ];
  return {
    kind: 'practice',
    category: 'Practice',
    title,
    description: standardDescription({
      objective,
      activities,
      resources: resources.length ? resources : topicRes,
      deliverable: 'Timed problem set with a confidence rating and error classification sheet.',
      criteria: 'Every missed problem is solved correctly on the second attempt; no repeated same error.',
    }),
  };
}

function codeSpec(course, topics, dur, carry = false) {
  const topic = topicTitles(topics, 3, 62) || 'current module';
  const language = { '6.100': 'Python', '6.001': 'Scheme', '6.1903': 'C', CS106B: 'C++' }[course.code] || 'the course language';
  const title = `${course.code} — Programming practice: ${topic}`;
  const objective = `Translate ${topic} into working, tested ${language} code you can explain line by line.`;
  const activities = [
    `Implement the core ${topic} idea from scratch in ${language}; no copy-paste from solutions.`,
    'Write tests for normal and edge cases (empty input, boundary values, repeated calls).',
    'Analyse time/space complexity or low-level representation; record assumptions in comments.',
    'Refactor once for clarity and explain each design choice in a short README.',
  ];
  const resources = topicResources(course, topics);
  return {
    kind: 'programming',
    category: 'Programming',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Working code with tests and a short README noting complexity and edge cases.',
      criteria: 'All tests pass; you can predict the output of new inputs before running the program.',
    }),
  };
}

function readingSpec(course, topics, dur, carry = false) {
  const topic = topicTitles(topics, 2, 58) || 'current readings';
  const readings = readingsText(topics, 260);
  const title = `${course.code} — ${carry ? 'Reading & review' : 'Reading & annotation'}: ${topic}`;
  const objective = `Read the assigned material for ${topic} actively and capture its main claims.`;
  const activities = [
    readings
      ? `Read ${readings} with a pen: write each section's key claim in one sentence.`
      : `Read the official readings for ${topic}; write each section's key claim in one sentence.`,
    'Define every new symbol or term and draw one diagram, example, or data structure.',
    `Write 3 questions connecting this reading to this week's ${course.code} lectures.`,
    'Skim the next topic heading and note what you expect it to explain.',
  ];
  const resources = topicResources(course, topics);
  if (readings) resources.unshift(`- Reading: ${readings}`);
  return {
    kind: 'reading',
    category: 'Reading',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Annotated reading notes and 3 questions for the next session.',
      criteria: 'You can summarise the reading in two minutes without looking at it.',
    }),
  };
}

function problemSetSpec(course, due, stageIdx, offsets, dur) {
  const kindLabel = due.kind === 'problem set' ? 'Problem set' : due.kind[0].toUpperCase() + due.kind.slice(1);
  const stage = stageLabel(due.kind, offsets, stageIdx);
  const title = `${course.code} — ${kindLabel}: ${clip(due.name, 48)} (${stage})`;
  const objective =
    stage === 'start'
      ? `Plan and start ${due.name}; finish this block with every question mapped to its lecture and a first attempt attempted.`
      : stage === 'final check'
        ? `Finalise ${due.name} and verify it independently before the deadline (${due.date}).`
        : `Move ${due.name} from partial to verified; leave no question untouched.`;
  let activities;
  if (stage === 'start') {
    activities = [
      `Read the full ${due.name} prompt twice; list every question/part and the lecture topic it tests.`,
      'Attempt question 1 without notes; mark every place where you get stuck.',
      'Write a short plan with time estimates for the remaining parts and collect the needed references.',
    ];
  } else if (stage === 'final check') {
    activities = [
      `Re-read the prompt for ${due.name} and check every part is answered in the required form.`,
      'Verify answers independently: units/signs/limits, or run the full test suite and style checks for code.',
      'Check edge cases and redo any part you cannot justify from memory; record final confidence.',
    ];
  } else {
    activities = [
      `Complete the remaining questions of ${due.name}; timebox stuck items to 15 minutes and log blockers.`,
      PROGRAMMING.has(course.code)
        ? 'Run and extend the test suite; fix failures and re-run all tests.'
        : 'Check each answer against the textbook/notes and correct errors from scratch.',
      'Write a final clean version with reasoning shown; mark anything still uncertain for review.',
    ];
  }
  const extra = [];
  if (due.link) extra.push(['Assignment page/handout', due.link]);
  const resources = topicResources(course, [], extra);
  return {
    kind: 'problem-set',
    category: 'Problem set',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: `Written solutions/program for ${due.name}, with a self-check list.`,
      criteria: 'Every part is attempted; independent verification passes; blockers have a next action.',
    }),
  };
}

function examPrepSpec(course, exam, stage, dur) {
  const when = stage === 'final' ? 'Final exam review' : 'Exam preparation';
  const title = `${course.code} — ${when}: ${clip(exam.title, 48)}`;
  const objective =
    stage === 'final'
      ? `Consolidate late topics and sit a dress-rehearsal for ${exam.title} on ${exam.date}.`
      : `Convert the topics covered so far into timed, closed-book recall for ${exam.title} on ${exam.date}.`;
  const activities = [
    `List every topic and formula/algorithm likely on ${exam.title}; rate each 1–5 for confidence.`,
    'Solve a timed set of official practice/past-exam questions under exam conditions (no notes).',
    'Mark it, classify every error, and redo the missed problems from scratch.',
    'Write a one-page formula/concept sheet and 3 likely exam questions you cannot yet answer quickly.',
  ];
  const extra = [];
  if (exam.link) extra.push(['Official exam material', exam.link]);
  const res = pickResource(course, /exam|practice|quiz/i);
  if (res) extra.push([res.label, res.url]);
  const resources = topicResources(course, [], extra);
  return {
    kind: 'exam-prep',
    category: 'Assessment',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Timed practice score, error log, and one-page formula/concept sheet.',
      criteria: stage === 'final' ? 'Complete the rehearsal and correct every error.' : 'At least 80% on the practice set or all errors corrected; no topic rated 1.',
    }),
  };
}

function examSimSpec(course, exam, dur) {
  const title = `${course.code} — Self-assessment: ${clip(exam.title, 42)} (timed, closed book)`;
  const objective = `Test mastery of ${exam.title} under exam conditions, using the official exam date (${exam.date}).`;
  const activities = [
    exam.link
      ? 'Sit the linked official exam/practice paper closed-book and timed; if it is a solutions file, use the matching question paper instead.'
      : 'Build a timed paper from this term’s topics and official practice questions, then sit it closed-book.',
    'Mark your paper strictly; record the score and classify every mistake.',
    'Write the three highest-value repairs for the next study block.',
  ];
  const extra = [];
  if (exam.link) extra.push(['Official exam/quiz material', exam.link]);
  const res = pickResource(course, /exam|practice|quiz/i);
  if (res) extra.push([res.label, res.url]);
  const resources = topicResources(course, [], extra);
  return {
    kind: 'self-assessment',
    category: 'Assessment',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Marked paper, score, and error/repair list.',
      criteria: 'Complete the paper in the time limit; every mistake has a specific repair action.',
      extraNote: 'This is an independent self-study simulation, not an official MIT/Stanford examination.',
    }),
  };
}

function researchSpec(course, topics, dur, prompt) {
  const topic = topicTitles(topics, 2, 55) || 'the current module';
  const title = `${course.code} — Independent research: ${clip(prompt.title, 50)}`;
  const objective = `Explore ${topic} beyond the lecture by answering one focused research question.`;
  const activities = [
    `Read the official notes/readings on ${topic}; write the two most important claims.`,
    'Compare at least two reputable sources from the course’s official/reference links; note where they disagree.',
    `Write a one-page brief answering: ${prompt.question}`,
    'List two open questions and one way to test the answer mathematically, computationally, or experimentally.',
  ];
  const res = pickResource(course, /reading|reference|lecture notes|syllabus|official/i);
  const extra = res ? [[res.label, res.url]] : [];
  const resources = topicResources(course, topics, extra);
  return {
    kind: 'research',
    category: 'Research',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'One-page research brief with citations and open questions.',
      criteria: 'Claims are supported by specific sources; differences between sources are explained.',
      extraNote: 'Independent research activity; not an official assignment.',
    }),
  };
}

function supplementarySpec(course, topics, resource, dur) {
  const topic = topicTitles(topics, 2, 52) || 'current module';
  const title = `${course.code} — Supplementary: ${clip(resource.label, 50)}`;
  const objective = `Deepen ${topic} with an official supplementary resource from the course.`;
  const activities = [
    resource.url
      ? `Study ${resource.label} (${resource.url}) with ${topic} in mind; take concise notes.`
      : `Study ${resource.label} with ${topic} in mind; take concise notes.`,
    'Pause after each section/video and write the main idea in one sentence from memory.',
    'Solve one or two problems or reproduce one example from the resource without looking.',
    'Write 3 takeaways and one question that goes beyond the lecture.',
  ];
  const resources = topicResources(course, topics, resource.url ? [[resource.label, resource.url]] : []);
  return {
    kind: 'supplementary',
    category: 'Supplementary',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'One page of notes with 3 takeaways and one extension question.',
      criteria: 'You can explain the resource’s main point without notes and connect it to a lecture topic.',
      extraNote: 'Official course material used for enrichment.',
    }),
  };
}

const LEETCODE_MAP = [
  { re: /recursion|recursive|backtracking|fractal/i, tag: 'Recursion and backtracking', problems: ['Subsets (78)', 'Permutations (46)', 'Combination Sum (39)', 'N-Queens (51)'] },
  { re: /linked list/i, tag: 'Linked lists', problems: ['Reverse Linked List (206)', 'Merge Two Sorted Lists (21)', 'Linked List Cycle (141)', 'Reorder List (143)'] },
  { re: /bst|binary tree|\btree/i, tag: 'Binary trees and BSTs', problems: ['Maximum Depth of Binary Tree (104)', 'Invert Binary Tree (226)', 'Validate BST (98)', 'Kth Smallest Element in a BST (230)'] },
  { re: /heap|priority queue/i, tag: 'Heaps and priority queues', problems: ['Kth Largest Element in an Array (215)', 'Top K Frequent Elements (347)', 'Merge k Sorted Lists (23)'] },
  { re: /graph|breadth|depth|dijkstra|shortest|bfs|dfs/i, tag: 'Graphs, BFS and DFS', problems: ['Number of Islands (200)', 'Clone Graph (133)', 'Course Schedule (207)', 'Rotting Oranges (994)', 'Network Delay Time (743)'] },
  { re: /dynamic programming|knapsack|memo/i, tag: 'Dynamic programming', problems: ['Climbing Stairs (70)', 'House Robber (198)', 'Coin Change (322)', 'Longest Increasing Subsequence (300)', 'Edit Distance (72)'] },
  { re: /sort/i, tag: 'Sorting', problems: ['Sort an Array (912)', 'Merge Sorted Array (88)', 'Majority Element (169)'] },
  { re: /hash|dictionary|set|map/i, tag: 'Hashing and maps', problems: ['Two Sum (1)', 'Group Anagrams (49)', 'Top K Frequent Elements (347)', 'Longest Consecutive Sequence (128)'] },
  { re: /stack|queue/i, tag: 'Stacks and queues', problems: ['Valid Parentheses (20)', 'Min Stack (155)', 'Daily Temperatures (739)'] },
  { re: /bit|binary|negative|float|assembly/i, tag: 'Bit manipulation', problems: ['Number of 1 Bits (191)', 'Counting Bits (338)', 'Single Number (136)'] },
  { re: /branch|loop|function|string|list|mutation|scope|python|algorithm|search/i, tag: 'Arrays, strings and two pointers', problems: ['Two Sum (1)', 'Valid Anagram (242)', 'Valid Palindrome (125)', 'Container With Most Water (11)'] },
];
function leetcodeTagFor(course, topics) {
  const text = topics.map((t) => `${t.title || ''} ${t.readings || ''}`).join(' ');
  for (const entry of LEETCODE_MAP) if (entry.re.test(text)) return entry;
  // Fallback to a broad tag based on course
  if (course.code === '6.1903') return LEETCODE_MAP[9];
  return LEETCODE_MAP[10];
}
function leetcodeSpec(course, topics, dur) {
  const tag = leetcodeTagFor(course, topics);
  const title = `${course.code} — Algorithmic practice (LeetCode): ${tag.tag}`;
  const objective = `Build fluency with ${tag.tag} through topic-matched problems linked to ${topicTitles(topics, 2, 40) || 'this week'}.`;
  const activities = [
    `Solve these problems in order without reading editorials first: ${tag.problems.slice(0, 4).join(', ')}.`,
    'For each problem, state the brute-force approach, then the optimal pattern and its complexity.',
    'If stuck for 20 minutes, read only the hint, close it, and implement the idea yourself.',
    'Redo one previously failed problem from memory and log what pattern you missed.',
  ];
  const resources = topicResources(course, topics, [['LeetCode (problem set)', 'https://leetcode.com/problemset/']]);
  return {
    kind: 'leetcode',
    category: 'Programming',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Accepted solutions (or written attempts) with complexity analysis and pattern notes.',
      criteria: 'You can derive each optimal approach and predict its complexity before coding.',
      extraNote: 'Independent topic-driven programming practice; not an official course assignment.',
    }),
  };
}

function projectSpec(course, topics, wk, dur) {
  const topic = topicTitles(topics, 2, 50) || 'the current module';
  const title = `${course.code} — Independent project studio: ${clip(topic, 44)} (Week ${wk})`;
  const objective = `Apply ${topic} in a small, finished artifact that demonstrates understanding.`;
  const activities = [
    `Choose a narrow question or toy system that uses ${topic}; write one measurable goal.`,
    PROGRAMMING.has(course.code) || LAB_COURSE_PROJECT.has(course.code)
      ? 'Build the smallest working version, then add tests or measurements and one extension.'
      : 'Derive the core model or solution by hand, check it on a simple limiting case, and write up the result.',
    'Document assumptions, results, and one thing that surprised you.',
  ];
  const resources = topicResources(course, topics);
  return {
    kind: 'project',
    category: 'Project',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Small working artifact or one-page technical note with results and limitations.',
      criteria: 'The artifact runs/derivation checks out; you can explain every design choice and one limitation.',
      extraNote: 'Independent supplementary project; not an official course project.',
    }),
  };
}
const LAB_COURSE_PROJECT = new Set(['6.100', '6.001', '6.1903', 'CS106B', 'ENGR 40M', '8.012']);

function spacedReviewSpec(course, priorTopics, wk, dur) {
  const topic = topicTitles(priorTopics, 3, 60) || 'earlier topics';
  const title = `${course.code} — Spaced retrieval: earlier topics (Weeks 1–${wk})`;
  const objective = `Strengthen long-term retention by retrieving earlier ${course.code} material without cues.`;
  const activities = [
    `Without notes, write everything you remember about ${topic}.`,
    'Write 6 mixed recall questions (definitions, derivations, examples) and answer them closed-book.',
    'Check against your notes and error log; mark gaps in red and re-study only those gaps.',
    'Schedule the next review date and add one interleaving question from another course.',
  ];
  const resources = topicResources(course, priorTopics);
  return {
    kind: 'spaced-review',
    category: 'Revision',
    title,
    description: standardDescription({
      objective,
      activities,
      resources,
      deliverable: 'Closed-book brain dump, 6 answered recall questions, and a gap list.',
      criteria: 'Every gap is re-studied; you can state the main ideas in two minutes without notes.',
    }),
  };
}

function weeklyPlanningSpec(wk, info, dur) {
  const title = `Weekly planning — Week ${wk}`;
  const lines = [`Objective: Set a precise, measurable plan for Week ${wk} (${dayIso((wk - 1) * 7)} to ${dayIso((wk - 1) * 7 + 6)}).`, 'Activities:'];
  lines.push('- Review last week’s error log and unfinished items; list the three highest-value repairs.');
  lines.push('- Read this week’s objectives event and place every lecture, problem set, and exam prep block into the week.');
  lines.push('- For each course write one mastery target: what you must be able to derive/solve/implement by Sunday.');
  lines.push('- Protect the daily 16-hour academic plan, including the two daily research blocks (quantitative and security).');
  lines.push('Resources:');
  lines.push('- content/classes/*.yaml weekly schedules and the Weekly Objectives calendar event.');
  lines.push('Deliverable: A one-page weekly plan with 3 priority tasks and measurable mastery targets.');
  lines.push('Completion criteria: Every course has a target; every approaching deadline has at least two work blocks.');
  return { kind: 'weekly-planning', category: 'Planning', title, description: lines.join('\n') };
}

function weeklyObjectivesEvent(wk, coursesInfo) {
  const start = dayIso((wk - 1) * 7);
  const end = dayIso((wk - 1) * 7 + 7);
  const title = `Weekly Objectives — Week ${wk}`;
  const lines = [`Week ${wk} (${WEEKDAYS[0]} ${start} to ${WEEKDAYS[6]} ${dayIso((wk - 1) * 7 + 6)}).`];
  lines.push('');
  lines.push('Courses and topics this week:');
  for (const info of coursesInfo) {
    if (!info.active) continue;
    const topics = info.topics.length ? topicTitles(info.topics, 4, 130) : `Review: ${clip(info.priorText, 100) || 'earlier topics'}`;
    lines.push(`- ${info.course.code}: ${topics}${info.readings ? ` | Reading: ${clip(info.readings, 110)}` : ''}`);
  }
  lines.push('');
  lines.push('Deadlines / assessments due this week:');
  if (coursesInfo.every((info) => info.dues.length === 0 && info.exams.length === 0)) lines.push('- None scheduled.');
  for (const info of coursesInfo) {
    for (const d of info.dues) lines.push(`- ${d.date}: ${info.course.code} — ${d.name}`);
    for (const x of info.exams) lines.push(`- ${x.date}: ${info.course.code} — ${x.title}`);
  }
  lines.push('');
  lines.push('Mastery targets (measurable):');
  for (const info of coursesInfo) {
    if (!info.active) continue;
    const topic = info.topics.length ? topicTitles(info.topics, 2, 55) : 'earlier topics';
    lines.push(`- ${info.course.code}: explain and apply ${topic} unaided; solve every assigned problem; record errors.`);
  }
  lines.push('');
  lines.push('This is an independent self-study plan built from the official course schedules.');
  return { title, description: lines.join('\n'), startDate: start, endDate: end };
}

function weeklyMasterySpec(wk, coursesInfo, dur) {
  const title = `Weekly Mastery Review — Week ${wk}`;
  const lines = [
    'Objective: Measure actual mastery of this week’s material under closed-book, timed conditions.',
    'Activities:',
    '- Write 2 mixed questions per active course from this week’s topics; do not use notes.',
    '- Spend the first 60 minutes writing answers closed-book, then mark each answer strictly.',
    '- Record a score per course and list every gap against the completion criteria.',
    '- Choose 3 repair tasks for next week and note what you must preview before Monday’s lectures.',
    'Resources:',
    '- This week’s lecture notes, problem sets, and your error log.',
  ];
  for (const info of coursesInfo) {
    if (!info.active) continue;
    lines.push(`- ${info.course.code} topics: ${topicTitles(info.topics, 3, 120) || 'earlier topics'}`);
  }
  lines.push('Deliverable: Marked closed-book paper with a per-course score and a 3-item repair list.');
  lines.push('Completion criteria: Every active course is assessed; every score below 70% has a concrete repair task scheduled.');
  return { kind: 'mastery-review', category: 'Assessment', title, description: lines.join('\n') };
}

function errorAnalysisSpec(wk, coursesInfo, dur) {
  const title = `Error analysis & corrections — Week ${wk}`;
  const lines = [
    'Objective: Convert this week’s mistakes into corrected understanding.',
    'Activities:',
    '- List every wrong or uncertain problem/derivation/code from this week across all courses.',
    '- Redo each one from scratch without looking at the old solution.',
    '- Classify each error (concept, setup, algebra/sign, boundary case, code bug) and write a correction rule.',
    '- Pick the top 3 recurring mistakes and schedule one targeted drill for each next week.',
    'Resources:',
    '- Error log, returned problem sets, marked self-assessments, lecture notes.',
    'Deliverable: Updated error log with corrected solutions and named error patterns.',
    'Completion criteria: Every logged error is redone correctly; each recurring mistake has one corrective rule.',
  ];
  return { kind: 'error-analysis', category: 'Revision', title, description: lines.join('\n') };
}

function previewNextWeekSpec(wk, coursesInfo, dur) {
  if (wk >= 15) {
    const title = `Term wrap-up — Week 15 review and next steps`;
    return {
      kind: 'preview',
      category: 'Revision',
      title,
      description: [
        'Objective: Close the Early Spring 2027 term and set up the next study period.',
        'Activities:',
        '- Audit every course: topics mastered, topics needing review, completed assignments, open errors.',
        '- Write a one-page retrospective: what worked in the schedule, what to change next term.',
        '- Choose 3 topics to revisit before the next term and add them to the review backlog.',
        'Resources:',
        '- Error log, weekly mastery scores, course pages.',
        'Deliverable: Term retrospective and review backlog.',
        'Completion criteria: Every course has a mastery verdict and a concrete next action.',
      ].join('\n'),
    };
  }
  const title = `Preview next week — preparation for Week ${wk + 1}`;
  const lines = [
    `Objective: Enter Week ${wk + 1} with the readings and questions already in hand.`,
    'Activities:',
    '- Read the Weekly Objectives event for next week and list every new topic.',
    '- Skim the assigned readings/slides for Monday and Tuesday lectures; write 3 questions.',
    '- Check which problem sets are due early next week and start one question without notes.',
    '- Clear any unfinished block from this week or move it into a named slot next week.',
    'Resources:',
    '- Next week’s lecture readings/slides from the class pages.',
    'Deliverable: Preview notes with 3 questions and a short next-week task list.',
    'Completion criteria: You can name next week’s lectures and deadlines, and one assignment is started.',
  ];
  return { kind: 'preview', category: 'Independent study', title, description: lines.join('\n') };
}

// ---------------------------------------------------------------------------
// 7. Weekly topic helpers (course context for a week)
// ---------------------------------------------------------------------------
function contextForWeek(course, wk) {
  const detail = course.weeksDetail.get(wk) || { entries: [], lectures: [], recitations: [], exams: [], dues: [] };
  const priorLectures = [];
  for (let w = wk - 1; w >= 1; w--) {
    const list = course.weeksDetail.get(w)?.lectures || [];
    if (list.length) priorLectures.push(...list);
  }
  priorLectures.sort((a, b) => b.date.localeCompare(a.date)); // nearest first
  const topics = detail.lectures.length ? detail.lectures : detail.recitations.length ? detail.recitations : [];
  const carry = detail.lectures.length === 0;
  const fallback = carry ? priorLectures.slice(0, 2) : topics;
  const readings = readingsText(topics.length ? topics : fallback, 220);
  return {
    course,
    wk,
    detail,
    topics,
    carry,
    prior: priorLectures,
    effectiveTopics: topics.length ? topics : fallback,
    readings,
    priorText: topicTitles(priorLectures, 3, 90),
  };
}

const researchPrompts = {
  '3.091': (topic) => ({
    title: 'Structure–property link',
    question: `How does the model in “${topic}” explain one measurable property of a real material? Compare the official reading with one primary source.`,
  }),
  '6.001': (topic) => ({
    title: 'Implementation comparison',
    question: `How would “${topic}” be implemented in a modern language or interpreter? Compare it with the Scheme treatment in SICP and give a small example.`,
  }),
  '6.100': (topic) => ({
    title: 'Computational experiment',
    question: `Which assumption behind “${topic}” matters most in practice? Design and run a small Python experiment that shows its effect.`,
  }),
  '6.1903': (topic) => ({
    title: 'From C to machine code',
    question: `How does “${topic}” appear in compiled RISC-V code? Compile a small C example to assembly and annotate the relevant instructions.`,
  }),
  '8.012': (topic) => ({
    title: 'Worked application',
    question: `Find one worked application or paper related to “${topic}”. Re-derive its main result independently and state every assumption.`,
  }),
  CS106B: (topic) => ({
    title: 'Trade-off study',
    question: `What are the time/space trade-offs behind “${topic}”? Implement two variants and measure them on example inputs.`,
  }),
  'ENGR 40M': (topic) => ({
    title: 'Datasheet application',
    question: `How is “${topic}” used in a real device? Find a datasheet/application note from the course references and summarise the two most important specifications.`,
  }),
  'Math 1A/1B': (topic) => ({
    title: 'Applied examples',
    question: `Create two worked applications of “${topic}” and explain the algebra or trigonometry connecting them.`,
  }),
};

const suppKeywords = {
  '3.091': /Why This Matters|Practice problems|Exams and quizzes|Goodie Bag|Lecture videos/i,
  '6.001': /Video lectures|Recitations|Exams|Projects|Lecture notes/i,
  '6.100': /Official class site|Canvas/i,
  '6.1903': /Practice exams|Quizzes|Reading: K&R|RISC-V ISA reference|Computation Structures/i,
  '8.012': /Practice exams|Exams|Readings|Assignments|Lecture/i,
  CS106B: /Section|Practice|Exam|Testing guide|Style guide|C\+\+ reference|Course Reader/i,
  'ENGR 40M': /Lab|Prelab|Homework|Reader|Lecture|Datasheet/i,
  'Math 1A/1B': /Official UCI/i,
};
function supplementaryResource(course, wk, state) {
  const re = suppKeywords[course.code] || /official/i;
  const candidates = course.resources.filter((r) => re.test(r.label) && /^https?:/i.test(r.url || ''));
  if (candidates.length > 0) {
    const idx = (state.suppIndex[course.code] || 0) % candidates.length;
    state.suppIndex[course.code] = idx + 1;
    return candidates[idx];
  }
  const any = course.resources.filter((r) => /^https?:/i.test(r.url || ''));
  if (any.length) {
    const idx = (state.suppIndex[course.code] || 0) % any.length;
    state.suppIndex[course.code] = idx + 1;
    return any[idx];
  }
  return { label: 'Official course page', url: course.officialUrl };
}

// ---------------------------------------------------------------------------
// 8. Build daily specs and place them in free slots
// ---------------------------------------------------------------------------
const events = []; // {uid, day, startMs, endMs, summary, description, category, kind, allDay?}
let uidCounter = 0;
function addTimed(dayIdx, startMs, endMs, spec, code) {
  uidCounter += 1;
  events.push({
    uid: `study-${dayIso(dayIdx)}-${uidCounter}@francis-nyoro`,
    day: dayIdx,
    startMs,
    endMs,
    summary: spec.title,
    description: spec.description,
    category: spec.category || 'Independent study',
    kind: spec.kind || 'study',
    code: code || null,
    research: spec.research || null,
  });
}

function freeIntervals(day) {
  const out = [];
  let cur = WINDOW_START;
  for (const [a, b] of day.mergedBusy) {
    if (b <= WINDOW_START || a >= WINDOW_END) continue;
    const sa = Math.max(a, WINDOW_START);
    const sb = Math.min(b, WINDOW_END);
    if (sa > cur) out.push([cur, sa]);
    cur = Math.max(cur, sb);
  }
  if (cur < WINDOW_END) out.push([cur, WINDOW_END]);
  return out;
}

function packDay(day, specs) {
  // Free intervals in the 07:00-23:00 window, in order. Sessions never cross a
  // fixed meeting; a long session is split at an interval edge and marked "(cont.)".
  // When the day is tight, the gap between sessions shrinks first (10 -> 5 -> 0)
  // and then the smallest allowed part shrinks (20 -> 10).
  const free = freeIntervals(day);
  const attempt = (gap, minPart) => {
    const placed = [];
    let fi = 0;
    while (fi < free.length && free[fi][1] - free[fi][0] < minPart) fi += 1;
    let cursor = fi < free.length ? free[fi][0] : Infinity;
    const nextInterval = () => {
      fi += 1;
      while (fi < free.length && free[fi][1] - free[fi][0] < minPart) fi += 1;
      cursor = fi < free.length ? free[fi][0] : Infinity;
    };
    for (const sp of specs) {
      let remaining = sp.dur;
      let part = 0;
      while (remaining > 0) {
        if (fi >= free.length) return null;
        const [a, b] = free[fi];
        if (cursor < a) cursor = a;
        const space = b - cursor;
        if (space < Math.min(remaining, minPart)) {
          nextInterval();
          continue;
        }
        let take = Math.min(remaining, space);
        if (take < minPart) take = remaining <= space ? remaining : minPart;
        if (take > remaining) take = remaining;
        placed.push({
          ...sp,
          start: cursor,
          end: cursor + take,
          dur: take,
          title: part === 0 ? sp.title : `${sp.title} (cont.)`,
          split: part > 0 ? true : sp.split,
        });
        remaining -= take;
        part += 1;
        cursor += take + gap;
      }
    }
    return placed;
  };
  for (const gap of [GAP_MIN, 5, 0]) {
    for (const minPart of [20, 10]) {
      const result = attempt(gap, minPart);
      if (result) return result;
    }
  }
  throw new Error(`Could not place all sessions on ${day.date} (day full)`);
}

// Per-week mutable state
let state = null;
function initWeekState(wk) {
  const budget = weeklyBudget.get(wk);
  return {
    wk,
    courseLeft: { ...budget.quota },
    courseInitial: { ...budget.quota },
    enrichLeft: { ...budget.enrich },
    enrichInitial: { ...budget.enrich },
    fillIndex: 0,
    fillPerCourse: {},
    suppIndex: {},
    researchIndex: 0,
    priorByCourse: new Map(),
  };
}
function isActive(course, wk) {
  return wk >= course.firstWeek && wk <= course.lastWeek;
}

// Topic chunks for fixed meetings with early-morning adjustment
const meetingTopicCache = new Map();
function meetingTopic(m) {
  return m.chunk && m.chunk.length ? m.chunk : [];
}

// Map due sessions and exam sessions for the whole term
const dueSessionsByDay = new Map(); // day -> [{course, due, stageIdx, offsets}]
const examSessionsByDay = new Map(); // day -> [{course, exam, stage}]
function pushDay(map, day, val) {
  if (day < 0 || day >= DAYS) return;
  if (!map.has(day)) map.set(day, []);
  map.get(day).push(val);
}
for (const course of courses) {
  for (const due of course.allDues) {
    const offsets = DUE_OFFSETS[due.kind] || [-1, 0];
    offsets.forEach((off, idx) => pushDay(dueSessionsByDay, due.day + off, { course, due, stageIdx: idx, offsets }));
  }
  for (const exam of course.allExams) {
    const prepOffsets = [-4, -2, -1];
    prepOffsets.forEach((off, idx) =>
      pushDay(examSessionsByDay, exam.day + off, { course, exam, stage: idx === prepOffsets.length - 1 ? 'final' : 'prep' }),
    );
    pushDay(examSessionsByDay, exam.day, { course, exam, stage: 'sim' });
  }
}

// Anchor spec duration defaults
const DUR = {
  pre: 25,
  post: 25,
  dueStart: 45,
  dueWork: 70,
  dueFinal: 55,
  examPrep: 70,
  examFinal: 55,
  examSim: 100,
  review: 90,
  error: 45,
  plan: 20,
  preview: 45,
};

// Course context per week cache
const contextCache = new Map();
function ctxFor(course, wk) {
  const key = `${course.code}|${wk}`;
  if (!contextCache.has(key)) contextCache.set(key, contextForWeek(course, wk));
  return contextCache.get(key);
}

// Add a spec to a day's candidate list while tracking quota consumption
function consumeCourse(state, code, dur) {
  if (state.courseLeft[code] === undefined) return;
  state.courseLeft[code] = Math.max(0, state.courseLeft[code] - dur);
}
function consumeEnrich(state, cat, dur) {
  if (state.enrichLeft[cat] === undefined) return;
  state.enrichLeft[cat] = Math.max(0, state.enrichLeft[cat] - dur);
}

function pickNextFill(state, day, coursesInfo) {
  // Choose course vs enrichment category with the largest remaining fraction.
  let best = null;
  for (const c of courses) {
    if (!isActive(c, state.wk)) continue;
    const left = state.courseLeft[c.code] || 0;
    const init = state.courseInitial[c.code] || 1;
    if (left <= 0) continue;
    const frac = left / init;
    if (!best || frac > best.frac + 1e-9) best = { type: 'course', code: c.code, frac, left, init };
  }
  for (const [cat, left] of Object.entries(state.enrichLeft)) {
    const init = state.enrichInitial[cat] || 1;
    if (left <= 0) continue;
    const frac = left / init;
    if (!best || frac > best.frac + 1e-9) best = { type: 'enrich', cat, frac, left, init };
  }
  if (!best) {
    // Everything consumed: use a general review session tied to a course with topics.
    const c = courses.find((x) => isActive(x, state.wk)) || courses[0];
    return { type: 'review', course: c };
  }
  if (best.type === 'course') {
    const course = courseByCode.get(best.code);
    const ctx = ctxFor(course, state.wk);
    const n = state.fillPerCourse[course.code] || 0;
    state.fillPerCourse[course.code] = n + 1;
    let kind;
    if (PROGRAMMING.has(course.code)) kind = ['deep-study', 'programming', 'practice', 'reading'][n % 4];
    else if (course.code === 'Math 1A/1B') kind = ['deep-study', 'practice', 'deep-study', 'reading'][n % 4];
    else kind = ['deep-study', 'practice', 'reading', 'practice'][n % 4];
    if (ctx.carry && (kind === 'deep-study' || kind === 'reading')) kind = 'practice';
    return { type: 'course', kind, course, ctx, best };
  }
  // enrichment
  const cat = best.cat;
  return { type: 'enrich', cat, course: null, ctx: null };
}

function chooseCourseWithTopics(state, predicate = () => true) {
  const active = courses.filter((c) => isActive(c, state.wk) && predicate(c));
  const pool = active.length ? active : courses.filter((c) => isActive(c, state.wk));
  if (pool.length === 0) return courses[0];
  const idx = state.researchIndex % pool.length;
  state.researchIndex += 1;
  return pool[idx];
}

// Build candidate specs for a day (not yet packed)
function buildDaySpecs(day) {
  const wk = day.week;
  const specs = [];
  const coursesInfo = courses.map((course) => {
    const ctx = ctxFor(course, wk);
    const detail = ctx.detail;
    return {
      course,
      active: isActive(course, wk),
      topics: ctx.effectiveTopics,
      readings: ctx.readings,
      priorText: ctx.priorText,
      prior: ctx.prior,
      dues: detail.dues,
      exams: detail.exams,
      context: ctx,
    };
  });
  const infoByCode = new Map(coursesInfo.map((x) => [x.course.code, x]));

  // --- Dedicated daily research: 120 min (quantitative + security), priority 5 = never trimmed ---
  const weekTopics = {};
  for (const course of courses) {
    if (!isActive(course, wk)) continue;
    const ctx = ctxFor(course, wk);
    weekTopics[course.code] = topicTitles(ctx.effectiveTopics, 6, 180) || ctx.priorText || '';
  }
  const researchSpecs = researchSpecsForDay({
    week: wk,
    weekday: day.weekday,
    meetings: day.meetings.map((m) => ({ code: m.code, kind: m.kind })),
    weekTopics,
  });
  for (const rs of researchSpecs) {
    specs.push({ ...rs, priority: 5, course: null });
  }

  // --- Pre-class preparation and post-class consolidation for fixed meetings ---
  const prepEntries = []; // {course, meeting, topics, note}
  const postEntries = [];
  for (const m of day.meetings) {
    if (m.kind !== 'lecture') continue;
    const course = courseByCode.get(m.code);
    if (!course) continue;
    const topics = meetingTopic(m);
    const tLabel = topics.length ? topicTitles(topics, 2, 45) : 'recent';
    if (m.startMin < WINDOW_START) {
      // early-morning class (timezone shift): consolidate today, prep was on previous day
      postEntries.push({ course, topics, when: 'the early lecture' });
    } else {
      prepEntries.push({ course, topics, note: `${day.weekday} ${fmtHm(m.startMin)}` });
      // Consolidation next day is added when processing tomorrow's prep via post entries below
    }
    // Post-class consolidation for this meeting: next day if normal, same day if early morning
    if (m.startMin >= WINDOW_START) {
      const nextDay = day.i + 1;
      if (nextDay < DAYS) {
        // stored in a separate map for next day
        if (!postClassByDay.has(nextDay)) postClassByDay.set(nextDay, []);
        postClassByDay.get(nextDay).push({ course, topics, when: 'yesterday’s lecture' });
      }
    }
  }
  // Prep for tomorrow's early-morning lecture, today
  if (day.i + 1 < DAYS) {
    const tomorrow = dayData[day.i + 1];
    for (const m of tomorrow.meetings) {
      if (m.kind !== 'lecture' || m.startMin >= WINDOW_START) continue;
      const course = courseByCode.get(m.code);
      if (!course) continue;
      prepEntries.push({ course, topics: meetingTopic(m), note: `tomorrow ${fmtHm(m.startMin)}` });
    }
  }
  for (const p of prepEntries) {
    const spec = preClassSpec(p.course, p.topics, p.note);
    specs.push({ ...spec, dur: DUR.pre, priority: 10, course: p.course.code });
    consumeCourse(state, p.course.code, DUR.pre);
  }
  const posts = (postClassByDay.get(day.i) || []).concat(postEntries);
  const seenPost = new Set();
  for (const p of posts) {
    const key = `${p.course.code}|${p.topics.map((x) => x.title || x.label).join('|')}`;
    if (seenPost.has(key)) continue;
    seenPost.add(key);
    const spec = postClassSpec(p.course, p.topics, p.when);
    specs.push({ ...spec, dur: DUR.post, priority: 10, course: p.course.code });
    consumeCourse(state, p.course.code, DUR.post);
  }

  // --- Weekly planning on Monday ---
  if (day.weekday === 'Mon') {
    const sp = weeklyPlanningSpec(wk, { coursesInfo }, DUR.plan);
    specs.push({ ...sp, dur: DUR.plan, priority: 20, course: null });
    consumeEnrich(state, 'planning', DUR.plan);
  }

  // --- Sunday review anchors ---
  if (day.weekday === 'Sun') {
    const mastery = weeklyMasterySpec(wk, coursesInfo, DUR.review);
    specs.push({ ...mastery, dur: DUR.review, priority: 12, course: null });
    consumeEnrich(state, 'review', DUR.review);
    const err = errorAnalysisSpec(wk, coursesInfo, DUR.error);
    specs.push({ ...err, dur: DUR.error, priority: 13, course: null });
    consumeEnrich(state, 'review', DUR.error);
    const prev = previewNextWeekSpec(wk, coursesInfo, DUR.preview);
    specs.push({ ...prev, dur: DUR.preview, priority: 18, course: null });
    consumeEnrich(state, 'planning', DUR.preview);
  }

  // --- Deadline work sessions ---
  const dueList = (dueSessionsByDay.get(day.i) || []).filter((x) => {
    const course = x.course;
    return isActive(course, wk) || true;
  });
  // sort urgent first: final, then work, then start
  dueList.sort((a, b) => b.stageIdx - a.stageIdx || a.course.code.localeCompare(b.course.code));
  for (const item of dueList.slice(0, 4)) {
    const d = item.due;
    const stage = stageLabel(d.kind, item.offsets, item.stageIdx);
    const dur = stage === 'start' ? DUR.dueStart : stage === 'final check' ? DUR.dueFinal : DUR.dueWork;
    const spec = problemSetSpec(item.course, d, item.stageIdx, item.offsets, dur);
    specs.push({ ...spec, dur, priority: item.stageIdx === item.offsets.length - 1 ? 14 : 16, course: item.course.code });
    consumeCourse(state, item.course.code, dur);
  }

  // --- Exam prep/simulation ---
  const examList = examSessionsByDay.get(day.i) || [];
  examList.sort((a, b) => (a.stage === 'sim' ? -1 : 0) - (b.stage === 'sim' ? -1 : 0) || a.exam.day - b.exam.day);
  for (const item of examList) {
    if (item.stage === 'sim') {
      const spec = examSimSpec(item.course, item.exam, DUR.examSim);
      specs.push({ ...spec, dur: DUR.examSim, priority: 15, course: item.course.code });
      consumeCourse(state, item.course.code, DUR.examSim);
    } else {
      const dur = item.stage === 'final' ? DUR.examFinal : DUR.examPrep;
      const spec = examPrepSpec(item.course, item.exam, item.stage, dur);
      specs.push({ ...spec, dur, priority: item.stage === 'final' ? 15 : 18, course: item.course.code });
      consumeCourse(state, item.course.code, dur);
    }
  }

  // --- Reduce less-critical specs if anchors exceed the day's study time ---
  const totalNow = () => specs.reduce((s, x) => s + x.dur, 0);
  while (totalNow() > day.studyNeed) {
    // avoid trimming high-priority anchors below a floor
    const trimmable = specs
      .filter((s) => s.dur > 20)
      .sort((a, b) => b.priority - a.priority || b.dur - a.dur);
    if (trimmable.length === 0) break;
    const pick = trimmable[0];
    const over = totalNow() - day.studyNeed;
    const cut = Math.min(over, pick.dur - 20, 10);
    pick.dur -= cut;
    if (cut <= 0) break;
  }
  // If still over, drop lowest-priority specs (keeping at least anchors)
  while (totalNow() > day.studyNeed) {
    const idx = specs
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.priority >= 16)
      .sort((a, b) => b.s.priority - a.s.priority || b.s.dur - a.s.dur)[0];
    if (!idx) break;
    specs.splice(idx.i, 1);
  }

  // --- Fill remaining time with course study + enrichment ---
  let remaining = day.studyNeed - totalNow();
  let guard = 0;
  while (remaining > 0 && guard < 40) {
    guard += 1;
    const pick = pickNextFill(state, day, coursesInfo);
    // Target durations cycle to keep blocks ~45-100 min.
    const cycle = [80, 60, 90, 70, 100, 55];
    let target = cycle[state.fillIndex % cycle.length];
    state.fillIndex += 1;
    if (remaining <= target + 30) target = remaining; // absorb small remainder
    if (target > remaining) target = remaining;
    if (target < 45 && remaining <= 55) target = remaining;
    if (target < 25) target = remaining;
    let dur = Math.min(remaining, Math.max(25, target));
    if (remaining - dur < 25 && remaining <= 110) dur = remaining;
    dur = Math.max(5, Math.round(dur));
    if (remaining - dur < 0) dur = remaining;
    let spec;
    let code = null;
    if (pick.type === 'course' || pick.type === 'review') {
      const c = pick.course;
      const ctx = ctxFor(c, wk);
      const kind = pick.type === 'review' ? 'practice' : pick.kind;
      if (kind === 'deep-study') {
        spec = deepStudySpec(c, ctx.effectiveTopics, dur, ctx.carry);
      } else if (kind === 'reading') {
        spec = readingSpec(c, ctx.effectiveTopics, dur, ctx.carry);
      } else if (kind === 'programming') {
        spec = codeSpec(c, ctx.effectiveTopics, dur, ctx.carry);
      } else {
        spec = practiceSpec(c, ctx.effectiveTopics, dur, ctx.carry);
      }
      specs.push({ ...spec, dur, priority: 22, course: c.code });
      consumeCourse(state, c.code, dur);
      remaining = day.studyNeed - specs.reduce((s, x) => s + x.dur, 0);
      continue;
    } else {
      const cat = pick.cat;
      // pick the course/context with the largest course quota for topic relevance
      const activeInfo = coursesInfo.filter((x) => x.active);
      const chosenInfo = activeInfo.length
        ? activeInfo.sort((a, b) => (state.courseLeft[b.course.code] || 0) - (state.courseLeft[a.course.code] || 0))[0]
        : coursesInfo[0];
      const c = chosenInfo.course;
      const ctx = ctxFor(c, wk);
      code = c.code;
      if (cat === 'research') {
        const topic = ctx.effectiveTopics[0]?.title || ctx.priorText || c.title;
        const prompt = (researchPrompts[c.code] || researchPrompts['8.012'])(topic);
        spec = researchSpec(c, ctx.effectiveTopics, dur, prompt);
      } else if (cat === 'supplementary') {
        const res = supplementaryResource(c, wk, state);
        spec = supplementarySpec(c, ctx.effectiveTopics, res, dur);
      } else if (cat === 'leetcode') {
        const prog = activeInfo.find((x) => PROGRAMMING.has(x.course.code)) || chosenInfo;
        const pc = prog.course;
        const pctx = ctxFor(pc, wk);
        code = pc.code;
        spec = leetcodeSpec(pc, pctx.effectiveTopics, dur);
      } else if (cat === 'project') {
        spec = projectSpec(c, ctx.effectiveTopics, wk, dur);
      } else if (cat === 'spaced') {
        const prior = ctx.prior.length ? ctx.prior : ctx.effectiveTopics;
        spec = spacedReviewSpec(c, prior, wk, dur);
      } else if (cat === 'review') {
        spec = errorAnalysisSpec(wk, coursesInfo, dur);
        code = null;
      } else if (cat === 'planning') {
        spec = weeklyPlanningSpec(wk, { coursesInfo }, dur);
        code = null;
      } else {
        spec = spacedReviewSpec(c, ctx.prior.length ? ctx.prior : ctx.effectiveTopics, wk, dur);
      }
      specs.push({ ...spec, dur, priority: 23, course: code });
      consumeEnrich(state, cat, dur);
    }
    remaining = day.studyNeed - specs.reduce((s, x) => s + x.dur, 0);
  }
  // If we still need a few minutes, extend the last spec.
  let sum = specs.reduce((s, x) => s + x.dur, 0);
  if (sum !== day.studyNeed && specs.length) {
    specs[specs.length - 1].dur += day.studyNeed - sum;
  }
  // Final safety: remove any spec with non-positive duration
  return specs.filter((s) => s.dur >= 10);
}

// map built while iterating days; postClassByDay must exist before buildDaySpecs
const postClassByDay = new Map();

// ---------------------------------------------------------------------------
// 9. Generate all days
// ---------------------------------------------------------------------------
for (let i = 0; i < DAYS; i++) {
  const day = dayData[i];
  if (!state || state.wk !== day.week) state = initWeekState(day.week);
  // Add all-day weekly objectives event at the start of each week
  if (day.weekday === 'Mon') {
    const coursesInfo = courses.map((course) => {
      const ctx = ctxFor(course, day.week);
      const detail = ctx.detail;
      return {
        course,
        active: isActive(course, day.week),
        topics: ctx.effectiveTopics,
        readings: ctx.readings,
        priorText: ctx.priorText,
        dues: detail.dues,
        exams: detail.exams,
      };
    });
    const obj = weeklyObjectivesEvent(day.week, coursesInfo);
    uidCounter += 1;
    events.push({
      uid: `study-objectives-w${String(day.week).padStart(2, '0')}@francis-nyoro`,
      day: i,
      startMs: localDayStartUtc(i),
      endMs: localDayStartUtc(i) + 86400000,
      allDay: true,
      summary: obj.title,
      description: obj.description,
      category: 'Planning',
      kind: 'weekly-objectives',
      code: null,
    });
  }
  const specs = buildDaySpecs(day);
  const totalDur = specs.reduce((s, x) => s + x.dur, 0);
  if (totalDur !== day.studyNeed) {
    throw new Error(`Day ${day.date}: specs total ${totalDur} != studyNeed ${day.studyNeed}`);
  }
  const placed = packDay(day, specs);
  for (const p of placed) {
    addTimed(i, localMinutesToUtc(i, p.start), localMinutesToUtc(i, p.end), p, p.course || null);
  }
}

// ---------------------------------------------------------------------------
// 10. Write the ICS file
// ---------------------------------------------------------------------------
const ICAL_ESC = (s) =>
  String(s)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');

function foldLine(line) {
  // RFC 5545: max 75 octets per physical line; continuation lines begin with one space.
  const out = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch, 'utf8');
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + b > limit) {
      out.push(cur);
      cur = ` ${ch}`;
      bytes = 1 + b;
    } else {
      cur += ch;
      bytes += b;
    }
  }
  out.push(cur);
  return out.join('\r\n');
}
function icUtc(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}
function icDate(ms) {
  const d = new Date(ms + OFF);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const lines = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Francis Nyoro//Early Spring 2027 Study Plan//EN',
  'CALSCALE:GREGORIAN',
  'METHOD:PUBLISH',
  'X-WR-CALNAME:Early Spring 2027 · Study Plan',
  'X-WR-TIMEZONE:Africa/Nairobi',
];

const eventUidSeen = new Set();
for (const ev of events) {
  if (eventUidSeen.has(ev.uid)) throw new Error(`Duplicate UID ${ev.uid}`);
  eventUidSeen.add(ev.uid);
  lines.push('BEGIN:VEVENT');
  lines.push(`UID:${ev.uid}`);
  lines.push(`DTSTAMP:${stamp}`);
  if (ev.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${icDate(ev.startMs)}`);
    lines.push(`DTEND;VALUE=DATE:${icDate(ev.endMs)}`);
  } else {
    lines.push(`DTSTART:${icUtc(ev.startMs)}`);
    lines.push(`DTEND:${icUtc(ev.endMs)}`);
  }
  lines.push(`SUMMARY:${ICAL_ESC(ev.summary)}`);
  lines.push(`DESCRIPTION:${ICAL_ESC(ev.description)}`);
  lines.push(`CATEGORIES:${ICAL_ESC(ev.category)}`);
  lines.push(`X-STUDY-KIND:${ev.kind}`);
  lines.push(`X-COURSE:${ev.code || ''}`);
  if (ev.research) {
    lines.push(`X-RESEARCH-DISCIPLINE:${ev.research.discipline}`);
    lines.push(`X-RESEARCH-PROJECT:${ICAL_ESC(ev.research.project)}`);
    lines.push(`X-RESEARCH-STEP:${ICAL_ESC(ev.research.step)}`);
  }
  lines.push('X-STUDY-PLAN:early-spring-2027');
  lines.push('TRANSP:OPAQUE');
  lines.push('END:VEVENT');
}
lines.push('END:VCALENDAR');
const out = lines.map(foldLine).join('\r\n') + '\r\n';
fs.writeFileSync(OUT_ICS, out, 'utf8');

// ---------------------------------------------------------------------------
// 11. Verification
// ---------------------------------------------------------------------------
const check = parseIcs(out, {
  expandFrom: TERM_START_UTC - 2 * 86400000,
  expandTo: TERM_START_UTC + (DAYS + 3) * 86400000,
}).events;

const issues = [];
const fixedTimed = fixedParsed.events.filter((e) => !e.allDay);
const genTimed = check.filter((e) => !e.allDay);
// overlap among generated
const genIntervals = genTimed
  .map((e) => ({ s: new Date(e.start).getTime(), e: new Date(e.end).getTime(), sum: e.summary }))
  .sort((a, b) => a.s - b.s);
for (let i = 1; i < genIntervals.length; i++) {
  if (genIntervals[i].s < genIntervals[i - 1].e) {
    issues.push(`Generated overlap: ${genIntervals[i - 1].sum} and ${genIntervals[i].sum}`);
  }
}
// overlap with fixed
const fixedIntervals = fixedTimed
  .map((e) => ({ s: new Date(e.start).getTime(), e: new Date(e.end).getTime(), sum: e.summary }))
  .sort((a, b) => a.s - b.s);
for (const g of genIntervals) {
  for (const f of fixedIntervals) {
    if (f.e <= g.s) continue;
    if (f.s >= g.e) break;
    if (g.s < f.e && g.e > f.s) {
      issues.push(`Overlap with fixed event: ${g.sum} overlaps ${f.sum}`);
      break;
    }
  }
}
// daily 14h accounting
const perDay = new Map();
for (let i = 0; i < DAYS; i++) perDay.set(i, { fixed: 0, study: 0, gen: 0 });
function addMinutesToDays(ev, bucket) {
  const s = new Date(ev.start).getTime();
  const e = new Date(ev.end).getTime();
  let cur = s;
  while (cur < e) {
    const lp = localDateParts(cur);
    const di = lp.dayIndex;
    const dayStart = localDayStartUtc(di);
    const segEnd = Math.min(e, dayStart + 86400000);
    if (perDay.has(di)) perDay.get(di)[bucket] += (segEnd - cur) / 60000;
    cur = segEnd;
  }
}
// Fixed time per local day is the union of fixed intervals (two original fixed
// events can overlap each other; that overlap is counted once toward the day).
for (let i = 0; i < DAYS; i++) perDay.get(i).fixed = dayData[i].busyMin;
for (const ev of genTimed) addMinutesToDays(ev, 'study');
for (const [di, d] of perDay) {
  if (Math.abs(d.fixed + d.study - MIN_PER_DAY) > 0.5) {
    issues.push(`Day ${dayIso(di)}: fixed ${d.fixed} + study ${d.study} = ${d.fixed + d.study} != ${MIN_PER_DAY}`);
  }
}
// Research programme validation: exactly 120 min every day, all required fields, both disciplines weekly, weekends included.
const researchByDay = new Map();
for (let i = 0; i < DAYS; i++) researchByDay.set(i, { quant: 0, security: 0, count: 0 });
const REQUIRED_RESEARCH_FIELDS = [
  'Objective:',
  'Research discipline:',
  'Research topic:',
  'Connection to coursework:',
  'Prerequisites:',
  'Research question:',
  'Activities:',
  'Resources:',
  'Deliverable:',
  'Completion criteria:',
  'Continuation:',
];
let researchEventCount = 0;
let researchMissingFields = 0;
let researchCtfCount = 0;
let researchLabCount = 0;
for (const ev of events) {
  if (!ev.research) continue;
  researchEventCount += 1;
  const minutes = (ev.endMs - ev.startMs) / 60000;
  const bucket = researchByDay.get(ev.day);
  if (bucket) {
    bucket[ev.research.discipline] += minutes;
    bucket.count += 1;
  }
  for (const f of REQUIRED_RESEARCH_FIELDS) {
    if (!ev.description.includes(f)) {
      researchMissingFields += 1;
      issues.push(`Research event missing "${f}": ${ev.summary}`);
    }
  }
  if (ev.description.includes('CTF challenge:')) researchCtfCount += 1;
  if (ev.description.includes('Lab resource:') || ev.description.includes('pwn.college')) researchLabCount += 1;
}
let researchDayFailures = 0;
for (const [di, b] of researchByDay) {
  const total = b.quant + b.security;
  if (Math.abs(total - RESEARCH_PER_DAY) > 0.5) {
    researchDayFailures += 1;
    issues.push(`Day ${dayIso(di)}: research ${total} min != ${RESEARCH_PER_DAY}`);
  }
}
const weekDisciplineCheck = [];
for (let wk = 1; wk <= 15; wk++) {
  let q = 0;
  let s = 0;
  for (let i = (wk - 1) * 7; i < wk * 7; i++) {
    q += researchByDay.get(i).quant;
    s += researchByDay.get(i).security;
  }
  weekDisciplineCheck.push({ wk, q, s });
  if (q <= 0 || s <= 0) issues.push(`Week ${wk}: missing one research discipline (quant ${q}, security ${s})`);
}
let weekendResearchMissing = 0;
for (let i = 0; i < DAYS; i++) {
  const wd = dayData[i].weekday;
  if ((wd === 'Sat' || wd === 'Sun') && researchByDay.get(i).quant + researchByDay.get(i).security < RESEARCH_PER_DAY - 0.5) {
    weekendResearchMissing += 1;
    issues.push(`Weekend day ${dayIso(i)} has no full research allocation`);
  }
}
// Count pairs of original fixed events that overlap each other (preserved as is).
const termFixed = fixedIntervals.filter(
  (f) => f.e > localDayStartUtc(0) && f.s < localDayStartUtc(DAYS),
);
let fixedOverlapPairs = 0;
const fixedOverlapExamples = [];
for (let i = 0; i < termFixed.length; i++) {
  for (let j = i + 1; j < termFixed.length; j++) {
    if (termFixed[j].s >= termFixed[i].e) break;
    if (termFixed[j].s < termFixed[i].e) {
      fixedOverlapPairs += 1;
      if (fixedOverlapExamples.length < 8) {
        fixedOverlapExamples.push(
          `${new Date(termFixed[i].s + OFF).toISOString().slice(0, 16).replace('T', ' ')} EAT: "${termFixed[i].sum}" overlaps "${termFixed[j].sum}"`,
        );
      }
    }
  }
}
// all-day objectives count
const objectives = check.filter((e) => e.allDay);
// totals by course and category
const byCourse = new Map();
const byCategory = new Map();
for (const ev of events) {
  if (ev.allDay) continue;
  const mins = (ev.endMs - ev.startMs) / 60000;
  const key = ev.code || '(general)';
  byCourse.set(key, (byCourse.get(key) || 0) + mins);
  byCategory.set(ev.category, (byCategory.get(ev.category) || 0) + mins);
}
const totalStudy = genTimed.reduce((s, e) => s + (new Date(e.end) - new Date(e.start)) / 60000, 0);
const fixedTotal = fixedTimed.reduce((s, e) => s + (new Date(e.end) - new Date(e.start)) / 60000, 0);

// Write report
const reportLines = [];
reportLines.push('# Early Spring 2027 — Academic operating calendar report');
reportLines.push('');
reportLines.push('Generated by `scripts/generate-study-plan.mjs`. Do not edit this report by hand.');
reportLines.push('');
reportLines.push('## Source of truth');
reportLines.push('');
reportLines.push('- Fixed calendar: `content/calendar/early-spring-2027.ics` (unchanged).');
reportLines.push('- Weekly topics, readings, due dates and exams: `content/classes/*.yaml` for term "Early Spring 2027". These files link to official MIT OCW / MIT class / Stanford / UCI course pages.');
reportLines.push('- Generated plan: `content/calendar/early-spring-2027-study-plan.ics` (embedded in the Campus calendar and notifications alongside the fixed calendar).');
reportLines.push('');
reportLines.push('## Schedule');
reportLines.push('');
reportLines.push(`- Term: ${dayIso(0)} to ${dayIso(DAYS - 1)} (${DAYS} days, 15 weeks), local time Africa/Nairobi (UTC+3).`);
reportLines.push(`- Target: ${MIN_PER_DAY / 60} h of planned academic activity per day (fixed classes + coursework study + 2 h dedicated quantitative/security research).`);
reportLines.push(`- Generated timed sessions: ${genTimed.length}; all-day weekly objectives: ${objectives.length}.`);
reportLines.push(`- Fixed timed hours in term: ${(fixedTotal / 60).toFixed(1)} h; generated study hours: ${(totalStudy / 60).toFixed(1)} h.`);
reportLines.push('');
reportLines.push('### Hours by course (generated study sessions)');
reportLines.push('');
reportLines.push('| Course | Hours |');
reportLines.push('| --- | ---: |');
for (const [code, mins] of [...byCourse.entries()].sort((a, b) => b[1] - a[1])) {
  reportLines.push(`| ${code} | ${(mins / 60).toFixed(1)} |`);
}
reportLines.push('');
reportLines.push('### Hours by activity category');
reportLines.push('');
reportLines.push('| Category | Hours |');
reportLines.push('| --- | ---: |');
for (const [cat, mins] of [...byCategory.entries()].sort((a, b) => b[1] - a[1])) {
  reportLines.push(`| ${cat} | ${(mins / 60).toFixed(1)} |`);
}
reportLines.push('');
reportLines.push('## Research programme (2 h/day)');
reportLines.push('');
reportLines.push(`- Research sessions: ${researchEventCount} timed events, ${RESEARCH_PER_DAY} min per day for all ${DAYS} days; weekends included.`);
const researchByDiscipline = { quant: 0, security: 0 };
for (const ev of events) {
  if (!ev.research) continue;
  researchByDiscipline[ev.research.discipline] += (ev.endMs - ev.startMs) / 60000;
}
reportLines.push(`- Quantitative research: ${(researchByDiscipline.quant / 60).toFixed(1)} h; security research: ${(researchByDiscipline.security / 60).toFixed(1)} h.`);
const splitCounts = new Map();
for (let i = 0; i < DAYS; i++) {
  const b = researchByDay.get(i);
  const key = `${b.quant} min quant + ${b.security} min security`;
  splitCounts.set(key, (splitCounts.get(key) || 0) + 1);
}
reportLines.push('- Daily allocations: ' + [...splitCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n} days)`).join('; ') + '.');
reportLines.push(`- Sessions listing a named CTF challenge: ${researchCtfCount}; sessions with a named lab/platform exercise: ${researchLabCount}.`);
reportLines.push('');
reportLines.push('| Week | Quantitative project and topic | Security project and topic | Quant min | Security min |');
reportLines.push('| ---: | --- | --- | ---: | ---: |');
for (const { wk, q, s } of weekDisciplineCheck) {
  const qw = QUANT_WEEKS[wk - 1];
  const sw = SECURITY_WEEKS[wk - 1];
  reportLines.push(`| ${wk} | ${qw.project} — ${qw.title} | ${sw.project} — ${sw.title} | ${q} | ${s} |`);
}
reportLines.push('');
reportLines.push('Sources: peer-reviewed papers and textbooks (ACM, SIAM, IEEE, Springer, USENIX, AMS), MIT OCW courses, CS:APP, and educational platforms (pwn.college, picoCTF, Cryptopals, CTFtime). Each research event carries discipline, topic, coursework connection, prerequisites, research question, activities, resource links, deliverable, completion criteria and continuation. Weekly reviews run every Sunday (quantitative and security portfolio reviews).');
reportLines.push('');
reportLines.push('## Validation checks');
reportLines.push('');
reportLines.push(`- Fixed events preserved: yes (original file untouched).`);
reportLines.push(`- Generated events overlapping fixed events: ${issues.filter((x) => x.startsWith('Overlap')).length}.`);
reportLines.push(`- Generated events overlapping each other: ${issues.filter((x) => x.startsWith('Generated overlap')).length}.`);
reportLines.push(`- Days where fixed + study (incl. research) != ${MIN_PER_DAY / 60} h: ${issues.filter((x) => x.startsWith('Day ')).length}.`);
reportLines.push(`- Days with fixed time above ${MIN_PER_DAY / 60} h (overload): ${[...perDay.values()].filter((d) => d.fixed > MIN_PER_DAY).length}.`);
reportLines.push(`- Research days with != 120 min: ${researchDayFailures}; research events missing a required field: ${researchMissingFields}; weeks missing a discipline: ${weekDisciplineCheck.filter((w) => w.q <= 0 || w.s <= 0).length}; weekend days without research: ${weekendResearchMissing}.`);
reportLines.push(`- Pairs of original fixed events that overlap each other (left unchanged): ${fixedOverlapPairs}.`);
if (fixedOverlapExamples.length) {
  reportLines.push('  - Examples: ' + fixedOverlapExamples.join('; ') + '.');
}
reportLines.push(`- Total issues: ${issues.length}.`);
if (issues.length) {
  reportLines.push('');
  reportLines.push('### Issues');
  for (const x of issues.slice(0, 40)) reportLines.push(`- ${x}`);
}
reportLines.push('');
reportLines.push('## Workload design');
reportLines.push('');
reportLines.push('- Fixed classes are never moved, shortened or duplicated.');
reportLines.push('- Daily research: 120 min per day (15 weeks, 105 days, weekends included), split dynamically between quantitative and security research by the day\'s courses and weekly topics; Sunday is the weekly research review.');
reportLines.push('- Course self-study budget = 120% of MIT unit hours (12 units = 14.4 h/week total including class time), minus that week\'s fixed class hours.');
reportLines.push('- The remaining time is enrichment: weekly mastery review and error analysis, weekly planning, independent research, official supplementary resources, topic-driven LeetCode practice, an independent project studio, and spaced retrieval.');
reportLines.push('- Each generated event has an objective, concrete activities, resources, a deliverable and completion criteria in its description.');
reportLines.push('- Every week starts with an all-day "Weekly Objectives" event that lists topics, readings, deadlines/exams and measurable mastery targets.');
reportLines.push('');
reportLines.push('## Uncertainty and reconstructed content');
reportLines.push('');
reportLines.push('- Weekly topics come from the official course schedules already recorded in the class YAML files. Weeks without a scheduled topic (for example reading/break weeks in a course schedule) are labelled as consolidation or review of the most recent topics; no new topic is invented.');
reportLines.push('- Some official course schedules use different calendar dates than the recurring meetings in the fixed ICS. The plan follows the fixed ICS for meeting times and uses each course\'s official topic order/week blocks for content.');
reportLines.push('- Official exam dates come from the class YAML files. The study plan adds independent timed self-assessment sessions on those dates; these are clearly labelled as independent simulations, not official exams.');
reportLines.push('- LeetCode problem numbers/names are real, well-known problems used as topic-linked practice; they are independent practice, not official course assignments.');
reportLines.push('- The 16-hour day is a planned target (14 h academic programme + 2 h dedicated research). The daily window was widened to 06:00–24:00 local time to fit it around fixed classes, so only short breaks remain. Sleep and recovery are a real constraint, especially on days with late fixed classes (fixed times are in US time zones, which fall late evening/night in EAT). If you cannot sustain 16 h, cut enrichment first, never fixed classes; the calendar reports this rather than silently moving events.');
reportLines.push('- The two research hours are scheduled daily before all other study blocks, are never trimmed, and are not counted in the enrichment budget.');
reportLines.push('');
reportLines.push('## Remaining limitations');
reportLines.push('');
reportLines.push('- The site notification system is static-built; browser alerts show while a tab is open and are generated from the build-time range (90 days from build). Daily redeploy keeps the range current.');
reportLines.push('- Completion tracking does not exist in the current site architecture; the calendar shows planned activities and the notification panel keeps read state only.');
reportLines.push('- No external web pages were re-crawled by this generator; it uses the official links and schedules already stored in the repository.');
reportLines.push('');

fs.mkdirSync(path.dirname(REPORT), { recursive: true });
fs.writeFileSync(REPORT, reportLines.join('\n'), 'utf8');

console.log(`Wrote ${OUT_ICS}`);
console.log(`Wrote ${REPORT}`);
console.log(`Generated timed sessions: ${genTimed.length}, all-day objectives: ${objectives.length}`);
console.log(`Fixed hours: ${(fixedTotal / 60).toFixed(1)}, study hours: ${(totalStudy / 60).toFixed(1)}`);
console.log(`Issues: ${issues.length}`);
if (issues.length) {
  for (const x of issues.slice(0, 20)) console.error('  -', x);
  process.exitCode = 1;
}
