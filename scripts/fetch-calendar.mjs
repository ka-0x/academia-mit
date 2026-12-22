#!/usr/bin/env node
/**
 * Refresh the .ics files embedded in the Calendar section on /curriculum.
 *
 * Reads content/calendar.yaml and downloads each source URL into
 * content/calendar/<id>.ics. If a download fails, the existing file is kept
 * and the script still exits 0, so a third-party outage never breaks a build.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = path.join(ROOT, 'content', 'calendar.yaml');
const DIR = path.join(ROOT, 'content', 'calendar');

async function main() {
  if (!fs.existsSync(CONFIG)) {
    console.log('[calendar] No content/calendar.yaml; nothing to fetch.');
    return;
  }

  let raw;
  try {
    raw = YAML.parse(fs.readFileSync(CONFIG, 'utf8')) ?? {};
  } catch (error) {
    console.warn(`[calendar] Could not read content/calendar.yaml: ${error.message}`);
    return;
  }

  const sources = Array.isArray(raw.sources) ? raw.sources : [];
  if (sources.length === 0) {
    console.log('[calendar] No sources configured.');
    return;
  }

  fs.mkdirSync(DIR, { recursive: true });

  for (const source of sources) {
    if (!source || typeof source.id !== 'string' || typeof source.url !== 'string') {
      console.warn('[calendar] Skipping a source without an id and url.');
      continue;
    }
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(source.id)) {
      console.warn(`[calendar] Skipping "${source.id}": ids may only use letters, numbers and dashes.`);
      continue;
    }
    const out = path.join(DIR, `${source.id}.ics`);
    try {
      const response = await fetch(source.url, {
        signal: AbortSignal.timeout(30000),
        headers: { accept: 'text/calendar, */*;q=0.8' },
        redirect: 'follow',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('response is not an iCalendar file');
      fs.writeFileSync(out, text, 'utf8');
      const events = (text.match(/^BEGIN:VEVENT/gim) ?? []).length;
      console.log(`[calendar] ${source.id}: ${events} events (${Buffer.byteLength(text)} bytes)`);
    } catch (error) {
      const kept = fs.existsSync(out) ? ', keeping the existing file' : '';
      console.warn(`[calendar] ${source.id} fetch failed${kept}: ${error.message}`);
    }
  }
}

await main();
