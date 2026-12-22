#!/usr/bin/env node
/**
 * Refresh the MIT subject snapshot used by the Career Roadmap pages.
 *
 * Sources (both public, student-run MIT projects):
 *   - FireRoad  https://fireroad.mit.edu/courses/all?full=true  (full catalog: title, description, instructors, units, terms, rating)
 *   - Hydrant   https://hydrant.mit.edu/latest.json             (current-term listing: instructor in charge, prerequisites, class times, rating)
 *
 * Output: src/data/mit-subjects.json
 *
 * The script only keeps the roadmap subject codes. If a source cannot be
 * reached, the existing snapshot is kept and the script still exits 0, so a
 * build never fails because of a third-party outage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROADMAPS = path.join(ROOT, 'src', 'data', 'roadmaps.json');
const OUT = path.join(ROOT, 'src', 'data', 'mit-subjects.json');
const FIREROAD_URL = 'https://fireroad.mit.edu/courses/all?full=true';
const HYDRANT_URL = 'https://hydrant.mit.edu/latest.json';

const FIREROAD_FIELDS = [
  'subject_id', 'title', 'description', 'instructors', 'lecture_units', 'lab_units', 'preparation_units',
  'design_units', 'total_units', 'offered_fall', 'offered_spring', 'offered_IAP', 'offered_summer',
  'rating', 'in_class_hours', 'out_of_class_hours', 'level', 'url', 'schedule', 'gir_attribute',
  'hass_attribute', 'communication_requirement', 'equivalent_subjects', 'related_subjects', 'old_id',
  'has_final', 'is_variable_units', 'prerequisites',
];
const HYDRANT_FIELDS = [
  'number', 'name', 'description', 'inCharge', 'prereqs', 'terms', 'lectureUnits', 'labUnits',
  'preparationUnits', 'level', 'rating', 'hours', 'url', 'lectureRawSections', 'recitationRawSections',
  'labRawSections', 'sectionKinds', 'same', 'oldNumber', 'final', 'virtualStatus', 'gir', 'hass', 'comms',
  'meets',
];

function pick(source, fields) {
  const out = {};
  for (const field of fields) {
    if (source[field] !== undefined && source[field] !== null && source[field] !== '') out[field] = source[field];
  }
  return out;
}

function readCodes() {
  const data = JSON.parse(fs.readFileSync(ROADMAPS, 'utf8'));
  const codes = new Set();
  for (const roadmap of data.roadmaps) {
    for (const stage of roadmap.stages) {
      for (const entry of stage.entries) {
        if (entry.kind === 'course' && entry.code) codes.add(entry.code);
      }
    }
  }
  return [...codes];
}

async function fetchJson(url, timeoutMs = 30000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.json();
}

function candidateKeys(code) {
  const keys = [code];
  if (code.endsWith('J')) keys.push(code.slice(0, -1));
  return keys;
}

async function main() {
  const codes = readCodes();
  let snapshot = { generatedAt: null, fireroad: { subjects: {} }, hydrant: { updated: null, term: null, classes: {} } };
  if (fs.existsSync(OUT)) {
    try {
      snapshot = { ...snapshot, ...JSON.parse(fs.readFileSync(OUT, 'utf8')) };
    } catch {
      console.warn('[mit-data] Existing snapshot is unreadable; it will be rebuilt.');
    }
  }

  let changed = false;

  // FireRoad: full current catalog.
  try {
    const list = await fetchJson(FIREROAD_URL, 45000);
    const byId = new Map(list.map((item) => [item.subject_id, item]));
    const subjects = {};
    for (const code of codes) {
      const hit = candidateKeys(code).map((key) => byId.get(key)).find(Boolean);
      if (hit) subjects[code] = pick(hit, FIREROAD_FIELDS);
    }
    snapshot.fireroad = {
      source: 'https://fireroad.mit.edu/courses/all?full=true',
      fetchedAt: new Date().toISOString(),
      subjects,
    };
    changed = true;
    console.log(`[mit-data] FireRoad: ${Object.keys(subjects).length}/${codes.length} subjects found`);
  } catch (error) {
    console.warn(`[mit-data] FireRoad fetch failed, keeping the existing snapshot: ${error.message}`);
  }

  // Hydrant: current-term listing (optional; has CORS disabled for browsers, so it is snapshotted here).
  try {
    const data = await fetchJson(HYDRANT_URL, 20000);
    const classes = {};
    for (const code of codes) {
      const hit = candidateKeys(code).map((key) => data.classes?.[key]).find(Boolean);
      if (hit) classes[code] = pick(hit, HYDRANT_FIELDS);
    }
    snapshot.hydrant = {
      source: 'https://hydrant.mit.edu/latest.json',
      updated: data.lastUpdated ?? null,
      term: data.termInfo ?? null,
      fetchedAt: new Date().toISOString(),
      classes,
    };
    changed = true;
    console.log(`[mit-data] Hydrant: ${Object.keys(classes).length}/${codes.length} subjects in the ${data.termInfo?.urlName ?? 'current'} listing (updated ${data.lastUpdated ?? 'unknown'})`);
  } catch (error) {
    console.warn(`[mit-data] Hydrant fetch failed, keeping the existing snapshot: ${error.message}`);
  }

  if (!changed && snapshot.generatedAt) {
    console.log('[mit-data] No source reachable. Existing snapshot kept.');
    return;
  }
  snapshot.generatedAt = new Date().toISOString();
  fs.writeFileSync(OUT, JSON.stringify(snapshot, null, 1) + '\n', 'utf8');
  console.log(`[mit-data] Wrote ${path.relative(ROOT, OUT)}`);
}

await main();
